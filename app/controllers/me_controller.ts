import type { HttpContext } from '@adonisjs/core/http'

export default class MeController {
  show({ apiUser }: HttpContext) {
    return {
      id: apiUser!.id,
      email: apiUser!.email,
      fullName: apiUser!.fullName,
      role: apiUser!.role,
    }
  }
}
