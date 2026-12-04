import { isValidDocument, normalizeNumber } from '#services/extraction/parsing_utils'
import type { Confidence, ParsedInvoice } from '#services/extraction/types'

export interface Assessment {
  confidence: Confidence
  warnings: string[]
}

/**
 * Validações cruzadas que só sinalizam (nunca corrigem): documento com dígito
 * verificador válido e soma das parcelas igual ao total da nota.
 */
export function assess(invoice: ParsedInvoice, extraWarnings: string[] = []): Assessment {
  const warnings = [...extraWarnings]
  if (!isValidDocument(invoice.issuerDocument)) warnings.push('ISSUER_DOCUMENT_INVALID')
  if (invoice.branchDocument && !isValidDocument(invoice.branchDocument)) {
    warnings.push('BRANCH_DOCUMENT_INVALID')
  }
  if (!invoice.branchDocument) warnings.push('BRANCH_MISSING')
  if (installmentsMismatch(invoice)) warnings.push('INSTALLMENTS_SUM_MISMATCH')

  return { confidence: warnings.length === 0 ? 'OK' : 'ALERTA', warnings }
}

function installmentsMismatch(invoice: ParsedInvoice): boolean {
  if (invoice.installments.length === 0 || invoice.totalCents === null) return false
  const sum = invoice.installments.reduce((acc, item) => acc + item.amountCents, 0)
  return sum !== invoice.totalCents
}

export function crossCheckNumber(labeled: string | null, fromKey: string | null): string[] {
  const a = normalizeNumber(labeled)
  return a && fromKey && a !== fromKey ? ['NUMBER_KEY_MISMATCH'] : []
}
