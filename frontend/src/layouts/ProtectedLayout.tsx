import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { CargandoSesion } from '../auth/CargandoSesion'
import { useAuth } from '../auth/auth-context'

/**
 * Rutas **protegidas** — exigen sesión. La decisión “¿está logueado?” viene solo de **`useAuth()`**
 * (`isAuthenticated` ↔ `!!accessToken`).
 *
 * Paso **7.3** — Si tras el bootstrap **no** hay sesión: **`Navigate`** a **`/login`** con
 * **`state={{ from: location }}`** (`location` actual = intento de acceso). Tras login exitoso,
 * **`LoginPage`** puede restaurar el deep link (`resolverDestinoTrasLogin`).
 */
export const ProtectedLayout = () => {
  const location = useLocation()
  const { isAuthenticated, sesionInicializada } = useAuth()

  if (!sesionInicializada) {
    return <CargandoSesion />
  }

  if (!isAuthenticated) {
    return (
      <Navigate to="/login" replace state={{ from: location }} />
    )
  }

  return <Outlet />
}
