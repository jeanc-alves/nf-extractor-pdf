import Page from '~/components/page'
import AppLayout from '~/layouts/app'
import { DOC_TYPE_LABELS, FAILURE_LABELS, FIELD_LABELS } from '~/lib/labels'
import type { InertiaProps } from '~/types'

type Report = {
  invoices: number
  byDocType: Record<string, number>
  byConfidence: Record<string, number>
  fields: { field: string; filled: number; percent: number }[]
  failuresByReason: Record<string, number>
}

function sum(counts: Record<string, number>): number {
  return Object.values(counts).reduce((total, value) => total + value, 0)
}

function Counts({
  title,
  counts,
  labels = {},
}: {
  title: string
  counts: Record<string, number>
  labels?: Record<string, string>
}) {
  const entries = Object.entries(counts)
  return (
    <section className="card">
      <h2 className="card__title">{title}</h2>
      {entries.length === 0 ? (
        <p className="stat__hint">Sem registros.</p>
      ) : (
        entries.map(([key, total]) => (
          <div key={key} className="count-row">
            <span>{labels[key] ?? key}</span>
            <strong>{total}</strong>
          </div>
        ))
      )}
    </section>
  )
}

export default function Coverage({ report }: InertiaProps<{ report: Report }>) {
  const failures = sum(report.failuresByReason)
  const alerts = report.byConfidence.ALERTA ?? 0
  return (
    <Page
      title="Cobertura da extração"
      description="Quanto de cada campo foi preenchido nas notas já cadastradas."
    >
      <div className="stats">
        <div className="stat stat--accent">
          <div className="stat__label">Notas cadastradas</div>
          <div className="stat__value">{report.invoices}</div>
        </div>
        <div className="stat stat--ok">
          <div className="stat__label">Confiança OK</div>
          <div className="stat__value">{report.byConfidence.OK ?? 0}</div>
        </div>
        <div className="stat stat--warn">
          <div className="stat__label">Com alerta</div>
          <div className="stat__value">{alerts}</div>
        </div>
        <div className="stat stat--danger">
          <div className="stat__label">Arquivos não extraídos</div>
          <div className="stat__value">{failures}</div>
        </div>
      </div>

      <section className="card">
        <h2 className="card__title">Preenchimento por campo</h2>
        {report.fields.map((entry) => (
          <div key={entry.field} className="coverage-row">
            <span>{FIELD_LABELS[entry.field] ?? entry.field}</span>
            <div className="bar" role="presentation">
              <span style={{ width: `${entry.percent}%` }} />
            </div>
            <span className="coverage-row__value">
              {entry.filled} · {entry.percent.toLocaleString('pt-BR')}%
            </span>
          </div>
        ))}
        <p className="stat__hint" style={{ marginTop: 10 }}>
          Competência existe só na NFS-e e acréscimo é sempre vazio na DANFE, por decisão do
          projeto.
        </p>
      </section>

      <div className="grid-2">
        <Counts title="Por tipo de documento" counts={report.byDocType} labels={DOC_TYPE_LABELS} />
        <Counts
          title="Falhas por motivo"
          counts={report.failuresByReason}
          labels={FAILURE_LABELS}
        />
      </div>
    </Page>
  )
}

Coverage.layout = [AppLayout]
