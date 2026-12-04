import { UserSchema } from '#database/schema'
import ApiKey from '#models/api_key'
import { Role } from '#enums/role'
import { hasMany } from '@adonisjs/lucid/orm'
import type { HasMany } from '@adonisjs/lucid/types/relations'

export default class User extends UserSchema {
  @hasMany(() => ApiKey)
  declare apiKeys: HasMany<typeof ApiKey>

  get isAdmin() {
    return this.role === Role.ADMIN
  }

  get initials() {
    const [first, last] = this.fullName ? this.fullName.split(' ') : this.email.split('@')
    if (first && last) {
      return `${first.charAt(0)}${last.charAt(0)}`.toUpperCase()
    }
    return `${first.slice(0, 2)}`.toUpperCase()
  }
}
