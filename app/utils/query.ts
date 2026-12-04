/** Formulários GET enviam campos vazios (`number=`); para a validação, vazio é "não informado". */
export function withoutEmpty(query: Record<string, unknown>): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries(query).filter(
      ([, value]) => value !== '' && value !== null && value !== undefined
    )
  )
}

/** Remove a paginação dos parâmetros validados, deixando só os filtros. */
export function withoutPaging<T extends { page?: unknown; perPage?: unknown }>(
  input: T
): Omit<T, 'page' | 'perPage'> {
  const rest = { ...input }
  delete rest.page
  delete rest.perPage
  return rest
}
