import { MAX_BATCH_FILES } from '#enums/upload'
import UploadProcessor, { UPLOAD_OPTIONS } from '#services/upload_processor'
import { inject } from '@adonisjs/core'
import type { HttpContext } from '@adonisjs/core/http'

@inject()
export default class UploadPageController {
  constructor(private readonly uploads: UploadProcessor) {}

  create({ inertia }: HttpContext) {
    return inertia.render('upload', { results: null, maxFiles: MAX_BATCH_FILES })
  }

  async store({ request, inertia, session, response, auth }: HttpContext) {
    const files = request.files('files', UPLOAD_OPTIONS)
    if (files.length === 0 || files.length > MAX_BATCH_FILES) {
      session.flash('error', `Send between 1 and ${MAX_BATCH_FILES} PDF files`)
      return response.redirect().back()
    }

    const results = await this.uploads.process(files, auth.getUserOrFail().id)
    return inertia.render('upload', { results, maxFiles: MAX_BATCH_FILES })
  }
}
