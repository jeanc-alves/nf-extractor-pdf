import { PageText, type TextItem } from '#services/extraction/page_text'

export type Cell = [text: string, x: number, y: number, width?: number]

const DEFAULT_WIDTH = 40
const FONT_SIZE = 6

export function pageOf(cells: Cell[]): PageText {
  const items: TextItem[] = cells.map(([text, x, y, width]) => ({
    text,
    x,
    y,
    width: width ?? DEFAULT_WIDTH,
    size: FONT_SIZE,
  }))
  return new PageText(items)
}

export const ISSUER_CNPJ = '11222333000181'
export const ISSUER_CNPJ_FORMATTED = '11.222.333/0001-81'
export const BRANCH_CNPJ_FORMATTED = '03.404.018/0015-42'

/** Chave de 44 dígitos com CNPJ do emitente, série 001 e número 123. */
export const ACCESS_KEY = `352609${ISSUER_CNPJ}550010000001231123456780`

export function groupedKey(key: string): string {
  return key.replaceAll(/(\d{4})(?=\d)/g, '$1 ')
}

export function danfeCells(overrides: { key?: string | null; total?: string } = {}): Cell[] {
  const key = overrides.key === undefined ? ACCESS_KEY : overrides.key
  const cells: Cell[] = [
    ['RECEBEMOS DE ACME COMERCIO LTDA OS PRODUTOS CONSTANTES DA NOTA FISCAL', 24, 811, 282],
    ['DANFE', 244, 758],
    ['Documento Auxiliar da Nota Fiscal Eletrônica', 223, 749, 120],
    ['DESTINATÁRIO / REMETENTE', 20, 628, 102],
    ['NOME/RAZÃO SOCIAL', 22, 618, 53],
    ['C.N.P.J / C.P.F.', 382, 618, 36],
    ['DATA DA EMISSÃO', 488, 618, 46],
    ['FILIAL CURITIBA SA', 22, 609, 148],
    [BRANCH_CNPJ_FORMATTED, 382, 609, 72],
    ['02/09/2026', 488, 609],
    ['CÁLCULO DO IMPOSTO', 20, 506, 81],
    ['VALOR DO FRETE', 22, 476, 44],
    ['VALOR DO SEGURO', 113, 476, 49],
    ['DESCONTO', 204, 476, 28],
    ['OUTRAS DESPESAS ACESSÓRIAS', 257, 476, 83],
    ['VALOR DO IPI', 356, 476, 33],
    ['VALOR TOTAL DA NOTA', 467, 476, 58],
    ['10,00', 88, 467, 20],
    ['0,00', 183, 467, 16],
    ['5,00', 236, 467, 16],
    ['2,50', 336, 467, 16],
    ['0,00', 446, 467, 16],
    [overrides.total ?? '152,50', 540, 467, 32],
  ]
  if (key) cells.push([groupedKey(key), 347, 706, 191])
  return cells
}

/** Chave de 44 dígitos com o número da nota e o CNPJ do emitente escolhidos. */
export function accessKeyFor(number: number, issuerDocument = ISSUER_CNPJ): string {
  return `352609${issuerDocument}55001${String(number).padStart(9, '0')}1123456780`
}
