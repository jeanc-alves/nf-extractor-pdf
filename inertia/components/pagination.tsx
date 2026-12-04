import { Link } from '@adonisjs/inertia/react'
import type { PageMetadata } from '~/types'

type QueryValue = string | number | undefined
type Query = Record<string, QueryValue>

/** Navegação entre páginas que preserva os filtros atuais. */
export default function Pagination({
  route,
  metadata,
  qs = {},
}: {
  route: 'invoices.index' | 'extraction_failures.index'
  metadata: PageMetadata
  qs?: Query
}) {
  const { currentPage, lastPage, total, perPage } = metadata
  const query = (page: number): Query => ({ ...qs, page })
  const first = total === 0 ? 0 : (currentPage - 1) * perPage + 1
  const last = Math.min(currentPage * perPage, total)

  return (
    <div className="pager">
      <span>
        {first}–{last} de {total} registros
      </span>
      <div className="pager__buttons">
        {currentPage > 1 ? (
          <Link className="btn btn--secondary btn--sm" route={route} qs={query(currentPage - 1)}>
            ← Anterior
          </Link>
        ) : null}
        <span style={{ alignSelf: 'center' }}>
          Página {currentPage} de {lastPage}
        </span>
        {currentPage < lastPage ? (
          <Link className="btn btn--secondary btn--sm" route={route} qs={query(currentPage + 1)}>
            Próxima →
          </Link>
        ) : null}
      </div>
    </div>
  )
}
