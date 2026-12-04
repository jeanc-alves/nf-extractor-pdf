import CoverageService from '#services/coverage_service'
import { inject } from '@adonisjs/core'
import type { HttpContext } from '@adonisjs/core/http'

@inject()
export default class CoveragePageController {
  constructor(private readonly coverage: CoverageService) {}

  async show({ inertia }: HttpContext) {
    return inertia.render('coverage', { report: await this.coverage.report() })
  }
}
