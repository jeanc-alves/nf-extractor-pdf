import { InvoiceSchema } from '#database/schema'
import InvoiceInstallment from '#models/invoice_installment'
import Issuer from '#models/issuer'
import { belongsTo, hasMany } from '@adonisjs/lucid/orm'
import type { BelongsTo, HasMany } from '@adonisjs/lucid/types/relations'

export default class Invoice extends InvoiceSchema {
  @belongsTo(() => Issuer)
  declare issuer: BelongsTo<typeof Issuer>

  @hasMany(() => InvoiceInstallment)
  declare installments: HasMany<typeof InvoiceInstallment>
}
