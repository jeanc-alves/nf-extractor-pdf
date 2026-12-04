import AuthLayout from '~/layouts/auth'
import { Form } from '@adonisjs/inertia/react'

export default function Login() {
  return (
    <>
      <h1 className="auth__title">Extração de NF</h1>
      <p className="auth__sub">Entre com seu e-mail e sua chave de API.</p>

      <Form route="session.store">
        {({ errors, processing }) => (
          <div className="auth__form">
            <div className="field">
              <label className="field__label" htmlFor="email">
                Email
              </label>
              <input
                id="email"
                name="email"
                type="email"
                className="field__input"
                autoComplete="username"
                placeholder="you@example.com"
                aria-invalid={errors.email ? 'true' : 'false'}
              />
              {errors.email && <span className="field__error">{errors.email}</span>}
            </div>

            <div className="field">
              <label className="field__label" htmlFor="apiKey">
                Chave de API
              </label>
              <input
                id="apiKey"
                name="apiKey"
                type="password"
                className="field__input"
                autoComplete="off"
                placeholder="nfx_…"
                aria-invalid={errors.apiKey ? 'true' : 'false'}
              />
              {errors.apiKey && <span className="field__error">{errors.apiKey}</span>}
            </div>

            <button
              type="submit"
              className="btn btn--primary btn--block"
              disabled={processing}
              style={{ marginTop: 4 }}
            >
              {processing ? 'Aguarde…' : 'Entrar'}
            </button>
          </div>
        )}
      </Form>

      <p className="auth__foot">Sem acesso? Peça a um administrador.</p>
    </>
  )
}

Login.layout = [AuthLayout]
