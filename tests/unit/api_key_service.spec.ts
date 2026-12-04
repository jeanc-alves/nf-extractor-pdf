import { test } from '@japa/runner'
import testUtils from '@adonisjs/core/services/test_utils'
import ApiKey from '#models/api_key'
import User from '#models/user'
import ApiKeyService from '#services/api_key_service'
import { Role } from '#enums/role'

test.group('ApiKeyService', (group) => {
  group.each.setup(() => testUtils.db().withGlobalTransaction())

  const service = new ApiKeyService()
  const createUser = (email = 'a@example.com', active = true) =>
    User.create({ email, role: Role.CONSUMER, active })

  test('issue returns the token once and stores only its hash', async ({ assert }) => {
    const user = await createUser()
    const { token, prefix } = await service.issue(user)

    assert.match(token, /^nfx_[0-9a-f]{12}_[0-9a-f]{64}$/)
    const stored = await ApiKey.findByOrFail('prefix', prefix)
    assert.notInclude(stored.keyHash, token)
    assert.lengthOf(stored.keyHash, 64)
    assert.notInclude(JSON.stringify(stored.serialize()), token.split('_')[2])
  })

  test('authenticate resolves the owner of a valid token', async ({ assert }) => {
    const user = await createUser()
    const { token } = await service.issue(user)

    const found = await service.authenticate(token)
    assert.equal(found?.id, user.id)
    const stored = await ApiKey.findByOrFail('userId', user.id)
    assert.isNotNull(stored.lastUsedAt)
  })

  test('issuing a new key revokes the previous one', async ({ assert }) => {
    const user = await createUser()
    const first = await service.issue(user)
    const second = await service.issue(user)

    assert.isNull(await service.authenticate(first.token))
    const current = await service.authenticate(second.token)
    assert.equal(current?.id, user.id)
  })

  test('rejects malformed, unknown and tampered tokens', async ({ assert }) => {
    const user = await createUser()
    const { token } = await service.issue(user)
    const tampered = `${token.slice(0, -1)}${token.endsWith('0') ? '1' : '0'}`

    assert.isNull(await service.authenticate('garbage'))
    assert.isNull(await service.authenticate(`nfx_${'0'.repeat(12)}_${'0'.repeat(64)}`))
    assert.isNull(await service.authenticate(tampered))
  })

  test('rejects tokens of inactive users and after revokeAll', async ({ assert }) => {
    const inactive = await createUser('off@example.com', false)
    const issued = await service.issue(inactive)
    assert.isNull(await service.authenticate(issued.token))

    const user = await createUser('on@example.com')
    const { token } = await service.issue(user)
    await service.revokeAll(user)
    assert.isNull(await service.authenticate(token))
  })
})
