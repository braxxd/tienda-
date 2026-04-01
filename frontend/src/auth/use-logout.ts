import { useCallback, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ejecutarLogoutRemoto } from './ejecutar-logout-api'
import { useAuth } from './auth-context'

/**
 * Logout explícito — **paso 4.1 (orden):**
 * 1. **`await ejecutarLogoutRemoto(refreshToken)`** — intentar **`POST /api/auth/logout`** con el refresh **actual** (revocación en servidor; errores ignorados).
 * 2. **`cerrarSesion()`** — limpiar estado + `sessionStorage`.
 * 3. **`navigate('/login', { replace: true })`** — salida de rutas protegidas.
 * No invertir: el remoto va primero para revocar con el refresh que aún está en memoria.
 *
 * **Paso 4.2:** si **`ejecutarLogoutRemoto`** falla (red), no lanza — **`cerrarSesion`** y **`navigate`**
 * se ejecutan igual (sin tokens huérfanos).
 *
 * **Paso 4.3:** **`isLoggingOut`** permite deshabilitar el botón “Salir” y evitar doble envío.
 */
export const useLogout = () => {
  const navigate = useNavigate()
  const { cerrarSesion, refreshToken } = useAuth()
  const [isLoggingOut, setIsLoggingOut] = useState(false)
  const enCursoRef = useRef(false)

  const logout = useCallback(async () => {
    if (enCursoRef.current) {
      return
    }
    enCursoRef.current = true
    setIsLoggingOut(true)
    try {
      await ejecutarLogoutRemoto(refreshToken)
      cerrarSesion()
      navigate('/login', { replace: true })
    } finally {
      enCursoRef.current = false
      setIsLoggingOut(false)
    }
  }, [cerrarSesion, navigate, refreshToken])

  return { logout, isLoggingOut }
}
