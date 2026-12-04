import { test } from '@japa/runner'
import testUtils from '@adonisjs/core/services/test_utils'
import Invoice from '#models/invoice'
import { Role } from '#enums/role'
import { makeActor } from '#tests/helpers/factories'
import { pdfBytes, restorePdf, useFakePdf } from '#tests/helpers/fake_pdf'
import { ISSUER_CNPJ_FORMATTED } from '#tests/helpers/pages'
import type { Page } from 'playwright'

async function login(page: Page, email: string, token: string) {
  await page.goto('/login')
  await page.locator('input[name="email"]').fill(email)
  await page.locator('input[name="apiKey"]').fill(token)
  await page.getByRole('button', { name: /entrar/i }).click()
  await page.waitForURL('**/invoices')
}

test.group('Browser: roles and upload', (group) => {
  group.each.setup(async () => {
    useFakePdf()
    return testUtils.db().truncate()
  })
  group.each.teardown(() => restorePdf())

  test('ADMIN uploads a PDF and finds the note in the list and detail', async ({
    visit,
    assert,
  }) => {
    const admin = await makeActor(Role.ADMIN, 'admin@e2e.test')
    const page = await visit('/login')
    await login(page, 'admin@e2e.test', admin.token)

    await page.getByRole('link', { name: 'Upload' }).click()
    await page.locator('input[type="file"]').setInputFiles({
      name: 'nota.pdf',
      mimeType: 'application/pdf',
      buffer: pdfBytes('N:321'),
    })
    await page.getByRole('button', { name: 'Enviar' }).click()
    await page.getByRole('cell', { name: 'Extraída', exact: true }).waitFor()

    await page.getByRole('link', { name: 'Notas' }).click()
    await page.waitForURL('**/invoices')
    assert.include(await page.locator('tbody').innerText(), ISSUER_CNPJ_FORMATTED)

    await page.getByRole('link', { name: 'Detalhes' }).first().click()
    await page.waitForURL(/\/invoices\/\d+/)
    assert.include(await page.locator('h1').innerText(), '321')
  })

  test('ADMIN uploads several PDFs in one submission and every one is processed', async ({
    visit,
    assert,
  }) => {
    const admin = await makeActor(Role.ADMIN, 'multi@e2e.test')
    const page = await visit('/login')
    await login(page, 'multi@e2e.test', admin.token)

    await page.getByRole('link', { name: 'Upload' }).click()
    await page.locator('input[type="file"]').setInputFiles(
      [1, 2, 3].map((number) => ({
        name: `nota-${number}.pdf`,
        mimeType: 'application/pdf',
        buffer: pdfBytes(`N:${number}`),
      }))
    )
    await page.getByRole('button', { name: 'Enviar' }).click()
    await page.getByRole('heading', { name: 'Resultado' }).waitFor()

    assert.equal(await page.locator('tbody tr').count(), 3)
    assert.equal(
      await Invoice.query()
        .count('* as total')
        .firstOrFail()
        .then((row) => Number(row.$extras.total)),
      3
    )
  })

  test('CONSUMER sees only the invoice menu and is blocked from /upload', async ({
    visit,
    assert,
  }) => {
    const consumer = await makeActor(Role.CONSUMER, 'consumer@e2e.test')
    const page = await visit('/login')
    await login(page, 'consumer@e2e.test', consumer.token)

    assert.equal(await page.getByRole('link', { name: 'Upload' }).count(), 0)
    assert.equal(await page.getByRole('link', { name: 'Usuários' }).count(), 0)

    const response = await page.goto('/upload')
    assert.equal(response?.status(), 403)
  })

  test('a wrong key keeps the visitor on the login page', async ({ visit, assert }) => {
    const page = await visit('/login')
    await page.locator('input[name="email"]').fill('nobody@e2e.test')
    await page.locator('input[name="apiKey"]').fill('nfx_000000000000_' + '0'.repeat(64))
    await page.getByRole('button', { name: /entrar/i }).click()
    await page.waitForLoadState('networkidle')
    assert.include(page.url(), '/login')
  })
})
