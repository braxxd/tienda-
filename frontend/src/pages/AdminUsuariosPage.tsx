import { useCallback, useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { AlertaErrorUsuariosAdmin } from '../components/AlertaErrorUsuariosAdmin'
import { Button, TextLink } from '../components/ui'
import {
  claseBannerExitoUsuarioAdmin,
  claseEnlacePrimarioComoBotonUsuarioAdmin,
} from '../constants/admin-usuario-form'
import { esApiNetworkError } from '../lib/api-network-error'
import { MENSAJE_FALLBACK_CARGAR_LISTADO } from '../lib/mensajes-fallback-ui'
import { solicitarListadoUsuarios } from '../lib/usuarios-api'
import { ApiHttpError } from '../lib/parse-error-response'
import { RUTA_ADMIN_USUARIO_NUEVO, type UsuarioApi } from '../types/usuario-api'

/**
 * Opción **A** — listado con `GET /api/usuarios` (solo administrador).
 */
interface EstadoErrorUi {
  mensaje: string
  es403: boolean
}

export const AdminUsuariosPage = () => {
  const location = useLocation()
  const flash = (location.state as { flash?: string } | null)?.flash
  const [usuarios, setUsuarios] = useState<UsuarioApi[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [errorUi, setErrorUi] = useState<EstadoErrorUi | null>(null)

  const cargar = useCallback(async () => {
    setIsLoading(true)
    setErrorUi(null)
    try {
      const lista = await solicitarListadoUsuarios()
      setUsuarios(lista)
    } catch (err) {
      setUsuarios([])
      if (esApiNetworkError(err)) {
        setErrorUi({ mensaje: err.message, es403: false })
        return
      }
      if (err instanceof ApiHttpError) {
        setErrorUi({
          mensaje: err.message,
          es403: err.status === 403,
        })
        return
      }
      if (err instanceof Error) {
        setErrorUi({ mensaje: err.message, es403: false })
        return
      }
      setErrorUi({ mensaje: MENSAJE_FALLBACK_CARGAR_LISTADO, es403: false })
    } finally {
      setIsLoading(false)
    }
  }, [])

  /** Fase 4.3 — al volver del editor u otra entrada, `location.key` cambia → se invalida/refresca el listado. */
  useEffect(() => {
    void cargar()
  }, [location.key, cargar])

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-page-title font-semibold text-foreground">Usuarios</h1>
          <p className="mt-1 text-body text-foreground-secondary">
            Gestión y alta de usuarios (administrador). Listado, creación y edición vía las rutas actuales del API.
          </p>
        </div>
        <div className="flex flex-wrap items-end gap-2">
          <Link
            to={RUTA_ADMIN_USUARIO_NUEVO}
            className={`${claseEnlacePrimarioComoBotonUsuarioAdmin} inline-flex items-center`}
          >
            Nuevo usuario
          </Link>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => void cargar()}
            disabled={isLoading}
          >
            {isLoading ? 'Cargando…' : 'Actualizar'}
          </Button>
        </div>
      </div>
      {flash != null && flash !== '' ? (
        <p className={claseBannerExitoUsuarioAdmin} role="status">
          {flash}
        </p>
      ) : null}
      {errorUi != null ? (
        <AlertaErrorUsuariosAdmin mensaje={errorUi.mensaje} es403={errorUi.es403} />
      ) : null}
      {isLoading && usuarios.length === 0 && errorUi == null ? (
        <p className="text-body text-foreground-secondary" role="status" aria-live="polite">
          Cargando usuarios…
        </p>
      ) : null}
      {!isLoading && errorUi == null && usuarios.length === 0 ? (
        <p className="rounded-card border border-warning-border bg-warning-bg px-3 py-2 text-body text-warning-text">
          No hay usuarios en el sistema.
        </p>
      ) : null}
      {usuarios.length > 0 ? (
        <div className="overflow-x-auto rounded-card border border-border bg-surface shadow-card">
          <table className="min-w-full text-left text-body">
            <caption className="sr-only">Usuarios del sistema</caption>
            <thead className="border-b border-border-subtle bg-surface-muted text-caption uppercase text-foreground-secondary">
              <tr>
                <th className="px-3 py-2 font-medium">Nombre</th>
                <th className="px-3 py-2 font-medium">Email</th>
                <th className="px-3 py-2 font-medium">Rol</th>
                <th className="px-3 py-2 font-medium">Activo</th>
                <th className="px-3 py-2 font-medium">Acciones</th>
              </tr>
            </thead>
            <tbody>
              {usuarios.map((u) => (
                <tr key={u.id} className="border-b border-border-subtle">
                  <td className="px-3 py-2 font-medium text-foreground">{u.nombre}</td>
                  <td className="px-3 py-2 text-foreground-secondary">{u.email}</td>
                  <td className="px-3 py-2 text-foreground-secondary">{u.rol}</td>
                  <td className="px-3 py-2 text-foreground-secondary">{u.activo ? 'Sí' : 'No'}</td>
                  <td className="px-3 py-2">
                    <TextLink to={`/admin/usuarios/${u.id}`} variant="default" className="text-body">
                      Editar
                    </TextLink>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </div>
  )
}
