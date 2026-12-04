import ApiKeyService from '#services/api_key_service'
import User from '#models/user'
import { Role } from '#enums/role'
import { BaseCommand, args, flags } from '@adonisjs/core/ace'
import type { CommandOptions } from '@adonisjs/core/types/ace'

export default class UserCreateAdmin extends BaseCommand {
  static commandName = 'user:create-admin'
  static description =
    'Cria um usuário ADMIN (ou, com --rotate, reemite a chave de um ADMIN existente) e exibe a chave uma única vez'
  static options: CommandOptions = { startApp: true }

  @args.string({ description: 'E-mail do administrador' })
  declare email: string

  @flags.string({ description: 'Nome completo', alias: 'n' })
  declare name?: string

  @flags.boolean({ description: 'Reemite a chave de um ADMIN que já existe' })
  declare rotate: boolean

  async run() {
    const apiKeys = await this.app.container.make(ApiKeyService)
    const email = this.email.trim().toLowerCase()
    const existing = await User.findBy('email', email)

    if (existing && !this.rotate) {
      this.logger.error(`Usuário ${email} já existe. Use --rotate para reemitir a chave.`)
      this.exitCode = 1
      return
    }
    if (existing && !existing.isAdmin) {
      this.logger.error(`Usuário ${email} existe mas não é ADMIN; --rotate não altera perfil.`)
      this.exitCode = 1
      return
    }

    const user =
      existing ?? (await User.create({ email, fullName: this.name ?? null, role: Role.ADMIN }))
    const { token } = await apiKeys.issue(user)

    this.logger.success(`ADMIN ${email} pronto. Guarde a chave: ela não será exibida novamente.`)
    this.logger.info(token)
  }
}
