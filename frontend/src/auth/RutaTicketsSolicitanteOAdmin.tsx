import { Navigate, Outlet } from 'react-router-dom'
import { CargandoSesion } from './CargandoSesion'
import { usuarioPuedeCrearTicketEnUi } from './roles-app'
import { useAuth, useSesionClaims } from './auth-context'

/**
 * Protege solo `/tickets/nuevo`: **solicitante** o **administrador** (alineado a `POST /api/tickets`).
 * Imagen usa listado/detalle vía {@link RutaTicketsLectura}; no puede crear desde API.
 */
export const RutaTicketsSolicitanteOAdmin = () => {
  const { sesionInicializada } = useAuth()
  const { usuarioTieneRol } = useSesionClaims()
  if (!sesionInicializada) {
    return <CargandoSesion />
  }
  if (!usuarioPuedeCrearTicketEnUi(usuarioTieneRol)) {
    return (
      <Navigate to="/app" replace state={{ razon: 'tickets-nuevo-solo-solicitante-o-admin' }} />
    )
  }
  return <Outlet />
}
