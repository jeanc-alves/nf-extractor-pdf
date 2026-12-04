import Logo from '~/components/logo'
import { type ReactNode } from 'react'
import { FileSearch, Gauge, ShieldCheck } from 'lucide-react'
import FlashToasts from '~/components/flash_toasts'
import ThemeToggle from '~/components/theme_toggle'

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <div className="auth">
        <div className="auth__form-col">
          <Logo size={28} />
          <div className="auth__form-wrap">{children}</div>
          <div style={{ height: 20 }} />
        </div>

        <aside className="auth__aside">
          <div className="auth__aside-top">
            <ThemeToggle />
          </div>

          <div className="auth__hero">
            <h2>Dados de notas fiscais, direto do PDF.</h2>
            <p>
              Envie DANFE, NFC-e e NFS-e e consulte emitente, filial, valores e parcelas de cada
              nota, separados por CNPJ/CPF.
            </p>
            <ul className="auth__features">
              <li>
                <FileSearch size={18} />
                Leitura da camada de texto do PDF, sem OCR nem IA.
              </li>
              <li>
                <ShieldCheck size={18} />
                Acesso por chave de API de visualização única.
              </li>
              <li>
                <Gauge size={18} />
                Indicador de confiança em cada nota extraída.
              </li>
            </ul>
          </div>

          <p className="pitch__p" style={{ color: 'rgb(255 255 255 / 0.6)' }}>
            Perfis ADMIN e CONSUMER · dados em PostgreSQL
          </p>
        </aside>
      </div>
      <FlashToasts />
    </>
  )
}
