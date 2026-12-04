import { test } from '@japa/runner'
import RoleMiddleware from '#middleware/role_middleware'
import { Role } from '#enums/role'
import type { HttpContext } from '@adonisjs/core/http'

type Reply = { status: number; body: unknown }

function fakeContext(user: { role: string } | null) {
  const reply: Reply = { status: 0, body: null }
  const respond = (status: number) => (body: unknown) => {
    reply.status = status
    reply.body = body
    return reply
  }
  const ctx = {
    apiUser: user ?? undefined,
    auth: { user: null },
    response: { unauthorized: respond(401), forbidden: respond(403) },
  } as unknown as HttpContext
  return { ctx, reply }
}

test.group('RoleMiddleware', () => {
  const middleware = new RoleMiddleware()
  const next = async () => 'next'

  test('allows a user whose role is listed', async ({ assert }) => {
    const { ctx } = fakeContext({ role: Role.ADMIN })
    assert.equal(await middleware.handle(ctx, next, { roles: [Role.ADMIN] }), 'next')
  })

  test('forbids a CONSUMER on an ADMIN-only route', async ({ assert }) => {
    const { ctx, reply } = fakeContext({ role: Role.CONSUMER })
    await middleware.handle(ctx, next, { roles: [Role.ADMIN] })
    assert.equal(reply.status, 403)
  })

  test('answers 401 when there is no authenticated user', async ({ assert }) => {
    const { ctx, reply } = fakeContext(null)
    await middleware.handle(ctx, next, { roles: [Role.ADMIN, Role.CONSUMER] })
    assert.equal(reply.status, 401)
  })
})
