import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  protected tableName = 'invoices'

  async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.increments('id').notNullable()
      table
        .integer('issuer_id')
        .unsigned()
        .notNullable()
        .references('id')
        .inTable('issuers')
        .onDelete('RESTRICT')
      table.string('doc_type', 8).notNullable()
      table.string('access_key', 50).nullable().unique()
      table.string('branch_document', 14).nullable().index()
      table.string('branch_name', 255).nullable()
      table.string('invoice_number', 20).notNullable()
      table.string('series', 10).nullable()
      table.date('issue_date').notNullable().index()
      table.date('competence_date').nullable()
      table.decimal('total_amount', 14, 2).notNullable()
      table.decimal('discount', 14, 2).nullable()
      table.decimal('surcharge', 14, 2).nullable()
      table.string('confidence', 8).notNullable()
      table.jsonb('warnings').notNullable().defaultTo('[]')
      table.string('source_filename', 255).notNullable()
      table.string('file_sha256', 64).notNullable().index()
      table
        .integer('uploaded_by')
        .unsigned()
        .notNullable()
        .references('id')
        .inTable('users')
        .onDelete('RESTRICT')

      table.timestamp('created_at').notNullable()
      table.timestamp('updated_at').nullable()
    })
    this.schema.raw(
      `CREATE UNIQUE INDEX invoices_issuer_number_unique ON ${this.tableName} (issuer_id, doc_type, invoice_number, COALESCE(series, ''))`
    )
    this.schema.raw(
      `ALTER TABLE ${this.tableName} ADD CONSTRAINT invoices_doc_type_check CHECK (doc_type IN ('DANFE', 'NFCE', 'NFSE'))`
    )
    this.schema.raw(
      `ALTER TABLE ${this.tableName} ADD CONSTRAINT invoices_confidence_check CHECK (confidence IN ('OK', 'ALERTA'))`
    )
  }

  async down() {
    this.schema.dropTable(this.tableName)
  }
}
