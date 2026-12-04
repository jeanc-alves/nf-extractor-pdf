import { InvoiceSchema } from '#database/schema'
import InvoiceInstallment from '#models/invoice_installment'
import Issuer from '#models/issuer'
import { belongsTo, column, hasMany } from '@adonisjs/lucid/orm'
import type { BelongsTo, HasMany } from '@adonisjs/lucid/types/relations'

export default class Invoice extends InvoiceSchema {
  /** O driver pg grava array JS como array do Postgres; em jsonb isso vira `{}`. Serializamos como JSON. */
  @column({ prepare: (value: string[]) => JSON.stringify(value) })
  declare warnings: string[]

  @belongsTo(() => Issuer)
  declare issuer: BelongsTo<typeof Issuer>

  @hasMany(() => InvoiceInstallment)
  declare installments: HasMany<typeof InvoiceInstallment>
}
