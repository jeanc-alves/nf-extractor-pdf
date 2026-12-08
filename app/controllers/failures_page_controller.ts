import { DEFAULT_PAGE_SIZE } from '#enums/http_status'
import ExtractionFailure from '#models/extraction_failure'
import ExtractionFailureSearchService from '#services/extraction_failure_search_service'
import ExtractionFailureTransformer from '#transformers/extraction_failure_transformer'
import { failureFilterValidator } from '#validators/extraction_failure'
import { withoutEmpty, withoutPaging } from '#utils/query'
import { inject } from '@adonisjs/core'
import type { HttpContext } from '@adonisjs/core/http'

@inject()
export default class FailuresPageController {
  constructor(private readonly search: ExtractionFailureSearchService) {}

  async index({ request, inertia }: HttpContext) {
    const {
      page = 1,
      perPage = DEFAULT_PAGE_SIZE,
      ...filters
    } = await request.validateUsing(failureFilterValidator, { data: withoutEmpty(request.qs()) })
    const paginator = await this.search.search(filters).paginate(page, perPage)
    const failures = ExtractionFailureTransformer.paginate(paginator.all(), paginator.getMeta())
    return inertia.render('failures/index', { failures, filters })
  }

  async show({ params, request, inertia }: HttpContext) {
    const query = await request.validateUsing(failureFilterValidator, {
      data: withoutEmpty(request.qs()),
    })
    const perPage = query.perPage ?? DEFAULT_PAGE_SIZE
    const filters = withoutPaging(query)
    const failure = await ExtractionFailure.findOrFail(params.id)
    const { position, ...neighbours } = await this.search.neighbours(filters, failure.id)
    return inertia.render('failures/show', {
      failure: ExtractionFailureTransformer.transform(failure),
      neighbours,
      list: { ...filters, page: Math.floor(position / perPage) + 1, perPage },
    })
  }
}
