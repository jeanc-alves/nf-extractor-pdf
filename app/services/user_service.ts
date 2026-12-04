import { Role, type RoleName } from '#enums/role'
import UserRuleException from '#exceptions/user_rule_exception'
import User from '#models/user'
import ApiKeyService, { type IssuedApiKey } from '#services/api_key_service'
import { inject } from '@adonisjs/core'

export interface CreateUserData {
  email: string
  fullName: string | null
  role: RoleName
}

export interface UpdateUserData {
  fullName?: string | null
  role?: RoleName
  active?: boolean
}

@inject()
export default class UserService {
  constructor(private readonly apiKeys: ApiKeyService) {}

  async create(data: CreateUserData): Promise<{ user: User; apiKey: IssuedApiKey }> {
    const user = await User.create({ ...data, active: true })
    const apiKey = await this.apiKeys.issue(user)
    return { user, apiKey }
  }

  async update(actor: User, target: User, data: UpdateUserData): Promise<User> {
    this.assertCanChange(actor, target, data)
    target.merge(data)
    await target.save()
    return target
  }

  rotateKey(target: User): Promise<IssuedApiKey> {
    return this.apiKeys.issue(target)
  }

  private assertCanChange(actor: User, target: User, data: UpdateUserData) {
    const losesAdmin = target.isAdmin && data.role !== undefined && data.role !== Role.ADMIN
    const deactivates = target.active && data.active !== undefined && !data.active
    if (!losesAdmin && !deactivates) return

    // Quem altera é sempre um ADMIN ativo; impedir a mudança em si mesmo
    // garante que nunca sobre o sistema sem ADMIN ativo.
    if (actor.id === target.id) {
      throw new UserRuleException(
        'You cannot remove your own admin role or deactivate yourself',
        'SELF_CHANGE'
      )
    }
  }
}
