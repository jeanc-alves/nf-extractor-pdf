import { detectDocType } from '#services/extraction/document_type_detector'
import { findAccessKey } from '#services/extraction/parsing_utils'
import OcrTextExtractor from '#services/extraction/ocr_text_extractor'
import { BaseCommand, args } from '@adonisjs/core/ace'
import type { CommandOptions } from '@adonisjs/core/types/ace'
import { readFile } from 'node:fs/promises'

export default class NfOcrText extends BaseCommand {
  static commandName = 'nf:ocr-text'
  static description = 'Imprime, linha a linha, o texto que o OCR leu de um PDF (diagnóstico)'
  static options: CommandOptions = { startApp: true }

  @args.string({ description: 'Caminho do PDF' })
  declare file: string

  async run() {
    const content = await readFile(this.file)
    const ocr = await this.app.container.make(OcrTextExtractor)
    const pages = await ocr.extract(new Uint8Array(content))
    pages.forEach((page, index) => {
      const type = detectDocType(page.text) ?? 'nenhum'
      const key = findAccessKey(page.text) ? 'sim' : 'não'
      this.logger.log(`--- página ${index + 1} (tipo: ${type}; chave de 44 dígitos: ${key}) ---`)
      for (const line of page.lines) {
        this.logger.log(line.map((item) => item.text).join(' | '))
      }
    })
  }
}
