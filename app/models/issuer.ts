import { IssuerSchema } from '#database/schema'
import Invoice from '#models/invoice'
import { hasMany } from '@adonisjs/lucid/orm'
import type { HasMany } from '@adonisjs/lucid/types/relations'

export default class Issuer extends IssuerSchema {
  @hasMany(() => Invoice)
  declare invoices: HasMany<typeof Invoice>
}
