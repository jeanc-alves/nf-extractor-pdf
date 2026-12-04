import type { ReactNode } from 'react'
import type { BadgeTone } from '~/lib/labels'

/** Selo de status; `type` é o selo neutro de categoria (sem ponto). */
export default function Badge({
  tone = 'neutral',
  type = false,
  children,
}: {
  tone?: BadgeTone
  type?: boolean
  children: ReactNode
}) {
  const className = type ? 'badge badge--type' : `badge badge--${tone}`
  return <span className={className}>{children}</span>
}
