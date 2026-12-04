import CoverageService from '#services/coverage_service'
import { inject } from '@adonisjs/core'

@inject()
export default class ApiCoverageController {
  constructor(private readonly coverage: CoverageService) {}

  show() {
    return this.coverage.report()
  }
}
