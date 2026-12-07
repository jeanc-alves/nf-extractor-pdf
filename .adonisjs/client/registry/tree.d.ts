/* eslint-disable prettier/prettier */
import type { routes } from './index.ts'

export interface ApiDefinition {
  home: typeof routes['home']
  session: {
    create: typeof routes['session.create']
    store: typeof routes['session.store']
    destroy: typeof routes['session.destroy']
  }
  me: {
    show: typeof routes['me.show']
  }
  apiUsers: {
    index: typeof routes['api_users.index']
    store: typeof routes['api_users.store']
    show: typeof routes['api_users.show']
    update: typeof routes['api_users.update']
    rotateKey: typeof routes['api_users.rotate_key']
  }
  apiInvoices: {
    store: typeof routes['api_invoices.store']
    batch: typeof routes['api_invoices.batch']
  }
  apiExtractionFailures: {
    index: typeof routes['api_extraction_failures.index']
  }
  apiCoverage: {
    show: typeof routes['api_coverage.show']
  }
  apiInvoiceSearch: {
    index: typeof routes['api_invoice_search.index']
    export: typeof routes['api_invoice_search.export']
    show: typeof routes['api_invoice_search.show']
  }
  invoiceFile: {
    show: typeof routes['invoice_file.show']
  }
  apiIssuers: {
    index: typeof routes['api_issuers.index']
    invoices: typeof routes['api_issuers.invoices']
  }
  dashboard: typeof routes['dashboard']
  invoices: {
    index: typeof routes['invoices.index']
    export: typeof routes['invoices.export']
    show: typeof routes['invoices.show']
    file: typeof routes['invoices.file']
  }
  users: {
    index: typeof routes['users.index']
    store: typeof routes['users.store']
    update: typeof routes['users.update']
    rotateKey: typeof routes['users.rotate_key']
  }
  upload: {
    create: typeof routes['upload.create']
    store: typeof routes['upload.store']
  }
  extractionFailures: {
    index: typeof routes['extraction_failures.index']
    show: typeof routes['extraction_failures.show']
    file: typeof routes['extraction_failures.file']
  }
  market: {
    create: typeof routes['market.create']
    store: typeof routes['market.store']
  }
  coverage: {
    show: typeof routes['coverage.show']
  }
}
