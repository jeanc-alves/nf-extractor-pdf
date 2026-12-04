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
    const totals = db
      .from('invoices')
      .join('issuers', 'issuers.id', 'invoices.issuer_id')
      .count('* as total')
    for (const [name, column] of Object.entries(FIELDS)) {
      totals.count({ [name]: column })
    }
    const [row] = (await totals) as Record<string, string>[]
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
