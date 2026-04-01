import { type FormEvent, useEffect, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { ROL_USUARIO } from '../auth/roles-app'
import { AlertaErrorUsuariosAdmin } from '../components/AlertaErrorUsuariosAdmin'
import { SelectDepartamento } from '../components/SelectDepartamento'
import { Button, Card, CardBody, Input, Label, TextLink } from '../components/ui'
import {
  checkboxClasesUsuarioAdmin,
  claseBannerExitoUsuarioAdmin,
  claseEnlaceSecundarioComoBotonUsuarioAdmin,
  opcionesRolUsuarioFormularioAdmin,
  selectClasesUsuarioAdmin,
} from '../constants/admin-usuario-form'
import { construirCuerpoActualizarUsuarioDto } from '../lib/construir-actualizar-usuario-dto'
import { esApiNetworkError } from '../lib/api-network-error'
import { ApiHttpError } from '../lib/parse-error-response'
import {
  FLASH_MENSAJE_USUARIO_ACTUALIZADO,
  MENSAJE_FALLBACK_CARGAR_USUARIO,
  MENSAJE_FALLBACK_GUARDAR,
} from '../lib/mensajes-fallback-ui'
import {
  solicitarActualizarUsuario,
  solicitarUsuarioPorId,
} from '../lib/usuarios-api'
import type { RolUsuarioApi } from '../types/usuario-api'

/**
 * Opción **A** — `GET` + `PUT /api/usuarios/{id}` (solo administrador).
 */
export const AdminUsuarioEditarPage = () => {
  const { id } = useParams<{ id: string }>()
  const location = useLocation()
  const navigate = useNavigate()
  const flash = (location.state as { flash?: string } | null)?.flash
  const [nombre, setNombre] = useState('')
  const [email, setEmail] = useState('')
  const [departamentoId, setDepartamentoId] = useState('')
  const [rol, setRol] = useState<RolUsuarioApi>(ROL_USUARIO.solicitante)
  const [activo, setActivo] = useState(true)
  const [nuevaContraseña, setNuevaContraseña] = useState('')
  const [confirmarContraseña, setConfirmarContraseña] = useState('')
  const [isLoading, setIsLoading] = useState(true)
  const [isSaving, setIsSaving] = useState(false)
  const [errorUi, setErrorUi] = useState<{ mensaje: string; es403: boolean } | null>(null)

  useEffect(() => {
    if (id == null || id === '') {
      setErrorUi({ mensaje: 'Id de usuario no válido.', es403: false })
      setIsLoading(false)
      return
    }
    let activoMontaje = true
    setIsLoading(true)
    setErrorUi(null)
    void (async () => {
      try {
        const u = await solicitarUsuarioPorId(id)
        if (!activoMontaje) {
          return
        }
        setNombre(u.nombre)
        setEmail(u.email)
        setDepartamentoId(u.departamentoId)
        setRol(u.rol)
        setActivo(u.activo)
      } catch (err) {
        if (!activoMontaje) {
          return
        }
        if (esApiNetworkError(err)) {
          setErrorUi({ mensaje: err.message, es403: false })
          return
        }
        if (err instanceof ApiHttpError) {
          setErrorUi({ mensaje: err.message, es403: err.status === 403 })
          return
        }
        if (err instanceof Error) {
          setErrorUi({ mensaje: err.message, es403: false })
          return
        }
        setErrorUi({ mensaje: MENSAJE_FALLBACK_CARGAR_USUARIO, es403: false })
      } finally {
        if (activoMontaje) {
          setIsLoading(false)
        }
      }
    })()
    return () => {
      activoMontaje = false
    }
  }, [id])

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (id == null || id === '') {
      return
    }
    setErrorUi(null)
    if (nuevaContraseña !== '' || confirmarContraseña !== '') {
      if (nuevaContraseña !== confirmarContraseña) {
        setErrorUi({
          mensaje: 'La nueva contraseña y la confirmación deben coincidir.',
          es403: false,
        })
        return
      }
      if (nuevaContraseña.length < 8) {
        setErrorUi({
          mensaje:
            'La contraseña debe tener al menos 8 caracteres (y letra + número, según política del servidor).',
          es403: false,
        })
        return
      }
    }
    setIsSaving(true)
    try {
      const cuerpo = construirCuerpoActualizarUsuarioDto({
        nombre,
        email,
        departamentoId,
        rol,
        activo,
        nuevaContraseñaPlana: nuevaContraseña,
      })
      await solicitarActualizarUsuario(id, cuerpo)
      navigate('/admin/usuarios', {
        replace: true,
        state: { flash: FLASH_MENSAJE_USUARIO_ACTUALIZADO },
      })
    } catch (err) {
      if (esApiNetworkError(err)) {
        setErrorUi({ mensaje: err.message, es403: false })
        return
      }
      if (err instanceof ApiHttpError) {
        setErrorUi({ mensaje: err.message, es403: err.status === 403 })
        return
      }
      if (err instanceof Error) {
        setErrorUi({ mensaje: err.message, es403: false })
        return
      }
      setErrorUi({ mensaje: MENSAJE_FALLBACK_GUARDAR, es403: false })
    } finally {
      setIsSaving(false)
    }
  }

  if (id == null || id === '') {
    return (
      <p className="text-body text-danger-text" role="alert">
        Falta el id en la URL.
      </p>
    )
  }

  return (
    <div className="mx-auto w-full max-w-3xl space-y-6">
      <div>
        <TextLink to="/admin/usuarios" variant="default" className="text-body">
          ← Volver al listado
        </TextLink>
        <h1 className="mt-2 text-page-title font-semibold text-foreground">Editar usuario</h1>
        <p className="mt-1 font-mono text-caption text-foreground-secondary">{id}</p>
      </div>
      {flash != null && flash !== '' ? (
        <p className={claseBannerExitoUsuarioAdmin} role="status">
          {flash}
        </p>
      ) : null}
      {errorUi != null ? (
        <AlertaErrorUsuariosAdmin mensaje={errorUi.mensaje} es403={errorUi.es403} />
      ) : null}
      <Card>
        <CardBody>
          {isLoading ? (
            <p className="text-body text-foreground-secondary" role="status" aria-live="polite">
              Cargando datos…
            </p>
          ) : (
            <form
              className="grid grid-cols-1 gap-4 lg:grid-cols-2"
              onSubmit={handleSubmit}
              aria-busy={isSaving}
            >
          <div className="flex flex-col gap-1">
            <Label htmlFor="admin-u-nombre">Nombre</Label>
            <Input
              id="admin-u-nombre"
              type="text"
              value={nombre}
              onChange={(e) => setNombre(e.target.value)}
              required
              autoComplete="name"
              disabled={isSaving}
            />
          </div>
          <div className="flex flex-col gap-1">
            <Label htmlFor="admin-u-email">Email</Label>
            <Input
              id="admin-u-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              autoComplete="email"
              disabled={isSaving}
            />
          </div>
          <SelectDepartamento
            etiqueta="Departamento"
            value={departamentoId}
            onChange={setDepartamentoId}
            requerido
            deshabilitado={isSaving}
          />
          <div className="flex flex-col gap-1">
            <Label htmlFor="admin-u-rol">Rol</Label>
            <select
              id="admin-u-rol"
              className={selectClasesUsuarioAdmin}
              value={rol}
              onChange={(e) => setRol(e.target.value as RolUsuarioApi)}
              required
              disabled={isSaving}
            >
              {opcionesRolUsuarioFormularioAdmin.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.etiqueta}
                </option>
              ))}
            </select>
          </div>
          <div className="flex items-center gap-2 lg:col-span-2">
            <input
              id="admin-u-activo"
              type="checkbox"
              className={checkboxClasesUsuarioAdmin}
              checked={activo}
              onChange={(e) => setActivo(e.target.checked)}
              disabled={isSaving}
            />
            <label htmlFor="admin-u-activo" className="cursor-pointer text-body text-foreground">
              Usuario activo
            </label>
          </div>
          <div className="border-t border-border-subtle pt-4 lg:col-span-2">
            <p className="text-caption text-foreground-secondary">Cambiar contraseña (opcional)</p>
            <div className="mt-2 grid grid-cols-1 gap-3 lg:grid-cols-2">
              <div className="flex flex-col gap-1">
                <Label htmlFor="admin-u-nueva">Nueva contraseña</Label>
                <Input
                  id="admin-u-nueva"
                  type="password"
                  value={nuevaContraseña}
                  onChange={(e) => setNuevaContraseña(e.target.value)}
                  autoComplete="new-password"
                  disabled={isSaving}
                />
              </div>
              <div className="flex flex-col gap-1">
                <Label htmlFor="admin-u-conf">Confirmar contraseña</Label>
                <Input
                  id="admin-u-conf"
                  type="password"
                  value={confirmarContraseña}
                  onChange={(e) => setConfirmarContraseña(e.target.value)}
                  autoComplete="new-password"
                  disabled={isSaving}
                />
              </div>
            </div>
          </div>
          <div className="flex flex-wrap gap-2 pt-2 lg:col-span-2">
            <Button type="submit" variant="primary" size="md" disabled={isSaving}>
              {isSaving ? 'Guardando…' : 'Guardar'}
            </Button>
            <Link
              to="/admin/usuarios"
              className={`${claseEnlaceSecundarioComoBotonUsuarioAdmin} inline-flex items-center`}
            >
              Cancelar
            </Link>
          </div>
            </form>
          )}
        </CardBody>
      </Card>
    </div>
  )
}
