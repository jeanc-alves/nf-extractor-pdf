import OcrTextExtractor from '#services/extraction/ocr_text_extractor'
import { isValidAccessKey } from '#services/extraction/parsing_utils'
import { inject } from '@adonisjs/core'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import sharp from 'sharp'
import { prepareZXingModule, readBarcodes } from 'zxing-wasm/reader'

/** Larguras tentadas: o código de barras fino precisa de resolução; a segunda cobre página grande demais. */
const BARCODE_WIDTHS = [2480, 3508]
const MAX_SYMBOLS_PER_PAGE = 4
const RGBA_CHANNELS = 4
/** NFC-e: a chave vai na URL do QR (`?p=<chave>|…` ou `?chNFe=<chave>`). */
const ACCESS_KEY_IN_URL = /[?&](?:p|chNFe)=(\d{44})(?:\||&|$)/i

const WASM_FILE = createRequire(import.meta.url).resolve('zxing-wasm/reader/zxing_reader.wasm')
let wasmReady: Promise<unknown> | undefined

/** A biblioteca baixaria o .wasm de uma CDN; aqui ele vem do pacote instalado, sem rede. */
function loadWasmLocally(): Promise<unknown> {
  wasmReady ??= readFile(WASM_FILE)
    .then((file) =>
      prepareZXingModule({
        overrides: { wasmBinary: new Uint8Array(file).buffer },
        fireImmediately: true,
      })
    )
    .catch((error: unknown) => {
      wasmReady = undefined
      throw error
    })
  return wasmReady
}

/** O Code 128 traz a chave pura; o QR da NFC-e, uma URL que a contém. */
function keyFromSymbol(text: string): string | null {
  const key = ACCESS_KEY_IN_URL.exec(text)?.[1] ?? text.trim()
  return isValidAccessKey(key) ? key : null
}

/**
 * Lê o código de barras (Code 128, DANFE) ou o QR code (NFC-e) que carrega a chave de acesso. Independe do OCR, então
 * serve de conferência e de complemento quando o OCR não leu a chave. Só devolve chaves cujo
 * dígito verificador confere.
 */
@inject()
export default class AccessKeyBarcodeReader {
  constructor(private readonly pages: OcrTextExtractor) {}

  async read(bytes: Uint8Array): Promise<string[]> {
    const workDir = await mkdtemp(join(tmpdir(), 'nf-barcode-'))
    try {
      const keys = new Set<string>()
      for (const image of await this.pages.pageImages(bytes, workDir)) {
        for (const key of await this.readPage(image)) keys.add(key)
      }
      return [...keys]
    } finally {
      await rm(workDir, { recursive: true, force: true })
    }
  }

  private async readPage(image: Buffer): Promise<string[]> {
    await loadWasmLocally()
    const found: string[] = []
    for (const width of BARCODE_WIDTHS) {
      const { data, info } = await sharp(image)
        .resize({ width })
        .normalise()
        .ensureAlpha()
        .raw()
        .toBuffer({ resolveWithObject: true })
      if (info.channels !== RGBA_CHANNELS) continue
      const results = await readBarcodes(
        {
          data: new Uint8ClampedArray(data),
          width: info.width,
          height: info.height,
          colorSpace: 'srgb',
        },
        {
          formats: ['Code128', 'QRCode'],
          tryHarder: true,
          maxNumberOfSymbols: MAX_SYMBOLS_PER_PAGE,
        }
      )
      for (const result of results) {
        const key = keyFromSymbol(result.text)
        if (key) found.push(key)
      }
      if (found.length > 0) break
    }
    return found
  }
}
