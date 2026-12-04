import { ExtractionFailureSchema } from '#database/schema'
import { column } from '@adonisjs/lucid/orm'

export default class ExtractionFailure extends ExtractionFailureSchema {
  /** Ver `Invoice.warnings`: array JS precisa ir como JSON para a coluna jsonb. */
  @column({ prepare: (value: string[] | null) => (value === null ? null : JSON.stringify(value)) })
  declare missing: string[] | null
}
