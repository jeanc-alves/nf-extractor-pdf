import { test } from '@japa/runner'
import testUtils from '@adonisjs/core/services/test_utils'
import User from '#models/user'
import ApiKeyService from '#services/api_key_service'
import { Role, type RoleName } from '#enums/role'
import { API_TOKEN_HEADER } from '#enums/api_token'

test.group('API /api/users', (group) => {
  group.each.setup(() => testUtils.db().withGlobalTransaction())

  const keys = new ApiKeyService()
  async function actor(email: string, role: RoleName) {
    const user = await User.create({ email, role })
    const { token } = await keys.issue(user)
    return { user, token }
  }

  test('CONSUMER gets 403 on every users route', async ({ client }) => {
    const consumer = await actor('c@example.com', Role.CONSUMER)
    const target = await User.create({ email: 't@example.com', role: Role.CONSUMER })
    const withToken = (r: ReturnType<typeof client.get>) =>
      r.header(API_TOKEN_HEADER, consumer.token)

    await expectStatus(withToken(client.get('/api/users')), 403)
    await expectStatus(
      withToken(client.post('/api/users').json({ email: 'x@e.com', role: Role.CONSUMER })),
      403
    )
    await expectStatus(
      withToken(client.patch(`/api/users/${target.id}`).json({ active: false })),
      403
    )
    await expectStatus(withToken(client.post(`/api/users/${target.id}/api-key`)), 403)
  })

  test('ADMIN creates a user and receives the key exactly once', async ({ client, assert }) => {
    const admin = await actor('a@example.com', Role.ADMIN)
    const created = await client
      .post('/api/users')
      .header(API_TOKEN_HEADER, admin.token)
      .json({ email: 'New@Example.com', fullName: 'New User', role: Role.CONSUMER })

    created.assertStatus(201)
    const { user, apiKey } = created.body().data
    assert.equal(user.email, 'new@example.com')
    assert.match(apiKey, /^nfx_[0-9a-f]{12}_[0-9a-f]{64}$/)
    assert.equal(created.header('cache-control'), 'no-store')

    const shown = await client.get(`/api/users/${user.id}`).header(API_TOKEN_HEADER, admin.token)
    const listed = await client.get('/api/users').header(API_TOKEN_HEADER, admin.token)
    assert.notInclude(JSON.stringify(shown.body()), apiKey)
    assert.equal(shown.body().data.email, 'new@example.com')
    assert.notInclude(JSON.stringify(listed.body()), apiKey)

    const me = await client.get('/api/me').header(API_TOKEN_HEADER, apiKey)
    me.assertStatus(200)
    me.assertBodyContains({ email: 'new@example.com', role: Role.CONSUMER })
  })

  test('rejects duplicate e-mail and invalid role with 422', async ({ client }) => {
    const admin = await actor('a@example.com', Role.ADMIN)
    const dup = await client
      .post('/api/users')
      .header(API_TOKEN_HEADER, admin.token)
      .json({ email: 'A@example.com', role: Role.CONSUMER, fullName: null })
    dup.assertStatus(422)

    const bad = await client
      .post('/api/users')
      .header(API_TOKEN_HEADER, admin.token)
      .json({ email: 'z@example.com', role: 'ROOT', fullName: null })
    bad.assertStatus(422)
  })

  test('ADMIN changes role and deactivates; deactivated token stops working', async ({
    client,
  }) => {
    const admin = await actor('a@example.com', Role.ADMIN)
    const other = await actor('o@example.com', Role.CONSUMER)

    const promoted = await client
      .patch(`/api/users/${other.user.id}`)
      .header(API_TOKEN_HEADER, admin.token)
      .json({ role: Role.ADMIN })
    promoted.assertStatus(200)
    promoted.assertBodyContains({ data: { role: Role.ADMIN } })

    await client
      .patch(`/api/users/${other.user.id}`)
      .header(API_TOKEN_HEADER, admin.token)
      .json({ active: false })
    await expectStatus(client.get('/api/me').header(API_TOKEN_HEADER, other.token), 401)
  })

  test('an ADMIN cannot demote or deactivate themselves', async ({ client }) => {
    const admin = await actor('a@example.com', Role.ADMIN)
    await actor('b@example.com', Role.ADMIN)

    const demote = await client
      .patch(`/api/users/${admin.user.id}`)
      .header(API_TOKEN_HEADER, admin.token)
      .json({ role: Role.CONSUMER })
    demote.assertStatus(422)
    demote.assertBodyContains({ errors: [{ code: 'SELF_CHANGE' }] })

    const off = await client
      .patch(`/api/users/${admin.user.id}`)
      .header(API_TOKEN_HEADER, admin.token)
      .json({ active: false })
    off.assertStatus(422)
  })

  test('rotating a key returns a new token once and invalidates the old one', async ({
    client,
    assert,
  }) => {
    const admin = await actor('a@example.com', Role.ADMIN)
    const other = await actor('o@example.com', Role.CONSUMER)

    const rotated = await client
      .post(`/api/users/${other.user.id}/api-key`)
      .header(API_TOKEN_HEADER, admin.token)
    rotated.assertStatus(200)
    const { apiKey } = rotated.body()
    assert.notEqual(apiKey, other.token)
    await expectStatus(client.get('/api/me').header(API_TOKEN_HEADER, other.token), 401)
    await expectStatus(client.get('/api/me').header(API_TOKEN_HEADER, apiKey), 200)
  })

  test('404 for an unknown user and validated pagination', async ({ client }) => {
    const admin = await actor('a@example.com', Role.ADMIN)
    await expectStatus(client.get('/api/users/999999').header(API_TOKEN_HEADER, admin.token), 404)
    await expectStatus(
      client.get('/api/users?perPage=1000').header(API_TOKEN_HEADER, admin.token),
      422
    )
    const page = await client.get('/api/users?perPage=1').header(API_TOKEN_HEADER, admin.token)
    page.assertStatus(200)
    page.assertBodyContains({ metadata: { perPage: 1 } })
  })
})

async function expectStatus(
  request: PromiseLike<{ assertStatus(code: number): void }>,
  code: number
) {
  const response = await request
  response.assertStatus(code)
}
