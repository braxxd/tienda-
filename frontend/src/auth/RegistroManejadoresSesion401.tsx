import { useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { registrarManejadoresSesion401 } from '../lib/api-auth-401'
import { useAuth } from './auth-context'

/**
 * Debe montarse bajo el router: registra manejadores para el flujo 401 → refresh en **`apiRequestAutenticado`**.
 * Paso 3.3: **`onTokensRefrescados`** → **`actualizarTokens`**. Paso 3.5: **`onSesionInvalida`** →
 * **`cerrarSesion`** + **`navigate('/login', { replace: true })`**.
 */
export const RegistroManejadoresSesion401 = () => {
  const navigate = useNavigate()
  const auth = useAuth()
  const authRef = useRef(auth)
  authRef.current = auth

  useEffect(() => {
    registrarManejadoresSesion401({
      obtenerRefreshToken: () => authRef.current.refreshToken ?? null,
      onTokensRefrescados: (accessToken, refreshToken) => {
        authRef.current.actualizarTokens(accessToken, refreshToken)
      },
      onSesionInvalida: () => {
        authRef.current.cerrarSesion()
        navigate('/login', { replace: true })
      },
    })
    return () => registrarManejadoresSesion401(null)
  }, [navigate])

  return null
}
