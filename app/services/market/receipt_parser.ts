import {
  centsToDecimal,
  digitsOnly,
  isValidDocument,
  parseAccessKey,
  parseDate,
  parseMoneyToCents,
} from '#services/extraction/parsing_utils'
import type {
  MarketReceipt,
  ReceiptCheck,
  ReceiptItem,
  ReceiptPayment,
} from '#services/market/market_receipt'

export const SUM_CHECK_LABEL = 'Soma dos itens = valor total'
const ACCESS_KEY_LENGTH = 44
const ACCESS_KEY_BASE_LENGTH = 43
const MODULE_11 = 11
const FIRST_WEIGHT = 2
const LAST_WEIGHT = 9
const NFCE_MODEL = '65'
const ROUNDING_TOLERANCE_CENTS = 1

/** Linha de cabeçalho do item: sequência e código podem se perder no OCR, então ambos são opcionais. */
const ITEM_HEADER =
  /^\s*[^\w\s]*\s*(?:(\d{3,4})\s+)?(?:(\d{3,14})\s+)?(.+?)(?:\s+(\d+[.,]\d{2}))?\s*$/
/** O "X" entre quantidade e unitário costuma sair como "k", "*" ou sumir; o resto da linha pode ser ruído. */
const ITEM_DETAIL = /^\s*(.*?)\s*[xXkK×*]?\s*(\d+[.,]\d{2})(?:\s+(\S+))?(?:\s.*)?$/
const MAX_DETAIL_PREFIX_LETTERS = 4
const MONEY = String.raw`(\d+[.,]\d{2})`
const ITEM_COUNT = /QTD\.?\s*TOTAL\s*DE\s*ITENS\s+(\d+)/i
const TOTAL = new RegExp(String.raw`VALOR\s+TOTAL\s*R?\$?\s*${MONEY}`, 'i')
const PAYABLE = new RegExp(String.raw`VALOR\s+[AÀ]\s+PAGAR\s*R?\$?\s*${MONEY}`, 'i')
const DISCOUNT = new RegExp(String.raw`DESCONTOS?\s*R?\$?\s*${MONEY}`, 'i')
const PAYMENT_LINE = new RegExp(String.raw`([A-Za-zÀ-ÿ]{3,}(?:\s+[A-Za-zÀ-ÿ]{3,})*)\s+${MONEY}\s*$`)
const NUMBER_LINE =
  /NFC-?e\s*n\.?\s*(\d+)\s+S[eé]rie\s*(\d+)\s+Emiss[aã]o\s+(\d{2}\/\d{2}\/\d{4})\s+(\d{2}:\d{2}:\d{2})/i
const PROTOCOL = /Protocolo\s+de\s+Autoriza\S*:?\s*(\d{15})/i
const ISSUER_DOCUMENT = /CNPJ:?\s*([\d.,/-]{14,20})/i
const ADDRESS_START = /^(rua|r\.|av|avenida|alameda|rodovia|rod\.|praca|praça|travessa|estrada)\b/i
const TIME = /^([01]\d|2[0-3]):[0-5]\d:[0-5]\d$/

export function isValidAccessKey(key: string): boolean {
  if (key.length !== ACCESS_KEY_LENGTH || !/^\d+$/.test(key)) return false
  let weight = FIRST_WEIGHT
  let sum = 0
  for (let index = ACCESS_KEY_BASE_LENGTH - 1; index >= 0; index--) {
    sum += Number(key[index]) * weight
    weight = weight === LAST_WEIGHT ? FIRST_WEIGHT : weight + 1
  }
  const rest = sum % MODULE_11
  const digit = rest < 2 ? 0 : MODULE_11 - rest
  return digit === Number(key[ACCESS_KEY_LENGTH - 1])
}

type ParsedItem = { item: ReceiptItem; units: number; notes: string[] }

function readQuantity(prefix: string): { quantity: number | null; unit: string | null } {
  const found = /(\d+(?:[.,]\d+)?)/.exec(prefix)
  const unitText = prefix.replaceAll(/[\d.,\s]/g, '')
  let unit: string | null = null
  if (/^k/i.test(unitText)) unit = 'kg'
  else if (/u?n$/i.test(unitText)) unit = 'un'
  else if (/^l/i.test(unitText)) unit = 'l'
  return { quantity: found ? Number(found[1].replace(',', '.')) : null, unit }
}

/** Descrição de cupom térmico é em maiúsculas: palavra com minúscula é ruído do OCR. */
function cleanDescription(text: string): string {
  const tokens = text
    .replace(/\s+K[h9]$/i, ' KG')
    .trim()
    .split(/\s+/)
  const upper = tokens.filter((token) => !/[a-zà-ÿ]/.test(token))
  return (upper.length > 0 ? upper : tokens).join(' ')
}

type Resolved = { total: number; quantity: number | null; notes: string[] }

function resolveTotal(
  sequence: string,
  unitCents: number,
  quantity: number | null,
  readTotal: number | null,
  unit: string | null
): Resolved | null {
  if (quantity !== null) {
    const computed = Math.round(quantity * unitCents)
    if (readTotal !== null && Math.abs(readTotal - computed) <= ROUNDING_TOLERANCE_CENTS) {
      return { total: readTotal, quantity, notes: [] }
    }
    const note = `Item ${sequence}: total recalculado como quantidade × unitário (o texto trazia ${readTotal === null ? 'valor ilegível' : centsToDecimal(readTotal)})`
    return { total: computed, quantity, notes: [note] }
  }
  if (readTotal === null) {
    if (unit !== 'un') return null
    const note = `Item ${sequence}: quantidade e total ilegíveis, assumida 1 un (a soma dos itens confirma ou não)`
    return { total: unitCents, quantity: 1, notes: [note] }
  }
  const derivable = unit === 'un' && readTotal % unitCents === 0
  const derived = derivable ? readTotal / unitCents : null
  const notes =
    derived === null ? [] : [`Item ${sequence}: quantidade derivada de total ÷ unitário`]
  return { total: readTotal, quantity: derived, notes }
}

function buildItem(header: RegExpExecArray, detail: RegExpExecArray): ParsedItem | null {
  const [, sequence = '', code = '', description, headerTotal] = header
  const unitCents = parseMoneyToCents(detail[2])
  if (unitCents === null || unitCents === 0) return null
  const { quantity, unit } = readQuantity(detail[1])
  const readTotal = parseMoneyToCents(detail[3]) ?? parseMoneyToCents(headerTotal)
  if (!/[A-Za-zÀ-ÿ]{2}/.test(description)) return null
  const resolved = resolveTotal(sequence || description, unitCents, quantity, readTotal, unit)
  if (!resolved) return null
  const item: ReceiptItem = {
    sequence,
    code,
    description: cleanDescription(description),
    quantity: resolved.quantity === null ? null : String(resolved.quantity),
    unit,
    unitPrice: centsToDecimal(unitCents),
    total: centsToDecimal(resolved.total),
  }
  const units = unit === 'un' ? (resolved.quantity ?? 1) : 1
  return { item, units, notes: resolved.notes }
}

function detailOf(line: string): RegExpExecArray | null {
  const found = ITEM_DETAIL.exec(line)
  if (!found) return null
  const letters = found[1].replaceAll(/[^A-Za-zÀ-ÿ]/g, '')
  return letters.length <= MAX_DETAIL_PREFIX_LETTERS ? found : null
}

function isDuplicate(parsed: ParsedItem[], candidate: ParsedItem): boolean {
  const { item } = candidate
  return parsed.some(({ item: other }) => {
    if (item.sequence !== '' && item.sequence === other.sequence) return true
    const unknownSequence = item.sequence === '' || other.sequence === ''
    return (
      unknownSequence &&
      item.unitPrice === other.unitPrice &&
      item.total === other.total &&
      item.quantity === other.quantity
    )
  })
}

function numbered(parsed: ParsedItem[]): ParsedItem[] {
  return parsed.map((entry, index) => {
    if (entry.item.sequence !== '') return entry
    const sequence = String(index + 1).padStart(4, '0')
    return { ...entry, item: { ...entry.item, sequence } }
  })
}

/** Cada item é uma linha de detalhe (qtd × unitário) precedida pela linha de descrição. */
function parseItems(lines: string[]): { parsed: ParsedItem[]; skipped: string[] } {
  const parsed: ParsedItem[] = []
  const skipped: string[] = []
  for (let index = 1; index < lines.length; index++) {
    const detail = detailOf(lines[index])
    if (!detail || detailOf(lines[index - 1])) continue
    const header = ITEM_HEADER.exec(lines[index - 1])
    const built = header ? buildItem(header, detail) : null
    if (!built) {
      skipped.push(lines[index - 1].slice(0, 24))
    } else if (!isDuplicate(parsed, built)) {
      parsed.push(built)
    }
  }
  return { parsed: numbered(parsed), skipped }
}

function matchCents(text: string, pattern: RegExp): number | null {
  const found = pattern.exec(text)
  return found ? parseMoneyToCents(found[1]) : null
}

function parsePayments(lines: string[]): ReceiptPayment[] {
  const start = lines.findIndex((line) => /FORMA\s+DE\s+PAGAMENTO/i.test(line))
  if (start < 0) return []
  const payments: ReceiptPayment[] = []
  for (const line of lines.slice(start + 1, start + 4)) {
    const found = PAYMENT_LINE.exec(line)
    const cents = found ? parseMoneyToCents(found[2]) : null
    const payment =
      found && cents !== null ? { method: found[1], amount: centsToDecimal(cents) } : null
    const repeated = payments.some(
      (entry) => entry.method === payment?.method && entry.amount === payment.amount
    )
    if (payment && !repeated) payments.push(payment)
  }
  return payments
}

function parseIssuer(lines: string[]): { name: string | null; address: string | null } {
  const documentLine = lines.findIndex((line) => ISSUER_DOCUMENT.test(line))
  const head = documentLine < 0 ? lines.slice(0, 4) : lines.slice(0, documentLine)
  const nameIndex = head.findIndex(
    (line) => !ADDRESS_START.test(line.trim()) && (line.match(/[A-Za-zÀ-ÿ]{3,}/g) ?? []).length >= 2
  )
  if (nameIndex < 0) return { name: null, address: null }
  const next = head[nameIndex + 1]
  return {
    name: head[nameIndex].trim(),
    address: next && ADDRESS_START.test(next.trim()) ? next.trim() : null,
  }
}

function toDecimal(cents: number | null): string | null {
  return cents === null ? null : centsToDecimal(cents)
}

function sumCents(items: ParsedItem[]): number {
  return items.reduce((sum, { item }) => sum + (parseMoneyToCents(item.total) ?? 0), 0)
}

function check(label: string, ok: boolean, detail: string): ReceiptCheck {
  return { label, ok, detail }
}

type Fields = {
  keyDocument: string | null
  textDocument: string | null
  key: string | null
  number: string | null
  series: string | null
  issuedOn: string | null
  issuedTime: string | null
  total: number | null
  payable: number | null
  discount: number | null
  itemCount: number | null
  payments: ReceiptPayment[]
  items: ParsedItem[]
  skipped: string[]
}

function moneyChecks(fields: Fields): ReceiptCheck[] {
  const checks: ReceiptCheck[] = []
  const sum = sumCents(fields.items)
  if (fields.total !== null) {
    checks.push(
      check(
        'Soma dos itens = valor total',
        sum === fields.total,
        `${centsToDecimal(sum)} contra ${centsToDecimal(fields.total)}`
      )
    )
  }
  if (fields.total !== null && fields.payable !== null) {
    const expected = fields.total - (fields.discount ?? 0)
    checks.push(
      check(
        'Valor a pagar = total − desconto',
        expected === fields.payable,
        `${centsToDecimal(expected)} contra ${centsToDecimal(fields.payable)}`
      )
    )
  }
  const paid = fields.payments.reduce(
    (acc, payment) => acc + (parseMoneyToCents(payment.amount) ?? 0),
    0
  )
  const due = fields.payable ?? fields.total
  if (fields.payments.length > 0 && due !== null) {
    checks.push(
      check(
        'Pagamentos = valor a pagar',
        paid === due,
        `${centsToDecimal(paid)} contra ${centsToDecimal(due)}`
      )
    )
  }
  if (fields.itemCount !== null) {
    const units = fields.items.reduce((acc, parsed) => acc + parsed.units, 0)
    checks.push(
      check(
        'Quantidade de itens confere',
        units === fields.itemCount,
        `${units} lidos contra ${fields.itemCount} impressos`
      )
    )
  }
  return checks
}

function identityChecks(fields: Fields): ReceiptCheck[] {
  const checks: ReceiptCheck[] = []
  if (fields.key) {
    checks.push(
      check('Dígito verificador da chave de acesso', isValidAccessKey(fields.key), fields.key)
    )
    checks.push(
      check(
        'Modelo 65 (NFC-e) na chave',
        fields.key.slice(20, 22) === NFCE_MODEL,
        `modelo ${fields.key.slice(20, 22)}`
      )
    )
  }
  if (fields.keyDocument) {
    checks.push(
      check('CNPJ do emitente válido', isValidDocument(fields.keyDocument), fields.keyDocument)
    )
  }
  if (fields.keyDocument && fields.textDocument) {
    checks.push(
      check(
        'CNPJ do texto = CNPJ da chave',
        fields.keyDocument === fields.textDocument,
        `texto ${fields.textDocument}`
      )
    )
  }
  if (fields.key && fields.number) {
    const fromKey = parseAccessKey(fields.key)
    checks.push(
      check(
        'Número e série do texto = chave',
        fromKey.number === fields.number && fromKey.series === fields.series,
        `texto ${fields.number}/${fields.series}, chave ${fromKey.number}/${fromKey.series}`
      )
    )
  }
  if (fields.key && fields.issuedOn) {
    const monthInText = fields.issuedOn.slice(2, 4) + fields.issuedOn.slice(5, 7)
    checks.push(
      check(
        'Mês de emissão = chave',
        monthInText === fields.key.slice(2, 6),
        `emissão ${fields.issuedOn}`
      )
    )
  }
  return checks
}

function itemChecks(fields: Fields): ReceiptCheck[] {
  const checks = fields.items.flatMap((parsed) =>
    parsed.notes.map((note) => check(note, false, ''))
  )
  if (fields.skipped.length > 0) {
    checks.push(
      check('Itens sem linha de quantidade legível', false, `itens ${fields.skipped.join(', ')}`)
    )
  }
  return checks
}

function assemble(
  fields: Fields,
  issuer: ReturnType<typeof parseIssuer>,
  protocol: string | null,
  source: 'QR' | 'OCR' | null
): MarketReceipt {
  const checks = [...moneyChecks(fields), ...identityChecks(fields), ...itemChecks(fields)]
  const complete = fields.items.length > 0 && fields.total !== null
  const keyParts = fields.key ? parseAccessKey(fields.key) : null
  return {
    issuerName: issuer.name,
    issuerAddress: issuer.address,
    issuerDocument: fields.keyDocument ?? fields.textDocument,
    accessKey: fields.key,
    accessKeySource: source,
    number: keyParts?.number ?? fields.number,
    series: keyParts?.series ?? fields.series,
    issuedOn: fields.issuedOn,
    issuedTime: fields.issuedTime,
    protocol,
    itemCount: fields.itemCount,
    total: toDecimal(fields.total),
    payable: toDecimal(fields.payable),
    discount: toDecimal(fields.discount),
    payments: fields.payments,
    items: fields.items.map((parsed) => parsed.item),
    checks,
    confidence:
      complete && checks.length > 0 && checks.every((entry) => entry.ok) ? 'OK' : 'ALERTA',
  }
}

/** Interpreta o texto de uma NFC-e térmica; `qrKey` é a chave lida do QR code (mais confiável que o OCR). */
export function parseReceiptText(text: string, qrKey: string | null): MarketReceipt {
  const lines = text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0)
  const numberLine = NUMBER_LINE.exec(text)
  const textKey = qrKey ? null : findKeyInText(text)
  const key = qrKey ?? textKey
  const time = numberLine?.[4] ?? null
  const { parsed, skipped } = parseItems(lines)
  const fields: Fields = {
    keyDocument: key ? key.slice(6, 20) : null,
    textDocument: digitsOnly(ISSUER_DOCUMENT.exec(text)?.[1]),
    key,
    number: numberLine ? String(Number(numberLine[1])) : null,
    series: numberLine ? String(Number(numberLine[2])) : null,
    issuedOn: parseDate(numberLine?.[3]),
    issuedTime: time && TIME.test(time) ? time : null,
    total: matchCents(text, TOTAL),
    payable: matchCents(text, PAYABLE),
    discount: matchCents(text, DISCOUNT),
    itemCount: itemCountOf(text),
    payments: parsePayments(lines),
    items: parsed,
    skipped,
  }
  const source = keySource(qrKey, textKey)
  return assemble(fields, parseIssuer(lines), PROTOCOL.exec(text)?.[1] ?? null, source)
}

function findKeyInText(text: string): string | null {
  const found = /(?:\d{4}\s?){10}\d{4}/.exec(text)
  const digits = digitsOnly(found?.[0])
  return digits?.length === ACCESS_KEY_LENGTH ? digits : null
}

function keySource(qrKey: string | null, textKey: string | null): 'QR' | 'OCR' | null {
  if (qrKey) return 'QR'
  return textKey ? 'OCR' : null
}

function itemCountOf(text: string): number | null {
  const found = ITEM_COUNT.exec(text)
  return found ? Number(found[1]) : null
}
