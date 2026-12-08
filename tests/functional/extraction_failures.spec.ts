import { test } from '@japa/runner'
import testUtils from '@adonisjs/core/services/test_utils'
import ExtractionFailure from '#models/extraction_failure'
import Invoice from '#models/invoice'
import Issuer from '#models/issuer'
import { DateTime } from 'luxon'
import { Role } from '#enums/role'
import { API_TOKEN_HEADER } from '#enums/api_token'
import { makeActor } from '#tests/helpers/factories'
import { ISSUER_CNPJ } from '#tests/helpers/pages'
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

  test('failures can be filtered by type, reason and registration date', async ({
    client,
    assert,
  }) => {
    const admin = await makeActor(Role.ADMIN)
    const seed = (n: number, reason: string, docType: string | null, day: string) =>
      ExtractionFailure.create({
        filename: `f${n}.pdf`,
        fileSha256: String(n).padStart(64, '0'),
        reason,
        docType,
        missing: null,
        partial: null,
        uploadedBy: admin.user.id,
        createdAt: DateTime.fromISO(`${day}T15:30:00`),
      })
    await seed(1, 'CAMPOS_OBRIGATORIOS_AUSENTES', 'DANFE', '2026-12-01')
    await seed(2, 'CAMPOS_OBRIGATORIOS_AUSENTES', 'NFSE', '2026-12-05')
    await seed(3, 'SEM_TEXTO', null, '2026-12-05')
    await seed(4, 'LAYOUT_NAO_RECONHECIDO', null, '2026-12-08')

    const names = async (qs: string) => {
      const response = await client
        .get(`/api/extraction-failures?${qs}`)
        .header(API_TOKEN_HEADER, admin.token)
      response.assertStatus(200)
      return response
        .body()
        .data.map((f: { filename: string }) => f.filename)
        .sort()
    }

    assert.deepEqual(await names(''), ['f1.pdf', 'f2.pdf', 'f3.pdf', 'f4.pdf'])
    assert.deepEqual(await names('docType=DANFE'), ['f1.pdf'])
    assert.deepEqual(await names('docType=NAO_IDENTIFICADO'), ['f3.pdf', 'f4.pdf'])
    assert.deepEqual(await names('reason=CAMPOS_OBRIGATORIOS_AUSENTES'), ['f1.pdf', 'f2.pdf'])
    assert.deepEqual(await names('createdFrom=2026-12-05&createdTo=2026-12-05'), [
      'f2.pdf',
      'f3.pdf',
    ])
    assert.deepEqual(await names('createdFrom=2026-12-02'), ['f2.pdf', 'f3.pdf', 'f4.pdf'])
    assert.deepEqual(await names('reason=SEM_TEXTO&createdTo=2026-12-04'), [])
    assert.deepEqual(await names('reason=&docType='), ['f1.pdf', 'f2.pdf', 'f3.pdf', 'f4.pdf'])

    const invalid = await client
      .get('/api/extraction-failures?reason=QUALQUER')
      .header(API_TOKEN_HEADER, admin.token)
    invalid.assertStatus(422)

    const page = await client
      .get('/extraction-failures?reason=SEM_TEXTO')
      .withInertia()
      .loginAs(admin.user)
    page.assertStatus(200)
    page.assertInertiaPropsContains({ filters: { reason: 'SEM_TEXTO' } })
  })

  test('the detail page navigates only among the filtered failures', async ({ client }) => {
    const admin = await makeActor(Role.ADMIN)
    const seed = (n: number, reason: string) =>
      ExtractionFailure.create({
        filename: `n${n}.pdf`,
        fileSha256: String(n + 100).padStart(64, '0'),
        reason,
        docType: null,
        missing: null,
        partial: null,
        uploadedBy: admin.user.id,
      })
    const first = await seed(1, 'SEM_TEXTO')
    const other = await seed(2, 'LAYOUT_NAO_RECONHECIDO')
    const second = await seed(3, 'SEM_TEXTO')
    const third = await seed(4, 'SEM_TEXTO')

    const open = async (id: number, qs: string) => {
      const response = await client
        .get(`/extraction-failures/${id}?${qs}`)
        .withInertia()
        .loginAs(admin.user)
      response.assertStatus(200)
      return response
    }

    const middle = await open(second.id, 'reason=SEM_TEXTO')
    middle.assertInertiaPropsContains({
      neighbours: { previousId: third.id, nextId: first.id },
      list: { reason: 'SEM_TEXTO', page: 1 },
    })

    const newest = await open(third.id, 'reason=SEM_TEXTO')
    newest.assertInertiaPropsContains({ neighbours: { previousId: null, nextId: second.id } })

    const oldest = await open(first.id, 'reason=SEM_TEXTO&perPage=1')
    oldest.assertInertiaPropsContains({
      neighbours: { previousId: second.id, nextId: null },
      list: { page: 3, perPage: 1 },
    })

    const unfiltered = await open(other.id, '')
    unfiltered.assertInertiaPropsContains({
      neighbours: { previousId: second.id, nextId: first.id },
    })
  })

  test('a note that lacks only the issuer name fails unless the document is already registered', async ({
    client,
    assert,
  }) => {
    const admin = await makeActor(Role.ADMIN)
    const send = (name: string) =>
      client
        .post('/api/invoices')
        .header(API_TOKEN_HEADER, admin.token)
        .file('file', pdfBytes(`NONAME N:${name}`), { filename: `${name}.pdf` })

    const unknown = await send('1')
    assert.equal(unknown.body().data[0].notes[0].status, 'NAO_EXTRAIDO')
    assert.deepEqual(unknown.body().data[0].notes[0].missing, ['issuerName'])
    assert.equal(
      await Invoice.query()
        .count('* as total')
        .then((rows) => Number(rows[0].$extras.total)),
      0
    )

    const issuer = await Issuer.create({
      document: ISSUER_CNPJ,
      documentType: 'CNPJ',
      corporateName: 'ACME COMERCIO LTDA',
    })
    const known = await send('2')
    const note = known.body().data[0].notes[0]
    assert.equal(note.status, 'EXTRAIDO')
    assert.equal(note.confidence, 'ALERTA')
    assert.include(note.warnings, 'ISSUER_NAME_FROM_REGISTRY')
    const invoice = await Invoice.findOrFail(note.invoiceId)
    assert.equal(invoice.issuerId, issuer.id)
    assert.equal(
      await Issuer.query()
        .count('* as total')
        .then((rows) => Number(rows[0].$extras.total)),
      1
    )
  })
})
