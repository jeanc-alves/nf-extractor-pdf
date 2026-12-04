import { test } from '@japa/runner'
import InvoiceExtractor, { OCR_WARNING } from '#services/extraction/invoice_extractor'
import OcrTextExtractor, {
  OcrUnavailableError,
  wordsToItems,
} from '#services/extraction/ocr_text_extractor'
import env from '#start/env'
import type { Block } from 'tesseract.js'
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

class FakeOcr extends OcrTextExtractor {
  calls = 0

  constructor(private readonly result: PageText[] | Error) {
    super()
  }

  override async extract(): Promise<PageText[]> {
    return this.read()
  }

  override async extractImage(): Promise<PageText[]> {
    return this.read()
  }

  private read(): PageText[] {
    this.calls++
    if (this.result instanceof Error) throw this.result
    return this.result
  }
}

const NO_OCR = new FakeOcr([])
const PDF_BYTES = new TextEncoder().encode('%PDF-1.4 fake')
const run = (result: PageText[] | Error, bytes = PDF_BYTES, ocr: OcrTextExtractor = NO_OCR) =>
  new InvoiceExtractor(new FakePdf(result), ocr).extract(bytes)

async function withOcrEnabled<T>(enabled: boolean, action: () => Promise<T>): Promise<T> {
  const previous = env.get('OCR_ENABLED')
  env.set('OCR_ENABLED', enabled)
  try {
    return await action()
  } finally {
    env.set('OCR_ENABLED', previous)
  }
}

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

test.group('InvoiceExtractor OCR', () => {
  const imageOnly = [pageOf([])]

  test('OCR is not used when disabled; the PDF stays SEM_TEXTO', async ({ assert }) => {
    const ocr = new FakeOcr([pageOf(danfeCells())])
    const results = await withOcrEnabled(false, () => run(imageOnly, PDF_BYTES, ocr))
    assert.deepEqual(results, [{ status: 'FAILED', reason: 'SEM_TEXTO' }])
    assert.equal(ocr.calls, 0)
  })

  test('an image-only PDF read by OCR becomes an ALERTA note flagged as OCR', async ({
    assert,
  }) => {
    const ocr = new FakeOcr([pageOf(danfeCells())])
    const [result] = await withOcrEnabled(true, () => run(imageOnly, PDF_BYTES, ocr))
    assert.equal(result.status, 'EXTRACTED')
    if (result.status === 'EXTRACTED') {
      assert.equal(result.confidence, 'ALERTA')
      assert.include(result.warnings, OCR_WARNING)
      assert.equal(result.invoice.totalCents, 15250)
    }
  })

  test('a text layer with no recognizable layout also gets an OCR attempt', async ({ assert }) => {
    const junk = [pageOf([['Texto solto sem nenhum layout conhecido de nota fiscal', 10, 10, 300]])]
    const ocr = new FakeOcr([pageOf(danfeCells())])

    const [viaOcr] = await withOcrEnabled(true, () => run(junk, PDF_BYTES, ocr))
    assert.equal(viaOcr.status === 'EXTRACTED' && viaOcr.confidence, 'ALERTA')
    assert.equal(ocr.calls, 1)

    const [without] = await withOcrEnabled(false, () => run(junk, PDF_BYTES, new FakeOcr([])))
    assert.deepEqual(without, { status: 'FAILED', reason: 'LAYOUT_NAO_RECONHECIDO' })
  })

  test('OCR that finds no text, or is unavailable, keeps SEM_TEXTO', async ({ assert }) => {
    const empty = await withOcrEnabled(true, () =>
      run(imageOnly, PDF_BYTES, new FakeOcr([pageOf([])]))
    )
    assert.deepEqual(empty, [{ status: 'FAILED', reason: 'SEM_TEXTO' }])

    const missing = new FakeOcr(new OcrUnavailableError('pdftoppm is not installed'))
    const unavailable = await withOcrEnabled(true, () => run(imageOnly, PDF_BYTES, missing))
    assert.deepEqual(unavailable, [{ status: 'FAILED', reason: 'SEM_TEXTO' }])
  })

  test('a PDF with a text layer never goes through OCR', async ({ assert }) => {
    const ocr = new FakeOcr([pageOf(danfeCells())])
    const [result] = await withOcrEnabled(true, () => run([pageOf(danfeCells())], PDF_BYTES, ocr))
    assert.equal(ocr.calls, 0)
    assert.equal(result.status === 'EXTRACTED' && result.confidence, 'OK')
  })

  test('OCR words in pixels become PDF points with the origin at the bottom', ({ assert }) => {
    const block = {
      paragraphs: [
        {
          lines: [
            {
              words: [
                { text: 'TOTAL', confidence: 90, bbox: { x0: 300, y0: 700, x1: 600, y1: 800 } },
                { text: 'ruido', confidence: 5, bbox: { x0: 0, y0: 0, x1: 10, y1: 10 } },
              ],
            },
          ],
        },
      ],
    } as unknown as Block

    const [item, ...rest] = wordsToItems([block], 3508)
    assert.lengthOf(rest, 0)
    assert.equal(item.text, 'TOTAL')
    assert.closeTo(item.x, 72, 0.01)
    assert.closeTo(item.y, (3508 - 800) / (300 / 72), 0.01)
    assert.closeTo(item.width, 72, 0.01)
    assert.closeTo(item.size ?? 0, 24, 0.01)
  })
})

test.group('InvoiceExtractor images', () => {
  const PNG = Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    Buffer.alloc(32),
  ])

  test('an image with OCR off is reported, not guessed', async ({ assert }) => {
    const ocr = new FakeOcr([pageOf(danfeCells())])
    const results = await withOcrEnabled(false, () => run([], PNG, ocr))
    assert.deepEqual(results, [{ status: 'FAILED', reason: 'IMAGEM_SEM_OCR' }])
    assert.equal(ocr.calls, 0)
  })

  test('an image read by OCR becomes an ALERTA note flagged as OCR', async ({ assert }) => {
    const ocr = new FakeOcr([pageOf(danfeCells())])
    const [result] = await withOcrEnabled(true, () => run([], PNG, ocr))
    assert.equal(result.status, 'EXTRACTED')
    if (result.status === 'EXTRACTED') {
      assert.equal(result.confidence, 'ALERTA')
      assert.include(result.warnings, OCR_WARNING)
    }
  })

  test('an image with no text, an unknown layout or an unreadable file stays a failure', async ({
    assert,
  }) => {
    const noText = await withOcrEnabled(true, () => run([], PNG, new FakeOcr([pageOf([])])))
    assert.deepEqual(noText, [{ status: 'FAILED', reason: 'SEM_TEXTO' }])

    const screenshot = new FakeOcr([
      pageOf([['Minhas compras e devolucoes de produtos pendentes de envio', 5, 5, 300]]),
    ])
    const layout = await withOcrEnabled(true, () => run([], PNG, screenshot))
    assert.deepEqual(layout, [{ status: 'FAILED', reason: 'LAYOUT_NAO_RECONHECIDO' }])

    const broken = new FakeOcr(new InvalidPdfError('bad image'))
    const unreadable = await withOcrEnabled(true, () => run([], PNG, broken))
    assert.deepEqual(unreadable, [{ status: 'FAILED', reason: 'SEM_TEXTO' }])
  })

  test('bytes that are neither PDF nor image are NAO_PDF', async ({ assert }) => {
    const results = await run([], new TextEncoder().encode('just some text'))
    assert.deepEqual(results, [{ status: 'FAILED', reason: 'NAO_PDF' }])
  })
})
