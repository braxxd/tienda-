import { Navigate, Outlet } from 'react-router-dom'
import { ROL_USUARIO } from './roles-app'
import { CargandoSesion } from './CargandoSesion'
import { useAuth, useSesionClaims } from './auth-context'

/**
 * Solo rol **administrador** (opción **A** — gestión de usuarios con GET/PUT actuales).
 * El resto redirige a `/app`.
 */
export const RutaSoloAdmin = () => {
  const { sesionInicializada } = useAuth()
  const { usuarioTieneRol } = useSesionClaims()
  if (!sesionInicializada) {
    return <CargandoSesion />
  }

  if (!usuarioTieneRol(ROL_USUARIO.administrador)) {
    return <Navigate to="/app" replace state={{ razon: 'solo-admin' }} />
  }

  return <Outlet />
}
