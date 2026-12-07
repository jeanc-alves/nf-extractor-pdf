import { MAX_UPLOAD_FILE_SIZE } from '#enums/upload'
import type { ReceiptReadResult } from '#services/market/market_receipt'
import ReceiptReader from '#services/market/receipt_reader'
import { inject } from '@adonisjs/core'
import type { HttpContext } from '@adonisjs/core/http'
import { readFile } from 'node:fs/promises'

const IMAGE_EXTENSIONS = ['jpg', 'jpeg', 'png', 'webp', 'bmp']

/** Aba experimental de notas de mercado (NFC-e em foto): lê e mostra, sem gravar no banco. */
@inject()
export default class MarketPageController {
  constructor(private readonly reader: ReceiptReader) {}

  create({ inertia }: HttpContext) {
    return inertia.render('market', { results: null })
  }

  async store({ request, inertia, session, response }: HttpContext) {
    const files = request.files('files', { size: MAX_UPLOAD_FILE_SIZE, extnames: IMAGE_EXTENSIONS })
    if (files.length === 0) {
      session.flash('error', 'Envie ao menos uma imagem')
      return response.redirect().back()
    }
    const results: ReceiptReadResult[] = []
    for (const file of files) {
      if (!file.isValid || !file.tmpPath) {
        results.push({
          filename: file.clientName,
          receipt: null,
          reason: 'ARQUIVO_INVALIDO',
          rotation: null,
          mode: null,
          rawText: null,
        })
        continue
      }
      const bytes = new Uint8Array(await readFile(file.tmpPath))
      results.push(await this.reader.read(file.clientName, bytes))
    }
    return inertia.render('market', { results })
  }
}
