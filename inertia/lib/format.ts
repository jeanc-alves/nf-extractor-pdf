const CNPJ_LENGTH = 14
const CPF_LENGTH = 11

export function formatMoney(value: string | null | undefined): string {
  if (value === null || value === undefined) return '—'
  return Number(value).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}

/** "2026-09-02" -> "02/09/2026" (sem passar por Date, para não deslocar por fuso). */
export function formatDate(value: string | null | undefined): string {
  if (!value) return '—'
  const [year, month, day] = value.slice(0, 10).split('-')
  return `${day}/${month}/${year}`
}

export function formatDocument(value: string | null | undefined): string {
  if (!value) return '—'
  if (value.length === CNPJ_LENGTH) {
    return value.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, '$1.$2.$3/$4-$5')
  }
  if (value.length === CPF_LENGTH) {
    return value.replace(/^(\d{3})(\d{3})(\d{3})(\d{2})$/, '$1.$2.$3-$4')
  }
  return value
}
