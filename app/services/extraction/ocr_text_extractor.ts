import env from '#start/env'
import { InvalidPdfError, type PdfTextExtractor } from '#services/extraction/pdf_text_extractor'
import { PageText, type TextItem } from '#services/extraction/page_text'
import app from '@adonisjs/core/services/app'
import { execFile } from 'node:child_process'
import { mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { promisify } from 'node:util'
import sharp from 'sharp'
import { createWorker, type Block } from 'tesseract.js'

const run = promisify(execFile)

const RENDER_DPI = 300
const PDF_POINTS_PER_INCH = 72
const SCALE = RENDER_DPI / PDF_POINTS_PER_INCH
const DEFAULT_MAX_PAGES = 3
const MIN_WORD_CONFIDENCE = 30
const OCR_LANGUAGE = 'por'
/** Largura de uma A4 em pontos; toda imagem é levada a essa largura a 300 dpi antes do OCR. */
const A4_WIDTH_POINTS = 595.28
const TARGET_WIDTH_PX = Math.round(A4_WIDTH_POINTS * SCALE)

interface OcrPage {
  image: Buffer
  height: number
}

export class OcrUnavailableError extends Error {}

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
      const pages = await Promise.all(images.map((image) => this.measure(image)))
      return await this.recognize(pages)
    } finally {
      await rm(workDir, { recursive: true, force: true })
    }
  }

  /**
   * Primeira página do PDF como imagem, para quem lê foto (cupom de mercado). PDF de foto traz a
   * imagem embutida: extraí-la preserva a resolução original; renderizar a ampliaria e borraria.
   */
  async renderFirstPage(bytes: Uint8Array): Promise<Buffer> {
    const workDir = await mkdtemp(join(tmpdir(), 'nf-ocr-'))
    try {
      const embedded = await this.largestEmbeddedImage(bytes, workDir)
      if (embedded) return embedded
      const [first] = await this.render(bytes, workDir)
      if (!first) throw new InvalidPdfError('The PDF has no pages to render')
      return first
    } finally {
      await rm(workDir, { recursive: true, force: true })
    }
  }

  private async largestEmbeddedImage(bytes: Uint8Array, workDir: string): Promise<Buffer | null> {
    const input = join(workDir, 'embedded.pdf')
    await writeFile(input, bytes)
    try {
      await run('pdfimages', ['-png', '-f', '1', '-l', '1', input, join(workDir, 'img')])
    } catch {
      return null
    }
    const entries = await readdir(workDir)
    const names = entries.filter((name) => /^img-\d+\.png$/.test(name))
    const files = await Promise.all(names.map((name) => readFile(join(workDir, name))))
    files.sort((a, b) => b.length - a.length)
    return files[0] ?? null
  }

  /** Foto ou captura de nota fiscal (PNG, JPEG, WEBP, BMP): sem renderizar, direto no Tesseract. */
  async extractImage(bytes: Uint8Array): Promise<PageText[]> {
    return this.recognize([await this.prepare(bytes)])
  }

  /**
   * O Tesseract rende melhor perto de 300 dpi: leva a imagem à largura de uma A4 nessa
   * resolução (amplia capturas pequenas), corrige a orientação EXIF e normaliza o contraste.
   */
  private async prepare(bytes: Uint8Array): Promise<OcrPage> {
    try {
      const { data, info } = await sharp(bytes)
        .rotate()
        .resize({ width: TARGET_WIDTH_PX, kernel: 'lanczos3' })
        .greyscale()
        .normalise()
        .png()
        .toBuffer({ resolveWithObject: true })
      return { image: data, height: info.height }
    } catch (error) {
      throw new InvalidPdfError('The image could not be read for OCR', { cause: error })
    }
  }

  private async measure(image: Buffer): Promise<OcrPage> {
    const { height } = await sharp(image).metadata()
    return { image, height: height ?? 0 }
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

  private async recognize(pages: OcrPage[]): Promise<PageText[]> {
    const langPath = env.get('OCR_LANG_PATH') ?? app.makePath('tessdata')
    const worker = await createWorker(OCR_LANGUAGE, 1, {
      langPath,
      gzip: false,
      cachePath: langPath,
    })
    try {
      const recognized: PageText[] = []
      for (const { image, height } of pages) {
        const { data } = await worker.recognize(image, {}, { blocks: true })
        recognized.push(new PageText(wordsToItems(data.blocks ?? [], height)))
      }
      return recognized
    } finally {
      await worker.terminate()
    }
  }
}

function isMissingBinary(error: unknown): boolean {
  return typeof error === 'object' && error !== null && 'code' in error && error.code === 'ENOENT'
}
