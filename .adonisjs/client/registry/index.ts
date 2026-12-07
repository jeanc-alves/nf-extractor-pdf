/* eslint-disable prettier/prettier */
import type { AdonisEndpoint } from '@tuyau/core/types'
import type { Registry } from './schema.d.ts'
import type { ApiDefinition } from './tree.d.ts'

export type { Route, Path } from './schema.d.ts'

const placeholder: any = {}

const routes = {
  'home': {
    methods: ["GET","HEAD"],
    pattern: '/',
    tokens: [[0,"/"]],
    types: placeholder as Registry['home']['types'],
  },
  'session.create': {
    methods: ["GET","HEAD"],
    pattern: '/login',
    tokens: [[0,"login"]],
    types: placeholder as Registry['session.create']['types'],
  },
  'session.store': {
    methods: ["POST"],
    pattern: '/login',
    tokens: [[0,"login"]],
    types: placeholder as Registry['session.store']['types'],
  },
  'me.show': {
    methods: ["GET","HEAD"],
    pattern: '/api/me',
    tokens: [[0,"api"],[0,"me"]],
    types: placeholder as Registry['me.show']['types'],
  },
  'api_users.index': {
    methods: ["GET","HEAD"],
    pattern: '/api/users',
    tokens: [[0,"api"],[0,"users"]],
    types: placeholder as Registry['api_users.index']['types'],
  },
  'api_users.store': {
    methods: ["POST"],
    pattern: '/api/users',
    tokens: [[0,"api"],[0,"users"]],
    types: placeholder as Registry['api_users.store']['types'],
  },
  'api_users.show': {
    methods: ["GET","HEAD"],
    pattern: '/api/users/:id',
    tokens: [[0,"api"],[0,"users"],[1,"id"]],
    types: placeholder as Registry['api_users.show']['types'],
  },
  'api_users.update': {
    methods: ["PATCH"],
    pattern: '/api/users/:id',
    tokens: [[0,"api"],[0,"users"],[1,"id"]],
    types: placeholder as Registry['api_users.update']['types'],
  },
  'api_users.rotate_key': {
    methods: ["POST"],
    pattern: '/api/users/:id/api-key',
    tokens: [[0,"api"],[0,"users"],[1,"id"],[0,"api-key"]],
    types: placeholder as Registry['api_users.rotate_key']['types'],
  },
  'api_invoices.store': {
    methods: ["POST"],
    pattern: '/api/invoices',
    tokens: [[0,"api"],[0,"invoices"]],
    types: placeholder as Registry['api_invoices.store']['types'],
  },
  'api_invoices.batch': {
    methods: ["POST"],
    pattern: '/api/invoices/batch',
    tokens: [[0,"api"],[0,"invoices"],[0,"batch"]],
    types: placeholder as Registry['api_invoices.batch']['types'],
  },
  'api_extraction_failures.index': {
    methods: ["GET","HEAD"],
    pattern: '/api/extraction-failures',
    tokens: [[0,"api"],[0,"extraction-failures"]],
    types: placeholder as Registry['api_extraction_failures.index']['types'],
  },
  'api_coverage.show': {
    methods: ["GET","HEAD"],
    pattern: '/api/coverage',
    tokens: [[0,"api"],[0,"coverage"]],
    types: placeholder as Registry['api_coverage.show']['types'],
  },
  'api_invoice_search.index': {
    methods: ["GET","HEAD"],
    pattern: '/api/invoices',
    tokens: [[0,"api"],[0,"invoices"]],
    types: placeholder as Registry['api_invoice_search.index']['types'],
  },
  'api_invoice_search.export': {
    methods: ["GET","HEAD"],
    pattern: '/api/invoices/export',
    tokens: [[0,"api"],[0,"invoices"],[0,"export"]],
    types: placeholder as Registry['api_invoice_search.export']['types'],
  },
  'api_invoice_search.show': {
    methods: ["GET","HEAD"],
    pattern: '/api/invoices/:id',
    tokens: [[0,"api"],[0,"invoices"],[1,"id"]],
    types: placeholder as Registry['api_invoice_search.show']['types'],
  },
  'invoice_file.show': {
    methods: ["GET","HEAD"],
    pattern: '/api/invoices/:id/file',
    tokens: [[0,"api"],[0,"invoices"],[1,"id"],[0,"file"]],
    types: placeholder as Registry['invoice_file.show']['types'],
  },
  'api_issuers.index': {
    methods: ["GET","HEAD"],
    pattern: '/api/issuers',
    tokens: [[0,"api"],[0,"issuers"]],
    types: placeholder as Registry['api_issuers.index']['types'],
  },
  'api_issuers.invoices': {
    methods: ["GET","HEAD"],
    pattern: '/api/issuers/:document/invoices',
    tokens: [[0,"api"],[0,"issuers"],[1,"document"],[0,"invoices"]],
    types: placeholder as Registry['api_issuers.invoices']['types'],
  },
  'dashboard': {
    methods: ["GET","HEAD"],
    pattern: '/dashboard',
    tokens: [[0,"dashboard"]],
    types: placeholder as Registry['dashboard']['types'],
  },
  'invoices.index': {
    methods: ["GET","HEAD"],
    pattern: '/invoices',
    tokens: [[0,"invoices"]],
    types: placeholder as Registry['invoices.index']['types'],
  },
  'invoices.export': {
    methods: ["GET","HEAD"],
    pattern: '/invoices/export',
    tokens: [[0,"invoices"],[0,"export"]],
    types: placeholder as Registry['invoices.export']['types'],
  },
  'invoices.show': {
    methods: ["GET","HEAD"],
    pattern: '/invoices/:id',
    tokens: [[0,"invoices"],[1,"id"]],
    types: placeholder as Registry['invoices.show']['types'],
  },
  'invoices.file': {
    methods: ["GET","HEAD"],
    pattern: '/invoices/:id/file',
    tokens: [[0,"invoices"],[1,"id"],[0,"file"]],
    types: placeholder as Registry['invoices.file']['types'],
  },
  'session.destroy': {
    methods: ["POST"],
    pattern: '/logout',
    tokens: [[0,"logout"]],
    types: placeholder as Registry['session.destroy']['types'],
  },
  'users.index': {
    methods: ["GET","HEAD"],
    pattern: '/users',
    tokens: [[0,"users"]],
    types: placeholder as Registry['users.index']['types'],
  },
  'users.store': {
    methods: ["POST"],
    pattern: '/users',
    tokens: [[0,"users"]],
    types: placeholder as Registry['users.store']['types'],
  },
  'users.update': {
    methods: ["PATCH"],
    pattern: '/users/:id',
    tokens: [[0,"users"],[1,"id"]],
    types: placeholder as Registry['users.update']['types'],
  },
  'users.rotate_key': {
    methods: ["POST"],
    pattern: '/users/:id/api-key',
    tokens: [[0,"users"],[1,"id"],[0,"api-key"]],
    types: placeholder as Registry['users.rotate_key']['types'],
  },
  'upload.create': {
    methods: ["GET","HEAD"],
    pattern: '/upload',
    tokens: [[0,"upload"]],
    types: placeholder as Registry['upload.create']['types'],
  },
  'upload.store': {
    methods: ["POST"],
    pattern: '/upload',
    tokens: [[0,"upload"]],
    types: placeholder as Registry['upload.store']['types'],
  },
  'extraction_failures.index': {
    methods: ["GET","HEAD"],
    pattern: '/extraction-failures',
    tokens: [[0,"extraction-failures"]],
    types: placeholder as Registry['extraction_failures.index']['types'],
  },
  'extraction_failures.show': {
    methods: ["GET","HEAD"],
    pattern: '/extraction-failures/:id',
    tokens: [[0,"extraction-failures"],[1,"id"]],
    types: placeholder as Registry['extraction_failures.show']['types'],
  },
  'extraction_failures.file': {
    methods: ["GET","HEAD"],
    pattern: '/extraction-failures/:id/file',
    tokens: [[0,"extraction-failures"],[1,"id"],[0,"file"]],
    types: placeholder as Registry['extraction_failures.file']['types'],
  },
  'market.create': {
    methods: ["GET","HEAD"],
    pattern: '/market',
    tokens: [[0,"market"]],
    types: placeholder as Registry['market.create']['types'],
  },
  'market.store': {
    methods: ["POST"],
    pattern: '/market',
    tokens: [[0,"market"]],
    types: placeholder as Registry['market.store']['types'],
  },
  'coverage.show': {
    methods: ["GET","HEAD"],
    pattern: '/coverage',
    tokens: [[0,"coverage"]],
    types: placeholder as Registry['coverage.show']['types'],
  },
} as const satisfies Record<string, AdonisEndpoint>

export { routes }

export const registry = {
  routes,
  $tree: {} as ApiDefinition,
}

declare module '@tuyau/core/types' {
  export interface UserRegistry {
    routes: typeof routes
    $tree: ApiDefinition
  }
}
