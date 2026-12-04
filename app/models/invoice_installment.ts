import { InvoiceInstallmentSchema } from '#database/schema'
import Invoice from '#models/invoice'
import { belongsTo } from '@adonisjs/lucid/orm'
import type { BelongsTo } from '@adonisjs/lucid/types/relations'

export default class InvoiceInstallment extends InvoiceInstallmentSchema {
  @belongsTo(() => Invoice)
  declare invoice: BelongsTo<typeof Invoice>
}
