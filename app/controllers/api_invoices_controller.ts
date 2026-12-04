import UploadProcessor, { UPLOAD_OPTIONS } from '#services/upload_processor'
import { inject } from '@adonisjs/core'
import type { HttpContext } from '@adonisjs/core/http'

@inject()
export default class ApiInvoicesController {
  constructor(private readonly uploads: UploadProcessor) {}

  /** Um PDF no campo `file`. */
  store(ctx: HttpContext) {
    return this.upload(ctx, 'file', true)
  }

  /** Vários PDFs no campo `files`. */
  batch(ctx: HttpContext) {
    return this.upload(ctx, 'files', false)
  }

  private async upload(
    { request, response, apiUser }: HttpContext,
    field: string,
    single: boolean
  ) {
    const files = request.files(field, UPLOAD_OPTIONS)
    if (files.length === 0 || (single && files.length > 1)) {
      const expected = single ? 'exactly one PDF file' : 'at least one PDF file'
      return response.unprocessableEntity({
        errors: [{ field, message: `Send ${expected} in "${field}"` }],
      })
    }

    const data = await this.uploads.process(files, apiUser!.id)
    const created = data.some((outcome) => outcome.notes.some((note) => note.status === 'EXTRAIDO'))
    return created ? response.created({ data }) : response.ok({ data })
  }
}
