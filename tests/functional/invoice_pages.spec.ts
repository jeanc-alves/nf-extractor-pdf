import { test } from '@japa/runner'
import testUtils from '@adonisjs/core/services/test_utils'
import { Role } from '#enums/role'
import { makeActor, makeInvoice, makeIssuer } from '#tests/helpers/factories'
import { ISSUER_CNPJ } from '#tests/helpers/pages'

const ADMIN_ONLY = ['/upload', '/coverage', '/extraction-failures', '/users']

test.group('UI invoice pages', (group) => {
  group.each.setup(() => testUtils.db().withGlobalTransaction())

  test('anonymous visitors are redirected to /login on every page', async ({ client }) => {
    for (const path of ['/invoices', '/invoices/1', '/invoices/export', ...ADMIN_ONLY]) {
      const response = await client.get(path).redirects(0)
      response.assertStatus(302)
      response.assertHeader('location', '/login')
    }
  })

  test('a CONSUMER reads invoices but gets 403 on admin pages', async ({ client }) => {
    const { user } = await makeActor(Role.CONSUMER)
    const issuer = await makeIssuer(ISSUER_CNPJ, 'EMITENTE LTDA')
    const invoice = await makeInvoice(issuer)

    const list = await client.get('/invoices').withInertia().loginAs(user)
    list.assertStatus(200)
    list.assertInertiaComponent('invoices/index')

    const detail = await client.get(`/invoices/${invoice.id}`).withInertia().loginAs(user)
    detail.assertStatus(200)
    detail.assertInertiaComponent('invoices/show')

    const csv = await client.get('/invoices/export').loginAs(user)
    csv.assertStatus(200)

    for (const path of ADMIN_ONLY) {
      const response = await client.get(path).withInertia().loginAs(user)
      response.assertStatus(403)
    }
  })

  test('an ADMIN renders every page', async ({ client }) => {
    const { user } = await makeActor(Role.ADMIN)
    const expected: Record<string, string> = {
      '/upload': 'upload',
      '/coverage': 'coverage',
      '/extraction-failures': 'failures/index',
      '/users': 'users/index',
    }
    for (const [path, component] of Object.entries(expected)) {
      const response = await client.get(path).withInertia().loginAs(user)
      response.assertStatus(200)
      response.assertInertiaComponent(component)
    }
  })

  test('the list treats empty GET filters as not informed and applies the others', async ({
    client,
    assert,
  }) => {
    const { user } = await makeActor(Role.CONSUMER)
    const issuer = await makeIssuer(ISSUER_CNPJ, 'EMITENTE LTDA')
    await makeInvoice(issuer, { invoiceNumber: '10' })
    await makeInvoice(issuer, { invoiceNumber: '20' })

    const all = await client
      .get('/invoices?issuer=&number=&docType=&minAmount=')
      .withInertia()
      .loginAs(user)
    all.assertStatus(200)
    assert.lengthOf(all.inertiaProps.invoices.data, 2)

    const one = await client.get('/invoices?number=20').withInertia().loginAs(user)
    assert.lengthOf(one.inertiaProps.invoices.data, 1)
    assert.equal(one.inertiaProps.invoices.data[0].invoiceNumber, '20')
  })

  test('the root dashboard redirects to the invoice list', async ({ client }) => {
    const { user } = await makeActor(Role.CONSUMER)
    const response = await client.get('/dashboard').redirects(0).loginAs(user)
    response.assertStatus(302)
    response.assertHeader('location', '/invoices')
  })
})
