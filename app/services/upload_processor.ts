import FileStorageService from '#services/file_storage_service'
import InvoiceIngestionService, { type FileOutcome } from '#services/invoice_ingestion_service'
import { MAX_UPLOAD_FILE_SIZE, UPLOAD_EXTENSIONS } from '#enums/upload'
import { inject } from '@adonisjs/core'
import type { MultipartFile } from '@adonisjs/core/bodyparser'
import { readFile } from 'node:fs/promises'

export const UPLOAD_OPTIONS = { size: MAX_UPLOAD_FILE_SIZE, extnames: UPLOAD_EXTENSIONS }

/** Processa arquivos recebidos em multipart; compartilhado pela API e pela página de upload. */
@inject()
export default class UploadProcessor {
  constructor(
    private readonly ingestion: InvoiceIngestionService,
    private readonly storage: FileStorageService
  ) {}

  async process(files: MultipartFile[], uploadedBy: number): Promise<FileOutcome[]> {
    const outcomes: FileOutcome[] = []
    for (const file of files) {
      outcomes.push(await this.processOne(file, uploadedBy))
    }
    return outcomes
  }

  private async processOne(file: MultipartFile, uploadedBy: number): Promise<FileOutcome> {
    const filename = file.clientName
    if (!file.isValid || !file.tmpPath) {
      return { filename, notes: [{ status: 'NAO_EXTRAIDO', reason: 'ARQUIVO_INVALIDO' }] }
    }
    const content = await readFile(file.tmpPath)
    const bytes = new Uint8Array(content)
    const outcome = await this.ingestion.ingest({ filename, bytes }, uploadedBy)
    await this.storage.save(filename, bytes)
    return outcome
  }
}
