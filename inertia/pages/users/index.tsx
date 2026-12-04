import Page from '~/components/page'
import Badge from '~/components/badge'
import AppLayout from '~/layouts/app'
import ApiKeyDialog from '~/components/api_key_dialog'
import { useState } from 'react'
import { usePage } from '@inertiajs/react'
import { Form, Link } from '@adonisjs/inertia/react'
import type { Data } from '@generated/data'
import type { InertiaProps } from '~/types'

const ROLES = ['ADMIN', 'CONSUMER'] as const

type Paginated = {
  data: Data.User[]
  metadata: { total: number; perPage: number; currentPage: number; lastPage: number }
}

function CreateUserForm() {
  return (
    <Form route="users.store" resetOnSuccess>
      {({ errors, processing }) => (
        <div className="form-row">
          <div className="field">
            <label className="field__label" htmlFor="new-email">
              E-mail
            </label>
            <input id="new-email" name="email" type="email" className="field__input" required />
            {errors.email && <span className="field__error">{errors.email}</span>}
          </div>
          <div className="field">
            <label className="field__label" htmlFor="new-name">
              Nome
            </label>
            <input id="new-name" name="fullName" type="text" className="field__input" />
            {errors.fullName && <span className="field__error">{errors.fullName}</span>}
          </div>
          <div className="field">
            <label className="field__label" htmlFor="new-role">
              Perfil
            </label>
            <select id="new-role" name="role" className="field__input" defaultValue="CONSUMER">
              {ROLES.map((role) => (
                <option key={role} value={role}>
                  {role}
                </option>
              ))}
            </select>
            {errors.role && <span className="field__error">{errors.role}</span>}
          </div>
          <button type="submit" className="btn btn--primary" disabled={processing}>
            {processing ? 'Criando…' : 'Criar usuário'}
          </button>
        </div>
      )}
    </Form>
  )
}

function UserRow({ user, isSelf }: { user: Data.User; isSelf: boolean }) {
  return (
    <tr>
      <td>
        <strong>{user.fullName ?? '—'}</strong>
        <div className="mono" style={{ fontSize: 12.5, color: 'var(--subtle)' }}>
          {user.email}
        </div>
      </td>
      <td>
        <Form route="users.update" routeParams={{ id: user.id }} className="inline-form">
          <select
            name="role"
            className="field__input"
            defaultValue={user.role}
            disabled={isSelf}
            aria-label={`Perfil de ${user.email}`}
          >
            {ROLES.map((role) => (
              <option key={role} value={role}>
                {role}
              </option>
            ))}
          </select>
          <button type="submit" className="btn btn--secondary btn--sm" disabled={isSelf}>
            Aplicar
          </button>
        </Form>
      </td>
      <td>
        <Badge tone={user.active ? 'ok' : 'neutral'}>{user.active ? 'Ativo' : 'Inativo'}</Badge>
      </td>
      <td>
        <div className="row-actions">
          <Form route="users.update" routeParams={{ id: user.id }}>
            <input type="hidden" name="active" value={String(!user.active)} />
            <button type="submit" className="btn btn--ghost btn--sm" disabled={isSelf}>
              {user.active ? 'Desativar' : 'Reativar'}
            </button>
          </Form>
          <Form route="users.rotate_key" routeParams={{ id: user.id }}>
            <button type="submit" className="btn btn--ghost btn--sm">
              Gerar nova chave
            </button>
          </Form>
        </div>
      </td>
    </tr>
  )
}

export default function UsersIndex({ users }: InertiaProps<{ users: Paginated }>) {
  const { flash, props } = usePage()
  const [dismissed, setDismissed] = useState<string>()
  const apiKey = flash.apiKey && flash.apiKey !== dismissed ? flash.apiKey : undefined

  const { currentPage, lastPage } = users.metadata

  return (
    <Page title="Usuários" description="Crie usuários, defina perfis e gere chaves de API.">
      <section className="panel section">
        <h2 className="section__title">Novo usuário</h2>
        <CreateUserForm />
      </section>

      <section className="panel section">
        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th>Usuário</th>
                <th>Perfil</th>
                <th>Situação</th>
                <th>Ações</th>
              </tr>
            </thead>
            <tbody>
              {users.data.map((user) => (
                <UserRow key={user.id} user={user} isSelf={user.id === props.user?.id} />
              ))}
            </tbody>
          </table>
        </div>

        <div className="row-actions" style={{ marginTop: 16 }}>
          {currentPage > 1 && (
            <Link
              className="btn btn--ghost btn--sm"
              route="users.index"
              qs={{ page: currentPage - 1 }}
            >
              Anterior
            </Link>
          )}
          <span className="mono" style={{ fontSize: 12.5 }}>
            Página {currentPage} de {lastPage} · {users.metadata.total} usuários
          </span>
          {currentPage < lastPage && (
            <Link
              className="btn btn--ghost btn--sm"
              route="users.index"
              qs={{ page: currentPage + 1 }}
            >
              Próxima
            </Link>
          )}
        </div>
      </section>

      {apiKey && <ApiKeyDialog token={apiKey} onClose={() => setDismissed(apiKey)} />}
    </Page>
  )
}

UsersIndex.layout = [AppLayout]
