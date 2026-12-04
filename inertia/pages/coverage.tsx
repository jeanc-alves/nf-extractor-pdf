import Page from '~/components/page'
import Section from '~/components/section'
import AppLayout from '~/layouts/app'
import type { InertiaProps } from '~/types'

type Report = {
  invoices: number
  byDocType: Record<string, number>
  byConfidence: Record<string, number>
  fields: { field: string; filled: number; percent: number }[]
  failuresByReason: Record<string, number>
}

const FIELD_LABELS: Record<string, string> = {
  issuerName: 'Razão social do emitente',
  branchDocument: 'CNPJ da filial',
  branchName: 'Nome da filial',
  series: 'Série',
  accessKey: 'Chave de acesso',
  competenceDate: 'Competência',
  discount: 'Desconto',
  surcharge: 'Acréscimo',
}

function Counts({ title, counts }: { title: string; counts: Record<string, number> }) {
  const entries = Object.entries(counts)
  return (
    <Section title={title}>
      {entries.length === 0 ? (
        <p>Sem registros.</p>
      ) : (
        <table className="data-table">
          <tbody>
            {entries.map(([key, total]) => (
              <tr key={key}>
                <th scope="row">{key}</th>
                <td>{total}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </Section>
  )
}

export default function Coverage({ report }: InertiaProps<{ report: Report }>) {
  return (
    <Page
      title="Cobertura da extração"
      description={`${report.invoices} notas gravadas. Percentual de preenchimento de cada campo.`}
    >
      <Section title="Campos">
        <table className="data-table">
          <thead>
            <tr>
              <th>Campo</th>
              <th>Preenchidos</th>
              <th>%</th>
            </tr>
          </thead>
          <tbody>
            {report.fields.map((entry) => (
              <tr key={entry.field}>
                <td>{FIELD_LABELS[entry.field] ?? entry.field}</td>
                <td>{entry.filled}</td>
                <td>{entry.percent.toLocaleString('pt-BR')}%</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Section>
      <Counts title="Por tipo de documento" counts={report.byDocType} />
      <Counts title="Por confiança" counts={report.byConfidence} />
      <Counts title="Falhas por motivo" counts={report.failuresByReason} />
    </Page>
  )
}

Coverage.layout = [AppLayout]
