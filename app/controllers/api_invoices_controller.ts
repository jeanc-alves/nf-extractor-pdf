import { MAX_BATCH_FILES, MAX_UPLOAD_FILE_SIZE } from '#enums/upload'
import InvoiceIngestionService, { type FileOutcome } from '#services/invoice_ingestion_service'
import { inject } from '@adonisjs/core'
import type { HttpContext } from '@adonisjs/core/http'
import type { MultipartFile } from '@adonisjs/core/bodyparser'
import { readFile } from 'node:fs/promises'

const UPLOAD_OPTIONS = { size: MAX_UPLOAD_FILE_SIZE, extnames: ['pdf'] }

@inject()
export default class ApiInvoicesController {
  constructor(private readonly ingestion: InvoiceIngestionService) {}

  /** Um PDF no campo `file`. */
  store(ctx: HttpContext) {
    return this.upload(ctx, 'file', 1)
  }

  /** Vários PDFs no campo `files`. */
  batch(ctx: HttpContext) {
    return this.upload(ctx, 'files', MAX_BATCH_FILES)
  }

  private async upload({ request, response, apiUser }: HttpContext, field: string, max: number) {
    const files = request.files(field, UPLOAD_OPTIONS)
    if (files.length === 0 || files.length > max) {
      return response.unprocessableEntity({
        errors: [{ field, message: `Send between 1 and ${max} PDF file(s) in "${field}"` }],
      })
    }

    const data: FileOutcome[] = []
    for (const file of files) {
      data.push(await this.process(file, apiUser!.id))
    }

    const created = data.some((outcome) => outcome.notes.some((note) => note.status === 'EXTRAIDO'))
    return created ? response.created({ data }) : response.ok({ data })
  }

  private async process(file: MultipartFile, uploadedBy: number): Promise<FileOutcome> {
    const filename = file.clientName
    if (!file.isValid || !file.tmpPath) {
      return {
        filename,
        notes: [{ status: 'NAO_EXTRAIDO', reason: 'ARQUIVO_INVALIDO' }],
      }
    }
    const content = await readFile(file.tmpPath)
    return this.ingestion.ingest({ filename, bytes: new Uint8Array(content) }, uploadedBy)
  }
}
