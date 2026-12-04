import type { PageText } from '#services/extraction/page_text'
import {
  findAccessKey,
  findDocument,
  normalize,
  normalizeNumber,
  parseAccessKey,
  parseDate,
  parseMoneyToCents,
} from '#services/extraction/parsing_utils'
import type { ParsedInvoice } from '#services/extraction/types'

const NUMBER_LINE = /NFC-?e\s*n[ºo°]\.?:?\s*([\d.]+)\s*S[ée]rie:?\s*(\d+)\s*(\d{2}\/\d{2}\/\d{4})/i
const MONEY_AT_END = /(-?\d{1,3}(?:\.\d{3})*,\d{2}|-?\d+,\d{2})\s*$/

function lineMoney(lines: string[], pattern: RegExp): number | null {
  const line = lines.find((text) => pattern.test(normalize(text)))
  const match = line ? MONEY_AT_END.exec(line) : null
  return parseMoneyToCents(match?.[1])
}

function issuerLines(lines: string[]) {
  const documentIndex = lines.findIndex((line) => /^cnpj:?\s*\d/i.test(line.trim()))
  const nameLine = documentIndex > 0 ? lines.slice(0, documentIndex).reverse() : []
  return {
    document: documentIndex >= 0 ? findDocument(lines[documentIndex]) : null,
    name:
      nameLine.find((line) => /[a-z]{3}/i.test(line) && !/^\d+\/\d+$/.test(line.trim())) ?? null,
  }
}

function branchDocument(lines: string[]): string | null {
  const start = lines.findIndex((line) => /^consumidor\b/i.test(line.trim()))
  if (start < 0) return null
  return findDocument(lines.slice(start, start + 3).join(' '))
}

/** NFC-e (cupom): linhas "rótulo valor"; o consumidor identificado é a filial. */
export function parseNfce(page: PageText): ParsedInvoice {
  const lines = page.lineTexts
  const full = lines.join(' ')
  const key = findAccessKey(full)
  const fromKey = key ? parseAccessKey(key) : null
  const numbers = NUMBER_LINE.exec(full)
  const issuer = issuerLines(lines)

  return {
    docType: 'NFCE',
    accessKey: key,
    issuerDocument: fromKey?.issuerDocument ?? issuer.document,
    issuerName: issuer.name?.trim() ?? null,
    branchDocument: branchDocument(lines),
    branchName: null,
    invoiceNumber: fromKey?.number ?? normalizeNumber(numbers?.[1]),
    series: fromKey?.series ?? normalizeNumber(numbers?.[2]),
    issueDate: parseDate(numbers?.[3]),
    competenceDate: null,
    totalCents: lineMoney(lines, /^valor a pagar/) ?? lineMoney(lines, /^valor total r\$/),
    discountCents: lineMoney(lines, /^descontos?\b/),
    surchargeCents: lineMoney(lines, /^(acrescimos?|outras despesas)\b/),
    installments: [],
  }
}
