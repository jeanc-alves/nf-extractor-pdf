import { HTTP_UNPROCESSABLE_ENTITY } from '#enums/http_status'
import { Exception } from '@adonisjs/core/exceptions'
import type { HttpContext } from '@adonisjs/core/http'

export type UserRuleCode = 'SELF_CHANGE'

export default class UserRuleException extends Exception {
  constructor(message: string, code: UserRuleCode) {
    super(message, { status: HTTP_UNPROCESSABLE_ENTITY, code })
  }

  handle(error: this, { response }: HttpContext) {
    response.status(error.status).send({ errors: [{ message: error.message, code: error.code }] })
  }
}
