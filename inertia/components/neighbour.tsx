import { Link } from '@adonisjs/inertia/react'
import type { ReactNode } from 'react'

/** Botão de item vizinho; sem destino (ponta da lista) fica desabilitado. */
export default function Neighbour({
  url,
  label,
  hint,
  children,
}: {
  url: string | null
  label: string
  hint: string
  children: ReactNode
}) {
  if (url === null) {
    return (
      <span className="btn btn--secondary btn--sm" aria-disabled="true" aria-label={label}>
        {children}
      </span>
    )
  }
  return (
    <Link href={url} className="btn btn--secondary btn--sm" aria-label={label} title={hint}>
      {children}
    </Link>
  )
}
