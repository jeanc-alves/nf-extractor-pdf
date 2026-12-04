import Page from '~/components/page'
import Section from '~/components/section'
import AppLayout from '~/layouts/app'
import Pagination from '~/components/pagination'
import type { Data } from '@generated/data'
import type { InertiaProps, Paginated } from '~/types'

export default function FailuresIndex({
  failures,
}: InertiaProps<{ failures: Paginated<Data.ExtractionFailure> }>) {
  return (
    <Page title="Arquivos não extraídos" description="PDFs que o leitor não conseguiu interpretar.">
      <Section>
        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th>Arquivo</th>
                <th>Motivo</th>
                <th>Tipo</th>
                <th>Campos ausentes</th>
                <th>Quando</th>
              </tr>
            </thead>
            <tbody>
              {failures.data.length === 0 && (
                <tr>
                  <td colSpan={5}>Nenhuma falha registrada.</td>
                </tr>
              )}
              {failures.data.map((failure) => (
                <tr key={failure.id}>
                  <td>{failure.filename}</td>
                  <td>
                    <span className="tag">{failure.reason}</span>
                  </td>
                  <td>{failure.docType ?? '—'}</td>
                  <td>{failure.missing?.join(', ') || '—'}</td>
                  <td>
                    {failure.createdAt ? new Date(failure.createdAt).toLocaleString('pt-BR') : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Pagination route="extraction_failures.index" metadata={failures.metadata} />
      </Section>
    </Page>
  )
}

FailuresIndex.layout = [AppLayout]
