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
  dashboard: typeof routes['dashboard']
}
