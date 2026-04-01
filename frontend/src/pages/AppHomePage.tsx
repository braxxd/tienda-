import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ROL_USUARIO, usuarioPuedeAccederModuloTickets } from '../auth/roles-app'
import { useSesionClaims } from '../auth/auth-context'
import { KpiCeldaHome, type SeveridadKpiSiPositivo } from '../components/KpiCeldaHome'
import { TarjetaAltasPorDiaHome } from '../components/TarjetaAltasPorDiaHome'
import { TarjetaSeccionHome } from '../components/TarjetaSeccionHome'
import { resolverMensajeErrorTickets } from '../lib/errores-tickets'
import { MENSAJE_FALLBACK_CARGAR_LISTADO } from '../lib/mensajes-fallback-ui'
import { construirRutaMisTickets, obtenerResumenTicketsHome } from '../lib/tickets-api'
import { CLASE_SKELETON_PULSO_HOME } from '../constants/home-skeleton-pulso'
import { ULTIMA_ACTIVIDAD_HOME_HABILITADA } from '../constants/home-ultima-actividad-fase'
import type { TicketFiltrosQuery, TicketResumenHome } from '../types/ticket-api'

const focoTarjeta =
  'outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 rounded-lg'

const enlaceAccesoRapido =
  `${focoTarjeta} inline-flex text-sm font-medium text-blue-600 underline decoration-blue-400 underline-offset-2 hover:text-blue-800`

const enlaceVerListado =
  `${focoTarjeta} shrink-0 text-sm font-medium text-blue-600 underline decoration-blue-400 underline-offset-2 hover:text-blue-800`

/**
 * Texto «N vencidos (est.)» / análogos para la tarjeta Requiere atención (Fase 4, opción A).
 */
const formatearLineaAtencionMvp = (
  clave: 'vencidosEstimado' | 'proximoVencerEstimado' | 'sinAsignar',
  n: number,
): string => {
  if (clave === 'vencidosEstimado') {
    return `${n} ${n === 1 ? 'vencido' : 'vencidos'} (est.)`
  }
  if (clave === 'proximoVencerEstimado') {
    return `${n} ${n === 1 ? 'próximo' : 'próximos'} a vencer (est.)`
  }
  return `${n} ${n === 1 ? 'ticket sin asignar' : 'tickets sin asignar'}`
}

/**
 * Orden producto: vencidos → próximo → sin asignar (`metricas-ticket-fase0.md` Fase 4).
 * `filtrosListado`: query reutilizable con {@link construirRutaMisTickets} / `TICKET_QUERY_PARAM`.
 * Hoy no hay equivalente API a proxies ni a «sin asignar» → `undefined` → `/tickets` (Fase 5: antigüedad/SLA).
 */
const FILAS_ATENCION_MVP: ReadonlyArray<{
  clave: 'vencidosEstimado' | 'proximoVencerEstimado' | 'sinAsignar'
  etiquetaFila: string
  filtrosListado: TicketFiltrosQuery | undefined
}> = [
  { clave: 'vencidosEstimado', etiquetaFila: 'Vencidos (est.)', filtrosListado: undefined },
  {
    clave: 'proximoVencerEstimado',
    etiquetaFila: 'Próximos a vencer (est.)',
    filtrosListado: undefined,
  },
  { clave: 'sinAsignar', etiquetaFila: 'Sin asignar', filtrosListado: undefined },
]

const RUTA_MIS_TICKETS_SIN_FILTRO = construirRutaMisTickets(undefined)

/** Ancla a la tarjeta siguiente: puente explícito tras los KPI (criterio de salida Fase 4). */
const ID_SECCION_REQUIERE_ATENCION = 'app-home-requiere-atencion-bloque'

/** Vencidos / próximo / sin asignar en cero → nada que priorizar en esta tarjeta. */
const tieneColaAtencionSegunResumen = (r: TicketResumenHome): boolean =>
  r.vencidosEstimado > 0 || r.proximoVencerEstimado > 0 || r.sinAsignar > 0

/**
 * Empty state unificado (métricas de prioridad en 0: vencidos / próximo / sin asignar).
 * Mismo criterio que `tieneColaAtencionSegunResumen`.
 */
const MENSAJE_VACIO_REQUIERE_ATENCION = 'No hay tickets que requieran atención.'

/**
 * Home del área autenticada: KPI → puente → «Requiere atención» → accesos / solicitudes.
 * Ancho horizontal: `AppLayout` ya aplica `ANCHO_CONTENIDO_APP` (`app-layout-constantes.ts`); aquí solo `w-full` / `min-w-0`.
 *
 * Fase 3 — Fila «lo más importante»: `GET /api/tickets/resumen`.
 * Fase 4 — Tras los KPI: puente «¿Qué podés hacer?» + tarjeta Requiere atención (sin duplicar el mismo CTA en la fila de accesos).
 */
const KPI_FILA_PRIORITARIA: ReadonlyArray<{
  clave: keyof TicketResumenHome
  etiqueta: string
  severidadSiPositivo: SeveridadKpiSiPositivo
}> = [
  { clave: 'abiertos', etiqueta: 'Abiertos', severidadSiPositivo: 'atencion' },
  { clave: 'sinAsignar', etiqueta: 'Sin asignar', severidadSiPositivo: 'atencion' },
  {
    clave: 'proximoVencerEstimado',
    etiqueta: 'Próximo a vencer (est.)',
    severidadSiPositivo: 'atencion',
  },
  { clave: 'vencidosEstimado', etiqueta: 'Vencidos (est.)', severidadSiPositivo: 'critico' },
]

const RESUMEN_VACIO: TicketResumenHome = {
  abiertos: 0,
  sinAsignar: 0,
  proximoVencerEstimado: 0,
  vencidosEstimado: 0,
}

export const AppHomePage = () => {
  const { usuarioTieneRol } = useSesionClaims()
  const puedeVerTickets = usuarioPuedeAccederModuloTickets(usuarioTieneRol)
  const esAdmin = usuarioTieneRol(ROL_USUARIO.administrador)
  const [resumenKpi, setResumenKpi] = useState<TicketResumenHome>(RESUMEN_VACIO)
  const [cargandoResumenKpi, setCargandoResumenKpi] = useState(true)
  const [errorResumenKpi, setErrorResumenKpi] = useState<string | null>(null)

  useEffect(() => {
    if (!puedeVerTickets) {
      setCargandoResumenKpi(false)
      return
    }
    let cancelado = false
    const ejecutar = async (): Promise<void> => {
      setErrorResumenKpi(null)
      setCargandoResumenKpi(true)
      try {
        const datos = await obtenerResumenTicketsHome()
        if (cancelado) {
          return
        }
        setResumenKpi(datos)
      } catch (err) {
        if (cancelado) {
          return
        }
        setErrorResumenKpi(
          resolverMensajeErrorTickets(err, MENSAJE_FALLBACK_CARGAR_LISTADO),
        )
        setResumenKpi(RESUMEN_VACIO)
      } finally {
        if (!cancelado) {
          setCargandoResumenKpi(false)
        }
      }
    }
    void ejecutar()
    return () => {
      cancelado = true
    }
  }, [puedeVerTickets])

  return (
    <div className="w-full space-y-8">
      <header>
        <h1 id="app-home-heading" className="text-xl font-semibold text-gray-800">
          Inicio
        </h1>
        <p className="mt-2 text-sm text-gray-600">
          Elegí una opción del menú lateral o la sección de accesos más abajo.
        </p>
      </header>
      {puedeVerTickets ? (
        <section
          className="w-full min-w-0"
          aria-labelledby="app-home-prioridad-titulo"
        >
          <div className="flex w-full min-w-0 flex-col gap-3">
            <h2
              id="app-home-prioridad-titulo"
              className="text-base font-semibold text-gray-900"
            >
              Lo más importante
            </h2>
            <p className="text-sm text-gray-600">
              Mismos datos que en <span className="font-medium text-gray-800">Mis tickets</span> sin filtros.
              «Próximo» y «vencidos» son estimaciones por antigüedad (5 y 7 días desde la creación).
            </p>
            {errorResumenKpi != null ? (
              <p
                role="alert"
                className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-900"
              >
                {errorResumenKpi}
              </p>
            ) : null}
            <div
              className="grid min-w-0 grid-cols-4 gap-4"
              role="group"
              aria-label="Indicadores de resumen de tus tickets"
              aria-describedby={
                !cargandoResumenKpi && errorResumenKpi == null
                  ? 'app-home-puente-accion-kpi'
                  : undefined
              }
              aria-busy={cargandoResumenKpi}
            >
              {KPI_FILA_PRIORITARIA.map((k) => (
                <KpiCeldaHome
                  key={k.clave}
                  valor={resumenKpi[k.clave]}
                  etiqueta={k.etiqueta}
                  severidadSiPositivo={k.severidadSiPositivo}
                  cargando={cargandoResumenKpi}
                  valorPendiente={errorResumenKpi != null}
                />
              ))}
            </div>
            {!cargandoResumenKpi && errorResumenKpi == null ? (
              <p
                id="app-home-puente-accion-kpi"
                className="max-w-3xl text-sm text-gray-800"
              >
                <span className="font-semibold text-gray-900">¿Qué podés hacer?</span>{' '}
                {tieneColaAtencionSegunResumen(resumenKpi) ? (
                  <>
                    Consultá la cola con los enlaces <span className="font-medium">Ver</span> en{' '}
                    <a
                      href={`#${ID_SECCION_REQUIERE_ATENCION}`}
                      className={enlaceAccesoRapido}
                    >
                      Requiere atención
                    </a>{' '}
                    (más abajo) o abrí{' '}
                    <Link to={RUTA_MIS_TICKETS_SIN_FILTRO} className={enlaceAccesoRapido}>
                      Mis tickets
                    </Link>{' '}
                    para ver el listado completo.
                  </>
                ) : (
                  <>
                    Abrí{' '}
                    <Link to={RUTA_MIS_TICKETS_SIN_FILTRO} className={enlaceAccesoRapido}>
                      Mis tickets
                    </Link>{' '}
                    para ver el listado completo. En{' '}
                    <a
                      href={`#${ID_SECCION_REQUIERE_ATENCION}`}
                      className={enlaceAccesoRapido}
                    >
                      Requiere atención
                    </a>{' '}
                    (más abajo) solo hay filas cuando haya vencidos, próximos a vencer (est.) o sin asignar; si esos tres
                    contadores están en cero, ahí verás: {MENSAJE_VACIO_REQUIERE_ATENCION}
                  </>
                )}
              </p>
            ) : null}
          </div>
        </section>
      ) : null}
      {puedeVerTickets ? (
        <section
          id={ID_SECCION_REQUIERE_ATENCION}
          tabIndex={-1}
          aria-labelledby="app-home-requiere-atencion-titulo"
          aria-busy={cargandoResumenKpi}
        >
          <TarjetaSeccionHome
            idTitulo="app-home-requiere-atencion-titulo"
            titulo="Requiere atención"
            className="w-full min-w-0"
          >
            <p className="text-sm text-gray-600">
              Orden de prioridad: vencidos (est.), próximos a vencer (est.), sin asignar (mismos criterios que los
              contadores de la fila superior). Cuando haya ítems, cada fila incluye{' '}
              <span className="font-medium text-gray-800">Ver</span> al listado.{' '}
              <span className="font-medium text-gray-800">Ver todos los tickets</span> al pie abre el listado completo;
              podés usarlo con o sin filas en esta sección.
            </p>
            {cargandoResumenKpi ? (
              <>
                <p className="text-sm text-gray-500">Cargando el resumen…</p>
                <ul className="m-0 list-none space-y-2 p-0" aria-hidden={true}>
                  {[0, 1, 2].map((i) => (
                    <li key={i} className={`h-10 ${CLASE_SKELETON_PULSO_HOME}`} />
                  ))}
                </ul>
              </>
            ) : errorResumenKpi != null ? (
              <p
                role="alert"
                className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-900"
              >
                No pudimos cargar esta sección.{' '}
                <Link to={RUTA_MIS_TICKETS_SIN_FILTRO} className={enlaceAccesoRapido}>
                  Ir a Mis tickets
                </Link>
              </p>
            ) : !tieneColaAtencionSegunResumen(resumenKpi) ? (
              <p className="text-sm text-gray-800">
                <span className="font-medium">{MENSAJE_VACIO_REQUIERE_ATENCION}</span>
              </p>
            ) : (
              <ul className="m-0 list-none space-y-0 divide-y divide-gray-100 p-0" role="list">
                {FILAS_ATENCION_MVP.filter((fila) => resumenKpi[fila.clave] > 0).map((fila) => {
                  const n = resumenKpi[fila.clave]
                  const texto = formatearLineaAtencionMvp(fila.clave, n)
                  const etiquetaVer = `Ver en Mis tickets: ${texto}`
                  return (
                    <li key={fila.clave}>
                      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 py-2.5 first:pt-0 last:pb-0">
                        <span className="min-w-0 text-sm text-gray-900">
                          <span className="font-medium tabular-nums">{texto}</span>
                        </span>
                        <Link
                          to={construirRutaMisTickets(fila.filtrosListado)}
                          className={enlaceVerListado}
                          aria-label={etiquetaVer}
                        >
                          Ver
                        </Link>
                      </div>
                    </li>
                  )
                })}
              </ul>
            )}
            <p className="text-sm text-gray-600">
              <Link
                to={RUTA_MIS_TICKETS_SIN_FILTRO}
                className={enlaceAccesoRapido}
                aria-label="Abrir Mis tickets y ver el listado completo"
              >
                Ver todos los tickets
              </Link>
            </p>
          </TarjetaSeccionHome>
        </section>
      ) : null}
      {/*
        Segunda fila de tarjetas (sin gráficos): escritorio en dos columnas cuando hay módulo tickets.
        «Última actividad»: pendiente de API — ver constants/home-ultima-actividad-fase.ts
      */}
      <section
        className="w-full min-w-0"
        aria-label={
          ULTIMA_ACTIVIDAD_HOME_HABILITADA
            ? 'Accesos, resumen rápido y última actividad'
            : 'Accesos y resumen rápido'
        }
      >
        <div
          className={
            puedeVerTickets
              ? 'grid min-w-0 grid-cols-1 gap-6 lg:grid-cols-2 lg:items-start'
              : 'w-full max-w-md min-w-0'
          }
        >
          <section aria-labelledby="app-home-accesos-titulo" className="min-w-0">
            <TarjetaSeccionHome idTitulo="app-home-accesos-titulo" titulo="Accesos rápidos">
              <ul className="list-none space-y-2 p-0">
                {puedeVerTickets ? (
                  <li>
                    <Link to={RUTA_MIS_TICKETS_SIN_FILTRO} className={enlaceAccesoRapido}>
                      Mis tickets
                    </Link>
                  </li>
                ) : null}
                {esAdmin ? (
                  <li>
                    <Link to="/admin/usuarios" className={enlaceAccesoRapido}>
                      Usuarios
                    </Link>
                  </li>
                ) : null}
                <li>
                  <Link to="/perfil" className={enlaceAccesoRapido}>
                    Perfil
                  </Link>
                </li>
              </ul>
            </TarjetaSeccionHome>
          </section>
          {puedeVerTickets ? (
            <section aria-labelledby="app-home-solicitudes-titulo" className="min-w-0">
              <TarjetaSeccionHome idTitulo="app-home-solicitudes-titulo" titulo="Tus solicitudes">
                <p className="text-sm text-gray-600">
                  El estado de lo que creaste o te corresponde según tu rol está en el listado de{' '}
                  <span className="font-medium text-gray-800">Mis tickets</span>. Abrilo desde la columna «Accesos
                  rápidos» o desde el menú lateral.
                </p>
              </TarjetaSeccionHome>
            </section>
          ) : null}
        </div>
      </section>
      {puedeVerTickets ? <TarjetaAltasPorDiaHome /> : null}
    </div>
  )
}
