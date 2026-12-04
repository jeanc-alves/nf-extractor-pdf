export const Role = {
  ADMIN: 'ADMIN',
  CONSUMER: 'CONSUMER',
} as const

export type RoleName = (typeof Role)[keyof typeof Role]

export const ROLE_NAMES: readonly RoleName[] = Object.values(Role)
