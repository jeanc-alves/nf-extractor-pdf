import Page from '~/components/page'
import AppLayout from '~/layouts/app'
import Badge from '~/components/badge'
import Pagination from '~/components/pagination'
import { Link } from '@adonisjs/inertia/react'
import { FAILURE_LABELS } from '~/lib/labels'
import type { Data } from '@generated/data'
import type { InertiaProps, Paginated } from '~/types'

export default function FailuresIndex({
  failures,
}: InertiaProps<{ failures: Paginated<Data.ExtractionFailure> }>) {
  return (
    <Page
      title="Arquivos não extraídos"
      description="Arquivos que o leitor não conseguiu interpretar por completo. O arquivo e o que foi lido ficam guardados; ao reenviar, se a nota passar a ser lida, ela é criada."
    >
      <section className="card">
        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th>Arquivo</th>
                <th>Motivo</th>
                <th>Tipo</th>
                <th>Campos ausentes</th>
                <th>Quando</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {failures.data.length === 0 && (
                <tr>
                  <td colSpan={6} className="cell-empty">
                    Nenhuma falha registrada.
                  </td>
                </tr>
              )}
              {failures.data.map((failure) => (
                <tr key={failure.id}>
                  <td className="cell-main">{failure.filename}</td>
                  <td>
                    <Badge tone="danger">{FAILURE_LABELS[failure.reason] ?? failure.reason}</Badge>
                  </td>
                  <td>{failure.docType ?? '—'}</td>
                  <td>{failure.missing?.join(', ') || '—'}</td>
                  <td>
                    {failure.createdAt ? new Date(failure.createdAt).toLocaleString('pt-BR') : '—'}
                  </td>
                  <td>
                    <Link
                      route="extraction_failures.show"
                      routeParams={{ id: failure.id }}
                      className="btn btn--secondary btn--sm"
                    >
                      Detalhes
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Pagination route="extraction_failures.index" metadata={failures.metadata} />
      </section>
    </Page>
  )
}

FailuresIndex.layout = [AppLayout]
