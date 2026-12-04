import type Invoice from '#models/invoice'

const BOM = '﻿'
const FORMULA_PREFIX = /^[=+\-@\t\r]/
const NEEDS_QUOTES = /[",;\n\r]/

export const CSV_COLUMNS = [
  'id',
  'tipo',
  'emitente_documento',
  'emitente_razao_social',
  'filial_documento',
  'filial_nome',
  'numero',
  'serie',
  'chave_acesso',
  'data_emissao',
  'data_competencia',
  'valor_total',
  'desconto',
  'acrescimo',
  'confianca',
  'avisos',
  'arquivo',
] as const

/** Texto livre vindo do PDF: neutraliza fórmulas de planilha e escapa aspas/separadores. */
export function csvText(value: string | null | undefined): string {
  if (value === null || value === undefined || value === '') return ''
  const safe = FORMULA_PREFIX.test(value) ? `'${value}` : value
  return NEEDS_QUOTES.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe
}

function row(invoice: Invoice): string {
  const cells = [
    String(invoice.id),
    invoice.docType,
    invoice.issuer.document,
    csvText(invoice.issuer.corporateName),
    invoice.branchDocument ?? '',
    csvText(invoice.branchName),
    csvText(invoice.invoiceNumber),
    csvText(invoice.series),
    invoice.accessKey ?? '',
    invoice.issueDate.toISODate() ?? '',
    invoice.competenceDate?.toISODate() ?? '',
    invoice.totalAmount,
    invoice.discount ?? '',
    invoice.surcharge ?? '',
    invoice.confidence,
    csvText((invoice.warnings as string[]).join(' ')),
    csvText(invoice.sourceFilename),
  ]
  return cells.join(',')
}

export default class InvoiceCsvService {
  /** Invoices precisam vir com `issuer` carregado. */
  build(invoices: Invoice[]): string {
    return `${BOM}${[CSV_COLUMNS.join(','), ...invoices.map((invoice) => row(invoice))].join('\r\n')}\r\n`
  }
}
