import env from '#start/env'
import { InvalidPdfError, type PdfTextExtractor } from '#services/extraction/pdf_text_extractor'
import { PageText, type TextItem } from '#services/extraction/page_text'
import app from '@adonisjs/core/services/app'
import { execFile } from 'node:child_process'
import { mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { promisify } from 'node:util'
import { createWorker, type Block } from 'tesseract.js'

const run = promisify(execFile)

const RENDER_DPI = 300
const PDF_POINTS_PER_INCH = 72
const SCALE = RENDER_DPI / PDF_POINTS_PER_INCH
const DEFAULT_MAX_PAGES = 3
const MIN_WORD_CONFIDENCE = 30
const OCR_LANGUAGE = 'por'
/** Altura da imagem no cabeçalho IHDR do PNG (inteiro de 32 bits depois da largura). */
const PNG_HEIGHT_OFFSET = 20

export class OcrUnavailableError extends Error {}

function pngHeight(png: Buffer): number {
  return png.readUInt32BE(PNG_HEIGHT_OFFSET)
}

/** Converte palavras em pixels (origem no topo) para trechos em pontos PDF (origem embaixo). */
export function wordsToItems(blocks: Block[], imageHeight: number): TextItem[] {
  const items: TextItem[] = []
  for (const block of blocks) {
    for (const paragraph of block.paragraphs) {
      for (const line of paragraph.lines) {
        for (const word of line.words) {
          const text = word.text.trim()
          if (text.length === 0 || word.confidence < MIN_WORD_CONFIDENCE) continue
          items.push({
            text,
            x: word.bbox.x0 / SCALE,
            y: (imageHeight - word.bbox.y1) / SCALE,
            width: (word.bbox.x1 - word.bbox.x0) / SCALE,
            size: (word.bbox.y1 - word.bbox.y0) / SCALE,
          })
        }
      }
    }
  }
  return items
}

/**
 * OCR local (pdftoppm + Tesseract) para PDFs que são só imagem. Produz o mesmo
 * texto posicional que a camada de texto, então os parsers não mudam.
 */
export default class OcrTextExtractor implements PdfTextExtractor {
  static isEnabled(): boolean {
    return env.get('OCR_ENABLED') === true
  }

  async extract(bytes: Uint8Array): Promise<PageText[]> {
    const workDir = await mkdtemp(join(tmpdir(), 'nf-ocr-'))
    try {
      const images = await this.render(bytes, workDir)
      return await this.recognize(images)
    } finally {
      await rm(workDir, { recursive: true, force: true })
    }
  }

  private async render(bytes: Uint8Array, workDir: string): Promise<Buffer[]> {
    const input = join(workDir, 'input.pdf')
    await writeFile(input, bytes)
    const lastPage = String(env.get('OCR_MAX_PAGES') ?? DEFAULT_MAX_PAGES)
    try {
      await run('pdftoppm', [
        '-r',
        String(RENDER_DPI),
        '-l',
        lastPage,
        '-png',
        input,
        join(workDir, 'page'),
      ])
    } catch (error) {
      if (isMissingBinary(error))
        throw new OcrUnavailableError('pdftoppm (poppler-utils) is not installed')
      throw new InvalidPdfError('The PDF could not be rendered for OCR', { cause: error })
    }
    const entries = await readdir(workDir)
    const names = entries.filter((name) => name.endsWith('.png'))
    names.sort((a, b) => a.localeCompare(b))
    return Promise.all(names.map((name) => readFile(join(workDir, name))))
  }

  private async recognize(images: Buffer[]): Promise<PageText[]> {
    const langPath = env.get('OCR_LANG_PATH') ?? app.makePath('tessdata')
    const worker = await createWorker(OCR_LANGUAGE, 1, {
      langPath,
      gzip: false,
      cachePath: langPath,
    })
    try {
      const pages: PageText[] = []
      for (const image of images) {
        const { data } = await worker.recognize(image, {}, { blocks: true })
        pages.push(new PageText(wordsToItems(data.blocks ?? [], pngHeight(image))))
      }
      return pages
    } finally {
      await worker.terminate()
    }
  }
}

function isMissingBinary(error: unknown): boolean {
  return typeof error === 'object' && error !== null && 'code' in error && error.code === 'ENOENT'
}
