import type { HttpContext } from '@adonisjs/core/http'
import type { NextFn } from '@adonisjs/core/types/http'

/**
 * A API só fala JSON: sem `Accept: application/json` o Adonis trataria erro
 * de validação como formulário e redirecionaria de volta.
 */
export default class ForceJsonResponseMiddleware {
  async handle({ request }: HttpContext, next: NextFn) {
    request.headers().accept = 'application/json'
    return next()
  }
}
