import { ExtractionFailureSchema } from '#database/schema'
import type { ParsedInvoice } from '#services/extraction/types'
import { column } from '@adonisjs/lucid/orm'

export default class ExtractionFailure extends ExtractionFailureSchema {
  /** Ver `Invoice.warnings`: array JS precisa ir como JSON para a coluna jsonb. */
  @column({ prepare: (value: string[] | null) => (value === null ? null : JSON.stringify(value)) })
  declare missing: string[] | null

  /** Dados lidos de uma nota que falhou por campo obrigatório ausente; `null` quando nada foi lido. */
  @column({
    prepare: (value: ParsedInvoice | null) => (value === null ? null : JSON.stringify(value)),
  })
  declare partial: ParsedInvoice | null
}
