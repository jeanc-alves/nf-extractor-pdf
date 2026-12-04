import { DEFAULT_PAGE_SIZE } from '#enums/http_status'
import User from '#models/user'
import UserService from '#services/user_service'
import UserTransformer from '#transformers/user_transformer'
import { createUserValidator, pageValidator, updateUserValidator } from '#validators/user'
import { inject } from '@adonisjs/core'
import type { HttpContext } from '@adonisjs/core/http'

@inject()
export default class ApiUsersController {
  constructor(private readonly users: UserService) {}

  async index({ request, serialize }: HttpContext) {
    const { page = 1, perPage = DEFAULT_PAGE_SIZE } = await request.validateUsing(pageValidator, {
      data: request.qs(),
    })
    const paginator = await User.query().orderBy('id').paginate(page, perPage)
    return serialize(UserTransformer.paginate(paginator.all(), paginator.getMeta()))
  }

  async show({ params, serialize }: HttpContext) {
    const user = await User.findOrFail(params.id)
    return serialize(UserTransformer.transform(user))
  }

  async store({ request, response, serialize }: HttpContext) {
    const data = await request.validateUsing(createUserValidator)
    const { user, apiKey } = await this.users.create(data)
    response.header('Cache-Control', 'no-store')
    return response.created(
      await serialize({ user: UserTransformer.transform(user), apiKey: apiKey.token })
    )
  }

  async update({ params, request, apiUser, serialize }: HttpContext) {
    const data = await request.validateUsing(updateUserValidator)
    const target = await User.findOrFail(params.id)
    const user = await this.users.update(apiUser!, target, data)
    return serialize(UserTransformer.transform(user))
  }

  async rotateKey({ params, response }: HttpContext) {
    const target = await User.findOrFail(params.id)
    const apiKey = await this.users.rotateKey(target)
    response.header('Cache-Control', 'no-store')
    return { apiKey: apiKey.token }
  }
}
