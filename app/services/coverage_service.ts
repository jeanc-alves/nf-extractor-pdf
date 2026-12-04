import db from '@adonisjs/lucid/services/db'

const FIELDS: Record<string, string> = {
  issuerName: 'issuers.corporate_name',
  branchDocument: 'invoices.branch_document',
  branchName: 'invoices.branch_name',
  series: 'invoices.series',
  accessKey: 'invoices.access_key',
  competenceDate: 'invoices.competence_date',
  discount: 'invoices.discount',
  surcharge: 'invoices.surcharge',
}

export interface CoverageReport {
  invoices: number
  byDocType: Record<string, number>
  byConfidence: Record<string, number>
  fields: { field: string; filled: number; percent: number }[]
  failuresByReason: Record<string, number>
}

function toRecord(rows: { key: string; total: string | number }[]): Record<string, number> {
  return Object.fromEntries(rows.map((entry) => [entry.key, Number(entry.total)]))
}

export default class CoverageService {
  /** Preenchimento de cada campo sobre as notas gravadas; colunas vêm de lista fixa, nunca da requisição. */
  async report(): Promise<CoverageReport> {
    const selects = Object.entries(FIELDS).map(([name, column]) => `COUNT(${column}) AS "${name}"`)
    const totals = await db.rawQuery(
      `SELECT COUNT(*) AS total, ${selects.join(', ')} FROM invoices JOIN issuers ON issuers.id = invoices.issuer_id`
    )
    const row = totals.rows[0] as Record<string, string>
    const total = Number(row.total)

    const [docTypes, confidences, failures] = await Promise.all([
      db.rawQuery('SELECT doc_type AS key, COUNT(*) AS total FROM invoices GROUP BY doc_type'),
      db.rawQuery('SELECT confidence AS key, COUNT(*) AS total FROM invoices GROUP BY confidence'),
      db.rawQuery(
        'SELECT reason AS key, COUNT(*) AS total FROM extraction_failures GROUP BY reason'
      ),
    ])

    return {
      invoices: total,
      byDocType: toRecord(docTypes.rows),
      byConfidence: toRecord(confidences.rows),
      fields: Object.keys(FIELDS).map((field) => {
        const filled = Number(row[field])
        return {
          field,
          filled,
          percent: total === 0 ? 0 : Math.round((filled / total) * 1000) / 10,
        }
      }),
      failuresByReason: toRecord(failures.rows),
    }
  }
}
