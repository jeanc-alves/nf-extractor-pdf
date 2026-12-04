import { DEFAULT_PAGE_SIZE } from '#enums/http_status'
import Invoice from '#models/invoice'
import InvoiceSearchService from '#services/invoice_search_service'
import InvoiceTransformer from '#transformers/invoice_transformer'
import { invoiceFilterValidator } from '#validators/invoice'
import { withoutEmpty } from '#utils/query'
import { inject } from '@adonisjs/core'
import type { HttpContext } from '@adonisjs/core/http'

@inject()
export default class InvoicesPageController {
  constructor(private readonly search: InvoiceSearchService) {}

  async index({ request, inertia }: HttpContext) {
    const {
      page = 1,
      perPage = DEFAULT_PAGE_SIZE,
      ...filters
    } = await request.validateUsing(invoiceFilterValidator, { data: withoutEmpty(request.qs()) })
    const paginator = await this.search.search(filters).paginate(page, perPage)

    return inertia.render('invoices/index', {
      invoices: InvoiceTransformer.paginate(paginator.all(), paginator.getMeta()),
      filters,
    })
  }

  async show({ params, inertia }: HttpContext) {
    const invoice = await Invoice.query()
      .where('id', params.id)
      .preload('issuer')
      .preload('installments')
      .firstOrFail()
    return inertia.render('invoices/show', { invoice: InvoiceTransformer.transform(invoice) })
  }
}
