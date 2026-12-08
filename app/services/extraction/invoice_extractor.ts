import { inject } from '@adonisjs/core'
import logger from '@adonisjs/core/services/logger'
import AccessKeyBarcodeReader from '#services/extraction/access_key_barcode_reader'
import OcrTextExtractor, {
  OcrUnavailableError,
  type OcrMode,
} from '#services/extraction/ocr_text_extractor'
import { detectFileKind } from '#services/extraction/file_kind'
import { detectDocType } from '#services/extraction/document_type_detector'
import { parseDanfe } from '#services/extraction/danfe_parser'
import { assess } from '#services/extraction/invoice_validator'
import { parseNfce } from '#services/extraction/nfce_parser'
import { parseNfse } from '#services/extraction/nfse_parser'
import type { PageText } from '#services/extraction/page_text'
import {
  findAccessKey,
  isValidAccessKey,
  normalizeNumber,
  parseAccessKey,
} from '#services/extraction/parsing_utils'
import PdfJsTextExtractor, { InvalidPdfError } from '#services/extraction/pdf_text_extractor'
import {
  REQUIRED_FIELDS,
  type DocType,
  type DocumentResult,
  type ParsedInvoice,
} from '#services/extraction/types'

const MIN_TEXT_LENGTH = 30
const ACCESS_KEY_50 = /\b\d{50}\b/
export const OCR_WARNING = 'EXTRAIDO_POR_OCR'
export const BARCODE_WARNING = 'DADOS_PELO_CODIGO_DE_BARRAS'

const PARSERS: Record<DocType, (page: PageText) => ParsedInvoice> = {
  DANFE: parseDanfe,
  NFCE: parseNfce,
  NFSE: parseNfse,
}

interface DocumentGroup {
  type: DocType
  key: string | null
  first: PageText
}

function accessKeyOf(page: PageText): string | null {
  return findAccessKey(page.text) ?? ACCESS_KEY_50.exec(page.text)?.[0] ?? null
}

/** Páginas sem tipo, ou com a chave do documento anterior, são continuação dele. */
function groupDocuments(pages: PageText[]): DocumentGroup[] {
  const groups: DocumentGroup[] = []
  for (const page of pages) {
    const type = detectDocType(page.text)
    const key = accessKeyOf(page)
    const previous = groups.at(-1)
    const continues = !type || (key !== null && previous?.key === key)
    if (!continues && type) groups.push({ type, key, first: page })
  }
  return groups
}

const NO_TEXT_RESULT: DocumentResult[] = [{ status: 'FAILED', reason: 'SEM_TEXTO' }]
const UNREADABLE_REASONS = new Set(['SEM_TEXTO', 'LAYOUT_NAO_RECONHECIDO'])

/** Nenhum documento reconhecível: é aqui, e só aqui, que vale tentar o OCR. */
function isUnreadable(results: DocumentResult[]): boolean {
  return results.every(
    (result) => result.status === 'FAILED' && UNREADABLE_REASONS.has(result.reason)
  )
}

const OCR_MODES: OcrMode[] = ['plain', 'enhanced']

/** Quanto falta para a leitura estar completa: campos ausentes das notas que falharam. */
function gapsOf(results: DocumentResult[]): number {
  return results.reduce(
    (total, result) =>
      result.status === 'FAILED'
        ? total + (result.missing?.length ?? REQUIRED_FIELDS.length)
        : total,
    0
  )
}

function textLengthOf(pages: PageText[]): number {
  return pages.reduce((total, page) => total + page.text.trim().length, 0)
}

/** OCR erra dígitos; por isso toda nota vinda dele fica como ALERTA, para conferência humana. */
function markAsOcr(result: DocumentResult): DocumentResult {
  if (result.status !== 'EXTRACTED') return result
  return { ...result, confidence: 'ALERTA', warnings: [...result.warnings, OCR_WARNING] }
}

type FailedResult = Extract<DocumentResult, { status: 'FAILED' }>

/** Faltam os campos que a chave de acesso carrega (emitente e número): vale tentar o código de barras. */
function lacksKeyFields(
  result: DocumentResult
): result is FailedResult & { partial: ParsedInvoice } {
  return (
    result.status === 'FAILED' &&
    result.reason === 'CAMPOS_OBRIGATORIOS_AUSENTES' &&
    result.partial !== undefined &&
    (result.missing?.includes('issuerDocument') === true ||
      result.missing?.includes('invoiceNumber') === true)
  )
}

function keyOfResult(result: DocumentResult): string | null {
  const key = result.status === 'EXTRACTED' ? result.invoice.accessKey : result.partial?.accessKey
  return key ?? null
}

/** Emitente, série e número vêm da chave quando a nota impressa não os trouxe; nunca sobrescreve o lido. */
function applyAccessKey(
  result: FailedResult & { partial: ParsedInvoice },
  key: string
): DocumentResult {
  const parts = parseAccessKey(key)
  const invoice: ParsedInvoice = {
    ...result.partial,
    accessKey: key,
    issuerDocument: result.partial.issuerDocument ?? parts.issuerDocument,
    invoiceNumber: result.partial.invoiceNumber ?? normalizeNumber(parts.number),
    series: result.partial.series ?? parts.series,
  }
  const missing = missingFields(invoice)
  if (missing.length > 0) return { ...result, missing, partial: invoice }
  const { confidence, warnings } = assess(invoice, [BARCODE_WARNING])
  return { status: 'EXTRACTED', invoice, confidence, warnings }
}

function missingFields(invoice: ParsedInvoice): string[] {
  return REQUIRED_FIELDS.filter((field) => invoice[field] === null)
}

function evaluate(group: DocumentGroup): DocumentResult {
  const invoice = PARSERS[group.type](group.first)
  const missing = missingFields(invoice)
  if (missing.length > 0) {
    return {
      status: 'FAILED',
      reason: 'CAMPOS_OBRIGATORIOS_AUSENTES',
      missing,
      docType: group.type,
      partial: invoice,
    }
  }
  const { confidence, warnings } = assess(invoice)
  return { status: 'EXTRACTED', invoice, confidence, warnings }
}

@inject()
export default class InvoiceExtractor {
  constructor(
    private readonly pdf: PdfJsTextExtractor,
    private readonly ocr: OcrTextExtractor,
    private readonly barcode: AccessKeyBarcodeReader
  ) {}

  /**
   * Um resultado por nota encontrada no PDF. A camada de texto é sempre a primeira escolha;
   * o OCR local só entra, quando habilitado, para PDF sem texto, e a nota sai com ALERTA.
   */
  async extract(bytes: Uint8Array): Promise<DocumentResult[]> {
    return this.completeWithBarcode(bytes, await this.readDocuments(bytes))
  }

  /**
   * Ação secundária: nota que falhou sem emitente ou número recebe a chave lida no código de barras.
   * Só age com uma nota faltando e uma chave nova e válida; mais que isso seria adivinhar o par.
   */
  private async completeWithBarcode(
    bytes: Uint8Array,
    results: DocumentResult[]
  ): Promise<DocumentResult[]> {
    const lacking = results.filter(lacksKeyFields)
    if (lacking.length !== 1) return results
    const [target] = lacking
    const known = new Set(results.map(keyOfResult))
    const own = target.partial.accessKey
    const keys = isValidAccessKey(own) ? [own] : await this.readBarcodeKeys(bytes)
    const fresh = keys.filter((key) => key === own || !known.has(key))
    if (fresh.length !== 1) return results
    return results.map((result) => (result === target ? applyAccessKey(target, fresh[0]) : result))
  }

  private async readBarcodeKeys(bytes: Uint8Array): Promise<string[]> {
    try {
      return await this.barcode.read(bytes)
    } catch (error) {
      logger.warn({ err: error }, 'Barcode could not be read; keeping the extraction failure')
      return []
    }
  }

  private async readDocuments(bytes: Uint8Array): Promise<DocumentResult[]> {
    const kind = detectFileKind(bytes)
    if (kind === 'image') return this.extractFromImage(bytes)
    if (kind !== 'pdf') return [{ status: 'FAILED', reason: 'NAO_PDF' }]

    let pages: PageText[]
    try {
      pages = await this.pdf.extract(bytes)
    } catch (error) {
      if (error instanceof InvalidPdfError) return [{ status: 'FAILED', reason: 'NAO_PDF' }]
      throw error
    }

    const fromText =
      textLengthOf(pages) >= MIN_TEXT_LENGTH ? this.evaluatePages(pages) : NO_TEXT_RESULT
    if (!isUnreadable(fromText)) return fromText

    const fromOcr = await this.readByOcr(bytes)
    return fromOcr ?? fromText
  }

  /** Foto ou captura: não há camada de texto, então só o OCR (se habilitado) pode ler. */
  private async extractFromImage(bytes: Uint8Array): Promise<DocumentResult[]> {
    if (!OcrTextExtractor.isEnabled()) return [{ status: 'FAILED', reason: 'IMAGEM_SEM_OCR' }]
    const recognized = await this.recognize(() => this.ocr.extractImage(bytes))
    if (!recognized || textLengthOf(recognized) < MIN_TEXT_LENGTH) return NO_TEXT_RESULT
    return this.evaluatePages(recognized).map(markAsOcr)
  }

  /**
   * OCR só para o que a camada de texto não leu. Tenta a leitura simples e, se a nota ainda falhar,
   * a com contraste normalizado; fica com a que deixa menos campos faltando (sem melhora, o texto).
   */
  private async readByOcr(bytes: Uint8Array): Promise<DocumentResult[] | null> {
    let best: DocumentResult[] | null = null
    for (const mode of OCR_MODES) {
      const recognized = await this.recognize(() => this.ocr.extract(bytes, mode))
      if (!recognized || textLengthOf(recognized) < MIN_TEXT_LENGTH) continue
      const results = this.evaluatePages(recognized)
      if (isUnreadable(results)) continue
      const marked = results.map(markAsOcr)
      if (best === null || gapsOf(marked) < gapsOf(best)) best = marked
      if (gapsOf(best) === 0) break
    }
    return best
  }

  private evaluatePages(pages: PageText[]): DocumentResult[] {
    const groups = groupDocuments(pages)
    if (groups.length === 0) return [{ status: 'FAILED', reason: 'LAYOUT_NAO_RECONHECIDO' }]
    return groups.map((group) => evaluate(group))
  }

  private async recognize(read: () => Promise<PageText[]>): Promise<PageText[] | null> {
    if (!OcrTextExtractor.isEnabled()) return null
    try {
      return await read()
    } catch (error) {
      if (error instanceof OcrUnavailableError || error instanceof InvalidPdfError) {
        logger.warn({ err: error }, 'OCR could not read the file; reporting SEM_TEXTO')
        return null
      }
      throw error
    }
  }
}
