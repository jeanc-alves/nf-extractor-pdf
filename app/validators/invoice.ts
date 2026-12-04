import vine from '@vinejs/vine'
import { MAX_PAGE_SIZE } from '#enums/http_status'

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/
const isoDate = () => vine.string().trim().regex(ISO_DATE).optional()

export const INVOICE_SORT_COLUMNS = [
  'issueDate',
  'totalAmount',
  'invoiceNumber',
  'createdAt',
] as const
export type InvoiceSortColumn = (typeof INVOICE_SORT_COLUMNS)[number]

/** Filtros da listagem de notas (query string da API e da página). */
export const invoiceFilterValidator = vine.create({
  page: vine.number().positive().optional(),
  perPage: vine.number().positive().max(MAX_PAGE_SIZE).optional(),
  issuer: vine.string().trim().maxLength(100).optional(),
  branch: vine.string().trim().maxLength(100).optional(),
  number: vine.string().trim().maxLength(20).optional(),
  docType: vine.enum(['DANFE', 'NFCE', 'NFSE']).optional(),
  confidence: vine.enum(['OK', 'ALERTA']).optional(),
  issueFrom: isoDate(),
  issueTo: isoDate(),
  minAmount: vine.number().min(0).optional(),
  maxAmount: vine.number().min(0).optional(),
  sort: vine.enum(INVOICE_SORT_COLUMNS).optional(),
  direction: vine.enum(['asc', 'desc']).optional(),
})

export const issuerSearchValidator = vine.create({
  page: vine.number().positive().optional(),
  perPage: vine.number().positive().max(MAX_PAGE_SIZE).optional(),
  q: vine.string().trim().maxLength(100).optional(),
})
