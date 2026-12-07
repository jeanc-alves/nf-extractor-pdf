import type { PageText, TextItem } from '#services/extraction/page_text'
import {
  findDocument,
  normalizeNumber,
  parseDate,
  parseMoneyToCents,
} from '#services/extraction/parsing_utils'
import type { ParsedInvoice } from '#services/extraction/types'

const ACCESS_KEY_50 = /\b\d{50}\b/

interface Party {
  document: string | null
  name: string | null
}

function parseParty(page: PageText, header: TextItem | undefined): Party {
  const region = { from: header }
  return {
    document: findDocument(page.valueBelow(page.find(/^cnpj\/cpf\/nif$/, region))),
    name: page.valueBelow(page.find(/^nome\/nome empresarial$/, region)),
  }
}

function money(page: PageText, pattern: RegExp, from?: TextItem): number | null {
  return parseMoneyToCents(page.valueBelow(page.find(pattern, { from })))
}

/**
 * Valor líquido. Numa coluna estreita o rótulo "Valor Líquido da NFS-e" quebra em duas linhas
 * ("Valor … da NFS-e" e, abaixo, "Líquido"); então o valor fica logo abaixo de "Líquido".
 */
function netTotal(page: PageText, totalsHeader: TextItem | undefined): number | null {
  const whole = money(page, /^valor liquido da nfs-?e$/)
  return whole ?? money(page, /^liquido$/, totalsHeader)
}

/** NFS-e padrão nacional (DANFSe): grade de rótulos/valores; prestador é o emitente, tomador a filial. */
export function parseNfse(page: PageText): ParsedInvoice {
  const issuer = parseParty(page, page.find(/^prestador(?:\/fornecedor)?$/))
  const branch = parseParty(page, page.find(/^tomador(?:\/adquirente| do servico)?$/))
  const totalsHeader = page.find(/^valor total da nfs-?e$/)

  return {
    docType: 'NFSE',
    accessKey: ACCESS_KEY_50.exec(page.text)?.[0] ?? null,
    issuerDocument: issuer.document,
    issuerName: issuer.name,
    branchDocument: branch.document,
    branchName: branch.name,
    invoiceNumber: normalizeNumber(page.valueBelow(page.find(/^numero da nfs-?e$/))),
    series: null,
    issueDate: parseDate(page.valueBelow(page.find(/^data e hora da emissao da nfs-?e$/))),
    competenceDate: parseDate(page.valueBelow(page.find(/^competencia da nfs-?e$/))),
    totalCents: netTotal(page, totalsHeader),
    discountCents: money(page, /^desconto incondicionado$/, totalsHeader),
    surchargeCents: null,
    installments: [],
  }
}
