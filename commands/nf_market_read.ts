import ReceiptReader from '#services/market/receipt_reader'
import { BaseCommand, args } from '@adonisjs/core/ace'
import type { CommandOptions } from '@adonisjs/core/types/ace'
import { readFile } from 'node:fs/promises'
import { basename } from 'node:path'

export default class NfMarketRead extends BaseCommand {
  static commandName = 'nf:market-read'
  static description = 'Lê uma foto de NFC-e de mercado (QR + OCR) e imprime o resultado em JSON'
  static options: CommandOptions = { startApp: true }

  @args.string({ description: 'Imagem da nota' })
  declare file: string

  async run() {
    const reader = await this.app.container.make(ReceiptReader)
    const bytes = new Uint8Array(await readFile(this.file))
    const result = await reader.read(basename(this.file), bytes)
    this.logger.log(JSON.stringify(result, null, 2))
  }
}
