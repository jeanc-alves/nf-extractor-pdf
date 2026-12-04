import { UPLOAD_EXTENSIONS } from '#enums/upload'
import InvoiceExtractor from '#services/extraction/invoice_extractor'
import { BaseCommand, args } from '@adonisjs/core/ace'
import type { CommandOptions } from '@adonisjs/core/types/ace'
import { readdir, readFile } from 'node:fs/promises'
import { join } from 'node:path'

export default class NfDump extends BaseCommand {
  static commandName = 'nf:dump'
  static description = 'Imprime (JSON, uma linha por nota) o que foi extraído de cada PDF da pasta'
  static options: CommandOptions = { startApp: true }

  @args.string({ description: 'Pasta com os PDFs' })
  declare directory: string

  async run() {
    const extractor = await this.app.container.make(InvoiceExtractor)
    const names = await readdir(this.directory)
    const files = names
      .filter((name) => UPLOAD_EXTENSIONS.some((ext) => name.toLowerCase().endsWith(`.${ext}`)))
      .sort((a, b) => a.localeCompare(b))
    for (const file of files) {
      const content = await readFile(join(this.directory, file))
      const bytes = new Uint8Array(content)
      for (const result of await extractor.extract(bytes)) {
        this.logger.log(JSON.stringify({ file, result }))
      }
    }
  }
}
