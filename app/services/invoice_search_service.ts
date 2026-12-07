import Invoice from '#models/invoice'
import { digitsOnly } from '#services/extraction/parsing_utils'
import type { InvoiceSortColumn } from '#validators/invoice'
import type { ModelQueryBuilderContract } from '@adonisjs/lucid/types/model'

export interface InvoiceFilters {
  issuer?: string
  branch?: string
  number?: string
  docType?: 'DANFE' | 'NFCE' | 'NFSE'
  confidence?: 'OK' | 'ALERTA'
  issueFrom?: string
  issueTo?: string
  minAmount?: number
  maxAmount?: number
  sort?: InvoiceSortColumn
  direction?: 'asc' | 'desc'
}

export interface InvoiceNeighbours {
  previousId: number | null
  nextId: number | null
  /** Posição (a partir de 0) da nota na lista filtrada. */
  position: number
}

type InvoiceQuery = ModelQueryBuilderContract<typeof Invoice, Invoice>

/** Escapa curingas do LIKE para o texto digitado ser tratado como literal. */
export function escapeLike(text: string): string {
  return text.replaceAll(/[\\%_]/g, String.raw`\$&`)
}

function applyText(query: InvoiceQuery, filters: InvoiceFilters) {
  if (filters.issuer) {
    const text = escapeLike(filters.issuer)
    const digits = digitsOnly(filters.issuer)
    query.whereHas('issuer', (issuer) => {
      issuer.whereILike('corporateName', `%${text}%`)
      if (digits) issuer.orWhereLike('document', `%${digits}%`)
    })
  }
  if (filters.branch) {
    const text = escapeLike(filters.branch)
    const digits = digitsOnly(filters.branch)
    query.where((group) => {
      group.whereILike('branchName', `%${text}%`)
      if (digits) group.orWhereLike('branchDocument', `%${digits}%`)
    })
  }
  if (filters.number) query.where('invoiceNumber', filters.number)
}

function applyRanges(query: InvoiceQuery, filters: InvoiceFilters) {
  if (filters.docType) query.where('docType', filters.docType)
  if (filters.confidence) query.where('confidence', filters.confidence)
  if (filters.issueFrom) query.where('issueDate', '>=', filters.issueFrom)
  if (filters.issueTo) query.where('issueDate', '<=', filters.issueTo)
  if (filters.minAmount !== undefined) query.where('totalAmount', '>=', filters.minAmount)
  if (filters.maxAmount !== undefined) query.where('totalAmount', '<=', filters.maxAmount)
}

export default class InvoiceSearchService {
  /** Consulta de notas com filtros, emitente carregado e ordenação segura (lista fechada de colunas). */
  search(filters: InvoiceFilters, scope: { issuerId?: number } = {}): InvoiceQuery {
    return this.filtered(filters, scope).preload('issuer')
  }

  /** Nota anterior e próxima na mesma lista (filtros e ordenação) em que a nota foi aberta. */
  async neighbours(filters: InvoiceFilters, invoiceId: number): Promise<InvoiceNeighbours> {
    const rows = await this.filtered(filters, {}).select('id').pojo<{ id: number }>()
    const position = rows.findIndex((row) => row.id === invoiceId)
    if (position === -1) return { previousId: null, nextId: null, position: 0 }
    return {
      previousId: rows[position - 1]?.id ?? null,
      nextId: rows[position + 1]?.id ?? null,
      position,
    }
  }

  private filtered(filters: InvoiceFilters, scope: { issuerId?: number }): InvoiceQuery {
    const query = Invoice.query()
    if (scope.issuerId !== undefined) query.where('issuerId', scope.issuerId)
    applyText(query, filters)
    applyRanges(query, filters)
    return query
      .orderBy(filters.sort ?? 'issueDate', filters.direction ?? 'desc')
      .orderBy('id', 'desc')
  }
}
