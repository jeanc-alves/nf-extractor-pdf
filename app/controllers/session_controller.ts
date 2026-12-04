import ApiKeyService from '#services/api_key_service'
import { loginValidator } from '#validators/user'
import { inject } from '@adonisjs/core'
import type { HttpContext } from '@adonisjs/core/http'

@inject()
export default class SessionController {
  constructor(private readonly apiKeys: ApiKeyService) {}

  async create({ inertia }: HttpContext) {
    return inertia.render('auth/login', {})
  }

  async store({ request, auth, response, session }: HttpContext) {
    const { email, apiKey } = await request.validateUsing(loginValidator)
    const user = await this.apiKeys.authenticate(apiKey)
    if (user?.email.toLowerCase() !== email.toLowerCase()) {
      session.flash('inputErrorsBag', { apiKey: 'Invalid e-mail or API key' })
      return response.redirect().back()
    }

    await auth.use('web').login(user)
    response.redirect().toRoute('dashboard')
  }

  async destroy({ auth, response }: HttpContext) {
    await auth.use('web').logout()
    response.redirect().toRoute('session.create')
  }
}
