import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  protected tableName = 'issuers'

  async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.increments('id').notNullable()
      table.string('document', 14).notNullable().unique()
      table.string('document_type', 4).notNullable()
      table.string('corporate_name', 255).notNullable()

      table.timestamp('created_at').notNullable()
      table.timestamp('updated_at').nullable()
    })
    this.schema.raw(
      `ALTER TABLE ${this.tableName} ADD CONSTRAINT issuers_document_type_check CHECK (document_type IN ('CNPJ', 'CPF'))`
    )
  }

  async down() {
    this.schema.dropTable(this.tableName)
  }
}
