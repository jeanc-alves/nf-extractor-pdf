import { test } from '@japa/runner'
import testUtils from '@adonisjs/core/services/test_utils'
import User from '#models/user'
import ApiKeyService from '#services/api_key_service'
import { Role } from '#enums/role'
import { API_TOKEN_HEADER } from '#enums/api_token'

test.group('API token authentication', (group) => {
  group.each.setup(() => testUtils.db().withGlobalTransaction())

  const service = new ApiKeyService()

  test('401 without the x-api-token header', async ({ client }) => {
    const response = await client.get('/api/me')
    response.assertStatus(401)
  })

  test('401 with an invalid token', async ({ client }) => {
    const response = await client.get('/api/me').header(API_TOKEN_HEADER, 'nfx_invalid')
    response.assertStatus(401)
  })

  test('200 with a valid token and returns the profile without secrets', async ({
    client,
    assert,
  }) => {
    const user = await User.create({ email: 'admin@example.com', role: Role.ADMIN })
    const { token } = await service.issue(user)

    const response = await client.get('/api/me').header(API_TOKEN_HEADER, token)
    response.assertStatus(200)
    response.assertBodyContains({ email: 'admin@example.com', role: Role.ADMIN })
    assert.notInclude(JSON.stringify(response.body()), token)
  })

  test('401 after the key is rotated', async ({ client }) => {
    const user = await User.create({ email: 'rot@example.com', role: Role.CONSUMER })
    const old = await service.issue(user)
    await service.issue(user)

    const response = await client.get('/api/me').header(API_TOKEN_HEADER, old.token)
    response.assertStatus(401)
  })

  test('401 for an inactive user', async ({ client }) => {
    const user = await User.create({ email: 'off@example.com', role: Role.CONSUMER, active: false })
    const { token } = await service.issue(user)

    const response = await client.get('/api/me').header(API_TOKEN_HEADER, token)
    response.assertStatus(401)
  })
})
