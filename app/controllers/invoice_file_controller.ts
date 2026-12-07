import Invoice from '#models/invoice'
import FileStorageService from '#services/file_storage_service'
import { sendInline } from '#utils/file_response'
import { inject } from '@adonisjs/core'
import type { HttpContext } from '@adonisjs/core/http'

@inject()
export default class InvoiceFileController {
  constructor(private readonly storage: FileStorageService) {}

  /** Entrega o arquivo original da nota para exibição na própria página (inline). */
  async show({ params, response }: HttpContext) {
    const invoice = await Invoice.findOrFail(params.id)
    const stored = await this.storage.find(invoice.fileSha256, invoice.sourceFilename)
    if (!stored) return response.notFound({ error: 'FILE_NOT_AVAILABLE' })

    return sendInline(response, stored)
  }
}
