import { test } from '@japa/runner'
import testUtils from '@adonisjs/core/services/test_utils'
import { Role } from '#enums/role'
import { API_TOKEN_HEADER } from '#enums/api_token'
import { makeActor, makeInvoice, makeIssuer } from '#tests/helpers/factories'

async function expectStatus(
  pending: PromiseLike<{ assertStatus(code: number): void }>,
  code: number
) {
  const response = await pending
  response.assertStatus(code)
}

test.group('API read: /api/invoices', (group) => {
  group.each.setup(() => testUtils.db().withGlobalTransaction())

  async function seed() {
    const acme = await makeIssuer('11222333000181', 'ACME COMERCIO LTDA')
    const beta = await makeIssuer('45723174000110', 'BETA SERVICOS SA')
    await makeInvoice(acme, { invoiceNumber: '10', issueDate: '2026-09-01', totalAmount: '50.00' })
    await makeInvoice(acme, {
      invoiceNumber: '11',
      issueDate: '2026-09-15',
      totalAmount: '300.00',
      confidence: 'ALERTA',
      installments: [{ number: '001', dueDate: '2026-10-01', amount: '300.00' }],
    })
    await makeInvoice(beta, {
      invoiceNumber: '20',
      docType: 'NFSE',
      issueDate: '2026-10-05',
      totalAmount: '700.00',
    })
    return { acme, beta }
  }

  const get = async (client: any, token: string, url: string) =>
    client.get(url).header(API_TOKEN_HEADER, token)

  test('anonymous gets 401; both roles can read; coverage is ADMIN only', async ({ client }) => {
    const consumer = await makeActor(Role.CONSUMER)
    const admin = await makeActor(Role.ADMIN)

    await expectStatus(client.get('/api/invoices'), 401)
    await expectStatus(get(client, consumer.token, '/api/invoices'), 200)
    await expectStatus(get(client, admin.token, '/api/invoices'), 200)
    await expectStatus(get(client, consumer.token, '/api/coverage'), 403)
    await expectStatus(get(client, admin.token, '/api/coverage'), 200)
  })

  test('filters by issuer name, issuer document, number, type, confidence', async ({
    client,
    assert,
  }) => {
    await seed()
    const { token } = await makeActor(Role.CONSUMER)
    const numbers = async (query: string) => {
      const response = await get(client, token, `/api/invoices?${query}`)
      response.assertStatus(200)
      return response
        .body()
        .data.map((i: { invoiceNumber: string }) => i.invoiceNumber)
        .sort()
    }

    assert.deepEqual(await numbers('issuer=acme'), ['10', '11'])
    assert.deepEqual(await numbers('issuer=11.222.333'), ['10', '11'])
    assert.deepEqual(await numbers('issuer=45723174000110'), ['20'])
    assert.deepEqual(await numbers('number=11'), ['11'])
    assert.deepEqual(await numbers('docType=NFSE'), ['20'])
    assert.deepEqual(await numbers('confidence=ALERTA'), ['11'])
    assert.deepEqual(await numbers('branch=filial'), ['10', '11', '20'])
    assert.deepEqual(await numbers('branch=03404018001542'), ['10', '11', '20'])
  })

  test('filters by issue date and amount ranges', async ({ client, assert }) => {
    await seed()
    const { token } = await makeActor(Role.CONSUMER)
    const numbers = async (query: string) => {
      const response = await get(client, token, `/api/invoices?${query}`)
      return response
        .body()
        .data.map((i: { invoiceNumber: string }) => i.invoiceNumber)
        .sort()
    }

    assert.deepEqual(await numbers('issueFrom=2026-09-10&issueTo=2026-09-30'), ['11'])
    assert.deepEqual(await numbers('minAmount=100&maxAmount=400'), ['11'])
    assert.deepEqual(await numbers('minAmount=100'), ['11', '20'])
    assert.deepEqual(await numbers('issueTo=2026-09-01'), ['10'])
  })

  test('LIKE wildcards in the filter are literal, not patterns', async ({ client, assert }) => {
    await seed()
    const { token } = await makeActor(Role.CONSUMER)
    const response = await get(client, token, '/api/invoices?issuer=%25')
    assert.lengthOf(response.body().data, 0)
    const underscore = await get(client, token, '/api/invoices?issuer=A_ME')
    assert.lengthOf(underscore.body().data, 0)
  })

  test('sorts, paginates and validates the query string', async ({ client, assert }) => {
    await seed()
    const { token } = await makeActor(Role.CONSUMER)

    const sorted = await get(
      client,
      token,
      '/api/invoices?sort=totalAmount&direction=asc&perPage=2'
    )
    sorted.assertStatus(200)
    assert.deepEqual(
      sorted.body().data.map((i: { totalAmount: string }) => i.totalAmount),
      ['50.00', '300.00']
    )
    sorted.assertBodyContains({ metadata: { total: 3, perPage: 2, lastPage: 2 } })

    await expectStatus(get(client, token, '/api/invoices?perPage=1000'), 422)
    await expectStatus(get(client, token, '/api/invoices?issueFrom=01/09/2026'), 422)
    await expectStatus(get(client, token, '/api/invoices?docType=XYZ'), 422)
    await expectStatus(get(client, token, '/api/invoices?sort=password'), 422)
  })

  test('detail shows issuer and installments; unknown or non-numeric id is 404', async ({
    client,
    assert,
  }) => {
    const { acme } = await seed()
    const { token } = await makeActor(Role.CONSUMER)
    const list = await get(client, token, '/api/invoices?number=11')
    const id = list.body().data[0].id

    const detail = await get(client, token, `/api/invoices/${id}`)
    detail.assertStatus(200)
    const body = detail.body().data
    assert.equal(body.issuer.document, acme.document)
    assert.equal(body.issueDate, '2026-09-15')
    assert.deepEqual(
      body.installments.map((i: { amount: string }) => i.amount),
      ['300.00']
    )
    assert.equal(body.installments[0].dueDate, '2026-10-01')

    await expectStatus(get(client, token, '/api/invoices/999999'), 404)
    await expectStatus(get(client, token, '/api/invoices/abc'), 404)
  })
})

test.group('API read: export, issuers and coverage', (group) => {
  group.each.setup(() => testUtils.db().withGlobalTransaction())

  const get = async (client: any, token: string, url: string) =>
    client.get(url).header(API_TOKEN_HEADER, token)

  test('CSV export honours filters and neutralizes spreadsheet formulas', async ({
    client,
    assert,
  }) => {
    const acme = await makeIssuer('11222333000181', 'ACME, "O" COMERCIO')
    await makeInvoice(acme, { invoiceNumber: '1', branchName: '=HYPERLINK("http://x")' })
    await makeInvoice(acme, { invoiceNumber: '2', totalAmount: '999.00' })
    const { token } = await makeActor(Role.CONSUMER)

    const response = await get(client, token, '/api/invoices/export?minAmount=500')
    response.assertStatus(200)
    assert.include(response.header('content-type'), 'text/csv')
    assert.include(response.header('content-disposition'), 'attachment')
    const text = response.text()
    assert.isTrue(text.startsWith('﻿id,tipo,emitente_documento'))
    assert.include(text, '"ACME, ""O"" COMERCIO"')
    assert.include(text, '999.00')
    assert.notInclude(text, 'HYPERLINK')

    const all = await get(client, token, '/api/invoices/export')
    assert.include(all.text(), "'=HYPERLINK")
    assert.lengthOf(all.text().trim().split('\r\n'), 3)
  })

  test('lists issuers with counts and the invoices of one issuer by document', async ({
    client,
    assert,
  }) => {
    const acme = await makeIssuer('11222333000181', 'ACME LTDA')
    const beta = await makeIssuer('45723174000110', 'BETA SA')
    await makeInvoice(acme, { invoiceNumber: '1' })
    await makeInvoice(acme, { invoiceNumber: '2' })
    await makeInvoice(beta, { invoiceNumber: '3' })
    const { token } = await makeActor(Role.CONSUMER)

    const issuers = await get(client, token, '/api/issuers')
    issuers.assertStatus(200)
    const counts = Object.fromEntries(
      issuers
        .body()
        .data.map((i: { document: string; invoicesCount: number }) => [i.document, i.invoicesCount])
    )
    assert.deepEqual(counts, { '11222333000181': 2, '45723174000110': 1 })

    const filtered = await get(client, token, '/api/issuers?q=beta')
    assert.lengthOf(filtered.body().data, 1)

    const scoped = await get(client, token, '/api/issuers/11.222.333%2F0001-81/invoices')
    scoped.assertStatus(200)
    assert.sameMembers(
      scoped.body().data.map((i: { invoiceNumber: string }) => i.invoiceNumber),
      ['1', '2']
    )

    const sub = await get(client, token, '/api/issuers/11222333000181/invoices?number=2')
    assert.lengthOf(sub.body().data, 1)
    await expectStatus(get(client, token, '/api/issuers/00000000000000/invoices'), 404)
  })

  test('coverage counts filled fields over stored notes (ADMIN)', async ({ client, assert }) => {
    const acme = await makeIssuer('11222333000181', 'ACME LTDA')
    await makeInvoice(acme, { invoiceNumber: '1', confidence: 'ALERTA' })
    await makeInvoice(acme, {
      invoiceNumber: '2',
      docType: 'NFSE',
      branchDocument: null,
      branchName: null,
    })
    const { token } = await makeActor(Role.ADMIN)

    const response = await get(client, token, '/api/coverage')
    response.assertStatus(200)
    const body = response.body()
    assert.equal(body.invoices, 2)
    assert.deepEqual(body.byDocType, { DANFE: 1, NFSE: 1 })
    assert.deepEqual(body.byConfidence, { ALERTA: 1, OK: 1 })
    const branch = body.fields.find((f: { field: string }) => f.field === 'branchDocument')
    assert.deepEqual(branch, { field: 'branchDocument', filled: 1, percent: 50 })
  })
})
