import vine from '@vinejs/vine'
import { Role } from '#enums/role'
import { MAX_PAGE_SIZE } from '#enums/http_status'

const email = () => vine.string().email().maxLength(254)

/**
 * Login da UI: e-mail + chave de API (a mesma usada no header x-api-token).
 */
export const loginValidator = vine.create({
  email: email(),
  apiKey: vine.string().maxLength(128),
})

const normalizedEmail = () => email().trim().toLowerCase()
const roleRule = () => vine.enum([Role.ADMIN, Role.CONSUMER])

export const createUserValidator = vine.create({
  email: normalizedEmail().unique({ table: 'users', column: 'email' }),
  fullName: vine.string().trim().maxLength(255).nullable(),
  role: roleRule(),
})

export const updateUserValidator = vine.create({
  fullName: vine.string().trim().maxLength(255).nullable().optional(),
  role: roleRule().optional(),
  active: vine.boolean().optional(),
})

export const pageValidator = vine.create({
  page: vine.number().positive().optional(),
  perPage: vine.number().positive().max(MAX_PAGE_SIZE).optional(),
})
