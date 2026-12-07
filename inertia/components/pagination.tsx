import { urlFor } from '~/client'
import { Link } from '@adonisjs/inertia/react'
import { router } from '@inertiajs/react'
import type { PageMetadata } from '~/types'

type QueryValue = string | number | undefined
type Query = Record<string, QueryValue>

export const PAGE_SIZE_OPTIONS = [20, 50, 75, 100, 150]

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
  const query = (page: number): Query => ({ ...qs, perPage, page })
  const sizes = PAGE_SIZE_OPTIONS.includes(perPage)
    ? PAGE_SIZE_OPTIONS
    : [...PAGE_SIZE_OPTIONS, perPage].sort((a, b) => a - b)
  const changeSize = (size: number) =>
    router.get(urlFor(route), { ...qs, perPage: size, page: 1 }, { preserveScroll: true })
  const first = total === 0 ? 0 : (currentPage - 1) * perPage + 1
  const last = Math.min(currentPage * perPage, total)

  return (
    <div className="pager">
      <span>
        {first}–{last} de {total} registros
      </span>
      <label className="pager__size">
        Por página
        <select
          className="field__input"
          value={perPage}
          onChange={(event) => changeSize(Number(event.target.value))}
        >
          {sizes.map((size) => (
            <option key={size} value={size}>
              {size}
            </option>
          ))}
        </select>
      </label>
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
