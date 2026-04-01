import { Navigate, Outlet } from 'react-router-dom'
import { CargandoSesion } from './CargandoSesion'
import { usuarioPuedeAccederModuloTickets } from './roles-app'
import { useAuth, useSesionClaims } from './auth-context'

/**
 * Protege listado y detalle de tickets: solicitante, administrador o imagen (misma regla que `GET /api/tickets`).
 */
export const RutaTicketsLectura = () => {
  const { sesionInicializada } = useAuth()
  const { usuarioTieneRol } = useSesionClaims()
  if (!sesionInicializada) {
    return <CargandoSesion />
  }
  if (!usuarioPuedeAccederModuloTickets(usuarioTieneRol)) {
    return (
      <Navigate to="/app" replace state={{ razon: 'tickets-sin-acceso-lectura' }} />
    )
  }
  return <Outlet />
}
