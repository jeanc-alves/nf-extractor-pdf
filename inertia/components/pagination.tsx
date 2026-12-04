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
  const { currentPage, lastPage, total } = metadata
  const query = (page: number): Query => ({ ...qs, page })

  return (
    <div className="row-actions" style={{ marginTop: 16 }}>
      {currentPage > 1 && (
        <Link className="btn btn--ghost btn--sm" route={route} qs={query(currentPage - 1)}>
          Anterior
        </Link>
      )}
      <span className="mono" style={{ fontSize: 12.5 }}>
        Página {currentPage} de {lastPage} · {total} registros
      </span>
      {currentPage < lastPage && (
        <Link className="btn btn--ghost btn--sm" route={route} qs={query(currentPage + 1)}>
          Próxima
        </Link>
      )}
    </div>
  )
}
