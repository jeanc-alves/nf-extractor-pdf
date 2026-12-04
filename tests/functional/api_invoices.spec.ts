import { test } from '@japa/runner'
import sharp from 'sharp'
import db from '@adonisjs/lucid/services/db'
import testUtils from '@adonisjs/core/services/test_utils'
import ExtractionFailure from '#models/extraction_failure'
import Invoice from '#models/invoice'
import Issuer from '#models/issuer'
import User from '#models/user'
import ApiKeyService from '#services/api_key_service'
import { Role, type RoleName } from '#enums/role'
import { API_TOKEN_HEADER } from '#enums/api_token'
import { pdfBytes, restorePdf, useFakePdf } from '#tests/helpers/fake_pdf'
import { ISSUER_CNPJ } from '#tests/helpers/pages'

const OTHER_ISSUER = '45723174000110'

test.group('API /api/invoices upload', (group) => {
  group.each.setup(async () => {
    useFakePdf()
    return testUtils.db().withGlobalTransaction()
  })
  group.each.teardown(() => restorePdf())

  const keys = new ApiKeyService()
  async function actor(email: string, role: RoleName) {
    const user = await User.create({ email, role })
    const { token } = await keys.issue(user)
    return { user, token }
  }

  test('only an authenticated ADMIN may upload; CONSUMER gets 403, anonymous 401', async ({
    client,
  }) => {
    const consumer = await actor('c@example.com', Role.CONSUMER)
    const file = pdfBytes('N:1')

    const anonymous = await client.post('/api/invoices').file('file', file, { filename: 'a.pdf' })
    anonymous.assertStatus(401)
    const forbidden = await client
      .post('/api/invoices')
      .header(API_TOKEN_HEADER, consumer.token)
      .file('file', file, { filename: 'a.pdf' })
    forbidden.assertStatus(403)
    const batch = await client
      .post('/api/invoices/batch')
      .header(API_TOKEN_HEADER, consumer.token)
      .file('files', file, { filename: 'a.pdf' })
    batch.assertStatus(403)
    const failures = await client
      .get('/api/extraction-failures')
      .header(API_TOKEN_HEADER, consumer.token)
    failures.assertStatus(403)
  })

  test('a valid note is persisted under its issuer with exact amounts', async ({
    client,
    assert,
  }) => {
    const admin = await actor('a@example.com', Role.ADMIN)
    const response = await client
      .post('/api/invoices')
      .header(API_TOKEN_HEADER, admin.token)
      .file('file', pdfBytes('N:123'), { filename: 'nota.pdf' })

    response.assertStatus(201)
    const [outcome] = response.body().data
    assert.equal(outcome.filename, 'nota.pdf')
    assert.equal(outcome.notes[0].status, 'EXTRAIDO')
    assert.equal(outcome.notes[0].confidence, 'OK')

    const invoice = await Invoice.query().preload('issuer').firstOrFail()
    assert.deepEqual(invoice.warnings, [])
    const raw = await db.rawQuery('SELECT jsonb_typeof(warnings) AS kind FROM invoices')
    assert.equal(raw.rows[0].kind, 'array')
    assert.equal(invoice.issuer.document, ISSUER_CNPJ)
    assert.equal(invoice.issuer.documentType, 'CNPJ')
    assert.equal(invoice.invoiceNumber, '123')
    assert.equal(invoice.totalAmount, '152.50')
    assert.equal(invoice.discount, '5.00')
    assert.isNull(invoice.surcharge)
    assert.equal(invoice.issueDate.toISODate(), '2026-09-02')
    assert.equal(invoice.uploadedBy, admin.user.id)
  })

  test('re-sending the same file, or the same note in another file, is DUPLICADO', async ({
    client,
    assert,
  }) => {
    const admin = await actor('a@example.com', Role.ADMIN)
    const send = (content: string) =>
      client
        .post('/api/invoices')
        .header(API_TOKEN_HEADER, admin.token)
        .file('file', pdfBytes(content), { filename: 'nota.pdf' })

    const first = await send('N:7')
    first.assertStatus(201)
    const sameFile = await send('N:7')
    sameFile.assertStatus(200)
    assert.equal(sameFile.body().data[0].notes[0].status, 'DUPLICADO')

    const sameNoteOtherBytes = await send('N:7 extra bytes')
    sameNoteOtherBytes.assertStatus(200)
    assert.equal(sameNoteOtherBytes.body().data[0].notes[0].status, 'DUPLICADO')

    assert.lengthOf(await Invoice.all(), 1)
  })

  test('a batch reports each file; failures are stored once and listed to ADMIN', async ({
    client,
    assert,
  }) => {
    const admin = await actor('a@example.com', Role.ADMIN)
    const send = () =>
      client
        .post('/api/invoices/batch')
        .header(API_TOKEN_HEADER, admin.token)
        .file('files', pdfBytes('N:1'), { filename: 'one.pdf' })
        .file('files', pdfBytes('N:2@' + OTHER_ISSUER), { filename: 'two.pdf' })
        .file('files', pdfBytes('NOTEXT'), { filename: 'scan.pdf' })
        .file('files', pdfBytes('CORRUPT'), { filename: 'corrupt.pdf' })
        .file('files', Buffer.from('not a pdf at all'), { filename: 'fake.pdf' })

    const first = await send()
    first.assertStatus(201)
    const statuses = first
      .body()
      .data.map((f: { notes: { status: string }[] }) => f.notes[0].status)
    assert.deepEqual(statuses, [
      'EXTRAIDO',
      'EXTRAIDO',
      'NAO_EXTRAIDO',
      'NAO_EXTRAIDO',
      'NAO_EXTRAIDO',
    ])

    const second = await send()
    second.assertStatus(200)

    assert.lengthOf(await Invoice.all(), 2)
    assert.lengthOf(await Issuer.all(), 2)
    const failures = await ExtractionFailure.query().orderBy('filename')
    assert.deepEqual(
      failures.map((f) => f.reason),
      ['NAO_PDF', 'SEM_TEXTO']
    )

    const listed = await client
      .get('/api/extraction-failures')
      .header(API_TOKEN_HEADER, admin.token)
    listed.assertStatus(200)
    assert.lengthOf(listed.body().data, 2)
  })

  test('one PDF with two access keys becomes two notes', async ({ client, assert }) => {
    const admin = await actor('a@example.com', Role.ADMIN)
    const response = await client
      .post('/api/invoices')
      .header(API_TOKEN_HEADER, admin.token)
      .file('file', pdfBytes('N:10,11'), { filename: 'duas.pdf' })

    response.assertStatus(201)
    assert.lengthOf(response.body().data[0].notes, 2)
    assert.lengthOf(await Invoice.all(), 2)
  })

  test('rejects wrong extension and empty or oversized single uploads', async ({
    client,
    assert,
  }) => {
    const admin = await actor('a@example.com', Role.ADMIN)

    const wrongExt = await client
      .post('/api/invoices')
      .header(API_TOKEN_HEADER, admin.token)
      .file('file', pdfBytes('N:1'), { filename: 'nota.txt' })
    wrongExt.assertStatus(200)
    assert.equal(wrongExt.body().data[0].notes[0].reason, 'ARQUIVO_INVALIDO')
    assert.lengthOf(await Invoice.all(), 0)

    const none = await client.post('/api/invoices').header(API_TOKEN_HEADER, admin.token)
    none.assertStatus(422)

    const twoInSingle = await client
      .post('/api/invoices')
      .header(API_TOKEN_HEADER, admin.token)
      .file('file', pdfBytes('N:1'), { filename: 'a.pdf' })
      .file('file', pdfBytes('N:2'), { filename: 'b.pdf' })
    twoInSingle.assertStatus(422)
    assert.lengthOf(await Invoice.all(), 0)
  })

  test('a batch has no limit on the number of files', async ({ client, assert }) => {
    const admin = await actor('a@example.com', Role.ADMIN)
    const total = 45
    const request = client.post('/api/invoices/batch').header(API_TOKEN_HEADER, admin.token)
    for (let i = 1; i <= total; i++) {
      request.file('files', pdfBytes(`N:${i}`), { filename: `f${i}.pdf` })
    }
    const response = await request
    response.assertStatus(201)
    assert.lengthOf(response.body().data, total)
    assert.lengthOf(await Invoice.all(), total)
  })
})

test.group('API /api/invoices image upload', (group) => {
  group.each.setup(() => testUtils.db().withGlobalTransaction())

  test('an image is accepted by extension and content, and reported while OCR is off', async ({
    client,
    assert,
  }) => {
    const keys = new ApiKeyService()
    const admin = await User.create({ email: 'img@example.com', role: Role.ADMIN })
    const { token } = await keys.issue(admin)
    const png = await sharp({
      create: { width: 20, height: 20, channels: 3, background: '#ffffff' },
    })
      .png()
      .toBuffer()

    const response = await client
      .post('/api/invoices')
      .header(API_TOKEN_HEADER, token)
      .file('file', png, { filename: 'nota.png' })

    response.assertStatus(200)
    assert.equal(response.body().data[0].notes[0].reason, 'IMAGEM_SEM_OCR')
    assert.lengthOf(await Invoice.all(), 0)
  })
})
