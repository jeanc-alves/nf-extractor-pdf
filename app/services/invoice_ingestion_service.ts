import { PG_UNIQUE_VIOLATION } from '#enums/upload'
import ExtractionFailure from '#models/extraction_failure'
import Invoice from '#models/invoice'
import Issuer from '#models/issuer'
import { assess } from '#services/extraction/invoice_validator'
import InvoiceExtractor from '#services/extraction/invoice_extractor'
import { sha256 } from '#utils/file_hash'
import { centsToDecimal } from '#services/extraction/parsing_utils'
import type {
  Confidence,
  DocumentResult,
  FailureReason,
  ParsedInvoice,
} from '#services/extraction/types'
import { inject } from '@adonisjs/core'
import db from '@adonisjs/lucid/services/db'
import { DateTime } from 'luxon'

export type NoteStatus = 'EXTRAIDO' | 'NAO_EXTRAIDO' | 'DUPLICADO'

export interface NoteOutcome {
  status: NoteStatus
  invoiceId?: number
  confidence?: Confidence
  warnings?: string[]
  reason?: FailureReason
  missing?: string[]
}

export interface FileOutcome {
  filename: string
  notes: NoteOutcome[]
}

export interface UploadedFile {
  filename: string
  bytes: Uint8Array
}

const CPF_LENGTH = 11
export const ISSUER_NAME_FROM_REGISTRY = 'ISSUER_NAME_FROM_REGISTRY'

function hasCode(error: unknown, code: string): boolean {
  return typeof error === 'object' && error !== null && 'code' in error && error.code === code
}

function toDecimal(cents: number | null): string | null {
  return cents === null ? null : centsToDecimal(cents)
}

@inject()
export default class InvoiceIngestionService {
  constructor(private readonly extractor: InvoiceExtractor) {}

  /**
   * Extrai e grava as notas de um PDF. Reenvio do mesmo arquivo, ou da mesma nota
   * (chave de acesso ou emitente + número + série), vira DUPLICADO sem regravar.
   */
  async ingest(file: UploadedFile, uploadedBy: number): Promise<FileOutcome> {
    const fileSha256 = sha256(file.bytes)
    const known = await Invoice.query().where('fileSha256', fileSha256)
    if (known.length > 0) {
      return {
        filename: file.filename,
        notes: known.map((invoice) => ({ status: 'DUPLICADO', invoiceId: invoice.id })),
      }
    }

    const context = { filename: file.filename, fileSha256, uploadedBy }
    const notes: NoteOutcome[] = []
    for (const result of await this.extractor.extract(file.bytes)) {
      notes.push(await this.persist(result, context))
    }
    await this.dropResolvedFailures(fileSha256, notes)
    return { filename: file.filename, notes }
  }

  private async persist(extracted: DocumentResult, context: PersistContext): Promise<NoteOutcome> {
    const result = await this.completeNameFromRegistry(extracted)
    if (result.status === 'FAILED') return this.recordFailure(result, context)

    const duplicate = await this.findDuplicate(result.invoice)
    if (duplicate) return { status: 'DUPLICADO', invoiceId: duplicate.id }

    try {
      const invoice = await this.create(result.invoice, result, context)
      return {
        status: 'EXTRAIDO',
        invoiceId: invoice.id,
        confidence: result.confidence,
        warnings: result.warnings,
      }
    } catch (error) {
      if (!hasCode(error, PG_UNIQUE_VIOLATION)) throw error
      const raced = await this.findDuplicate(result.invoice)
      return { status: 'DUPLICADO', invoiceId: raced?.id }
    }
  }

  /**
   * Falta só o nome do emitente, mas o CNPJ/CPF lido já está cadastrado: o cadastro fornece o nome.
   * A nota sai como ALERTA para conferência; sem cadastro, continua falha (nunca se inventa o nome).
   */
  private async completeNameFromRegistry(result: DocumentResult): Promise<DocumentResult> {
    const onlyName = result.status === 'FAILED' && result.missing?.join() === 'issuerName'
    if (!onlyName || !result.partial?.issuerDocument) return result
    const issuer = await Issuer.findBy('document', result.partial.issuerDocument)
    if (!issuer?.corporateName) return result
    const invoice: ParsedInvoice = { ...result.partial, issuerName: issuer.corporateName }
    const { confidence, warnings } = assess(invoice, [ISSUER_NAME_FROM_REGISTRY])
    return { status: 'EXTRACTED', invoice, confidence, warnings }
  }

  private async recordFailure(
    result: Extract<DocumentResult, { status: 'FAILED' }>,
    { filename, fileSha256, uploadedBy }: PersistContext
  ): Promise<NoteOutcome> {
    await ExtractionFailure.updateOrCreate(
      { fileSha256, reason: result.reason },
      {
        filename,
        docType: result.docType ?? null,
        missing: result.missing ?? null,
        partial: result.partial ?? null,
        uploadedBy,
      }
    )
    return { status: 'NAO_EXTRAIDO', reason: result.reason, missing: result.missing }
  }

  /** Reenvio que agora lê a nota (ou falha por outro motivo): a falha antiga deixa de valer. */
  private async dropResolvedFailures(fileSha256: string, notes: NoteOutcome[]): Promise<void> {
    const stillFailing = notes.flatMap((note) => (note.reason ? [note.reason] : []))
    await ExtractionFailure.query()
      .where('fileSha256', fileSha256)
      .whereNotIn('reason', stillFailing)
      .delete()
  }

  private async findDuplicate(parsed: ParsedInvoice): Promise<Invoice | null> {
    if (parsed.accessKey) {
      const byKey = await Invoice.findBy('accessKey', parsed.accessKey)
      if (byKey) return byKey
    }
    const issuer = await Issuer.findBy('document', parsed.issuerDocument)
    if (!issuer) return null

    return Invoice.query()
      .where('issuerId', issuer.id)
      .where('docType', parsed.docType)
      .where('invoiceNumber', parsed.invoiceNumber ?? '')
      .whereRaw("COALESCE(series, '') = ?", [parsed.series ?? ''])
      .first()
  }

  private create(
    parsed: ParsedInvoice,
    result: Extract<DocumentResult, { status: 'EXTRACTED' }>,
    { filename, fileSha256, uploadedBy }: PersistContext
  ): Promise<Invoice> {
    return db.transaction(async (trx) => {
      const issuer = await this.findOrCreateIssuer(parsed, trx)
      const invoice = await Invoice.create(
        {
          issuerId: issuer.id,
          docType: parsed.docType,
          accessKey: parsed.accessKey,
          branchDocument: parsed.branchDocument,
          branchName: parsed.branchName,
          invoiceNumber: parsed.invoiceNumber ?? '',
          series: parsed.series,
          issueDate: DateTime.fromISO(parsed.issueDate ?? ''),
          competenceDate: parsed.competenceDate ? DateTime.fromISO(parsed.competenceDate) : null,
          totalAmount: toDecimal(parsed.totalCents) ?? '0.00',
          discount: toDecimal(parsed.discountCents),
          surcharge: toDecimal(parsed.surchargeCents),
          confidence: result.confidence,
          warnings: result.warnings,
          sourceFilename: filename,
          fileSha256,
          uploadedBy,
        },
        { client: trx }
      )
      await invoice.related('installments').createMany(
        parsed.installments.map((installment) => ({
          number: installment.number,
          dueDate: installment.dueDate ? DateTime.fromISO(installment.dueDate) : null,
          amount: centsToDecimal(installment.amountCents),
        }))
      )
      return invoice
    })
  }

  private async findOrCreateIssuer(
    parsed: ParsedInvoice,
    trx: Awaited<ReturnType<typeof db.transaction>>
  ): Promise<Issuer> {
    const document = parsed.issuerDocument ?? ''
    return Issuer.firstOrCreate(
      { document },
      {
        documentType: document.length === CPF_LENGTH ? 'CPF' : 'CNPJ',
        corporateName: parsed.issuerName ?? '',
      },
      { client: trx }
    )
  }
}

interface PersistContext {
  filename: string
  fileSha256: string
  uploadedBy: number
}
