export type DocType = 'DANFE' | 'NFCE' | 'NFSE'

export type FailureReason =
  | 'NAO_PDF'
  | 'IMAGEM_SEM_OCR'
  | 'SEM_TEXTO'
  | 'LAYOUT_NAO_RECONHECIDO'
  | 'CAMPOS_OBRIGATORIOS_AUSENTES'
  | 'ARQUIVO_INVALIDO'

export interface ParsedInstallment {
  number: string | null
  dueDate: string | null
  amountCents: number
}

/** Campos lidos do documento; `null` quando o PDF não traz o dado (nunca inventado). */
export interface ParsedInvoice {
  docType: DocType
  accessKey: string | null
  issuerDocument: string | null
  issuerName: string | null
  branchDocument: string | null
  branchName: string | null
  invoiceNumber: string | null
  series: string | null
  issueDate: string | null
  competenceDate: string | null
  totalCents: number | null
  discountCents: number | null
  surchargeCents: number | null
  installments: ParsedInstallment[]
}

export type Confidence = 'OK' | 'ALERTA'

export type DocumentResult =
  | { status: 'EXTRACTED'; invoice: ParsedInvoice; confidence: Confidence; warnings: string[] }
  | {
      status: 'FAILED'
      reason: FailureReason
      missing?: string[]
      docType?: DocType
      /** O que o leitor conseguiu ler antes de faltar algum campo obrigatório. */
      partial?: ParsedInvoice
    }

export const REQUIRED_FIELDS = [
  'issuerDocument',
  'issuerName',
  'invoiceNumber',
  'issueDate',
  'totalCents',
] as const satisfies readonly (keyof ParsedInvoice)[]
