import { API_TOKEN_HEADER } from '#enums/api_token'
import ApiKeyService from '#services/api_key_service'
import type User from '#models/user'
import { inject } from '@adonisjs/core'
import type { HttpContext } from '@adonisjs/core/http'
import type { NextFn } from '@adonisjs/core/types/http'

declare module '@adonisjs/core/http' {
  interface HttpContext {
    apiUser?: User
  }
}

@inject()
export default class ApiTokenAuthMiddleware {
  constructor(private readonly apiKeys: ApiKeyService) {}

  async handle(ctx: HttpContext, next: NextFn) {
    const token = ctx.request.header(API_TOKEN_HEADER)
    const user = token ? await this.apiKeys.authenticate(token) : null
    if (!user) {
      return ctx.response.unauthorized({ message: 'Invalid or missing API token' })
    }

    ctx.apiUser = user
    return next()
  }
}
