/*
|--------------------------------------------------------------------------
| Routes file
|--------------------------------------------------------------------------
|
| The routes file is used for defining the HTTP routes.
|
*/

import { Role } from '#enums/role'
import { middleware } from '#start/kernel'
import { controllers } from '#generated/controllers'
import router from '@adonisjs/core/services/router'

router.on('/').renderInertia('home', {}).as('home')

router
  .group(() => {
    router.get('login', [controllers.Session, 'create'])
    router.post('login', [controllers.Session, 'store'])
  })
  .use(middleware.guest())

router
  .group(() => {
    router.get('me', [controllers.Me, 'show'])

    router
      .group(() => {
        router.get('users', [controllers.ApiUsers, 'index'])
        router.post('users', [controllers.ApiUsers, 'store'])
        router.get('users/:id', [controllers.ApiUsers, 'show'])
        router.patch('users/:id', [controllers.ApiUsers, 'update'])
        router.post('users/:id/api-key', [controllers.ApiUsers, 'rotateKey'])
      })
      .use(middleware.role({ roles: [Role.ADMIN] }))
  })
  .prefix('/api')
  .use([middleware.forceJson(), middleware.apiToken()])

router
  .group(() => {
    router.on('/dashboard').renderInertia('dashboard', {}).as('dashboard')
    router.post('logout', [controllers.Session, 'destroy'])
  })
  .use(middleware.auth())
