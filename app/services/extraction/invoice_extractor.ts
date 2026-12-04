import { PDF_MAGIC } from '#enums/upload'
import { inject } from '@adonisjs/core'
import { detectDocType } from '#services/extraction/document_type_detector'
import { parseDanfe } from '#services/extraction/danfe_parser'
import { assess } from '#services/extraction/invoice_validator'
import { parseNfce } from '#services/extraction/nfce_parser'
import { parseNfse } from '#services/extraction/nfse_parser'
import type { PageText } from '#services/extraction/page_text'
import { findAccessKey } from '#services/extraction/parsing_utils'
import PdfJsTextExtractor, { InvalidPdfError } from '#services/extraction/pdf_text_extractor'
import {
  REQUIRED_FIELDS,
  type DocType,
  type DocumentResult,
  type ParsedInvoice,
} from '#services/extraction/types'

const MIN_TEXT_LENGTH = 30
const ACCESS_KEY_50 = /\b\d{50}\b/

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

function hasPdfSignature(bytes: Uint8Array): boolean {
  return Buffer.from(bytes.subarray(0, PDF_MAGIC.length)).toString('latin1') === PDF_MAGIC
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
    }
  }
  const { confidence, warnings } = assess(invoice)
  return { status: 'EXTRACTED', invoice, confidence, warnings }
}

@inject()
export default class InvoiceExtractor {
  constructor(private readonly pdf: PdfJsTextExtractor) {}

  /** Um resultado por nota encontrada no PDF; nunca tenta recuperar o que não foi lido. */
  async extract(bytes: Uint8Array): Promise<DocumentResult[]> {
    if (!hasPdfSignature(bytes)) return [{ status: 'FAILED', reason: 'NAO_PDF' }]

    let pages: PageText[]
    try {
      pages = await this.pdf.extract(bytes)
    } catch (error) {
      if (error instanceof InvalidPdfError) return [{ status: 'FAILED', reason: 'NAO_PDF' }]
      throw error
    }

    const textLength = pages.reduce((acc, page) => acc + page.text.trim().length, 0)
    if (textLength < MIN_TEXT_LENGTH) return [{ status: 'FAILED', reason: 'SEM_TEXTO' }]

    const groups = groupDocuments(pages)
    if (groups.length === 0) return [{ status: 'FAILED', reason: 'LAYOUT_NAO_RECONHECIDO' }]
    return groups.map((group) => evaluate(group))
  }
}
