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
    'dashboard': { paramsTuple?: []; params?: {} }
    'session.destroy': { paramsTuple?: []; params?: {} }
    'users.index': { paramsTuple?: []; params?: {} }
    'users.store': { paramsTuple?: []; params?: {} }
    'users.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'users.rotate_key': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
  }
  GET: {
    'home': { paramsTuple?: []; params?: {} }
    'session.create': { paramsTuple?: []; params?: {} }
    'me.show': { paramsTuple?: []; params?: {} }
    'api_users.index': { paramsTuple?: []; params?: {} }
    'api_users.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'api_extraction_failures.index': { paramsTuple?: []; params?: {} }
    'dashboard': { paramsTuple?: []; params?: {} }
    'users.index': { paramsTuple?: []; params?: {} }
  }
  HEAD: {
    'home': { paramsTuple?: []; params?: {} }
    'session.create': { paramsTuple?: []; params?: {} }
    'me.show': { paramsTuple?: []; params?: {} }
    'api_users.index': { paramsTuple?: []; params?: {} }
    'api_users.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'api_extraction_failures.index': { paramsTuple?: []; params?: {} }
    'dashboard': { paramsTuple?: []; params?: {} }
    'users.index': { paramsTuple?: []; params?: {} }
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
  }
  PATCH: {
    'api_users.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'users.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
  }
}
declare module '@adonisjs/core/types/http' {
  export interface RoutesList extends ScannedRoutes {}
}