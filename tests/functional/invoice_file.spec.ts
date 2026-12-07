import { test } from '@japa/runner'
import testUtils from '@adonisjs/core/services/test_utils'
import Invoice from '#models/invoice'
import { Role } from '#enums/role'
import { API_TOKEN_HEADER } from '#enums/api_token'
import { makeActor, makeInvoice, makeIssuer } from '#tests/helpers/factories'
import { ISSUER_CNPJ } from '#tests/helpers/pages'
import { pdfBytes, restorePdf, useFakePdf } from '#tests/helpers/fake_pdf'

test.group('Original file of an invoice', (group) => {
  group.each.setup(async () => {
    useFakePdf()
    return testUtils.db().withGlobalTransaction()
  })
  group.each.teardown(() => restorePdf())

  test('an uploaded PDF is stored and shown inline on the detail page', async ({
    client,
    assert,
  }) => {
    const admin = await makeActor(Role.ADMIN)
    const content = pdfBytes('N:4242')
    const upload = await client
      .post('/api/invoices')
      .header(API_TOKEN_HEADER, admin.token)
      .file('file', content, { filename: 'nota.pdf' })
    upload.assertStatus(201)
    const invoice = await Invoice.findByOrFail('invoiceNumber', '4242')

    const consumer = await makeActor(Role.CONSUMER)
    const file = await client.get(`/invoices/${invoice.id}/file`).loginAs(consumer.user)
    file.assertStatus(200)
    file.assertHeader('content-type', 'application/pdf')
    assert.include(String(file.header('content-disposition')), 'inline')
    assert.equal(file.header('x-frame-options'), 'SAMEORIGIN')
    assert.isTrue(Buffer.from(file.response.body).equals(content))
  })

  test('the API serves the original file with x-api-token to a CONSUMER', async ({
    client,
    assert,
  }) => {
    const admin = await makeActor(Role.ADMIN)
    const content = pdfBytes('N:5151')
    await client
      .post('/api/invoices')
      .header(API_TOKEN_HEADER, admin.token)
      .file('file', content, { filename: 'nota.pdf' })
    const invoice = await Invoice.findByOrFail('invoiceNumber', '5151')

    const consumer = await makeActor(Role.CONSUMER)
    const file = await client
      .get(`/api/invoices/${invoice.id}/file`)
      .header(API_TOKEN_HEADER, consumer.token)
    file.assertStatus(200)
    file.assertHeader('content-type', 'application/pdf')
    assert.isTrue(Buffer.from(file.response.body).equals(content))

    const anonymous = await client.get(`/api/invoices/${invoice.id}/file`)
    anonymous.assertStatus(401)
  })

  test('a note without a stored file answers 404', async ({ client }) => {
    const { user } = await makeActor(Role.ADMIN)
    const issuer = await makeIssuer(ISSUER_CNPJ, 'EMITENTE LTDA')
    const invoice = await makeInvoice(issuer)

    const response = await client.get(`/invoices/${invoice.id}/file`).loginAs(user)
    response.assertStatus(404)
  })

  test('anonymous visitors are redirected to the login', async ({ client }) => {
    const response = await client.get('/invoices/1/file').redirects(0)
    response.assertStatus(302)
    response.assertHeader('location', '/login')
  })
})
