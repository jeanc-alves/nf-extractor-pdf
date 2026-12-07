import { test } from '@japa/runner'
import testUtils from '@adonisjs/core/services/test_utils'
import ExtractionFailure from '#models/extraction_failure'
import Invoice from '#models/invoice'
import { Role } from '#enums/role'
import { API_TOKEN_HEADER } from '#enums/api_token'
import { makeActor } from '#tests/helpers/factories'
import { fixFakePdf, pdfBytes, restorePdf, useFakePdf } from '#tests/helpers/fake_pdf'

test.group('Files that could not be extracted', (group) => {
  group.each.setup(async () => {
    useFakePdf()
    return testUtils.db().withGlobalTransaction()
  })
  group.each.teardown(() => restorePdf())

  test('a failure keeps the partial data and the file, and the file can be viewed', async ({
    client,
    assert,
  }) => {
    const admin = await makeActor(Role.ADMIN)
    const content = pdfBytes('FIXABLE N:77')
    const upload = await client
      .post('/api/invoices')
      .header(API_TOKEN_HEADER, admin.token)
      .file('file', content, { filename: 'sem-total.pdf' })
    upload.assertStatus(200)
    assert.equal(upload.body().data[0].notes[0].status, 'NAO_EXTRAIDO')

    const failure = await ExtractionFailure.firstOrFail()
    assert.equal(failure.reason, 'CAMPOS_OBRIGATORIOS_AUSENTES')
    assert.deepEqual(failure.missing, ['totalCents'])
    assert.equal(failure.partial?.invoiceNumber, '77')
    assert.equal(failure.partial?.totalCents, null)

    const detail = await client
      .get(`/extraction-failures/${failure.id}`)
      .withInertia()
      .loginAs(admin.user)
    detail.assertStatus(200)
    detail.assertInertiaComponent('failures/show')

    const file = await client.get(`/extraction-failures/${failure.id}/file`).loginAs(admin.user)
    file.assertStatus(200)
    assert.isTrue(Buffer.from(file.response.body).equals(content))

    const consumer = await makeActor(Role.CONSUMER)
    const forbidden = await client.get(`/extraction-failures/${failure.id}`).loginAs(consumer.user)
    forbidden.assertStatus(403)
  })

  test('resending a failed file that is still unreadable updates the same failure', async ({
    client,
    assert,
  }) => {
    const admin = await makeActor(Role.ADMIN)
    const send = () =>
      client
        .post('/api/invoices')
        .header(API_TOKEN_HEADER, admin.token)
        .file('file', pdfBytes('FIXABLE N:78'), { filename: 'sem-total.pdf' })
    await send()
    await ExtractionFailure.query().update({ partial: null, missing: null })
    await send()

    const failures = await ExtractionFailure.all()
    assert.lengthOf(failures, 1)
    assert.equal(failures[0].partial?.invoiceNumber, '78')
    assert.deepEqual(failures[0].missing, ['totalCents'])
  })

  test('resending a failed file that can now be read creates the note and clears the failure', async ({
    client,
    assert,
  }) => {
    const admin = await makeActor(Role.ADMIN)
    const send = () =>
      client
        .post('/api/invoices')
        .header(API_TOKEN_HEADER, admin.token)
        .file('file', pdfBytes('FIXABLE N:79'), { filename: 'sem-total.pdf' })
    await send()
    assert.lengthOf(await ExtractionFailure.all(), 1)

    fixFakePdf()
    const second = await send()
    assert.equal(second.body().data[0].notes[0].status, 'EXTRAIDO')
    assert.lengthOf(await ExtractionFailure.all(), 0)
    const created = await Invoice.findByOrFail('invoiceNumber', '79')
    assert.equal(created.totalAmount, '152.50')

    const third = await send()
    assert.equal(third.body().data[0].notes[0].status, 'DUPLICADO')
  })
})
