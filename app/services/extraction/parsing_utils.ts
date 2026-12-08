const MONEY_PATTERN = /^(?:R\$\s*)?-?\d{1,3}(?:\.\d{3})*,\d{2}$|^(?:R\$\s*)?-?\d+,\d{2}$/
const DOT_DECIMAL_MONEY = /^\d+\.\d{2}$/
const DATE_PATTERN = /(\d{2})[/-](\d{2})[/-](\d{4})/
/** O ponto pode vir como vírgula no OCR; o dígito verificador é conferido depois (ALERTA se inválido). */
const CNPJ_FORMAT = /\d{2}[.,]\d{3}[.,]\d{3}\/\d{4}-\d{2}/
const CPF_FORMAT = /\d{3}\.\d{3}\.\d{3}-\d{2}/

export function normalize(text: string): string {
  return text
    .normalize('NFD')
    .replaceAll(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replaceAll(/\s*\/\s*/g, '/')
    .replaceAll(/\s+/g, ' ')
    .replace(/\s*:$/, '')
    .trim()
}

export function isMoney(text: string): boolean {
  const value = text.trim()
  return MONEY_PATTERN.test(value) || DOT_DECIMAL_MONEY.test(value)
}

/** "R$ 1.234,56" -> 123456. Retorna null para "-", vazio ou texto que não é valor. */
export function parseMoneyToCents(text: string | null | undefined): number | null {
  if (!text) return null
  const trimmed = text.trim()
  if (!isMoney(trimmed)) return null
  const value = DOT_DECIMAL_MONEY.test(trimmed) ? trimmed.replace('.', ',') : trimmed
  const cleaned = value.replace('R$', '').replaceAll('.', '').replace(',', '').replaceAll(/\s/g, '')
  return Number.parseInt(cleaned, 10)
}

/** "28/09/2026 10:07:01" -> "2026-09-28". Data inexistente (31/02) retorna null. */
export function parseDate(text: string | null | undefined): string | null {
  const match = text ? DATE_PATTERN.exec(text) : null
  if (!match) return null
  const [, day, month, year] = match
  const date = new Date(Date.UTC(Number(year), Number(month) - 1, Number(day)))
  const valid =
    date.getUTCFullYear() === Number(year) &&
    date.getUTCMonth() === Number(month) - 1 &&
    date.getUTCDate() === Number(day)
  return valid ? `${year}-${month}-${day}` : null
}

export function digitsOnly(text: string | null | undefined): string | null {
  const digits = text?.replaceAll(/\D/g, '') ?? ''
  return digits.length > 0 ? digits : null
}

/** Primeiro CNPJ ou CPF formatado encontrado no texto, só com dígitos. */
export function findDocument(text: string | null | undefined): string | null {
  if (!text) return null
  const found = CNPJ_FORMAT.exec(text) ?? CPF_FORMAT.exec(text)
  return found ? digitsOnly(found[0]) : null
}

function checkDigit(digits: number[], weights: number[]): number {
  const sum = digits.reduce((acc, digit, index) => acc + digit * weights[index], 0)
  const rest = sum % 11
  return rest < 2 ? 0 : 11 - rest
}

const CNPJ_WEIGHTS_1 = [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]
const CNPJ_WEIGHTS_2 = [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]
const CPF_WEIGHTS_1 = [10, 9, 8, 7, 6, 5, 4, 3, 2]
const CPF_WEIGHTS_2 = [11, 10, 9, 8, 7, 6, 5, 4, 3, 2]

function hasValidDigits(digits: number[], w1: number[], w2: number[]): boolean {
  const base = digits.slice(0, w1.length)
  const first = checkDigit(base, w1)
  const second = checkDigit([...base, first], w2)
  return digits[w1.length] === first && digits[w1.length + 1] === second
}

export function isValidDocument(document: string | null): boolean {
  if (!document || /^(\d)\1+$/.test(document)) return false
  const digits = [...document].map(Number)
  if (digits.length === 14) return hasValidDigits(digits, CNPJ_WEIGHTS_1, CNPJ_WEIGHTS_2)
  if (digits.length === 11) return hasValidDigits(digits, CPF_WEIGHTS_1, CPF_WEIGHTS_2)
  return false
}

export interface AccessKeyParts {
  issuerDocument: string
  series: string
  number: string
}

const ACCESS_KEY_44 = /(?:\d{4}\s?){10}\d{4}/
/** Chave impressa com separadores (OCR lê o código formatado, ex.: 41-2609-60.409.738/0001-39-55-...). */
const ACCESS_KEY_FORMATTED = /\d[\d.\-/]{42,62}\d/g
const ACCESS_KEY_LENGTH = 44

/** Chave de acesso de NF-e/NFC-e (44 dígitos): extrai CNPJ do emitente, série e número. */
export function findAccessKey(text: string): string | null {
  const found = ACCESS_KEY_44.exec(text)
  const digits = found ? digitsOnly(found[0]) : null
  if (digits?.length === ACCESS_KEY_LENGTH) return digits
  return findFormattedAccessKey(text)
}

function findFormattedAccessKey(text: string): string | null {
  for (const candidate of text.matchAll(ACCESS_KEY_FORMATTED)) {
    const candidateDigits = digitsOnly(candidate[0])
    if (candidateDigits?.length === ACCESS_KEY_LENGTH) return candidateDigits
  }
  return null
}

const ACCESS_KEY_BODY_LENGTH = 43
const MOD11_FIRST_WEIGHT = 2
const MOD11_LAST_WEIGHT = 9
const MOD11 = 11

/** Dígito verificador (módulo 11) da chave de 44 dígitos: descarta leitura errada de código de barras ou OCR. */
export function isValidAccessKey(key: string | null | undefined): key is string {
  if (!key || !/^\d{44}$/.test(key)) return false
  let sum = 0
  let weight = MOD11_FIRST_WEIGHT
  for (let index = ACCESS_KEY_BODY_LENGTH - 1; index >= 0; index--) {
    sum += Number(key[index]) * weight
    weight = weight === MOD11_LAST_WEIGHT ? MOD11_FIRST_WEIGHT : weight + 1
  }
  const rest = sum % MOD11
  const check = rest < 2 ? 0 : MOD11 - rest
  return check === Number(key[ACCESS_KEY_BODY_LENGTH])
}

export function parseAccessKey(key: string): AccessKeyParts {
  return {
    issuerDocument: key.slice(6, 20),
    series: String(Number(key.slice(22, 25))),
    number: String(Number(key.slice(25, 34))),
  }
}

/** 12345 -> "123.45" (decimal exato para colunas numeric). */
export function centsToDecimal(cents: number): string {
  const sign = cents < 0 ? '-' : ''
  const abs = Math.abs(cents)
  return `${sign}${Math.trunc(abs / 100)}.${String(abs % 100).padStart(2, '0')}`
}

export function normalizeNumber(text: string | null | undefined): string | null {
  const digits = digitsOnly(text)
  return digits ? String(Number(digits)) : null
}
