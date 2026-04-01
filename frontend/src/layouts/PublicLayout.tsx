import { NavLink, Outlet, useLocation } from 'react-router-dom'

const focoEnlace =
  'outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 rounded-md'

const enlaceSecundario = `${focoEnlace} text-sm font-medium text-blue-600 underline decoration-blue-400 underline-offset-2 hover:text-blue-800`

/**
 * Layout A — rutas públicas: branding + contenido (centrado en páginas como login).
 * Sin menú de app (Tickets, App, etc.).
 */
export const PublicLayout = () => {
  const { pathname } = useLocation()

  return (
    <div className="flex min-h-screen flex-col bg-gray-50">
      <header className="shrink-0 border-b border-gray-200 bg-white shadow-sm">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3">
          <div className="flex min-w-0 items-center gap-3">
            <div
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-blue-600 text-xs font-bold text-white"
              aria-hidden="true"
            >
              ST
            </div>
            <NavLink
              to="/"
              end
              className={({ isActive }) =>
                `truncate text-lg font-semibold text-gray-900 ${focoEnlace} ${isActive ? 'text-blue-900' : ''}`
              }
            >
              Sistema de Tickets
            </NavLink>
          </div>
          {pathname !== '/login' ? (
            <div className="shrink-0">
              <NavLink to="/login" className={enlaceSecundario}>
                Iniciar sesión
              </NavLink>
            </div>
          ) : null}
        </div>
      </header>
      <main
        id="contenido-principal-publico"
        className="flex min-h-0 min-w-0 flex-1 flex-col"
      >
        <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col overflow-y-auto px-4 py-8 sm:px-6 sm:py-12">
          <div className="flex w-full flex-1 flex-col items-center justify-center">
            <Outlet />
          </div>
        </div>
      </main>
    </div>
  )
}
