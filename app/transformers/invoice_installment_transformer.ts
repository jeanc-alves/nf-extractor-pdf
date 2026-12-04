import type InvoiceInstallment from '#models/invoice_installment'
import { BaseTransformer } from '@adonisjs/core/transformers'

export default class InvoiceInstallmentTransformer extends BaseTransformer<InvoiceInstallment> {
  toObject() {
    return {
      ...this.pick(this.resource, ['id', 'number', 'amount']),
      dueDate: this.resource.dueDate?.toISODate() ?? null,
    }
  }
}
