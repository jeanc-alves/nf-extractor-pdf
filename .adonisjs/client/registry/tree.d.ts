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
  dashboard: typeof routes['dashboard']
  users: {
    index: typeof routes['users.index']
    store: typeof routes['users.store']
    update: typeof routes['users.update']
    rotateKey: typeof routes['users.rotate_key']
  }
}
