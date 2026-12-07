import { useEffect } from 'react'
import { Link, Outlet, useLocation } from 'react-router-dom'

export default function Layout() {
  const location = useLocation()

  useEffect(() => {
    if ('scrollRestoration' in window.history) {
      window.history.scrollRestoration = 'manual'
    }
  }, [])

  return (
    <div className="app">
      <nav className="nav" aria-label="Navegação principal">
        <div className="nav__inner">
          <Link to="/" className="nav__brand">
            Imóveis Comerciais
          </Link>
          <div className="nav__links">
            <Link
              to="/"
              className={`nav__link${location.pathname === '/' ? ' nav__link--active' : ''}`}
            >
              Imóveis
            </Link>
            <Link
              to="/imoveis/novo"
              className={`nav__link${location.pathname === '/imoveis/novo' ? ' nav__link--active' : ''}`}
            >
              Cadastrar imóvel
            </Link>
            <Link
              to="/orcamento-pilates"
              className={`nav__link${location.pathname === '/orcamento-pilates' ? ' nav__link--active' : ''}`}
            >
              Orçamento Pilates
            </Link>
          </div>
        </div>
      </nav>
      <Outlet />
    </div>
  )
}
