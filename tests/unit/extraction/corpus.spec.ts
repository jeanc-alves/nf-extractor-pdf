import { test } from '@japa/runner'
import app from '@adonisjs/core/services/app'
import OcrTextExtractor from '#services/extraction/ocr_text_extractor'
import AccessKeyBarcodeReader from '#services/extraction/access_key_barcode_reader'
import InvoiceExtractor from '#services/extraction/invoice_extractor'
import PdfJsTextExtractor from '#services/extraction/pdf_text_extractor'
import type { DocumentResult } from '#services/extraction/types'
import { existsSync } from 'node:fs'
import { readdir, readFile } from 'node:fs/promises'
import { join } from 'node:path'

/** Caracterização sobre os PDFs reais; os PDFs ficam fora do git, então sem a pasta o teste é pulado. */
const NOTAS_DIR = app.makePath('..', 'notas')
const HAS_CORPUS = existsSync(NOTAS_DIR)
const MIN_COVERAGE = 0.85
const MIN_TOTAL_MATCH = 0.9
const CORPUS_TIMEOUT_MS = 180_000
const AMOUNT_IN_NAME = /\d{1,3}(?:\.\d{3})*,\d{2}|\d+,\d{2}/g

interface Entry {
  file: string
  results: DocumentResult[]
}

async function extractAll(): Promise<Entry[]> {
  const ocr = new OcrTextExtractor()
  const extractor = new InvoiceExtractor(
    new PdfJsTextExtractor(),
    ocr,
    new AccessKeyBarcodeReader(ocr)
  )
  const names = await readdir(NOTAS_DIR)
  const files = names.filter((name) => name.endsWith('.pdf')).sort()
  const entries: Entry[] = []
  for (const file of files) {
    const content = await readFile(join(NOTAS_DIR, file))
    const bytes = new Uint8Array(content)
    entries.push({ file, results: await extractor.extract(bytes) })
  }
  return entries
}

function lastAmountInName(file: string): number | null {
  const amounts = file.match(AMOUNT_IN_NAME)
  const last = amounts?.at(-1)
  return last ? Number.parseInt(last.replaceAll('.', '').replace(',', ''), 10) : null
}

test.group('Corpus de notas reais', () => {
  test('extracts at least 85% of the PDFs that have a text layer, with no confidence alerts', async ({
    assert,
  }) => {
    const entries = await extractAll()
    const withText = entries.filter((e) =>
      e.results.some((r) => !(r.status === 'FAILED' && r.reason === 'SEM_TEXTO'))
    )
    const extracted = withText.filter((e) => e.results.every((r) => r.status === 'EXTRACTED'))
    const alerts = entries
      .flatMap((e) => e.results)
      .filter((r) => r.status === 'EXTRACTED' && r.confidence === 'ALERTA')

    assert.isAtLeast(extracted.length / withText.length, MIN_COVERAGE)
    assert.lengthOf(alerts, 0)
  })
    .skip(!HAS_CORPUS, 'pasta notas/ ausente')
    .timeout(CORPUS_TIMEOUT_MS)

  test('the extracted total matches the amount written in the file name for most notes', async ({
    assert,
  }) => {
    const entries = await extractAll()
    const comparable = entries.flatMap((entry) => {
      const expected = lastAmountInName(entry.file)
      const [result] = entry.results
      return expected !== null && result.status === 'EXTRACTED'
        ? [{ expected, actual: result.invoice.totalCents }]
        : []
    })
    const matching = comparable.filter((c) => c.actual === c.expected)

    assert.isAtLeast(matching.length / comparable.length, MIN_TOTAL_MATCH)
  })
    .skip(!HAS_CORPUS, 'pasta notas/ ausente')
    .timeout(CORPUS_TIMEOUT_MS)
})
