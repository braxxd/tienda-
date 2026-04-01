import { type FormEvent, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ROL_USUARIO } from '../auth/roles-app'
import { AlertaErrorUsuariosAdmin } from '../components/AlertaErrorUsuariosAdmin'
import { SelectDepartamento } from '../components/SelectDepartamento'
import { Button, Card, CardBody, Input, Label, TextLink } from '../components/ui'
import {
  checkboxClasesUsuarioAdmin,
  claseEnlaceSecundarioComoBotonUsuarioAdmin,
  opcionesRolUsuarioFormularioAdmin,
  selectClasesUsuarioAdmin,
} from '../constants/admin-usuario-form'
import { useDepartamentos } from '../departamentos/departamentos-context'
import { construirCuerpoCrearUsuarioDto } from '../lib/construir-crear-usuario-dto'
import { resolverMensajeGlobalCrearUsuarioApi } from '../lib/errores-usuarios-admin'
import { esApiNetworkError } from '../lib/api-network-error'
import { ApiHttpError } from '../lib/parse-error-response'
import {
  FLASH_MENSAJE_USUARIO_CREADO,
  MENSAJE_FALLBACK_GUARDAR,
} from '../lib/mensajes-fallback-ui'
import { solicitarCrearUsuario } from '../lib/usuarios-api'
import type { RolUsuarioApi } from '../types/usuario-api'

/** Validación básica de email en cliente (la edición admin solo usa `type="email"`; aquí reforzamos antes del envío). */
const esEmailFormatoBasicoValido = (valor: string): boolean => {
  const t = valor.trim()
  if (t === '') {
    return false
  }
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(t)
}

/**
 * Mensaje si la contraseña no cumple la política mínima alineada al backend (longitud, letra, dígito, 72 bytes).
 */
const obtenerMensajeValidacionContraseñaCliente = (plain: string): string | null => {
  if (plain.length < 8) {
    return 'La contraseña debe tener al menos 8 caracteres (y letra + número, según política del servidor).'
  }
  if (new TextEncoder().encode(plain).length > 72) {
    return 'La contraseña no puede superar 72 bytes (límite técnico).'
  }
  const tieneLetra = /[a-zA-Z\u00C0-\u024F]/.test(plain)
  const tieneDigito = /\d/.test(plain)
  if (!tieneLetra || !tieneDigito) {
    return 'La contraseña debe incluir al menos una letra y un número.'
  }
  return null
}

/** Primer mensaje de validación por campo que venga en el JSON de error (claves pueden variar en casing). */
const obtenerTextoErrorCampoApi = (
  mapa: Record<string, string> | null,
  claves: readonly string[],
): string | undefined => {
  if (mapa == null) {
    return undefined
  }
  for (const c of claves) {
    const v = mapa[c] ?? mapa[c.toLowerCase()]
    if (v != null && v.trim() !== '') {
      return v
    }
  }
  return undefined
}

/** Alta de usuario — `POST /api/usuarios` (solo administrador). Tokens y componentes `ui` alineados a `TicketNuevoPage`. */
export const AdminUsuarioNuevoPage = () => {
  const navigate = useNavigate()
  const { isLoading: cargandoDepartamentos } = useDepartamentos()
  const [nombre, setNombre] = useState('')
  const [email, setEmail] = useState('')
  const [departamentoId, setDepartamentoId] = useState('')
  const [rol, setRol] = useState<RolUsuarioApi>(ROL_USUARIO.solicitante)
  const [activo, setActivo] = useState(true)
  const [contraseña, setContraseña] = useState('')
  const [confirmarContraseña, setConfirmarContraseña] = useState('')
  const [isSaving, setIsSaving] = useState(false)
  const [errorUi, setErrorUi] = useState<{ mensaje: string; es403: boolean } | null>(null)
  const [erroresCampoApi, setErroresCampoApi] = useState<Record<string, string> | null>(null)

  const errNombre = obtenerTextoErrorCampoApi(erroresCampoApi, ['nombre', 'Nombre'])
  const errEmail = obtenerTextoErrorCampoApi(erroresCampoApi, ['email', 'Email'])
  const errDepartamento = obtenerTextoErrorCampoApi(erroresCampoApi, [
    'departamentoId',
    'departamento_id',
    'DepartamentoID',
  ])
  const errRol = obtenerTextoErrorCampoApi(erroresCampoApi, ['rol', 'Rol'])
  const errContraseña = obtenerTextoErrorCampoApi(erroresCampoApi, [
    'contraseña',
    'password',
    'Password',
  ])

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (isSaving) {
      return
    }
    setErrorUi(null)
    setErroresCampoApi(null)
    if (nombre.trim() === '') {
      setErrorUi({ mensaje: 'El nombre es obligatorio.', es403: false })
      return
    }
    if (!esEmailFormatoBasicoValido(email)) {
      setErrorUi({
        mensaje: 'Ingresá un email válido (formato básico: usuario@dominio).',
        es403: false,
      })
      return
    }
    if (departamentoId === '') {
      setErrorUi({ mensaje: 'Elegí un departamento.', es403: false })
      return
    }
    if (contraseña !== confirmarContraseña) {
      setErrorUi({
        mensaje: 'La contraseña y la confirmación deben coincidir.',
        es403: false,
      })
      return
    }
    const mensajePolitica = obtenerMensajeValidacionContraseñaCliente(contraseña)
    if (mensajePolitica != null) {
      setErrorUi({ mensaje: mensajePolitica, es403: false })
      return
    }
    setIsSaving(true)
    try {
      const cuerpo = construirCuerpoCrearUsuarioDto({
        nombre,
        email,
        departamentoId,
        rol,
        activo,
        contraseñaPlana: contraseña,
      })
      await solicitarCrearUsuario(cuerpo)
      navigate('/admin/usuarios', {
        replace: true,
        state: { flash: FLASH_MENSAJE_USUARIO_CREADO },
      })
    } catch (err) {
      if (esApiNetworkError(err)) {
        setErrorUi({ mensaje: err.message, es403: false })
        return
      }
      if (err instanceof ApiHttpError) {
        setErroresCampoApi(err.detallesPorCampo ?? null)
        setErrorUi({
          mensaje: resolverMensajeGlobalCrearUsuarioApi(err),
          es403: err.status === 403,
        })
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

  const formularioBloqueado = isSaving || cargandoDepartamentos

  return (
    <div className="mx-auto w-full max-w-3xl space-y-6">
      <div>
        <TextLink to="/admin/usuarios" variant="default" className="text-body">
          ← Volver al listado
        </TextLink>
        <h1 className="mt-2 text-page-title font-semibold text-foreground">Nuevo usuario</h1>
        <p id="admin-nuevo-intro" className="mt-1 text-body text-foreground-secondary">
          Completá los datos obligatorios. El departamento se obtiene del listado del sistema (misma fuente que en
          edición).
        </p>
      </div>
      {errorUi != null ? (
        <AlertaErrorUsuariosAdmin mensaje={errorUi.mensaje} es403={errorUi.es403} />
      ) : null}
      <Card>
        <CardBody>
          {cargandoDepartamentos ? (
            <p className="text-body text-foreground-secondary" role="status" aria-live="polite">
              Cargando departamentos…
            </p>
          ) : null}
          <form
            className="space-y-4"
            onSubmit={(e) => void handleSubmit(e)}
            aria-busy={isSaving}
            aria-describedby="admin-nuevo-intro"
          >
            <fieldset
              className="grid grid-cols-1 gap-4 border-0 p-0 lg:grid-cols-2"
              disabled={formularioBloqueado}
            >
              <div className="flex flex-col gap-1">
                <Label htmlFor="admin-nuevo-nombre">
                  Nombre <span className="text-danger-text">*</span>
                </Label>
                <Input
                  id="admin-nuevo-nombre"
                  type="text"
                  value={nombre}
                  onChange={(e) => setNombre(e.target.value)}
                  required
                  autoComplete="name"
                  disabled={isSaving}
                  invalid={errNombre != null}
                  aria-describedby={errNombre != null ? 'admin-nuevo-nombre-error' : undefined}
                />
                {errNombre != null ? (
                  <p id="admin-nuevo-nombre-error" className="text-caption text-danger-text" role="alert">
                    {errNombre}
                  </p>
                ) : null}
              </div>
              <div className="flex flex-col gap-1">
                <Label htmlFor="admin-nuevo-email">
                  Email <span className="text-danger-text">*</span>
                </Label>
                <Input
                  id="admin-nuevo-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  autoComplete="email"
                  disabled={isSaving}
                  inputMode="email"
                  autoCapitalize="none"
                  invalid={errEmail != null}
                  aria-describedby={errEmail != null ? 'admin-nuevo-email-error' : undefined}
                />
                {errEmail != null ? (
                  <p id="admin-nuevo-email-error" className="text-caption text-danger-text" role="alert">
                    {errEmail}
                  </p>
                ) : null}
              </div>
              <div>
                <SelectDepartamento
                  etiqueta="Departamento"
                  value={departamentoId}
                  onChange={setDepartamentoId}
                  requerido
                  deshabilitado={isSaving}
                  ariaDescribedBy={
                    errDepartamento != null
                      ? 'admin-nuevo-dept-error'
                      : undefined
                  }
                />
                {errDepartamento != null ? (
                  <p id="admin-nuevo-dept-error" className="mt-1 text-caption text-danger-text" role="alert">
                    {errDepartamento}
                  </p>
                ) : null}
              </div>
              <div className="flex flex-col gap-1">
                <Label htmlFor="admin-nuevo-rol">
                  Rol <span className="text-danger-text">*</span>
                </Label>
                <select
                  id="admin-nuevo-rol"
                  className={selectClasesUsuarioAdmin}
                  value={rol}
                  onChange={(e) => setRol(e.target.value as RolUsuarioApi)}
                  required
                  disabled={isSaving}
                  aria-invalid={errRol != null}
                  aria-describedby={errRol != null ? 'admin-nuevo-rol-error' : undefined}
                >
                  {opcionesRolUsuarioFormularioAdmin.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.etiqueta}
                    </option>
                  ))}
                </select>
                {errRol != null ? (
                  <p id="admin-nuevo-rol-error" className="text-caption text-danger-text" role="alert">
                    {errRol}
                  </p>
                ) : null}
              </div>
              <div className="flex items-center gap-2 lg:col-span-2">
                <input
                  id="admin-nuevo-activo"
                  type="checkbox"
                  className={checkboxClasesUsuarioAdmin}
                  checked={activo}
                  onChange={(e) => setActivo(e.target.checked)}
                  disabled={isSaving}
                />
                <label htmlFor="admin-nuevo-activo" className="cursor-pointer text-body text-foreground">
                  Usuario activo
                </label>
              </div>
              <div className="border-t border-border-subtle pt-4 lg:col-span-2">
                <p className="text-caption font-medium text-foreground">Contraseña inicial</p>
                <p id="admin-nuevo-ayuda-contraseña" className="mt-1 text-caption text-foreground-secondary">
                  Política del servidor: mínimo 8 caracteres, al menos una letra y un dígito; como máximo 72 bytes (límite
                  bcrypt). La contraseña y la confirmación deben coincidir.
                </p>
                <div className="mt-2 grid grid-cols-1 gap-3 lg:grid-cols-2">
                  <div className="flex flex-col gap-1">
                    <Label htmlFor="admin-nuevo-pass">
                      Contraseña <span className="text-danger-text">*</span>
                    </Label>
                    <Input
                      id="admin-nuevo-pass"
                      type="password"
                      value={contraseña}
                      onChange={(e) => setContraseña(e.target.value)}
                      autoComplete="new-password"
                      required
                      disabled={isSaving}
                      invalid={errContraseña != null}
                      aria-describedby={
                        [
                          'admin-nuevo-ayuda-contraseña',
                          errContraseña != null ? 'admin-nuevo-pass-error' : null,
                        ]
                          .filter(Boolean)
                          .join(' ') || undefined
                      }
                    />
                    {errContraseña != null ? (
                      <p id="admin-nuevo-pass-error" className="text-caption text-danger-text" role="alert">
                        {errContraseña}
                      </p>
                    ) : null}
                  </div>
                  <div className="flex flex-col gap-1">
                    <Label htmlFor="admin-nuevo-pass2">
                      Confirmar contraseña <span className="text-danger-text">*</span>
                    </Label>
                    <Input
                      id="admin-nuevo-pass2"
                      type="password"
                      value={confirmarContraseña}
                      onChange={(e) => setConfirmarContraseña(e.target.value)}
                      autoComplete="new-password"
                      required
                      disabled={isSaving}
                      aria-describedby="admin-nuevo-ayuda-contraseña"
                    />
                  </div>
                </div>
              </div>
            </fieldset>
            <div className="flex flex-wrap gap-2 pt-2">
              <Button type="submit" variant="primary" size="md" disabled={formularioBloqueado}>
                {isSaving ? 'Creando…' : 'Crear usuario'}
              </Button>
              {isSaving ? (
                <span
                  className={`${claseEnlaceSecundarioComoBotonUsuarioAdmin} inline-flex cursor-not-allowed items-center opacity-50`}
                  aria-disabled
                >
                  Cancelar
                </span>
              ) : (
                <Link
                  to="/admin/usuarios"
                  className={`${claseEnlaceSecundarioComoBotonUsuarioAdmin} inline-flex items-center`}
                >
                  Cancelar
                </Link>
              )}
            </div>
          </form>
        </CardBody>
      </Card>
    </div>
  )
}
