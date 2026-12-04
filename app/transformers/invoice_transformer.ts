import type Invoice from '#models/invoice'
import InvoiceInstallmentTransformer from '#transformers/invoice_installment_transformer'
import IssuerTransformer from '#transformers/issuer_transformer'
import { BaseTransformer } from '@adonisjs/core/transformers'

export default class InvoiceTransformer extends BaseTransformer<Invoice> {
  toObject() {
    return {
      ...this.pick(this.resource, [
        'id',
        'docType',
        'accessKey',
        'branchDocument',
        'branchName',
        'invoiceNumber',
        'series',
        'totalAmount',
        'discount',
        'surcharge',
        'confidence',
        'warnings',
        'sourceFilename',
        'createdAt',
      ]),
      issueDate: this.resource.issueDate.toISODate(),
      competenceDate: this.resource.competenceDate?.toISODate() ?? null,
      issuer: IssuerTransformer.transform(this.whenLoaded(this.resource.issuer)),
      installments: InvoiceInstallmentTransformer.transform(
        this.whenLoaded(this.resource.installments)
      ),
    }
  }
}
