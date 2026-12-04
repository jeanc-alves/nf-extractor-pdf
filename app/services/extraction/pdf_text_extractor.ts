import { PageText, type TextItem } from '#services/extraction/page_text'

export interface PdfTextExtractor {
  extract(bytes: Uint8Array): Promise<PageText[]>
}

export class InvalidPdfError extends Error {}

interface PdfJsTextItem {
  str: string
  width: number
  height: number
  transform: number[]
}

const TRANSFORM_X = 4
const TRANSFORM_Y = 5

function isTextItem(item: unknown): item is PdfJsTextItem {
  return typeof item === 'object' && item !== null && 'str' in item && 'transform' in item
}

/** Lê a camada de texto do PDF (sem OCR) preservando a posição de cada trecho. */
export default class PdfJsTextExtractor implements PdfTextExtractor {
  async extract(bytes: Uint8Array): Promise<PageText[]> {
    const { getDocument } = await import('pdfjs-dist/legacy/build/pdf.mjs')
    const task = getDocument({ data: bytes.slice(), useSystemFonts: true, verbosity: 0 })

    try {
      const doc = await task.promise
      const pages: PageText[] = []
      for (let number = 1; number <= doc.numPages; number++) {
        const page = await doc.getPage(number)
        const content = await page.getTextContent()
        pages.push(
          new PageText(content.items.flatMap((i) => (isTextItem(i) ? [toTextItem(i)] : [])))
        )
      }
      return pages
    } catch (error) {
      throw new InvalidPdfError('The file could not be parsed as a PDF', { cause: error })
    } finally {
      await task.destroy()
    }
  }
}

function toTextItem(item: PdfJsTextItem): TextItem {
  return {
    text: item.str,
    x: item.transform[TRANSFORM_X],
    y: item.transform[TRANSFORM_Y],
    width: item.width,
    size: item.height,
  }
}
