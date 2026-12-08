import ExtractionFailure from '#models/extraction_failure'
import { UNKNOWN_DOC_TYPE } from '#validators/extraction_failure'

export interface FailureFilters {
  docType?: string
  reason?: string
  createdFrom?: string
  createdTo?: string
}

export interface FailureNeighbours {
  previousId: number | null
  nextId: number | null
  /** Posição (a partir de 0) do arquivo na lista filtrada. */
  position: number
}

/** Filtra os arquivos não extraídos por tipo, motivo e data de registro (dias inclusivos). */
export default class ExtractionFailureSearchService {
  search(filters: FailureFilters) {
    const query = ExtractionFailure.query().orderBy('id', 'desc')
    if (filters.docType === UNKNOWN_DOC_TYPE) query.whereNull('docType')
    else if (filters.docType) query.where('docType', filters.docType)
    if (filters.reason) query.where('reason', filters.reason)
    if (filters.createdFrom) query.whereRaw('created_at >= ?::date', [filters.createdFrom])
    if (filters.createdTo) {
      query.whereRaw(`created_at < (?::date + interval '1 day')`, [filters.createdTo])
    }
    return query
  }

  /** Arquivo anterior e próximo na mesma lista (filtros) em que o arquivo foi aberto. */
  async neighbours(filters: FailureFilters, failureId: number): Promise<FailureNeighbours> {
    const rows = await this.search(filters).select('id').pojo<{ id: number }>()
    const position = rows.findIndex((row) => row.id === failureId)
    if (position === -1) return { previousId: null, nextId: null, position: 0 }
    return {
      previousId: rows[position - 1]?.id ?? null,
      nextId: rows[position + 1]?.id ?? null,
      position,
    }
  }
}
