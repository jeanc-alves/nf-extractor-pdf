import '@adonisjs/core/types/http'

type ParamValue = string | number | bigint | boolean

export type ScannedRoutes = {
  ALL: {
    'home': { paramsTuple?: []; params?: {} }
    'session.create': { paramsTuple?: []; params?: {} }
    'session.store': { paramsTuple?: []; params?: {} }
    'me.show': { paramsTuple?: []; params?: {} }
    'api_users.index': { paramsTuple?: []; params?: {} }
    'api_users.store': { paramsTuple?: []; params?: {} }
    'api_users.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'api_users.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'api_users.rotate_key': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'api_invoices.store': { paramsTuple?: []; params?: {} }
    'api_invoices.batch': { paramsTuple?: []; params?: {} }
    'api_extraction_failures.index': { paramsTuple?: []; params?: {} }
    'api_coverage.show': { paramsTuple?: []; params?: {} }
    'api_invoice_search.index': { paramsTuple?: []; params?: {} }
    'api_invoice_search.export': { paramsTuple?: []; params?: {} }
    'api_invoice_search.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'invoice_file.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'api_issuers.index': { paramsTuple?: []; params?: {} }
    'api_issuers.invoices': { paramsTuple: [ParamValue]; params: {'document': ParamValue} }
    'dashboard': { paramsTuple?: []; params?: {} }
    'invoices.index': { paramsTuple?: []; params?: {} }
    'invoices.export': { paramsTuple?: []; params?: {} }
    'invoices.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'invoices.file': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'session.destroy': { paramsTuple?: []; params?: {} }
    'users.index': { paramsTuple?: []; params?: {} }
    'users.store': { paramsTuple?: []; params?: {} }
    'users.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'users.rotate_key': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'upload.create': { paramsTuple?: []; params?: {} }
    'upload.store': { paramsTuple?: []; params?: {} }
    'extraction_failures.index': { paramsTuple?: []; params?: {} }
    'extraction_failures.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'extraction_failures.file': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'market.create': { paramsTuple?: []; params?: {} }
    'market.store': { paramsTuple?: []; params?: {} }
    'coverage.show': { paramsTuple?: []; params?: {} }
  }
  GET: {
    'home': { paramsTuple?: []; params?: {} }
    'session.create': { paramsTuple?: []; params?: {} }
    'me.show': { paramsTuple?: []; params?: {} }
    'api_users.index': { paramsTuple?: []; params?: {} }
    'api_users.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'api_extraction_failures.index': { paramsTuple?: []; params?: {} }
    'api_coverage.show': { paramsTuple?: []; params?: {} }
    'api_invoice_search.index': { paramsTuple?: []; params?: {} }
    'api_invoice_search.export': { paramsTuple?: []; params?: {} }
    'api_invoice_search.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'invoice_file.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'api_issuers.index': { paramsTuple?: []; params?: {} }
    'api_issuers.invoices': { paramsTuple: [ParamValue]; params: {'document': ParamValue} }
    'dashboard': { paramsTuple?: []; params?: {} }
    'invoices.index': { paramsTuple?: []; params?: {} }
    'invoices.export': { paramsTuple?: []; params?: {} }
    'invoices.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'invoices.file': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'users.index': { paramsTuple?: []; params?: {} }
    'upload.create': { paramsTuple?: []; params?: {} }
    'extraction_failures.index': { paramsTuple?: []; params?: {} }
    'extraction_failures.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'extraction_failures.file': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'market.create': { paramsTuple?: []; params?: {} }
    'coverage.show': { paramsTuple?: []; params?: {} }
  }
  HEAD: {
    'home': { paramsTuple?: []; params?: {} }
    'session.create': { paramsTuple?: []; params?: {} }
    'me.show': { paramsTuple?: []; params?: {} }
    'api_users.index': { paramsTuple?: []; params?: {} }
    'api_users.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'api_extraction_failures.index': { paramsTuple?: []; params?: {} }
    'api_coverage.show': { paramsTuple?: []; params?: {} }
    'api_invoice_search.index': { paramsTuple?: []; params?: {} }
    'api_invoice_search.export': { paramsTuple?: []; params?: {} }
    'api_invoice_search.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'invoice_file.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'api_issuers.index': { paramsTuple?: []; params?: {} }
    'api_issuers.invoices': { paramsTuple: [ParamValue]; params: {'document': ParamValue} }
    'dashboard': { paramsTuple?: []; params?: {} }
    'invoices.index': { paramsTuple?: []; params?: {} }
    'invoices.export': { paramsTuple?: []; params?: {} }
    'invoices.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'invoices.file': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'users.index': { paramsTuple?: []; params?: {} }
    'upload.create': { paramsTuple?: []; params?: {} }
    'extraction_failures.index': { paramsTuple?: []; params?: {} }
    'extraction_failures.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'extraction_failures.file': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'market.create': { paramsTuple?: []; params?: {} }
    'coverage.show': { paramsTuple?: []; params?: {} }
  }
  POST: {
    'session.store': { paramsTuple?: []; params?: {} }
    'api_users.store': { paramsTuple?: []; params?: {} }
    'api_users.rotate_key': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'api_invoices.store': { paramsTuple?: []; params?: {} }
    'api_invoices.batch': { paramsTuple?: []; params?: {} }
    'session.destroy': { paramsTuple?: []; params?: {} }
    'users.store': { paramsTuple?: []; params?: {} }
    'users.rotate_key': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'upload.store': { paramsTuple?: []; params?: {} }
    'market.store': { paramsTuple?: []; params?: {} }
  }
  PATCH: {
    'api_users.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'users.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
  }
}
declare module '@adonisjs/core/types/http' {
  export interface RoutesList extends ScannedRoutes {}
}