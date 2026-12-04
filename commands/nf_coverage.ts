import InvoiceExtractor from '#services/extraction/invoice_extractor'
import type { DocumentResult } from '#services/extraction/types'
import { BaseCommand, args } from '@adonisjs/core/ace'
import type { CommandOptions } from '@adonisjs/core/types/ace'
import { readdir, readFile } from 'node:fs/promises'
import { join } from 'node:path'

const FIELDS = [
  'issuerDocument',
  'issuerName',
  'branchDocument',
  'invoiceNumber',
  'issueDate',
  'competenceDate',
  'totalCents',
  'discountCents',
  'surchargeCents',
] as const

export default class NfCoverage extends BaseCommand {
  static commandName = 'nf:coverage'
  static description = 'Mede o preenchimento de cada campo extraído sobre uma pasta de PDFs'
  static options: CommandOptions = { startApp: true }

  @args.string({ description: 'Pasta com os PDFs' })
  declare directory: string

  async run() {
    const extractor = await this.app.container.make(InvoiceExtractor)
    const names = await readdir(this.directory)
    const files = names.filter((name) => name.endsWith('.pdf')).sort((a, b) => a.localeCompare(b))
    const results: { file: string; results: DocumentResult[] }[] = []
    for (const file of files) {
      const content = await readFile(join(this.directory, file))
      const bytes = new Uint8Array(content)
      results.push({ file, results: await extractor.extract(bytes) })
    }
    this.report(results)
  }

  private report(all: { file: string; results: DocumentResult[] }[]) {
    const documents = all.flatMap((entry) => entry.results.map((result) => ({ ...entry, result })))
    const extracted = documents.flatMap((d) => (d.result.status === 'EXTRACTED' ? [d.result] : []))
    const failed = documents.filter((d) => d.result.status === 'FAILED')

    this.logger.info(
      `PDFs: ${all.length} | notas: ${documents.length} | extraídas: ${extracted.length} | falhas: ${failed.length}`
    )
    const byReason = new Map<string, number>()
    for (const { result } of failed) {
      if (result.status === 'FAILED')
        byReason.set(result.reason, (byReason.get(result.reason) ?? 0) + 1)
    }
    this.logger.info(`falhas por motivo: ${JSON.stringify(Object.fromEntries(byReason))}`)

    for (const field of FIELDS) {
      const filled = extracted.filter((r) => r.invoice[field] !== null).length
      this.logger.info(`${field.padEnd(16)} ${filled}/${extracted.length}`)
    }
    const alerts = extracted.filter((r) => r.confidence === 'ALERTA').length
    this.logger.info(`confiança ALERTA: ${alerts}/${extracted.length}`)

    for (const { file, result } of failed) {
      if (result.status === 'FAILED') {
        this.logger.warning(
          `FALHA ${result.reason} ${(result.missing ?? []).join(',')} ${result.docType ?? ''} :: ${file}`
        )
      }
    }
  }
}
