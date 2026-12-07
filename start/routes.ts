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

        router.post('invoices', [controllers.ApiInvoices, 'store'])
        router.post('invoices/batch', [controllers.ApiInvoices, 'batch'])
        router.get('extraction-failures', [controllers.ApiExtractionFailures, 'index'])
        router.get('coverage', [controllers.ApiCoverage, 'show'])
      })
      .use(middleware.role({ roles: [Role.ADMIN] }))

    router
      .group(() => {
        router.get('invoices', [controllers.ApiInvoiceSearch, 'index'])
        router.get('invoices/export', [controllers.ApiInvoiceSearch, 'export'])
        router
          .get('invoices/:id', [controllers.ApiInvoiceSearch, 'show'])
          .where('id', router.matchers.number())
        router
          .get('invoices/:id/file', [controllers.InvoiceFile, 'show'])
          .where('id', router.matchers.number())
        router.get('issuers', [controllers.ApiIssuers, 'index'])
        router.get('issuers/:document/invoices', [controllers.ApiIssuers, 'invoices'])
      })
      .use(middleware.role({ roles: [Role.ADMIN, Role.CONSUMER] }))
  })
  .prefix('/api')
  .use([middleware.forceJson(), middleware.apiToken()])

router
  .group(() => {
    router
      .get('/dashboard', ({ response }) => response.redirect().toRoute('invoices.index'))
      .as('dashboard')
    router.get('/invoices', [controllers.InvoicesPage, 'index']).as('invoices.index')
    router.get('/invoices/export', [controllers.ApiInvoiceSearch, 'export']).as('invoices.export')
    router
      .get('/invoices/:id', [controllers.InvoicesPage, 'show'])
      .where('id', router.matchers.number())
      .as('invoices.show')
    router
      .get('/invoices/:id/file', [controllers.InvoiceFile, 'show'])
      .where('id', router.matchers.number())
      .as('invoices.file')
    router.post('logout', [controllers.Session, 'destroy'])
  })
  .use(middleware.auth())

router
  .group(() => {
    router.get('/users', [controllers.UsersPage, 'index']).as('users.index')
    router.post('/users', [controllers.UsersPage, 'store']).as('users.store')
    router.patch('/users/:id', [controllers.UsersPage, 'update']).as('users.update')
    router.post('/users/:id/api-key', [controllers.UsersPage, 'rotateKey']).as('users.rotate_key')

    router.get('/upload', [controllers.UploadPage, 'create']).as('upload.create')
    router.post('/upload', [controllers.UploadPage, 'store']).as('upload.store')
    router
      .get('/extraction-failures', [controllers.FailuresPage, 'index'])
      .as('extraction_failures.index')
    router
      .get('/extraction-failures/:id', [controllers.FailuresPage, 'show'])
      .where('id', router.matchers.number())
      .as('extraction_failures.show')
    router
      .get('/extraction-failures/:id/file', [controllers.ExtractionFailureFile, 'show'])
      .where('id', router.matchers.number())
      .as('extraction_failures.file')
    router.get('/market', [controllers.MarketPage, 'create']).as('market.create')
    router.post('/market', [controllers.MarketPage, 'store']).as('market.store')
    router.get('/coverage', [controllers.CoveragePage, 'show']).as('coverage.show')
  })
  .use([middleware.auth(), middleware.role({ roles: [Role.ADMIN] })])
