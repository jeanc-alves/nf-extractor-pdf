import { test } from '@japa/runner'
import testUtils from '@adonisjs/core/services/test_utils'
import User from '#models/user'
import ApiKeyService from '#services/api_key_service'
import { Role } from '#enums/role'

test.group('UI login', (group) => {
  group.each.setup(() => testUtils.db().withGlobalTransaction())

  const keys = new ApiKeyService()

  test('valid e-mail and key log in and redirect to the dashboard', async ({ client }) => {
    const user = await User.create({ email: 'a@example.com', role: Role.ADMIN })
    const { token } = await keys.issue(user)

    const response = await client
      .post('/login')
      .json({ email: 'A@example.com', apiKey: token })
      .withCsrfToken()
      .redirects(0)
    response.assertStatus(302)
    response.assertHeader('location', '/dashboard')
  })

  test('a valid key with someone else’s e-mail is rejected', async ({ client }) => {
    const user = await User.create({ email: 'a@example.com', role: Role.ADMIN })
    await User.create({ email: 'b@example.com', role: Role.CONSUMER })
    const { token } = await keys.issue(user)

    const response = await client
      .post('/login')
      .json({ email: 'b@example.com', apiKey: token })
      .header('referer', '/login')
      .withCsrfToken()
      .redirects(0)
    response.assertStatus(302)
    response.assertHeader('location', '/login')
  })

  test('an invalid key goes back to the login with an apiKey error', async ({ client }) => {
    const response = await client
      .post('/login')
      .json({ email: 'a@example.com', apiKey: 'nfx_bad' })
      .header('referer', '/login')
      .withCsrfToken()
      .redirects(0)
    response.assertStatus(302)
    response.assertHeader('location', '/login')
  })
})
