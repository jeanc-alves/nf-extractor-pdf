import { test } from '@japa/runner'
import testUtils from '@adonisjs/core/services/test_utils'
import User from '#models/user'
import { Role, type RoleName } from '#enums/role'

test.group('UI /users', (group) => {
  group.each.setup(() => testUtils.db().withGlobalTransaction())

  const makeUser = (email: string, role: RoleName) => User.create({ email, role })

  test('anonymous visitors are redirected to /login', async ({ client }) => {
    const response = await client.get('/users').redirects(0)
    response.assertStatus(302)
    response.assertHeader('location', '/login')
  })

  test('a CONSUMER session gets 403 on every /users route', async ({ client }) => {
    const consumer = await makeUser('c@example.com', Role.CONSUMER)
    const target = await makeUser('t@example.com', Role.CONSUMER)

    const list = await client.get('/users').withInertia().loginAs(consumer)
    list.assertStatus(403)
    const create = await client
      .post('/users')
      .json({ email: 'n@example.com', role: Role.CONSUMER })
      .withCsrfToken()
      .loginAs(consumer)
    create.assertStatus(403)
    const rotate = await client
      .post(`/users/${target.id}/api-key`)
      .withCsrfToken()
      .loginAs(consumer)
    rotate.assertStatus(403)
  })

  test('an ADMIN session renders the users page', async ({ client }) => {
    const admin = await makeUser('a@example.com', Role.ADMIN)

    const response = await client.get('/users').withInertia().loginAs(admin)
    response.assertStatus(200)
    response.assertInertiaComponent('users/index')
  })
})
