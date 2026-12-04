import { MAX_BATCH_FILES } from '#enums/upload'
import UploadProcessor, { UPLOAD_OPTIONS } from '#services/upload_processor'
import { inject } from '@adonisjs/core'
import type { HttpContext } from '@adonisjs/core/http'

@inject()
export default class ApiInvoicesController {
  constructor(private readonly uploads: UploadProcessor) {}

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

    const data = await this.uploads.process(files, apiUser!.id)
    const created = data.some((outcome) => outcome.notes.some((note) => note.status === 'EXTRAIDO'))
    return created ? response.created({ data }) : response.ok({ data })
  }
}
