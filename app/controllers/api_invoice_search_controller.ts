import { DEFAULT_PAGE_SIZE, MAX_EXPORT_ROWS } from '#enums/http_status'
import Invoice from '#models/invoice'
import InvoiceCsvService from '#services/invoice_csv_service'
import InvoiceSearchService from '#services/invoice_search_service'
import InvoiceTransformer from '#transformers/invoice_transformer'
import { invoiceFilterValidator } from '#validators/invoice'
import { withoutEmpty, withoutPaging } from '#utils/query'
import { inject } from '@adonisjs/core'
import type { HttpContext } from '@adonisjs/core/http'

@inject()
export default class ApiInvoiceSearchController {
  constructor(
    private readonly search: InvoiceSearchService,
    private readonly csv: InvoiceCsvService
  ) {}

  async index({ request, serialize }: HttpContext) {
    const {
      page = 1,
      perPage = DEFAULT_PAGE_SIZE,
      ...filters
    } = await request.validateUsing(invoiceFilterValidator, { data: withoutEmpty(request.qs()) })
    const paginator = await this.search.search(filters).paginate(page, perPage)
    return serialize(InvoiceTransformer.paginate(paginator.all(), paginator.getMeta()))
  }

  async show({ params, serialize }: HttpContext) {
    const invoice = await Invoice.query()
      .where('id', params.id)
      .preload('issuer')
      .preload('installments')
      .firstOrFail()
    return serialize(InvoiceTransformer.transform(invoice))
  }

  async export({ request, response }: HttpContext) {
    const validated = await request.validateUsing(invoiceFilterValidator, {
      data: withoutEmpty(request.qs()),
    })
    const filters = withoutPaging(validated)
    const invoices = await this.search.search(filters).limit(MAX_EXPORT_ROWS)

    response.header('Content-Type', 'text/csv; charset=utf-8')
    response.header('Content-Disposition', 'attachment; filename="notas.csv"')
    response.header('Cache-Control', 'no-store')
    return response.send(this.csv.build(invoices))
  }
}
