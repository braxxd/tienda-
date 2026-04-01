import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { ejecutarBootstrapSesion } from './auth-bootstrap'
import { authReducer, estadoInicialAuth, type AuthState } from './auth-reducer'
import {
  guardarSesionEnSessionStorage,
  leerSesionPersistida,
  limpiarSesionEnSessionStorage,
} from './auth-storage'
import { registrarObtenedorAccessTokenParaApi } from '../lib/api-auth-token'
import type { UsuarioSesion } from '../types/auth'
import { fusionarUsuarioSesionConAccessToken } from './construir-usuario-sesion'

export type {
  ClaimsSesionCliente,
  UsuarioSesion,
  UsuarioSesionEnriquecido,
} from '../types/auth'

export interface EstadoAuth extends AuthState {
  /**
   * Único criterio de “logueado” en la app: `!!accessToken`. No duplicar en otro store.
   * Coherencia con el backend: tokens emitidos por login/refresh; validación de firma JWT no se hace en el cliente.
   */
  isAuthenticated: boolean
  /** `false` hasta terminar bootstrap (`sessionStorage` + refresh opcional). */
  sesionInicializada: boolean
}

export interface AccionesAuth {
  /**
   * Guarda tokens + **`usuario`** (email + `usuarioId`/`rol` desde JWT tras login — Fase 2.2).
   * Persiste en `sessionStorage`. Ver **`UsuarioSesion`** (`types/auth.ts`).
   */
  establecerSesion: (input: {
    accessToken: string
    refreshToken: string
    usuario?: UsuarioSesion | null
  }) => void
  /**
   * Nuevo par de tokens tras refresh o bootstrap. Reextrae **`uid`/`rol`** del nuevo access JWT
   * (`fusionarUsuarioSesionConAccessToken`); solo UX — autorización en servidor.
   */
  actualizarTokens: (accessToken: string, refreshToken: string) => void
  cerrarSesion: () => void
}

export type ValorAuthContext = EstadoAuth & AccionesAuth

const AuthContext = createContext<ValorAuthContext | null>(null)

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [sesionInicializada, setSesionInicializada] = useState(false)

  const [state, dispatch] = useReducer(
    authReducer,
    estadoInicialAuth,
    (base: AuthState) => leerSesionPersistida() ?? base,
  )

  const estadoAuthRef = useRef(state)
  estadoAuthRef.current = state

  const establecerSesion = useCallback(
    (input: {
      accessToken: string
      refreshToken: string
      usuario?: UsuarioSesion | null
    }) => {
      dispatch({ type: 'auth/establecerSesion', payload: input })
      guardarSesionEnSessionStorage({
        accessToken: input.accessToken,
        refreshToken: input.refreshToken,
        usuario: input.usuario ?? null,
      })
    },
    [],
  )

  /**
   * Paso 3.3 / Fase 2.2 — Refresh exitoso (401→refresh o bootstrap): nuevos tokens + **`usuario`** con
   * email previo y `usuarioId`/`rol` leídos del nuevo access JWT; persistencia coherente.
   */
  const actualizarTokens = useCallback(
    (accessToken: string, refreshToken: string) => {
      const usuarioPersistir = fusionarUsuarioSesionConAccessToken(
        estadoAuthRef.current.usuario,
        accessToken,
      )
      dispatch({
        type: 'auth/actualizarTokens',
        payload: { accessToken, refreshToken },
      })
      guardarSesionEnSessionStorage({
        accessToken,
        refreshToken,
        usuario: usuarioPersistir,
      })
    },
    [],
  )

  const cerrarSesion = useCallback(() => {
    limpiarSesionEnSessionStorage()
    dispatch({ type: 'auth/cerrarSesion' })
  }, [])

  useEffect(() => {
    let activo = true
    const run = async () => {
      try {
        await ejecutarBootstrapSesion({
          estado: estadoAuthRef.current,
          actualizarTokens,
          cerrarSesion,
        })
      } finally {
        if (activo) {
          setSesionInicializada(true)
        }
      }
    }
    void run()
    return () => {
      activo = false
    }
  }, [actualizarTokens, cerrarSesion])

  useEffect(() => {
    registrarObtenedorAccessTokenParaApi(() => estadoAuthRef.current.accessToken ?? null)
    return () => {
      registrarObtenedorAccessTokenParaApi(() => null)
    }
  }, [])

  const value = useMemo<ValorAuthContext>(
    () => ({
      ...state,
      isAuthenticated: Boolean(state.accessToken),
      sesionInicializada,
      establecerSesion,
      actualizarTokens,
      cerrarSesion,
    }),
    [state, sesionInicializada, establecerSesion, actualizarTokens, cerrarSesion],
  )

  return (
    <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
  )
}

export const useAuth = (): ValorAuthContext => {
  const ctx = useContext(AuthContext)
  if (ctx == null) {
    throw new Error('useAuth debe usarse dentro de AuthProvider')
  }
  return ctx
}

export { useSesionClaims } from './use-sesion-claims'
export type { ValorSesionClaims } from './use-sesion-claims'
