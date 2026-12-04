import { DEFAULT_PAGE_SIZE } from '#enums/http_status'
import ExtractionFailure from '#models/extraction_failure'
import ExtractionFailureTransformer from '#transformers/extraction_failure_transformer'
import { pageValidator } from '#validators/user'
import type { HttpContext } from '@adonisjs/core/http'

export default class FailuresPageController {
  async index({ request, inertia }: HttpContext) {
    const { page = 1, perPage = DEFAULT_PAGE_SIZE } = await request.validateUsing(pageValidator, {
      data: request.qs(),
    })
    const paginator = await ExtractionFailure.query().orderBy('id', 'desc').paginate(page, perPage)
    return inertia.render('failures/index', {
      failures: ExtractionFailureTransformer.paginate(paginator.all(), paginator.getMeta()),
    })
  }
}
