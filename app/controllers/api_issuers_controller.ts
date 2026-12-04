import { DEFAULT_PAGE_SIZE } from '#enums/http_status'
import Issuer from '#models/issuer'
import InvoiceSearchService, { escapeLike } from '#services/invoice_search_service'
import InvoiceTransformer from '#transformers/invoice_transformer'
import IssuerTransformer from '#transformers/issuer_transformer'
import { invoiceFilterValidator, issuerSearchValidator } from '#validators/invoice'
import { digitsOnly } from '#services/extraction/parsing_utils'
import { withoutEmpty } from '#utils/query'
import { inject } from '@adonisjs/core'
import type { HttpContext } from '@adonisjs/core/http'

@inject()
export default class ApiIssuersController {
  constructor(private readonly search: InvoiceSearchService) {}

  async index({ request, serialize }: HttpContext) {
    const {
      page = 1,
      perPage = DEFAULT_PAGE_SIZE,
      q,
    } = await request.validateUsing(issuerSearchValidator, { data: withoutEmpty(request.qs()) })

    const query = Issuer.query().withCount('invoices').orderBy('corporateName')
    if (q) {
      const digits = digitsOnly(q)
      query.where((group) => {
        group.whereILike('corporateName', `%${escapeLike(q)}%`)
        if (digits) group.orWhereLike('document', `%${digits}%`)
      })
    }
    const paginator = await query.paginate(page, perPage)
    return serialize(IssuerTransformer.paginate(paginator.all(), paginator.getMeta()))
  }

  /** Notas de um emitente, identificado pelo CNPJ/CPF (só dígitos). */
  async invoices({ params, request, serialize }: HttpContext) {
    const issuer = await Issuer.findByOrFail('document', digitsOnly(params.document) ?? '')
    const {
      page = 1,
      perPage = DEFAULT_PAGE_SIZE,
      ...filters
    } = await request.validateUsing(invoiceFilterValidator, { data: withoutEmpty(request.qs()) })

    const paginator = await this.search
      .search(filters, { issuerId: issuer.id })
      .paginate(page, perPage)
    return serialize(InvoiceTransformer.paginate(paginator.all(), paginator.getMeta()))
  }
}
