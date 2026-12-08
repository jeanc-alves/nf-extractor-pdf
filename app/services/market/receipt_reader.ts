import env from '#start/env'
import { detectFileKind } from '#services/extraction/file_kind'
import OcrTextExtractor from '#services/extraction/ocr_text_extractor'
import type { MarketReceipt, ReceiptReadResult } from '#services/market/market_receipt'
import { cropToPaper } from '#services/market/receipt_crop'
import { readAccessKeyFromQr } from '#services/market/receipt_qr'
import { parseReceiptText, SUM_CHECK_LABEL } from '#services/market/receipt_parser'
import { inject } from '@adonisjs/core'
import app from '@adonisjs/core/services/app'
import sharp from 'sharp'
import { createWorker, PSM, type Worker } from 'tesseract.js'

const OCR_LANGUAGE = 'por'
/** 1ª passada: foto inteira; 2ª: só o papel recortado e ampliado mais, para acertar as palavras. */
const PASSES: { mode: Mode; crop: boolean; width: number }[] = [
  { mode: 'inteira', crop: false, width: 2480 },
  { mode: 'recorte', crop: true, width: 3500 },
]
/** 3ª passada: papel amassado ou em perspectiva não tem um ângulo só, então lê faixas com ângulo próprio. */
const BAND_HEIGHT_RATIO = 0.25
const BAND_STEP_RATIO = 0.125
const BAND_ROTATIONS = [0, 4, 8, -4]
const BAND_WIDTH_PX = 3000
/** Papel curvo ou foto inclinada: testa poucos ângulos e fica com a leitura que mais confere. */
const ROTATIONS = [0, 4, -4, 8, -8]

function score(receipt: MarketReceipt): number {
  const passed = receipt.checks.filter((entry) => entry.ok).length
  return receipt.items.length + passed * 2 - (receipt.checks.length - passed) * 3
}

/** Os itens batem com o total impresso: a leitura está boa, não vale tentar outro ângulo. */
function sumMatches(receipt: MarketReceipt): boolean {
  return receipt.checks.some((entry) => entry.label === SUM_CHECK_LABEL && entry.ok)
}

async function prepare(bytes: Uint8Array, rotation: number, width: number): Promise<Buffer> {
  return sharp(bytes)
    .rotate()
    .rotate(rotation, { background: '#ffffff' })
    .resize({ width, kernel: 'lanczos3' })
    .greyscale()
    .normalise()
    .png()
    .toBuffer()
}

type Mode = NonNullable<ReceiptReadResult['mode']>
type Attempt = { receipt: MarketReceipt; rotation: number; text: string; mode: Mode }

/** Leitura de NFC-e térmica (supermercado) a partir de foto: QR code + OCR com parser de cupom. */
@inject()
export default class ReceiptReader {
  constructor(private readonly ocr: OcrTextExtractor) {}

  /** PDF vira a imagem da 1ª página; foto segue como veio. Null se o PDF não puder ser renderizado. */
  private async toImage(bytes: Uint8Array): Promise<Uint8Array | null> {
    if (detectFileKind(bytes) !== 'pdf') return bytes
    return this.ocr.renderFirstPage(bytes).catch(() => null)
  }

  async read(filename: string, original: Uint8Array): Promise<ReceiptReadResult> {
    if (!OcrTextExtractor.isEnabled()) {
      return {
        filename,
        receipt: null,
        reason: 'OCR_DESLIGADO',
        rotation: null,
        mode: null,
        rawText: null,
      }
    }
    const bytes = await this.toImage(original)
    if (!bytes) {
      return {
        filename,
        receipt: null,
        reason: 'ARQUIVO_INVALIDO',
        rotation: null,
        mode: null,
        rawText: null,
      }
    }
    const qrKey = await readAccessKeyFromQr(bytes).catch(() => null)
    const langPath = env.get('OCR_LANG_PATH') ?? app.makePath('tessdata')
    const worker = await createWorker(OCR_LANGUAGE, 1, {
      langPath,
      gzip: false,
      cachePath: langPath,
    })
    try {
      await worker.setParameters({ tessedit_pageseg_mode: PSM.SINGLE_BLOCK })
      let best: Attempt | null = null
      for (const pass of PASSES) {
        const source = pass.crop ? await cropToPaper(bytes).catch(() => null) : bytes
        if (!source) continue
        const found = await this.bestRotation(worker, source, pass, qrKey)
        if (!best || score(found.receipt) > score(best.receipt)) best = found
        if (sumMatches(best.receipt)) break
      }
      if (!best || !sumMatches(best.receipt)) {
        const bands = await this.readByBands(worker, bytes, qrKey)
        if (!best || score(bands.receipt) > score(best.receipt)) best = bands
      }
      if (!best || best.receipt.items.length === 0) {
        return {
          filename,
          receipt: null,
          reason: 'CUPOM_NAO_RECONHECIDO',
          rotation: best?.rotation ?? null,
          mode: best?.mode ?? null,
          rawText: best?.text ?? null,
        }
      }
      return {
        filename,
        receipt: best.receipt,
        reason: null,
        rotation: best.rotation,
        mode: best.mode,
        rawText: best.text,
      }
    } finally {
      await worker.terminate()
    }
  }

  private async bestRotation(
    worker: Worker,
    source: Uint8Array,
    pass: (typeof PASSES)[number],
    qrKey: string | null
  ): Promise<Attempt> {
    let best: Attempt | null = null
    for (const rotation of ROTATIONS) {
      const { data } = await worker.recognize(await prepare(source, rotation, pass.width))
      const receipt = parseReceiptText(data.text, qrKey)
      if (!best || score(receipt) > score(best.receipt))
        best = { receipt, rotation, text: data.text, mode: pass.mode }
      if (sumMatches(receipt)) break
    }
    if (!best) throw new Error('No rotation was attempted for the receipt image')
    return best
  }

  private async readByBands(
    worker: Worker,
    bytes: Uint8Array,
    qrKey: string | null
  ): Promise<Attempt> {
    const { data: oriented, info } = await sharp(bytes)
      .rotate()
      .png()
      .toBuffer({ resolveWithObject: true })
    const bandHeight = Math.round(info.height * BAND_HEIGHT_RATIO)
    const step = Math.round(info.height * BAND_STEP_RATIO)
    const texts: string[] = []
    for (let top = 0; top + bandHeight / 2 < info.height; top += step) {
      const height = Math.min(bandHeight, info.height - top)
      texts.push(await this.bestBandText(worker, oriented, { top, height, width: info.width }))
    }
    const text = texts.join('\n')
    return { receipt: parseReceiptText(text, qrKey), rotation: 0, text, mode: 'faixas' }
  }

  private async bestBandText(
    worker: Worker,
    image: Buffer,
    area: { top: number; height: number; width: number }
  ): Promise<string> {
    let best = { confidence: -1, text: '' }
    for (const rotation of BAND_ROTATIONS) {
      const band = await sharp(image)
        .extract({ left: 0, top: area.top, width: area.width, height: area.height })
        .rotate(rotation, { background: '#ffffff' })
        .resize({ width: BAND_WIDTH_PX, kernel: 'lanczos3' })
        .greyscale()
        .normalise()
        .png()
        .toBuffer()
      const { data } = await worker.recognize(band)
      if (data.confidence > best.confidence) best = { confidence: data.confidence, text: data.text }
    }
    return best.text
  }
}
