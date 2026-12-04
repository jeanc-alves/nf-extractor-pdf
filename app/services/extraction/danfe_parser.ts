import type { PageText, TextItem } from '#services/extraction/page_text'
import {
  findAccessKey,
  findDocument,
  isMoney,
  normalizeNumber,
  parseAccessKey,
  parseDate,
  parseMoneyToCents,
} from '#services/extraction/parsing_utils'
import type { ParsedInstallment, ParsedInvoice } from '#services/extraction/types'

const RECEIPT_STRIP = /RECEB(?:EMOS|I\(EMOS\)|I)\s+(?:DE|DO|DA)\s+(.+?),?\s+OS\s+PRODUTOS/i

function receiptName(page: PageText): string | null {
  const match = RECEIPT_STRIP.exec(page.text.replaceAll('\n', ' '))
  return match ? match[1].trim() : null
}

function money(page: PageText, label: TextItem | undefined): number | null {
  return parseMoneyToCents(page.valueBelow(label))
}

function sum(values: (number | null)[]): number | null {
  const present = values.filter((value): value is number => value !== null)
  return present.length > 0 ? present.reduce((a, b) => a + b, 0) : null
}

interface Recipient {
  name: string | null
  document: string | null
  issueDate: string | null
}

const LABEL_WORDS = /^(cnpj|c\.n\.p\.j|data|dt\.|endereco|bairro|cep|municipio|fone|uf|inscr|hora)/

function parseRecipient(page: PageText): Recipient {
  const header = page.find(/^destinatario\/remetente$/)
  const region = { after: header }
  const below = (pattern: RegExp) => page.valueBelow(page.find(pattern, region), LABEL_WORDS)
  return {
    name: below(/^nome\/razao social$/),
    document: findDocument(below(/^c\.?n\.?p\.?j\.?\/c\.?p\.?f\.?$/)),
    issueDate: parseDate(below(/^data (?:da |de )?emiss/)),
  }
}

interface Totals {
  total: number | null
  discount: number | null
  surcharge: number | null
}

function parseTotals(page: PageText): Totals {
  const header = page.find(/^calculo do imposto$|^calculo de imposto$/)
  const region = { after: header }
  const at = (pattern: RegExp) => money(page, page.find(pattern, region))
  return {
    total: at(/^valor total da nota$/),
    discount: at(/^desconto$/),
    surcharge: sum([at(/^valor do frete$/), at(/^valor do seguro$/), at(/^outras desp/)]),
  }
}

function classify(text: string): 'date' | 'money' | 'other' {
  if (/^\d{2}\/\d{2}\/\d{4}$/.test(text)) return 'date'
  return isMoney(text) ? 'money' : 'other'
}

const INSTALLMENT_HEADER = /^faturas?(?:\/duplicatas?)?$/
const INSTALLMENT_END = /^calculo d[eo] imposto$/
const COLUMN_TITLES = /^(numero|vencimento|valor)$/

/** Lê o bloco "Faturas": cada parcela é um grupo número / vencimento / valor. */
function parseInstallments(page: PageText): ParsedInstallment[] {
  const header = page.find(INSTALLMENT_HEADER)
  const end = page.find(INSTALLMENT_END)
  if (!header || !end) return []

  const cells = page.items
    .filter((item) => item.y < header.y - 3.5 && item.y > end.y + 3.5)
    .sort((a, b) => b.y - a.y || a.x - b.x)
    .map((item) => item.text.trim())
    .filter((text) => text.length > 0 && !COLUMN_TITLES.test(text.toLowerCase()))

  const installments: ParsedInstallment[] = []
  let current: Partial<ParsedInstallment> & { due?: string | null } = {}
  const flush = () => {
    if (current.amountCents !== undefined) {
      installments.push({
        number: current.number ?? null,
        dueDate: current.due ?? null,
        amountCents: current.amountCents,
      })
    }
    current = {}
  }

  for (const cell of cells) {
    const kind = classify(cell)
    if (kind === 'money') {
      if (current.amountCents !== undefined) flush()
      current.amountCents = parseMoneyToCents(cell) ?? undefined
    } else if (kind === 'date') {
      if (current.due !== undefined) flush()
      current.due = parseDate(cell)
    } else {
      if (current.number !== undefined) flush()
      current.number = cell
    }
  }
  flush()
  return installments
}

/** DANFE (NF-e): chave de acesso como âncora, grade de rótulos/valores para o restante. */
export function parseDanfe(page: PageText): ParsedInvoice {
  const key = findAccessKey(page.text)
  const fromKey = key ? parseAccessKey(key) : null
  const recipient = parseRecipient(page)
  const totals = parseTotals(page)
  const labeledNumber = normalizeNumber(page.valueRight(page.find(/^n[ºo°]$/)))

  return {
    docType: 'DANFE',
    accessKey: key,
    issuerDocument: fromKey?.issuerDocument ?? findDocument(page.valueBelow(page.find(/^cnpj$/))),
    issuerName: receiptName(page),
    branchDocument: recipient.document,
    branchName: recipient.name,
    invoiceNumber: fromKey?.number ?? labeledNumber,
    series: fromKey?.series ?? null,
    issueDate: recipient.issueDate,
    competenceDate: null,
    totalCents: totals.total,
    discountCents: totals.discount,
    surchargeCents: totals.surcharge,
    installments: parseInstallments(page),
  }
}
