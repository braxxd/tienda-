import { Link } from 'react-router-dom'
import { mensajeError403UsuariosAdmin } from '../lib/errores-usuarios-admin'

export interface AlertaErrorUsuariosAdminProps {
  mensaje: string
  es403: boolean
}

/**
 * Error en pantallas de gestión de usuarios; si es **403**, añade enlace al inicio (Fase 4.3).
 */
export const AlertaErrorUsuariosAdmin = ({
  mensaje,
  es403,
}: AlertaErrorUsuariosAdminProps) => {
  return (
    <div
      className="rounded-card border border-danger-border bg-danger-bg px-3 py-2 text-body text-danger-text"
      role="alert"
    >
      <p>{es403 ? mensajeError403UsuariosAdmin() : mensaje}</p>
      {es403 ? (
        <p className="mt-2">
          <Link
            to="/app"
            className="font-medium text-primary underline underline-offset-2 hover:opacity-90"
          >
            Volver al inicio de la app
          </Link>
        </p>
      ) : null}
    </div>
  )
}
