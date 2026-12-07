import type ExtractionFailure from '#models/extraction_failure'
import { BaseTransformer } from '@adonisjs/core/transformers'

export default class ExtractionFailureTransformer extends BaseTransformer<ExtractionFailure> {
  toObject() {
    return this.pick(this.resource, [
      'id',
      'filename',
      'fileSha256',
      'reason',
      'docType',
      'missing',
      'partial',
      'uploadedBy',
      'createdAt',
      'updatedAt',
    ])
  }
}
