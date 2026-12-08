import { DEFAULT_PAGE_SIZE } from '#enums/http_status'
import ExtractionFailureSearchService from '#services/extraction_failure_search_service'
import ExtractionFailureTransformer from '#transformers/extraction_failure_transformer'
import { failureFilterValidator } from '#validators/extraction_failure'
import { withoutEmpty } from '#utils/query'
import { inject } from '@adonisjs/core'
import type { HttpContext } from '@adonisjs/core/http'

@inject()
export default class ApiExtractionFailuresController {
  constructor(private readonly search: ExtractionFailureSearchService) {}

  async index({ request, serialize }: HttpContext) {
    const {
      page = 1,
      perPage = DEFAULT_PAGE_SIZE,
      ...filters
    } = await request.validateUsing(failureFilterValidator, { data: withoutEmpty(request.qs()) })
    const paginator = await this.search.search(filters).paginate(page, perPage)
    const failures = ExtractionFailureTransformer.paginate(paginator.all(), paginator.getMeta())
    return serialize(failures)
  }
}
