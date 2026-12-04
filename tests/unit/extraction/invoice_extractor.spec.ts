import { test } from '@japa/runner'
import InvoiceExtractor from '#services/extraction/invoice_extractor'
import PdfJsTextExtractor, { InvalidPdfError } from '#services/extraction/pdf_text_extractor'
import type { PageText } from '#services/extraction/page_text'
import { danfeCells, pageOf, type Cell } from '#tests/helpers/pages'

class FakePdf extends PdfJsTextExtractor {
  constructor(private readonly result: PageText[] | Error) {
    super()
  }

  override async extract(): Promise<PageText[]> {
    if (this.result instanceof Error) throw this.result
    return this.result
  }
}

const PDF_BYTES = new TextEncoder().encode('%PDF-1.4 fake')
const run = (result: PageText[] | Error, bytes = PDF_BYTES) =>
  new InvoiceExtractor(new FakePdf(result)).extract(bytes)

test.group('InvoiceExtractor', () => {
  test('a valid DANFE page becomes one EXTRACTED result with confidence OK', async ({ assert }) => {
    const [result] = await run([pageOf(danfeCells())])
    assert.equal(result.status, 'EXTRACTED')
    if (result.status === 'EXTRACTED') {
      assert.equal(result.confidence, 'OK')
      assert.equal(result.invoice.totalCents, 15250)
    }
  })

  test('not a PDF, no text and unknown layout each report their own reason', async ({ assert }) => {
    assert.deepEqual(await run(new InvalidPdfError('x')), [{ status: 'FAILED', reason: 'NAO_PDF' }])
    const notPdf = new TextEncoder().encode('hello, I am not a pdf')
    assert.deepEqual(await run([pageOf(danfeCells())], notPdf), [
      { status: 'FAILED', reason: 'NAO_PDF' },
    ])
    assert.deepEqual(await run([pageOf([])]), [{ status: 'FAILED', reason: 'SEM_TEXTO' }])

    const unknown: Cell[] = [
      ['Gerado por um ERP qualquer sem rótulos reconhecíveis aqui', 0, 100, 300],
    ]
    assert.deepEqual(await run([pageOf(unknown)]), [
      { status: 'FAILED', reason: 'LAYOUT_NAO_RECONHECIDO' },
    ])
  })

  test('a missing required field fails the whole note instead of guessing', async ({ assert }) => {
    const withoutTotal = danfeCells().filter(([text]) => text !== '152,50')
    const [result] = await run([pageOf(withoutTotal)])

    assert.equal(result.status, 'FAILED')
    if (result.status === 'FAILED') {
      assert.equal(result.reason, 'CAMPOS_OBRIGATORIOS_AUSENTES')
      assert.deepEqual(result.missing, ['totalCents'])
    }
  })

  test('a continuation page with the same key does not create a second note', async ({
    assert,
  }) => {
    const results = await run([pageOf(danfeCells()), pageOf(danfeCells())])
    assert.lengthOf(results, 1)
  })

  test('different access keys in one PDF yield one result per note', async ({ assert }) => {
    const otherKey = danfeCells({ key: `${'9'.repeat(43)}0` })
    const results = await run([pageOf(danfeCells()), pageOf(otherKey)])
    assert.lengthOf(results, 2)
  })
})
