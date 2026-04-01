import { Navigate } from 'react-router-dom'
import { LoginPage } from '../pages/LoginPage'
import { CargandoSesion } from './CargandoSesion'
import { useAuth } from './auth-context'

/**
 * Paso **7.1** — Ruta **`/login`** pública: no exige Bearer; accesible sin token.
 *
 * 1. **`sesionInicializada === false`** — mientras **`AuthProvider`** termina el **bootstrap**
 *    (`ejecutarBootstrapSesion` en `auth-bootstrap.ts`: refresh opcional desde `sessionStorage`).
 * 2. Si **no** hay sesión → **`LoginPage`** (formulario).
 *
 * Paso **7.2** — Tras bootstrap, si **`isAuthenticated`** (`!!accessToken`, sesión válida rehidratada o refrescada):
 * **`Navigate`** a **`/app`** con **`replace`** — no se muestra el login con sesión activa; el usuario no “ve” el formulario.
 */
export const RutaLoginPublica = () => {
  const { isAuthenticated, sesionInicializada } = useAuth()

  if (!sesionInicializada) {
    return <CargandoSesion />
  }

  if (isAuthenticated) {
    return <Navigate to="/app" replace />
  }

  return <LoginPage />
}
