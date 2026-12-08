export type ListQuery = Record<string, string | number | undefined>

export function queryString(query: ListQuery): string {
  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined) params.set(key, String(value))
  }
  return params.size > 0 ? `?${params.toString()}` : ''
}

/** Item anterior e próximo na mesma lista (filtros) em que o item foi aberto. */
export type Neighbours = { previousId: number | null; nextId: number | null }
