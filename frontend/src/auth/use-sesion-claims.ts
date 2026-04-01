import { useCallback, useMemo } from 'react'
import { useAuth } from './auth-context'
import { extraerClaimsAccesoDesdeJwtSinValidar } from './jwt-exp'
import type { ClaimsSesionCliente } from '../types/auth'

/**
 * Resultado de {@link useSesionClaims}: claims leídos del access token vigente (Fase 2.4).
 */
export interface ValorSesionClaims {
  /** `null` sin sesión o si el JWT no se puede decodificar (solo UX). */
  claims: ClaimsSesionCliente | null
  /** `true` si hay `usuarioId` y `rol` disponibles desde el token. */
  tieneClaims: boolean
}

/**
 * Expone **claims** del access JWT (`uid`/`rol`) para menús y layout sin duplicar estado:
 * se recalculan desde `accessToken` del contexto (coherente con Fase 2.3).
 * El **email** sigue en `useAuth().usuario`; no está en el JWT.
 */
export const useSesionClaims = (): ValorSesionClaims & {
  /** Comprueba el claim `rol` (p. ej. `ROL_USUARIO.administrador`). Solo UX. */
  usuarioTieneRol: (rol: string) => boolean
} => {
  const { accessToken } = useAuth()
  const claims = useMemo((): ClaimsSesionCliente | null => {
    if (accessToken == null || accessToken === '') {
      return null
    }
    return extraerClaimsAccesoDesdeJwtSinValidar(accessToken)
  }, [accessToken])
  const usuarioTieneRol = useCallback(
    (rol: string) => claims?.rol === rol,
    [claims],
  )
  return useMemo(
    () => ({
      claims,
      tieneClaims: claims != null,
      usuarioTieneRol,
    }),
    [claims, usuarioTieneRol],
  )
}
