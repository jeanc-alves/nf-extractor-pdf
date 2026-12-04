import type Issuer from '#models/issuer'
import { BaseTransformer } from '@adonisjs/core/transformers'

export default class IssuerTransformer extends BaseTransformer<Issuer> {
  toObject() {
    return {
      ...this.pick(this.resource, ['id', 'document', 'documentType', 'corporateName']),
      invoicesCount:
        this.resource.$extras.invoices_count === undefined
          ? undefined
          : Number(this.resource.$extras.invoices_count),
    }
  }
}
