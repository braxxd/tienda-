import { ChevronDown, Inbox } from 'lucide-react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { ROL_USUARIO, usuarioPuedeCrearTicketEnUi } from '../auth/roles-app'
import { useSesionClaims } from '../auth/auth-context'
import {
  Badge,
  Button,
  Card,
  CardBody,
  CardHeader,
  cn,
  Field,
  Input,
  Label,
  TextLink,
  type BadgeVariant,
} from '../components/ui'
import { SelectDepartamento } from '../components/SelectDepartamento'
import { OPCIONES_ESTADO_TICKET_FILTRO } from '../constants/ticket-filtros-query-backend'
import { OPCIONES_TIPO_SOLICITUD } from '../constants/tipo-solicitud-opciones'
import { useDepartamentos } from '../departamentos/departamentos-context'
import { useDepartamentoDetalleOpcional } from '../departamentos/use-departamento-detalle-opcional'
import {
  construirTicketFiltrosQuery,
  parseTicketFiltrosDesdeSearchParams,
} from '../lib/construir-ticket-filtros-query'
import { resolverMensajeErrorTickets } from '../lib/errores-tickets'
import {
  MENSAJE_FALLBACK_CARGAR_LISTADO,
  TITULO_ERROR_CARGAR_LISTADO,
} from '../lib/mensajes-fallback-ui'
import { listarTickets } from '../lib/tickets-api'
import type { EstadoTicket, Ticket, TipoSolicitud } from '../types/ticket'
import type { TicketFiltrosQuery } from '../types/ticket-api'

/** Variante de `Badge` por cada valor de `EstadoTicket` (dominio en `types/ticket.ts`). */
const VARIANTE_BADGE_POR_ESTADO_TICKET: Record<EstadoTicket, BadgeVariant> = {
  pendiente: 'warning',
  en_proceso: 'primary',
  finalizado: 'success',
  cancelado: 'danger',
}

const mapearEstadoTicketABadgeVariant = (estado: EstadoTicket): BadgeVariant =>
  VARIANTE_BADGE_POR_ESTADO_TICKET[estado]

const BadgeEstadoTicket = ({ estado }: { estado: EstadoTicket }) => (
  <Badge variant={mapearEstadoTicketABadgeVariant(estado)} size="sm">
    {estado}
  </Badge>
)

/** Mismo anillo que `Button` / `TextLink` en `focus-visible`. */
const focusVisibleRing =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring-focus focus-visible:ring-offset-2 focus-visible:ring-offset-surface'

/** Selects nativos: mismo anillo que `Input` en `field.tsx`. */
const focusVisibleRingControl = cn(
  focusVisibleRing,
  'focus-visible:border-border-strong',
)

const selectClasesFiltro = cn(
  'w-full min-h-[2.5rem] rounded-control border border-border bg-surface px-3 py-2 text-body text-foreground shadow-sm',
  'transition-colors',
  focusVisibleRingControl,
  'disabled:cursor-not-allowed disabled:bg-surface-muted disabled:text-foreground-muted',
)

const uuidDepartamentoCompleto =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

const textoEsUuidDepartamentoCompleto = (valor: string): boolean =>
  uuidDepartamentoCompleto.test(valor.trim())

/**
 * Listado de solicitudes (tickets) con filtros y enlace a alta en `/tickets/nuevo`.
 */
export const TicketsPage = () => {
  const navigate = useNavigate()
  const { usuarioTieneRol } = useSesionClaims()
  const puedeCrearTicket = usuarioPuedeCrearTicketEnUi(usuarioTieneRol)
  const esAdmin = usuarioTieneRol(ROL_USUARIO.administrador)
  const [searchParams] = useSearchParams()
  const {
    obtenerDepartamentoPorId,
    error: errorCatalogo,
    esListaVacia,
    errorEsDeRed,
    recargar,
    isLoading: catalogoCargando,
  } = useDepartamentos()
  const [filtroListadoEstado, setFiltroListadoEstado] = useState<EstadoTicket | ''>('')
  const [filtroListadoTipoSolicitud, setFiltroListadoTipoSolicitud] = useState<
    TipoSolicitud | ''
  >('')
  const [filtroListadoDepartamentoId, setFiltroListadoDepartamentoId] = useState('')
  const [filtroListadoUsuarioCreadorId, setFiltroListadoUsuarioCreadorId] = useState('')
  const [filtroListadoResponsableId, setFiltroListadoResponsableId] = useState('')
  const [tickets, setTickets] = useState<Ticket[]>([])
  /** `true` hasta el primer fin de petición del listado (evita flash de “vacío” antes del GET). */
  const [cargandoListado, setCargandoListado] = useState(true)
  const [errorListado, setErrorListado] = useState<string | null>(null)
  const [idDetalleManual, setIdDetalleManual] = useState('')
  const detalleOpcional = useDepartamentoDetalleOpcional(
    idDetalleManual.trim() !== '' ? idDetalleManual.trim() : null,
  )

  const ejecutarListado = useCallback(
    async (filtros: TicketFiltrosQuery | undefined): Promise<void> => {
      setErrorListado(null)
      setCargandoListado(true)
      try {
        const lista = await listarTickets(filtros)
        setTickets(Array.isArray(lista) ? lista : [])
      } catch (err) {
        setErrorListado(
          resolverMensajeErrorTickets(err, MENSAJE_FALLBACK_CARGAR_LISTADO),
        )
      } finally {
        setCargandoListado(false)
      }
    },
    [],
  )

  useEffect(() => {
    const parsed = parseTicketFiltrosDesdeSearchParams(searchParams)
    setFiltroListadoEstado(parsed?.estado ?? '')
    setFiltroListadoTipoSolicitud(parsed?.tipoSolicitud ?? '')
    setFiltroListadoDepartamentoId(parsed?.departamentoSolicitanteId ?? '')
    setFiltroListadoUsuarioCreadorId(parsed?.usuarioCreadorId ?? '')
    setFiltroListadoResponsableId(parsed?.responsableId ?? '')
    void ejecutarListado(parsed)
  }, [searchParams, ejecutarListado])

  const handleAplicarFiltrosListado = () => {
    const filtros = construirTicketFiltrosQuery({
      estado: filtroListadoEstado,
      tipoSolicitud: filtroListadoTipoSolicitud,
      departamentoSolicitanteId: filtroListadoDepartamentoId,
      usuarioCreadorId: filtroListadoUsuarioCreadorId,
      responsableId: filtroListadoResponsableId,
    })
    void ejecutarListado(filtros)
  }

  const handleLimpiarFiltrosListado = () => {
    setFiltroListadoEstado('')
    setFiltroListadoTipoSolicitud('')
    setFiltroListadoDepartamentoId('')
    setFiltroListadoUsuarioCreadorId('')
    setFiltroListadoResponsableId('')
    void ejecutarListado(undefined)
  }

  const handleReintentarListado = () => {
    const filtros = construirTicketFiltrosQuery({
      estado: filtroListadoEstado,
      tipoSolicitud: filtroListadoTipoSolicitud,
      departamentoSolicitanteId: filtroListadoDepartamentoId,
      usuarioCreadorId: filtroListadoUsuarioCreadorId,
      responsableId: filtroListadoResponsableId,
    })
    void ejecutarListado(filtros)
  }

  const hayFiltrosActivos = useMemo(
    () =>
      construirTicketFiltrosQuery({
        estado: filtroListadoEstado,
        tipoSolicitud: filtroListadoTipoSolicitud,
        departamentoSolicitanteId: filtroListadoDepartamentoId,
        usuarioCreadorId: filtroListadoUsuarioCreadorId,
        responsableId: filtroListadoResponsableId,
      }) != null,
    [
      filtroListadoEstado,
      filtroListadoTipoSolicitud,
      filtroListadoDepartamentoId,
      filtroListadoUsuarioCreadorId,
      filtroListadoResponsableId,
    ],
  )

  return (
    <div className={cn('flex flex-col gap-8 md:gap-section')}>
      {/*
        Sin padding vertical extra: `AppLayout` ya aplica `py-6 md:py-section` en `<main>`.
        Opción 10: cabecera + avisos en <section>; raíz = section + Card (un gap antes de Filtros).
      */}
      <section
        className="flex flex-col gap-3"
        aria-labelledby="tickets-page-h1"
      >
      <div
        className={cn(
          'flex flex-col items-stretch gap-3',
          'md:flex-row md:items-end md:justify-between md:gap-4',
        )}
      >
        <div className="min-w-0 w-full md:flex-1">
          <h1 id="tickets-page-h1" className="text-page-title font-semibold text-foreground">
            Mis tickets
          </h1>
          <p className="mt-1 text-body text-foreground-secondary">
            Consultá tus solicitudes. Podés filtrar por estado, tipo o departamento y abrí el detalle de cada
            una.
          </p>
        </div>
        {puedeCrearTicket ? (
          <Link
            to="/tickets/nuevo"
            className={cn(
              'inline-flex w-full items-center justify-center font-medium rounded-control md:w-auto md:shrink-0',
              'transition-colors no-underline',
              'bg-primary text-primary-foreground shadow-sm hover:bg-primary-hover',
              focusVisibleRing,
              'text-body px-4 py-2 min-h-[2.5rem]',
            )}
          >
            Nuevo ticket
          </Link>
        ) : null}
      </div>
      {errorCatalogo != null ? (
        <div
          className="rounded-control border border-danger-border bg-danger-bg px-3 py-2 text-body text-danger-text"
          role="alert"
        >
          <p>{errorCatalogo}</p>
          {errorEsDeRed ? (
            <p className="mt-1 text-caption text-danger-text">
              Revisá la red o que el backend esté disponible.
            </p>
          ) : null}
          <Button
            type="button"
            variant="secondary"
            size="sm"
            className="mt-2"
            onClick={() => void recargar()}
            disabled={catalogoCargando}
          >
            Volvé a cargar departamentos
          </Button>
        </div>
      ) : esListaVacia ? (
        <p className="rounded-control border border-warning-border bg-warning-bg px-3 py-2 text-body text-warning-text">
          Todavía no hay departamentos cargados en el sistema. No vas a ver opciones en el filtro por
          departamento hasta que existan.
        </p>
      ) : null}
      </section>
      <Card aria-labelledby="tickets-filtro-titulo">
        <CardHeader>
          <h2 id="tickets-filtro-titulo" className="m-0">
            Filtros
          </h2>
          <p className="mt-1 text-caption text-foreground-secondary">
            Elegí los criterios y tocá{' '}
            <span className="font-medium text-foreground-secondary">Aplicar filtros</span> para actualizar el
            listado.
          </p>
        </CardHeader>
        <CardBody>
        {/* Fase 3 — Filtros básicos: Estado, Tipo, Departamento */}
        <div className="grid max-w-4xl gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <div className="flex flex-col gap-1">
            <Label htmlFor="filtro-estado">Estado</Label>
            <select
              id="filtro-estado"
              name="estado"
              aria-describedby="tickets-filtros-basicos-ayuda"
              className={selectClasesFiltro}
              value={filtroListadoEstado}
              onChange={(e) => setFiltroListadoEstado(e.target.value as EstadoTicket | '')}
            >
              <option value="">Todos</option>
              {OPCIONES_ESTADO_TICKET_FILTRO.map((op) => (
                <option key={op.value} value={op.value}>
                  {op.etiqueta}
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-col gap-1">
            <Label htmlFor="filtro-tipo-solicitud">Tipo de solicitud</Label>
            <select
              id="filtro-tipo-solicitud"
              name="tipo_solicitud"
              aria-describedby="tickets-filtros-basicos-ayuda"
              className={selectClasesFiltro}
              value={filtroListadoTipoSolicitud}
              onChange={(e) =>
                setFiltroListadoTipoSolicitud(e.target.value as TipoSolicitud | '')
              }
            >
              <option value="">Todos</option>
              {OPCIONES_TIPO_SOLICITUD.map((op) => (
                <option key={op.value} value={op.value}>
                  {op.etiqueta}
                </option>
              ))}
            </select>
          </div>
          <div className="sm:col-span-2 lg:col-span-1">
            <SelectDepartamento
              etiqueta="Departamento"
              name="departamento_solicitante_id"
              ariaDescribedBy="tickets-filtros-basicos-ayuda"
              value={filtroListadoDepartamentoId}
              onChange={setFiltroListadoDepartamentoId}
              permitirVacio
              textoOpcionVacia="Todos"
            />
          </div>
        </div>
        <p
          id="tickets-filtros-basicos-ayuda"
          className="mt-2 text-caption text-foreground-secondary"
        >
          Podés combinar estado, tipo y departamento para acotar el listado.
        </p>
        {esAdmin ? (
          <section
            className="mt-4 border-t border-border-subtle pt-4"
            aria-labelledby="tickets-filtros-id-titulo"
          >
            {/*
              Filtros UUID: cerrado al cargar — `<details>` sin `open` (equiv. open={false} en
              componentes controlados). No usar `open` controlado salvo que el producto pida otro default.
              `summary` es enfocable con Tab; con el panel abierto, el contenido entra en el orden de tab.
            */}
            <details className="group w-full min-w-0">
              <summary
                id="tickets-filtros-id-titulo"
                aria-controls="tickets-filtros-id-panel"
                className={cn(
                  'flex w-full min-w-0 cursor-pointer list-none items-center gap-2 rounded-control px-3 py-2 text-left text-caption font-medium text-foreground',
                  'bg-transparent hover:bg-surface-muted',
                  focusVisibleRing,
                  '[&::-webkit-details-marker]:hidden',
                )}
              >
                <ChevronDown
                  className="h-4 w-4 shrink-0 text-foreground-secondary transition-transform duration-200 group-open:rotate-180"
                  aria-hidden
                />
                <span className="group-open:hidden">
                  Mostrar filtros por identificador
                </span>
                <span className="hidden group-open:inline">
                  Ocultar filtros por identificador
                </span>
              </summary>
              <div id="tickets-filtros-id-panel" className="mt-3 w-full min-w-0">
                <p
                  id="tickets-filtros-id-ayuda"
                  className="m-0 text-caption text-foreground-secondary"
                >
                  Opcional: pegá el UUID del creador o del responsable del ticket.
                </p>
                <div className="mt-3 grid w-full min-w-0 max-w-4xl grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="flex min-w-0 flex-col gap-1">
                    <Label htmlFor="filtro-usuario-creador">Creado por</Label>
                    <Input
                      id="filtro-usuario-creador"
                      name="usuario_creador_id"
                      type="text"
                      className="font-mono text-caption"
                      value={filtroListadoUsuarioCreadorId}
                      onChange={(e) =>
                        setFiltroListadoUsuarioCreadorId(e.target.value)
                      }
                      onBlur={(e) =>
                        setFiltroListadoUsuarioCreadorId(e.target.value.trim())
                      }
                      placeholder="UUID del usuario"
                      autoComplete="off"
                      aria-describedby="tickets-filtros-id-ayuda"
                    />
                  </div>
                  <div className="flex min-w-0 flex-col gap-1">
                    <Label htmlFor="filtro-responsable">Responsable</Label>
                    <Input
                      id="filtro-responsable"
                      name="responsable_id"
                      type="text"
                      className="font-mono text-caption"
                      value={filtroListadoResponsableId}
                      onChange={(e) =>
                        setFiltroListadoResponsableId(e.target.value)
                      }
                      onBlur={(e) =>
                        setFiltroListadoResponsableId(e.target.value.trim())
                      }
                      placeholder="UUID del responsable"
                      autoComplete="off"
                      aria-describedby="tickets-filtros-id-ayuda"
                    />
                  </div>
                </div>
              </div>
            </details>
          </section>
        ) : null}
        <div className="mt-4 flex flex-wrap gap-2">
          <Button
            type="button"
            variant="primary"
            size="md"
            disabled={cargandoListado}
            onClick={() => handleAplicarFiltrosListado()}
          >
            {cargandoListado ? 'Cargando…' : 'Aplicar filtros'}
          </Button>
          <Button
            type="button"
            variant="secondary"
            size="md"
            disabled={cargandoListado}
            onClick={() => handleLimpiarFiltrosListado()}
          >
            Limpiá y volvé a ver todos
          </Button>
        </div>
        <div
          className="mt-4"
          role="region"
          aria-label="Resultado del listado de solicitudes"
          aria-busy={cargandoListado}
        >
          {cargandoListado ? (
            <div
              className="flex min-h-[17rem] flex-col items-center justify-center gap-4 rounded-card border border-border bg-surface-muted px-4 py-14 text-center"
              role="status"
            >
              <span
                className="h-10 w-10 shrink-0 animate-spin rounded-full border-2 border-border border-t-primary bg-surface-muted"
                aria-hidden
              />
              <p className="text-body font-medium text-foreground">
                Cargando solicitudes…
              </p>
              <p className="max-w-sm text-caption text-foreground-secondary">
                Aplicando los filtros que elegiste.
              </p>
            </div>
          ) : null}

          {!cargandoListado && errorListado != null ? (
            <div
              className="rounded-card border border-danger-border bg-danger-bg px-4 py-3 text-danger-text"
              role="alert"
            >
              <p className="text-body font-semibold">{TITULO_ERROR_CARGAR_LISTADO}</p>
              <p className="mt-2 text-body">{errorListado}</p>
              <Button
                type="button"
                variant="primary"
                size="md"
                className="mt-4"
                onClick={() => handleReintentarListado()}
              >
                Reintentar
              </Button>
            </div>
          ) : null}

          {!cargandoListado && errorListado == null && tickets.length === 0 ? (
            <>
              {esAdmin ? (
                <section
                  className="mb-4 border-t border-border-subtle bg-surface-muted px-4 py-5"
                  aria-labelledby="tickets-get-opcional-heading"
                >
                  <h2 id="tickets-get-opcional-heading" className="sr-only">
                    Buscar departamento por identificador
                  </h2>
                  <details className="group w-full min-w-0">
                    <summary
                      id="tickets-get-opcional-titulo"
                      aria-controls="tickets-get-opcional-panel"
                      className={cn(
                        'flex w-full min-w-0 cursor-pointer list-none items-center gap-2 rounded-control px-3 py-2 text-left text-caption font-medium text-foreground-secondary',
                        'bg-transparent hover:bg-surface',
                        focusVisibleRing,
                        '[&::-webkit-details-marker]:hidden',
                      )}
                    >
                      <ChevronDown
                        className="h-4 w-4 shrink-0 text-foreground-secondary transition-transform duration-200 group-open:rotate-180"
                        aria-hidden
                      />
                      <span className="group-open:hidden">
                        Mostrar búsqueda de departamento por identificador
                      </span>
                      <span className="hidden group-open:inline">
                        Ocultar búsqueda de departamento por identificador
                      </span>
                    </summary>
                    <div id="tickets-get-opcional-panel" className="mt-3">
                      <p className="text-caption text-foreground-secondary">
                        Si tenés el identificador (UUID) de un departamento, podés comprobar aquí cómo se
                        muestra en el sistema.
                      </p>
                      <div className="mt-3 max-w-xl">
                        <Field
                          id="dept-id-manual"
                          label="Identificador del departamento"
                          error={detalleOpcional.error ?? undefined}
                          type="text"
                          value={idDetalleManual}
                          onChange={(e) => setIdDetalleManual(e.target.value)}
                          placeholder="Pegá el UUID aquí"
                          autoComplete="off"
                          className={
                            textoEsUuidDepartamentoCompleto(idDetalleManual)
                              ? 'font-mono text-caption'
                              : 'text-body'
                          }
                        />
                      </div>
                      {detalleOpcional.isLoading && idDetalleManual.trim() !== '' ? (
                        <p className="mt-2 text-caption text-foreground-secondary" role="status">
                          Cargando…
                        </p>
                      ) : null}
                      {detalleOpcional.departamento != null && idDetalleManual.trim() !== '' ? (
                        <p className="mt-2 text-body text-foreground">
                          <span className="font-medium">{detalleOpcional.departamento.nombre}</span>
                          {detalleOpcional.departamento.esImagen ? (
                            <span className="ml-2 text-caption text-foreground-secondary">(Imagen)</span>
                          ) : null}
                        </p>
                      ) : null}
                    </div>
                  </details>
                </section>
              ) : null}

              <div className="flex min-h-[17rem] flex-col items-center justify-center rounded-card border border-dashed border-border bg-surface px-4 py-14 text-center">
                <Inbox
                  className="mx-auto h-10 w-10 text-foreground-secondary"
                  aria-hidden
                />
                {hayFiltrosActivos ? (
                  <>
                    <p className="mt-4 text-section-title font-semibold text-foreground">
                      No hay resultados con estos filtros
                    </p>
                    <p className="mx-auto mt-2 max-w-md text-body text-foreground-secondary">
                      Ajustá los filtros arriba o limpiá la búsqueda para ver todas las solicitudes.
                    </p>
                    <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
                      <Button
                        type="button"
                        variant="secondary"
                        size="md"
                        onClick={() => handleLimpiarFiltrosListado()}
                      >
                        Limpiar filtros
                      </Button>
                    </div>
                    {puedeCrearTicket ? (
                      <p className="mx-auto mt-4 max-w-md text-body text-foreground-secondary">
                        También podés{' '}
                        <TextLink to="/tickets/nuevo" variant="default">
                          crear un ticket nuevo
                        </TextLink>
                        .
                      </p>
                    ) : null}
                  </>
                ) : (
                  <>
                    <p className="mt-4 text-section-title font-semibold text-foreground">
                      No tenés tickets para mostrar
                    </p>
                    <p className="mx-auto mt-2 max-w-md text-body text-foreground-secondary">
                      {puedeCrearTicket ? (
                        <>
                          Cuando tengas solicitudes, van a aparecer acá. Podés{' '}
                          <TextLink to="/tickets/nuevo" variant="default">
                            crear un ticket nuevo
                          </TextLink>{' '}
                          para empezar.
                        </>
                      ) : (
                        <>
                          Cuando tengas solicitudes, van a aparecer acá. Si creés que es un error,
                          consultá con tu equipo.
                        </>
                      )}
                    </p>
                  </>
                )}
              </div>
            </>
          ) : null}

          {!cargandoListado && errorListado == null && tickets.length > 0 ? (
            <>
              <div className="hidden min-w-0 md:block">
                <div className="overflow-x-auto rounded-control border border-border bg-surface">
                  <table className="min-w-full text-left text-body text-foreground">
                  <caption className="sr-only text-body text-foreground">
                    Tenés {tickets.length}{' '}
                    {tickets.length === 1 ? 'solicitud' : 'solicitudes'} en el listado.
                  </caption>
                  <thead>
                    <tr className="border-b border-border text-caption font-medium text-foreground-secondary">
                      <th scope="col" className="py-2 pr-4">
                        Estado
                      </th>
                      <th scope="col" className="py-2 pr-4">
                        Tipo
                      </th>
                      <th scope="col" className="py-2 pr-4">
                        Descripción
                      </th>
                      <th scope="col" className="py-2 pr-4">
                        Depto.
                      </th>
                      <th scope="col" className="py-2 pr-4">
                        ID
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {tickets.map((t) => {
                      const deptId = t.departamentoSolicitanteId ?? ''
                      const nombreDept =
                        obtenerDepartamentoPorId(deptId)?.nombre ??
                        (deptId !== '' ? deptId.slice(0, 8) : '—')
                      const textoDesc = t.descripcion ?? ''
                      const desc =
                        textoDesc.length > 90
                          ? `${textoDesc.slice(0, 90)}…`
                          : textoDesc
                      const rutaDetalle = `/tickets/${encodeURIComponent(t.id)}`
                      return (
                        <tr
                          key={t.id}
                          className="cursor-pointer border-b border-border hover:bg-surface-muted focus-within:bg-surface-muted"
                          onClick={(e) => {
                            const target = e.target
                            if (
                              target instanceof HTMLElement &&
                              target.closest('a,button,input,select,textarea')
                            ) {
                              return
                            }
                            navigate(rutaDetalle)
                          }}
                        >
                          <td className="py-2 pr-4">
                            <BadgeEstadoTicket estado={t.estado} />
                          </td>
                          <td className="py-2 pr-4 text-caption font-mono text-foreground-secondary">
                            {t.tipoSolicitud}
                          </td>
                          <td className="max-w-md py-2 pr-4 text-body text-foreground">
                            {desc}
                          </td>
                          <td className="py-2 pr-4 text-caption text-foreground-secondary">
                            {nombreDept}
                          </td>
                          <td className="py-2 pr-4">
                            <TextLink
                              to={rutaDetalle}
                              variant="default"
                              className="font-mono text-caption text-primary"
                              aria-label={`Abrir detalle de la solicitud ${t.id}`}
                              onClick={(e) => e.stopPropagation()}
                            >
                              {t.id}
                            </TextLink>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                  </table>
                </div>
              </div>
              <ul
                className="list-none space-y-3 p-0 md:hidden"
                aria-label="Listado de solicitudes en tarjetas (vista móvil)"
              >
                {tickets.map((t) => {
                  const deptId = t.departamentoSolicitanteId ?? ''
                  const nombreDept =
                    obtenerDepartamentoPorId(deptId)?.nombre ??
                    (deptId !== '' ? deptId.slice(0, 8) : '—')
                  const textoDesc = t.descripcion ?? ''
                  const desc =
                    textoDesc.length > 160
                      ? `${textoDesc.slice(0, 160)}…`
                      : textoDesc
                  const rutaDetalle = `/tickets/${encodeURIComponent(t.id)}`
                  return (
                    <li key={t.id}>
                      <Link
                        to={rutaDetalle}
                        aria-label={`Abrir detalle de la solicitud ${t.id}`}
                        className={cn(
                          'block rounded-card border border-border bg-surface p-4 shadow-card transition-colors',
                          'text-inherit hover:bg-surface-muted',
                          focusVisibleRing,
                        )}
                      >
                        <div className="flex flex-wrap items-center gap-2 text-caption">
                          <BadgeEstadoTicket estado={t.estado} />
                          <span className="font-mono text-foreground-secondary">
                            {t.tipoSolicitud}
                          </span>
                        </div>
                        <p className="mt-2 text-body text-foreground">{desc}</p>
                        <p className="mt-2 text-caption text-foreground-secondary">
                          Dept.:{' '}
                          <span className="text-foreground">{nombreDept}</span>
                        </p>
                        <p className="mt-1 text-caption text-foreground-secondary">
                          ID:{' '}
                          <span className="break-all font-mono text-caption text-primary">
                            {t.id}
                          </span>
                        </p>
                        <p className="mt-2 text-caption font-medium text-primary">
                          Abrí el detalle →
                        </p>
                      </Link>
                    </li>
                  )
                })}
              </ul>
              <p className="mt-3 text-caption text-foreground-secondary">
                {tickets.length === 1
                  ? 'Se muestra 1 resultado.'
                  : `Se muestran ${tickets.length} resultados.`}
              </p>
            </>
          ) : null}

          {!cargandoListado && errorListado == null && (
            <p className="sr-only" aria-live="polite" aria-atomic="true">
              {tickets.length === 0
                ? hayFiltrosActivos
                  ? 'Sin resultados con los filtros aplicados.'
                  : 'No tenés solicitudes en el listado.'
                : `Se mostraron ${tickets.length} ${tickets.length === 1 ? 'solicitud' : 'solicitudes'}.`}
            </p>
          )}
        </div>
        </CardBody>
      </Card>
    </div>
  )
}
