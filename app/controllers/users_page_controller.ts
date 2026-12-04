import { DEFAULT_PAGE_SIZE } from '#enums/http_status'
import UserRuleException from '#exceptions/user_rule_exception'
import User from '#models/user'
import UserService from '#services/user_service'
import UserTransformer from '#transformers/user_transformer'
import { createUserValidator, pageValidator, updateUserValidator } from '#validators/user'
import { inject } from '@adonisjs/core'
import type { HttpContext } from '@adonisjs/core/http'

@inject()
export default class UsersPageController {
  constructor(private readonly users: UserService) {}

  async index({ request, inertia }: HttpContext) {
    const { page = 1, perPage = DEFAULT_PAGE_SIZE } = await request.validateUsing(pageValidator, {
      data: request.qs(),
    })
    const paginator = await User.query().orderBy('id').paginate(page, perPage)

    return inertia.render('users/index', {
      users: UserTransformer.paginate(paginator.all(), paginator.getMeta()),
    })
  }

  async store({ request, response, session }: HttpContext) {
    const data = await request.validateUsing(createUserValidator)
    const { user, apiKey } = await this.users.create(data)

    session.flash('success', `User ${user.email} created`)
    session.flash('apiKey', apiKey.token)
    return response.redirect().toRoute('users.index')
  }

  async update({ params, request, response, session, auth }: HttpContext) {
    const data = await request.validateUsing(updateUserValidator)
    const target = await User.findOrFail(params.id)

    try {
      await this.users.update(auth.getUserOrFail(), target, data)
      session.flash('success', `User ${target.email} updated`)
    } catch (error) {
      if (!(error instanceof UserRuleException)) throw error
      session.flash('error', error.message)
    }
    return response.redirect().back()
  }

  async rotateKey({ params, response, session }: HttpContext) {
    const target = await User.findOrFail(params.id)
    const apiKey = await this.users.rotateKey(target)

    session.flash('success', `New API key issued for ${target.email}`)
    session.flash('apiKey', apiKey.token)
    return response.redirect().back()
  }
}
