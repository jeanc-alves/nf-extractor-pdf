import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  protected tableName = 'extraction_failures'

  async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.increments('id').notNullable()
      table.string('filename', 255).notNullable()
      table.string('file_sha256', 64).notNullable().index()
      table.string('reason', 40).notNullable()
      table.string('doc_type', 8).nullable()
      table.jsonb('missing').nullable()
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
      `CREATE UNIQUE INDEX extraction_failures_file_reason_unique ON ${this.tableName} (file_sha256, reason)`
    )
  }

  async down() {
    this.schema.dropTable(this.tableName)
  }
}
