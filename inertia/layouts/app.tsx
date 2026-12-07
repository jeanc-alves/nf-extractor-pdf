import Logo from '~/components/logo'
import { type ReactNode } from 'react'
import {
  BarChart3,
  FileText,
  LogOut,
  ShoppingCart,
  TriangleAlert,
  Upload,
  Users,
} from 'lucide-react'
import { usePage } from '@inertiajs/react'
import { Form } from '@adonisjs/inertia/react'
import FlashToasts from '~/components/flash_toasts'
import ThemeToggle from '~/components/theme_toggle'
import NavLink from '~/components/nav_link'

export default function AppLayout({ children }: { children: ReactNode }) {
  const { props } = usePage()
  const isAdmin = props.user?.role === 'ADMIN'

  return (
    <>
      <header className="header header--bar">
        <div className="header__inner">
          <Logo size={28} />
          <div className="header__right">
            <div className="header__user">
              <strong>{props.user?.fullName ?? props.user?.email}</strong>
              <span>{props.user?.role}</span>
            </div>
            <ThemeToggle />
            <Form route="session.destroy">
              <button type="submit" className="btn btn--secondary btn--sm">
                <LogOut size={15} /> Sair
              </button>
            </Form>
          </div>
        </div>
      </header>

      <nav className="subnav">
        <div className="subnav__inner">
          <NavLink route="invoices.index" className="subnav__item">
            <FileText size={14} />
            Notas
          </NavLink>
          {isAdmin && (
            <>
              <NavLink route="upload.create" className="subnav__item">
                <Upload size={14} />
                Upload
              </NavLink>
              <NavLink route="market.create" className="subnav__item">
                <ShoppingCart size={14} />
                Mercado
              </NavLink>
              <NavLink route="extraction_failures.index" className="subnav__item">
                <TriangleAlert size={14} />
                Falhas
              </NavLink>
              <NavLink route="coverage.show" className="subnav__item">
                <BarChart3 size={14} />
                Cobertura
              </NavLink>
              <NavLink route="users.index" className="subnav__item">
                <Users size={14} />
                Usuários
              </NavLink>
            </>
          )}
        </div>
      </nav>

      <div className="app-main">{children}</div>
      <FlashToasts />
    </>
  )
}
