import { test } from '@japa/runner'
import testUtils from '@adonisjs/core/services/test_utils'
import { Role } from '#enums/role'
import { makeActor, makeInvoice, makeIssuer } from '#tests/helpers/factories'
import { ISSUER_CNPJ } from '#tests/helpers/pages'
import sharp from 'sharp'

const ADMIN_ONLY = ['/upload', '/market', '/coverage', '/extraction-failures', '/users']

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

  test('the detail page links to the neighbours of the filtered, sorted list', async ({
    client,
    assert,
  }) => {
    const { user } = await makeActor(Role.CONSUMER)
    const issuer = await makeIssuer(ISSUER_CNPJ, 'EMITENTE LTDA')
    const first = await makeInvoice(issuer, { invoiceNumber: '1', issueDate: '2026-09-01' })
    const second = await makeInvoice(issuer, { invoiceNumber: '2', issueDate: '2026-09-02' })
    const third = await makeInvoice(issuer, { invoiceNumber: '3', issueDate: '2026-09-03' })
    await makeInvoice(issuer, { invoiceNumber: '4', issueDate: '2026-09-04', confidence: 'ALERTA' })

    const middle = await client
      .get(`/invoices/${second.id}?confidence=OK`)
      .withInertia()
      .loginAs(user)
    assert.deepEqual(middle.inertiaProps.neighbours, { previousId: third.id, nextId: first.id })
    assert.equal(middle.inertiaProps.list.confidence, 'OK')

    const newest = await client
      .get(`/invoices/${third.id}?confidence=OK`)
      .withInertia()
      .loginAs(user)
    assert.deepEqual(newest.inertiaProps.neighbours, { previousId: null, nextId: second.id })

    const oldest = await client
      .get(`/invoices/${first.id}?confidence=OK`)
      .withInertia()
      .loginAs(user)
    assert.deepEqual(oldest.inertiaProps.neighbours, { previousId: second.id, nextId: null })

    const ascending = await client
      .get(`/invoices/${second.id}?direction=asc&perPage=1`)
      .withInertia()
      .loginAs(user)
    assert.equal(ascending.inertiaProps.neighbours.previousId, first.id)
    assert.equal(ascending.inertiaProps.list.page, 2)
    assert.equal(ascending.inertiaProps.list.perPage, 1)
  })

  test('the list accepts every page size offered, up to 150', async ({ client, assert }) => {
    const { user } = await makeActor(Role.CONSUMER)
    const issuer = await makeIssuer(ISSUER_CNPJ, 'EMITENTE LTDA')
    await makeInvoice(issuer)

    for (const size of [20, 50, 75, 100, 150]) {
      const response = await client.get(`/invoices?perPage=${size}`).withInertia().loginAs(user)
      response.assertStatus(200)
      assert.equal(response.inertiaProps.invoices.metadata.perPage, size)
    }
    const tooMany = await client.get('/invoices?perPage=151').withInertia().loginAs(user)
    assert.notEqual(tooMany.inertiaProps?.invoices?.metadata?.perPage, 151)
  })

  test('the root dashboard redirects to the invoice list', async ({ client }) => {
    const { user } = await makeActor(Role.CONSUMER)
    const response = await client.get('/dashboard').redirects(0).loginAs(user)
    response.assertStatus(302)
    response.assertHeader('location', '/invoices')
  })
})

test.group('UI market receipts', (group) => {
  group.each.setup(() => testUtils.db().withGlobalTransaction())

  test('an ADMIN sees the page and a photo is reported as OCR disabled in tests', async ({
    client,
  }) => {
    const { user } = await makeActor(Role.ADMIN)
    const page = await client.get('/market').withInertia().loginAs(user)
    page.assertStatus(200)
    page.assertInertiaComponent('market')

    const image = await sharp({
      create: { width: 40, height: 40, channels: 3, background: '#fff' },
    })
      .png()
      .toBuffer()
    const response = await client
      .post('/market')
      .withCsrfToken()
      .withInertia()
      .loginAs(user)
      .file('files', image, { filename: 'cupom.png' })
    response.assertStatus(200)
    response.assertInertiaPropsContains({
      results: [
        {
          filename: 'cupom.png',
          receipt: null,
          reason: 'OCR_DESLIGADO',
          rotation: null,
          mode: null,
          rawText: null,
        },
      ],
    })
  })
})
