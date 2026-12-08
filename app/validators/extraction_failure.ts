import { MAX_PAGE_SIZE } from '#enums/http_status'
import vine from '@vinejs/vine'

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/
const isoDate = () => vine.string().trim().regex(ISO_DATE).optional()

export const FAILURE_REASONS = [
  'NAO_PDF',
  'IMAGEM_SEM_OCR',
  'SEM_TEXTO',
  'LAYOUT_NAO_RECONHECIDO',
  'CAMPOS_OBRIGATORIOS_AUSENTES',
  'ARQUIVO_INVALIDO',
] as const

/** Valor de `docType` para falhas em que o leitor nem chegou a identificar o documento. */
export const UNKNOWN_DOC_TYPE = 'NAO_IDENTIFICADO'

/** Filtros da listagem de arquivos não extraídos (query string da API e da página). */
export const failureFilterValidator = vine.create({
  page: vine.number().positive().optional(),
  perPage: vine.number().positive().max(MAX_PAGE_SIZE).optional(),
  docType: vine.enum(['DANFE', 'NFCE', 'NFSE', UNKNOWN_DOC_TYPE]).optional(),
  reason: vine.enum(FAILURE_REASONS).optional(),
  createdFrom: isoDate(),
  createdTo: isoDate(),
})
