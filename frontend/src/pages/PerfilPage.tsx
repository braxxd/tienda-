import { useEffect } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { ROL_USUARIO } from '../auth/roles-app'
import { useAuth, useSesionClaims } from '../auth/auth-context'
import { useDepartamentos } from '../departamentos/departamentos-context'
import {
  HASH_PERFIL_CONTRASENA,
  ID_PERFIL_CONTRASENA,
} from '../perfil/perfil-anclas'

/**
 * Vista mínima de sesión + departamentos. **No** usa `GET/PUT /api/usuarios/{id}` como “mi perfil” — ver
 * `perfil/reglas-backend-usuarios.ts` (Fase 4.1).
 *
 * Fase 2.E — Ancla «Cambiar contraseña»: `id` en DOM (`perfil/perfil-anclas.ts`), scroll suave al entrar con hash
 * `#perfil-contrasena` (doble `requestAnimationFrame` tras pintar).
 */
export const PerfilPage = () => {
  const location = useLocation()
  const { usuario } = useAuth()
  const { usuarioTieneRol } = useSesionClaims()
  const esAdmin = usuarioTieneRol(ROL_USUARIO.administrador)
  const {
    departamentos,
    isLoading,
    error,
    esListaVacia,
    errorEsDeRed,
    recargar,
  } = useDepartamentos()

  useEffect(() => {
    if (location.hash !== HASH_PERFIL_CONTRASENA) {
      return
    }
    let cancelado = false
    const idAnimacion = requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        if (cancelado) {
          return
        }
        document.getElementById(ID_PERFIL_CONTRASENA)?.scrollIntoView({
          behavior: 'smooth',
          block: 'start',
        })
      })
    })
    return () => {
      cancelado = true
      cancelAnimationFrame(idAnimacion)
    }
  }, [location.hash, location.pathname])

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-gray-800">Perfil</h1>
        <p className="mt-1 text-sm text-gray-600">
          Datos de sesión y catálogo de departamentos (para formularios y filtros).
        </p>
        {esAdmin ? (
          <p className="mt-3 text-sm">
            <Link
              to="/admin/usuarios"
              className="font-medium text-blue-600 underline decoration-blue-400 underline-offset-2 hover:text-blue-800"
            >
              Ir a gestión de usuarios
            </Link>{' '}
            <span className="text-gray-600">(listado y edición con el API de administrador).</span>
          </p>
        ) : null}
      </div>
      <section
        className="rounded-lg border border-gray-200 bg-white p-4 shadow-sm"
        aria-labelledby="perfil-sesion-titulo"
      >
        <h2 id="perfil-sesion-titulo" className="text-sm font-semibold text-gray-900">
          Sesión actual
        </h2>
        <dl className="mt-3 grid gap-2 text-sm text-gray-700 sm:grid-cols-2">
          <div>
            <dt className="text-gray-500">Correo</dt>
            <dd className="font-medium">{usuario?.email ?? '—'}</dd>
          </div>
          <div>
            <dt className="text-gray-500">ID de usuario</dt>
            <dd className="break-all font-mono text-xs">{usuario?.usuarioId ?? '—'}</dd>
          </div>
          <div>
            <dt className="text-gray-500">Rol</dt>
            <dd className="font-medium">{usuario?.rol ?? '—'}</dd>
          </div>
        </dl>
      </section>
      <section
        id={ID_PERFIL_CONTRASENA}
        className="scroll-mt-24 rounded-lg border border-gray-200 bg-white p-4 shadow-sm"
        aria-labelledby="perfil-contrasena-titulo"
      >
        <h2
          id="perfil-contrasena-titulo"
          className="text-sm font-semibold text-gray-900"
        >
          Cambiar contraseña
        </h2>
        <p className="mt-2 text-sm text-gray-600">
          El formulario de cambio de contraseña se habilitará aquí cuando el API
          esté disponible.
        </p>
      </section>
      <section
        className="rounded-lg border border-gray-200 bg-white p-4 shadow-sm"
        aria-labelledby="perfil-dept-titulo"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="perfil-dept-titulo" className="text-sm font-semibold text-gray-900">
            Departamentos ({departamentos.length})
          </h2>
          <button
            type="button"
            className="rounded-md border border-gray-300 bg-white px-3 py-1.5 text-sm font-medium text-gray-800 shadow-sm hover:bg-gray-50 disabled:opacity-60"
            onClick={() => void recargar()}
            disabled={isLoading}
            aria-busy={isLoading}
          >
            {isLoading ? 'Cargando…' : 'Actualizar lista'}
          </button>
        </div>
        {error != null ? (
          <div className="mt-2 space-y-2" role="alert">
            <p className="text-sm text-red-600">{error}</p>
            {errorEsDeRed ? (
              <p className="text-xs text-gray-600">
                Comprobá la conexión o que el API esté en ejecución; podés reintentar con el botón de arriba.
              </p>
            ) : null}
            <button
              type="button"
              className="rounded-md border border-gray-300 bg-white px-3 py-1.5 text-sm font-medium text-gray-800 shadow-sm hover:bg-gray-50"
              onClick={() => void recargar()}
              disabled={isLoading}
            >
              Reintentar carga
            </button>
          </div>
        ) : null}
        {esListaVacia ? (
          <p className="mt-2 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-950">
            No hay departamentos en el sistema. Cuando existan en la base de datos, aparecerán aquí.
          </p>
        ) : null}
        {isLoading && departamentos.length === 0 && error == null ? (
          <p className="mt-2 text-sm text-gray-500">Cargando departamentos…</p>
        ) : null}
        {!isLoading && error == null && !esListaVacia && departamentos.length > 0 ? (
          <ul className="mt-3 max-h-64 divide-y divide-gray-100 overflow-y-auto text-sm">
            {departamentos.map((d) => (
              <li key={d.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <span className="font-medium text-gray-800">{d.nombre}</span>
                <span className="text-xs text-gray-500">
                  {d.esImagen ? 'Imagen' : 'Estándar'}
                </span>
              </li>
            ))}
          </ul>
        ) : null}
      </section>
    </div>
  )
}
