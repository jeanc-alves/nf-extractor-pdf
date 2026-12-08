import { type PageText } from '#services/extraction/page_text'
import PdfJsTextExtractor, { InvalidPdfError } from '#services/extraction/pdf_text_extractor'
import { accessKeyFor, danfeCells, pageOf } from '#tests/helpers/pages'
import app from '@adonisjs/core/services/app'

/**
 * Extrator falso: o conteúdo do "PDF" diz o que há nele.
 * `FIXABLE` = nota sem o total (falha por campo ausente) até `fixFakePdf()` ser chamado.
 * `NONAME` = nota sem o nome do emitente (falha por campo ausente, ou completa pelo cadastro).
 * `N:1,2` = duas notas (números 1 e 2); `N:3@45723174000110` = nota 3 de outro emitente; `NOTEXT` = sem texto; `CORRUPT` = PDF ilegível.
 */
const DROPPED_TOTAL = '152,50'
let fixed = false

class FakePdfExtractor extends PdfJsTextExtractor {
  override async extract(bytes: Uint8Array): Promise<PageText[]> {
    const content = Buffer.from(bytes).toString('latin1')
    if (content.includes('CORRUPT')) throw new InvalidPdfError('corrupt')
    if (content.includes('NOTEXT')) return [pageOf([])]

    const spec = /N:([\d,]+)(?:@(\d{14}))?/.exec(content)
    const numbers = (spec?.[1] ?? '1').split(',').map(Number)
    const dropTotal = content.includes('FIXABLE') && !fixed
    const dropName = content.includes('NONAME')
    return numbers.map((number) => {
      const cells = danfeCells({ key: accessKeyFor(number, spec?.[2]), total: DROPPED_TOTAL })
      const kept = cells.filter(
        ([text]) =>
          !(dropTotal && text === DROPPED_TOTAL) && !(dropName && text.startsWith('RECEBEMOS'))
      )
      return pageOf(kept)
    })
  }
}

export function useFakePdf() {
  app.container.swap(PdfJsTextExtractor, () => new FakePdfExtractor())
}

/** A partir daqui, o arquivo `FIXABLE` passa a ser lido por completo (simula um parser melhor). */
export function fixFakePdf() {
  fixed = true
}

export function restorePdf() {
  fixed = false
  app.container.restore(PdfJsTextExtractor)
}

export const pdfBytes = (content: string) => Buffer.from(`%PDF-1.4 ${content}`)
