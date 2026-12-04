export type BadgeTone = 'ok' | 'warn' | 'danger' | 'info' | 'neutral'

export const DOC_TYPE_LABELS: Record<string, string> = {
  DANFE: 'DANFE (NF-e)',
  NFCE: 'NFC-e',
  NFSE: 'NFS-e',
}

export const FAILURE_LABELS: Record<string, string> = {
  NAO_PDF: 'Formato não suportado',
  IMAGEM_SEM_OCR: 'Imagem recebida, mas o OCR está desligado',
  SEM_TEXTO: 'PDF sem texto (imagem)',
  LAYOUT_NAO_RECONHECIDO: 'Layout não reconhecido',
  CAMPOS_OBRIGATORIOS_AUSENTES: 'Campos obrigatórios ausentes',
  ARQUIVO_INVALIDO: 'Arquivo inválido',
}

export const STATUS_LABELS: Record<string, string> = {
  EXTRAIDO: 'Extraída',
  NAO_EXTRAIDO: 'Não extraída',
  DUPLICADO: 'Duplicada',
}

export const STATUS_TONES: Record<string, BadgeTone> = {
  EXTRAIDO: 'ok',
  NAO_EXTRAIDO: 'danger',
  DUPLICADO: 'info',
}

export const CONFIDENCE_TONES: Record<string, BadgeTone> = { OK: 'ok', ALERTA: 'warn' }

export const FIELD_LABELS: Record<string, string> = {
  issuerName: 'Razão social do emitente',
  branchDocument: 'CNPJ da filial',
  branchName: 'Nome da filial',
  series: 'Série',
  accessKey: 'Chave de acesso',
  competenceDate: 'Competência',
  discount: 'Desconto',
  surcharge: 'Acréscimo',
}

export const ROLE_LABELS: Record<string, string> = { ADMIN: 'ADMIN', CONSUMER: 'CONSUMER' }
