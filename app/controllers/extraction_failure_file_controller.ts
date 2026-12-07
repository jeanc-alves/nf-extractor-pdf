import ExtractionFailure from '#models/extraction_failure'
import FileStorageService from '#services/file_storage_service'
import { sendInline } from '#utils/file_response'
import { inject } from '@adonisjs/core'
import type { HttpContext } from '@adonisjs/core/http'

@inject()
export default class ExtractionFailureFileController {
  constructor(private readonly storage: FileStorageService) {}

  /** Arquivo que não foi extraído, para conferência humana na própria página. */
  async show({ params, response }: HttpContext) {
    const failure = await ExtractionFailure.findOrFail(params.id)
    const stored = await this.storage.find(failure.fileSha256, failure.filename)
    if (!stored) return response.notFound({ error: 'FILE_NOT_AVAILABLE' })
    return sendInline(response, stored)
  }
}
