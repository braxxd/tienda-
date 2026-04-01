import {
  useCallback,
  useEffect,
  useState,
  type ChangeEvent,
  type FormEvent,
} from 'react'
import { MessageSquare, Paperclip } from 'lucide-react'
import { useLocation, useParams } from 'react-router-dom'
import { useSesionClaims } from '../auth/auth-context'
import { AdjuntoFileInput } from '../components/AdjuntoFileInput'
import { AdjuntoListItem } from '../components/AdjuntoListItem'
import { RestriccionesAdjuntosTicket } from '../components/RestriccionesAdjuntosTicket'
import { Badge, Button, TextLink } from '../components/ui'
import { obtenerEtiquetaTipoSolicitud } from '../constants/tipo-solicitud-opciones'
import { useDepartamentos } from '../departamentos/departamentos-context'
import { ApiValidacionError } from '../lib/api-validacion-error'
import {
  armarDetalleOpcionalValidacion,
  obtenerMensajeDetalleCampoApi,
  resolverMensajeErrorTickets,
} from '../lib/errores-tickets'
import {
  MENSAJE_FALLBACK_CARGAR_HILO_MENSAJES,
  MENSAJE_FALLBACK_CARGAR_TICKET_DETALLE,
  MENSAJE_FALLBACK_DESCARGAR_ADJUNTO,
  MENSAJE_FALLBACK_ENVIAR_MENSAJE_TICKET,
  MENSAJE_FALLBACK_SUBIR_ADJUNTO_MENSAJE,
  MENSAJE_FALLBACK_SUBIR_ADJUNTO_TICKET,
  TITULO_ERROR_CARGAR_TICKET_DETALLE,
} from '../lib/mensajes-fallback-ui'
import { formatearTamanoAdjunto } from '../lib/adjunto-presentacion'
import { formatearFechaTicket } from '../lib/formatear-fecha-ticket'
import { obtenerPresentacionEstado } from '../lib/ticket-estado-presentacion'
import {
  crearMensaje,
  descargarAdjunto,
  listarMensajes,
  obtenerTicket,
  subirAdjuntoTicket,
  subirAdjuntoMensaje,
} from '../lib/tickets-api'
import type { Adjunto } from '../types/adjunto'
import type { AdjuntoFilaUi } from '../types/adjunto-fila-ui'
import type { Mensaje } from '../types/mensaje'
import type { EstadoTicket, Ticket } from '../types/ticket'

const esTicketCerrado = (estado: EstadoTicket): boolean =>
  estado === 'finalizado' || estado === 'cancelado'

const mapearAdjuntoAFilaUi = (
  adjunto: Adjunto,
  origen: AdjuntoFilaUi['origen'],
): AdjuntoFilaUi => ({
  id: adjunto.id,
  nombre: adjunto.nombreArchivo,
  tamanoTexto: formatearTamanoAdjunto(adjunto.tamanoBytes),
  fechaTexto: formatearFechaTicket(adjunto.creadoEn),
  origen,
  mime: adjunto.tipoMime,
  mensajeId: adjunto.mensajeId,
})

const puedeAbrirseEnPestana = (tipoMime: string): boolean => {
  if (tipoMime.startsWith('image/')) {
    return true
  }
  if (tipoMime === 'application/pdf') {
    return true
  }
  if (tipoMime.startsWith('text/')) {
    return true
  }
  return false
}

const ID_ANCLA_RESTRICCIONES_ADJUNTOS = 'restricciones-adjuntos-ticket' as const

const claseEnlaceVerRestriccionesAdjuntos =
  'font-medium text-primary underline underline-offset-2 hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring-focus focus-visible:ring-offset-2 focus-visible:ring-offset-surface rounded-sm'

const MAX_CARACTERES_EXTRACTO_MENSAJE_ADJUNTO = 100
const MENSAJE_ESTADO_SUBIENDO_ADJUNTO = 'Subiendo archivo…' as const

const obtenerMensajeVacioAdjuntos = (
  origen: AdjuntoFilaUi['origen'],
  ticketEstaCerrado: boolean,
  subiendoArchivo: boolean,
): string => {
  const alcance =
    origen === 'mensaje' ? 'en mensajes del hilo' : 'al ticket'
  if (ticketEstaCerrado) return `No hay archivos adjuntos ${alcance}.`
  if (subiendoArchivo) return `Aún no hay archivos adjuntos ${alcance} en la lista.`
  return `Aún no hay archivos adjuntos ${alcance}. Podés agregar uno con el selector de esta sección.`
}

const obtenerExtractoMensaje = (
  contenido: string,
  maxCaracteres: number,
): string => {
  const t = contenido.trim().replace(/\s+/g, ' ')
  if (t.length <= maxCaracteres) {
    return t
  }
  return `${t.slice(0, maxCaracteres).trimEnd()}…`
}

/**
 * Detalle `GET /api/tickets/:id` — ruta `/tickets/:ticketId`.
 * Hilo `GET /api/tickets/:id/mensajes`, nuevo mensaje `POST`, adjuntos al ticket y descarga `GET /api/adjuntos/:id`.
 */
export const TicketDetallePage = () => {
  const location = useLocation()
  const { ticketId } = useParams<{ ticketId: string }>()
  const id = ticketId?.trim() ?? ''
  const { obtenerDepartamentoPorId } = useDepartamentos()
  const { claims } = useSesionClaims()
  const miUsuarioId = claims?.usuarioId

  const [ticket, setTicket] = useState<Ticket | null>(null)
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const [mensajes, setMensajes] = useState<Mensaje[]>([])
  const [errorMensajes, setErrorMensajes] = useState<string | null>(null)

  const [textoNuevoMensaje, setTextoNuevoMensaje] = useState('')
  const [enviandoMensaje, setEnviandoMensaje] = useState(false)
  const [errorEnviarMensaje, setErrorEnviarMensaje] = useState<string | null>(
    null,
  )

  const [adjuntosTicket, setAdjuntosTicket] = useState<Adjunto[]>([])
  const [adjuntosMensaje, setAdjuntosMensaje] = useState<Adjunto[]>([])
  const [subiendoAdjunto, setSubiendoAdjunto] = useState(false)
  const [errorAdjuntoApi, setErrorAdjuntoApi] = useState<string | null>(null)
  const [errorDescargaAdjunto, setErrorDescargaAdjunto] = useState<
    string | null
  >(null)
  const [mensajeIdAdjunto, setMensajeIdAdjunto] = useState<string | null>(null)
  const [subiendoAdjuntoMensaje, setSubiendoAdjuntoMensaje] = useState(false)
  const [errorAdjuntoMensajeApi, setErrorAdjuntoMensajeApi] = useState<
    string | null
  >(null)
  /** Bandera de error de interacción (API) + detalle opcional (otros campos). */
  const [errorInteraccion, setErrorInteraccion] = useState<{
    principal: string
    detalle: string | null
  } | null>(null)
  const [refrescandoMensajes, setRefrescandoMensajes] = useState(false)
  const [idCopiado, setIdCopiado] = useState(false)
  const [panelAdjuntosAbierto, setPanelAdjuntosAbierto] = useState(true)

  const abrirPanelAdjuntosSiColapsado = useCallback(() => {
    setPanelAdjuntosAbierto(true)
  }, [])

  useEffect(() => {
    if (location.hash === `#${ID_ANCLA_RESTRICCIONES_ADJUNTOS}`) {
      setPanelAdjuntosAbierto(true)
    }
  }, [location.hash])

  const handleCopiarId = useCallback(async () => {
    if (id === '') {
      return
    }
    try {
      await navigator.clipboard.writeText(id)
      setIdCopiado(true)
      globalThis.setTimeout(() => {
        setIdCopiado(false)
      }, 2000)
    } catch {
      /* sin fallback: permisos o contexto no seguro */
    }
  }, [id])

  const refrescarMensajes = useCallback(
    async (ticketId: string): Promise<Mensaje[] | null> => {
      setErrorMensajes(null)
      setRefrescandoMensajes(true)
      try {
        const msgs = await listarMensajes(ticketId)
        setMensajes(msgs)
        return msgs
      } catch (err) {
        setErrorMensajes(
          resolverMensajeErrorTickets(err, MENSAJE_FALLBACK_CARGAR_HILO_MENSAJES),
        )
        return null
      } finally {
        setRefrescandoMensajes(false)
      }
    },
    [],
  )

  useEffect(() => {
    if (id === '') {
      setError('Falta el identificador del ticket en la URL.')
      setCargando(false)
      setTicket(null)
      setMensajes([])
      setErrorMensajes(null)
      return
    }
    let cancelado = false
    const cargar = async () => {
      setCargando(true)
      setError(null)
      setMensajes([])
      try {
        const t = await obtenerTicket(id)
        if (cancelado) {
          return
        }
        setTicket(t)
        const msgs = await refrescarMensajes(id)
        if (cancelado) {
          return
        }
        if (msgs == null) {
          setMensajes([])
        }
      } catch (err) {
        if (cancelado) {
          return
        }
        setError(
          resolverMensajeErrorTickets(err, MENSAJE_FALLBACK_CARGAR_TICKET_DETALLE),
        )
        setTicket(null)
      } finally {
        if (!cancelado) {
          setCargando(false)
        }
      }
    }
    void cargar()
    return () => {
      cancelado = true
    }
  }, [id, refrescarMensajes])

  useEffect(() => {
    setAdjuntosTicket([])
    setAdjuntosMensaje([])
    setErrorAdjuntoApi(null)
    setErrorDescargaAdjunto(null)
    setMensajeIdAdjunto(null)
    setErrorAdjuntoMensajeApi(null)
    setSubiendoAdjuntoMensaje(false)
    setErrorInteraccion(null)
    setRefrescandoMensajes(false)
  }, [id])

  const ticketCerrado = ticket != null && esTicketCerrado(ticket.estado)

  const handleCambioTextoMensaje = (e: ChangeEvent<HTMLTextAreaElement>) => {
    setTextoNuevoMensaje(e.target.value)
    if (errorEnviarMensaje != null) {
      setErrorEnviarMensaje(null)
    }
    if (errorInteraccion != null) {
      setErrorInteraccion(null)
    }
  }

  const handleEnviarMensaje = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (id === '' || ticket == null || ticketCerrado) {
      return
    }
    const texto = textoNuevoMensaje.trim()
    if (texto === '') {
      setErrorEnviarMensaje('El mensaje no puede estar vacío.')
      return
    }
    setEnviandoMensaje(true)
    setErrorEnviarMensaje(null)
    setErrorInteraccion(null)
    try {
      const mensajeCreado = await crearMensaje(id, texto)
      setMensajes((prevMensajes) => [...prevMensajes, mensajeCreado])
      setMensajeIdAdjunto(mensajeCreado.id)
      setErrorAdjuntoMensajeApi(null)
      setTextoNuevoMensaje('')
    } catch (err) {
      if (err instanceof ApiValidacionError) {
        const bajoInput =
          obtenerMensajeDetalleCampoApi(err.detallesPorCampo, 'contenido') ??
          null
        setErrorEnviarMensaje(bajoInput)
        setErrorInteraccion({
          principal: err.message,
          detalle: armarDetalleOpcionalValidacion(err.detallesPorCampo, [
            'contenido',
          ]),
        })
        return
      }
      setErrorEnviarMensaje(
        resolverMensajeErrorTickets(err, MENSAJE_FALLBACK_ENVIAR_MENSAJE_TICKET),
      )
    } finally {
      setEnviandoMensaje(false)
    }
  }

  const handleArchivoAdjuntoCambio = async (payload: {
    archivo: File | null
    errorValidacion: string | null
  }) => {
    setErrorAdjuntoApi(null)
    setErrorInteraccion(null)
    if (payload.errorValidacion != null || payload.archivo == null) {
      return
    }
    if (id === '' || ticket == null || ticketCerrado) {
      return
    }
    setSubiendoAdjunto(true)
    try {
      const meta = await subirAdjuntoTicket(id, payload.archivo)
      setAdjuntosTicket((prev) => [...prev, meta])
    } catch (err) {
      if (err instanceof ApiValidacionError) {
        setErrorAdjuntoApi(
          obtenerMensajeDetalleCampoApi(err.detallesPorCampo, 'archivo') ??
            err.message,
        )
        setErrorInteraccion({
          principal: err.message,
          detalle: armarDetalleOpcionalValidacion(err.detallesPorCampo, [
            'archivo',
          ]),
        })
        return
      }
      setErrorAdjuntoApi(
        resolverMensajeErrorTickets(err, MENSAJE_FALLBACK_SUBIR_ADJUNTO_TICKET),
      )
    } finally {
      setSubiendoAdjunto(false)
    }
  }

  const handleDescargarAdjunto = async (adjuntoId: string) => {
    setErrorDescargaAdjunto(null)
    setErrorInteraccion(null)
    try {
      const { blob, nombreArchivoSugerido, tipoMime } = await descargarAdjunto(adjuntoId)
      const url = URL.createObjectURL(blob)
      if (puedeAbrirseEnPestana(tipoMime)) {
        const w = window.open(url, '_blank', 'noopener,noreferrer')
        if (w != null) {
          globalThis.setTimeout(() => {
            URL.revokeObjectURL(url)
          }, 60_000)
          return
        }
      }
      const a = document.createElement('a')
      a.href = url
      a.download = nombreArchivoSugerido
      a.rel = 'noopener'
      document.body.appendChild(a)
      a.click()
      a.remove()
      URL.revokeObjectURL(url)
    } catch (err) {
      if (err instanceof ApiValidacionError) {
        setErrorDescargaAdjunto(
          obtenerMensajeDetalleCampoApi(err.detallesPorCampo, 'archivo') ??
            err.message,
        )
        setErrorInteraccion({
          principal: err.message,
          detalle: armarDetalleOpcionalValidacion(err.detallesPorCampo, [
            'archivo',
          ]),
        })
        return
      }
      setErrorDescargaAdjunto(
        resolverMensajeErrorTickets(err, MENSAJE_FALLBACK_DESCARGAR_ADJUNTO),
      )
    }
  }

  const handleSeleccionarMensajeParaAdjunto = (mensajeId: string) => {
    setMensajeIdAdjunto(mensajeId)
    setErrorAdjuntoMensajeApi(null)
    setErrorInteraccion(null)
  }

  const handleArchivoAdjuntoMensajeCambio = async (payload: {
    archivo: File | null
    errorValidacion: string | null
  }) => {
    setErrorAdjuntoMensajeApi(null)
    setErrorInteraccion(null)
    if (payload.errorValidacion != null || payload.archivo == null) {
      return
    }
    if (id === '' || ticket == null || ticketCerrado || mensajeIdAdjunto == null) {
      return
    }
    setSubiendoAdjuntoMensaje(true)
    try {
      const meta = await subirAdjuntoMensaje(id, mensajeIdAdjunto, payload.archivo)
      setAdjuntosMensaje((prev) => [...prev, meta])
      await refrescarMensajes(id)
    } catch (err) {
      if (err instanceof ApiValidacionError) {
        setErrorAdjuntoMensajeApi(
          obtenerMensajeDetalleCampoApi(err.detallesPorCampo, 'archivo') ??
            err.message,
        )
        setErrorInteraccion({
          principal: err.message,
          detalle: armarDetalleOpcionalValidacion(err.detallesPorCampo, [
            'archivo',
          ]),
        })
        return
      }
      setErrorAdjuntoMensajeApi(
        resolverMensajeErrorTickets(err, MENSAJE_FALLBACK_SUBIR_ADJUNTO_MENSAJE),
      )
    } finally {
      setSubiendoAdjuntoMensaje(false)
    }
  }

  const nombreDept =
    ticket != null
      ? obtenerDepartamentoPorId(ticket.departamentoSolicitanteId)?.nombre ??
        ticket.departamentoSolicitanteId
      : ''
  const presentacionEstado =
    ticket != null ? obtenerPresentacionEstado(ticket.estado) : null
  const mensajeExito =
    typeof location.state === 'object' &&
    location.state != null &&
    'mensajeExito' in location.state &&
    typeof (location.state as { mensajeExito?: unknown }).mensajeExito ===
      'string'
      ? (location.state as { mensajeExito: string }).mensajeExito
      : null

  return (
    <div className="space-y-6">
      <div>
        <TextLink to="/tickets" className="text-body font-medium">
          ← Volver al listado
        </TextLink>
        <h1 className="mt-2 text-page-title font-semibold text-foreground">
          Detalle del ticket
        </h1>
        {ticket != null ? (
          <p className="mt-1 text-body text-foreground-secondary">
            {obtenerEtiquetaTipoSolicitud(ticket.tipoSolicitud)} ·{' '}
            {formatearFechaTicket(ticket.fechaCreacion)}
          </p>
        ) : null}
        {id !== '' ? (
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <p className="min-w-0 break-all font-mono text-caption text-foreground-muted">
              {id}
            </p>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => {
                void handleCopiarId()
              }}
              aria-label="Copiar identificador del ticket al portapapeles"
            >
              Copiar id
            </Button>
            {idCopiado ? (
              <span
                className="text-caption text-success-text"
                role="status"
                aria-live="polite"
              >
                Copiado
              </span>
            ) : null}
          </div>
        ) : null}
      </div>
      {mensajeExito != null ? (
        <p
          className="rounded-card border border-success-border bg-success-bg px-3 py-2 text-body text-success-text"
          role="status"
        >
          {mensajeExito}
        </p>
      ) : null}

      {cargando ? (
        <div
          className="flex flex-col items-center justify-center gap-3 rounded-card border border-border bg-surface-muted py-14 shadow-card"
          role="status"
          aria-live="polite"
        >
          <span
            className="h-9 w-9 animate-spin rounded-full border-2 border-border border-t-primary"
            aria-hidden
          />
          <p className="text-body font-medium text-foreground-secondary">
            Cargando ticket…
          </p>
        </div>
      ) : null}

      {!cargando && error != null ? (
        <div
          className="rounded-card border border-danger-border bg-danger-bg px-4 py-3"
          role="alert"
        >
          <p className="text-body font-medium text-danger-text">
            {TITULO_ERROR_CARGAR_TICKET_DETALLE}
          </p>
          <p className="mt-1 text-body text-danger-text">{error}</p>
        </div>
      ) : null}

      {!cargando && error == null && ticket != null ? (
        <>
          <section
            className="rounded-card border border-border bg-surface p-4 shadow-card"
            aria-labelledby="ticket-detalle-titulo"
          >
            <h2 id="ticket-detalle-titulo" className="sr-only">
              Datos del ticket
            </h2>
            <dl className="grid gap-3 sm:grid-cols-2">
              <div>
                <dt className="text-caption text-foreground-secondary">Estado</dt>
                <dd className="text-body text-foreground">
                  {presentacionEstado != null ? (
                    <Badge size="sm" variant={presentacionEstado.variant}>
                      {presentacionEstado.etiqueta}
                    </Badge>
                  ) : null}
                </dd>
              </div>
              <div>
                <dt className="text-caption text-foreground-secondary">
                  Tipo de solicitud
                </dt>
                <dd className="text-body text-foreground">
                  {obtenerEtiquetaTipoSolicitud(ticket.tipoSolicitud)}
                </dd>
              </div>
              <div className="sm:col-span-2">
                <dt className="text-caption text-foreground-secondary">Descripción</dt>
                <dd className="whitespace-pre-wrap text-body text-foreground">
                  {ticket.descripcion}
                </dd>
              </div>
              <div>
                <dt className="text-caption text-foreground-secondary">
                  Departamento solicitante
                </dt>
                <dd className="text-body text-foreground">{nombreDept}</dd>
              </div>
              <div>
                <dt className="text-caption text-foreground-secondary">Responsable</dt>
                <dd className="break-all font-mono text-body text-foreground">
                  {ticket.responsableId ?? '—'}
                </dd>
              </div>
              <div>
                <dt className="text-caption text-foreground-secondary">
                  Fecha de creación
                </dt>
                <dd className="text-body text-foreground">
                  {formatearFechaTicket(ticket.fechaCreacion)}
                </dd>
              </div>
              <div>
                <dt className="text-caption text-foreground-secondary">Actualizado</dt>
                <dd className="text-body text-foreground">
                  {formatearFechaTicket(ticket.actualizadoEn)}
                </dd>
              </div>
              {ticketCerrado &&
              ticket.fechaCierre != null &&
              String(ticket.fechaCierre).trim() !== '' ? (
                <div>
                  <dt className="text-caption text-foreground-secondary">
                    Fecha de cierre
                  </dt>
                  <dd className="text-body text-foreground">
                    {formatearFechaTicket(ticket.fechaCierre)}
                  </dd>
                </div>
              ) : null}
            </dl>
          </section>

          <section
            className="rounded-card border border-border bg-surface p-4 shadow-card"
            aria-labelledby="ticket-hilo-titulo"
          >
            <h2
              id="ticket-hilo-titulo"
              className="text-section-title font-semibold text-foreground"
            >
              Conversación
            </h2>
            {errorInteraccion != null ? (
              <div
                className="mt-2 rounded-card border border-danger-border bg-danger-bg px-3 py-2 text-body text-danger-text"
                role="alert"
                aria-live="polite"
                id="ticket-error-interaccion-banner"
              >
                <p className="font-medium">{errorInteraccion.principal}</p>
                {errorInteraccion.detalle != null ? (
                  <p className="mt-1 text-body text-danger-text">
                    {errorInteraccion.detalle}
                  </p>
                ) : null}
              </div>
            ) : null}
            {errorMensajes != null ? (
              <p className="mt-2 text-body text-danger-text" role="alert">
                {errorMensajes}
              </p>
            ) : null}
            {refrescandoMensajes ? (
              <p className="mt-2 text-body text-foreground-secondary" role="status">
                Actualizando conversación…
              </p>
            ) : null}
            {errorMensajes == null && mensajes.length === 0 ? (
              <p className="mt-3 text-body text-foreground-secondary">
                Todavía no hay mensajes en este ticket.
              </p>
            ) : null}
            {errorMensajes == null && mensajes.length > 0 ? (
              <ul className="mt-4 space-y-3" aria-label="Mensajes del ticket">
                {mensajes.map((m) => {
                  const esMio =
                    miUsuarioId != null && m.usuarioId === miUsuarioId
                  return (
                    <li
                      key={m.id}
                      id={`mensaje-${m.id}`}
                      className={`flex ${esMio ? 'justify-end' : 'justify-start'}`}
                    >
                      <div
                        className={`max-w-[min(100%,36rem)] rounded-card border px-3 py-2 text-body ${
                          esMio
                            ? 'border-primary-soft bg-primary-soft text-foreground'
                            : 'border-border bg-surface-muted text-foreground'
                        }`}
                      >
                        <p className="text-caption font-medium text-foreground-muted">
                          {esMio ? 'Vos' : 'Otro usuario'} ·{' '}
                          {formatearFechaTicket(m.creadoEn)}
                        </p>
                        <p className="mt-1 whitespace-pre-wrap text-body text-foreground">
                          {m.contenido}
                        </p>
                        {esMio && !ticketCerrado ? (
                          <button
                            type="button"
                            onClick={() => {
                              handleSeleccionarMensajeParaAdjunto(m.id)
                            }}
                            className="mt-2 rounded-control border border-primary bg-surface px-2 py-1 text-caption font-medium text-primary hover:bg-primary-soft"
                          >
                            Adjuntar archivo a este mensaje
                          </button>
                        ) : null}
                      </div>
                    </li>
                  )
                })}
              </ul>
            ) : null}

            {ticketCerrado ? (
              <p className="mt-4 rounded-card border border-warning-border bg-warning-bg px-3 py-2 text-body text-warning-text">
                Este ticket está cerrado: no se pueden añadir mensajes ni adjuntos al
                ticket.
              </p>
            ) : null}

            <form className="mt-4 space-y-2" onSubmit={handleEnviarMensaje}>
              <label htmlFor="ticket-nuevo-mensaje" className="sr-only">
                Escribir mensaje
              </label>
              <textarea
                id="ticket-nuevo-mensaje"
                name="contenido"
                rows={4}
                required
                value={textoNuevoMensaje}
                onChange={handleCambioTextoMensaje}
                disabled={ticketCerrado || enviandoMensaje}
                className="w-full rounded-control border border-border bg-surface px-3 py-2 text-body text-foreground shadow-sm placeholder:text-foreground-subtle focus-visible:border-border-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring-focus focus-visible:ring-offset-2 focus-visible:ring-offset-surface disabled:cursor-not-allowed disabled:bg-surface-muted disabled:text-foreground-muted"
                placeholder="Escribí un mensaje…"
                aria-invalid={errorEnviarMensaje != null}
                aria-describedby={
                  errorEnviarMensaje != null ? 'ticket-mensaje-error' : undefined
                }
              />
              {errorEnviarMensaje != null ? (
                <p id="ticket-mensaje-error" className="text-body text-danger-text" role="alert">
                  {errorEnviarMensaje}
                </p>
              ) : null}
              <Button
                type="submit"
                disabled={
                  ticketCerrado || enviandoMensaje || textoNuevoMensaje.trim() === ''
                }
                variant="primary"
                size="md"
              >
                {enviandoMensaje ? 'Enviando…' : 'Enviar mensaje'}
              </Button>
            </form>
          </section>

          <details
            open={panelAdjuntosAbierto}
            onToggle={(e) => {
              setPanelAdjuntosAbierto(e.currentTarget.open)
            }}
            className="mt-4 rounded-card border border-border bg-surface shadow-card"
          >
            <summary className="cursor-pointer px-4 py-3 text-body font-semibold text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring-focus focus-visible:ring-offset-2 focus-visible:ring-offset-surface">
              <span className="flex items-center gap-2">
                <Paperclip className="h-4 w-4 shrink-0 text-primary" aria-hidden />
                Adjuntos (mensaje y ticket)
              </span>
            </summary>
            <div className="space-y-4 p-4 pt-2">
            <div
              className="rounded-card border border-border bg-surface-muted p-3 shadow-sm sm:p-4 border-l-4 border-l-primary"
              aria-label="Adjuntar archivo a un mensaje del hilo"
            >
              <div className="flex items-start gap-3">
                <MessageSquare
                  className="mt-0.5 h-5 w-5 shrink-0 text-primary"
                  aria-hidden
                />
                <div className="min-w-0 flex-1">
                  <p className="text-section-title font-semibold text-foreground">
                    Adjunto a mensaje
                  </p>
              <p className="mt-1 text-caption text-foreground-secondary">
                Para archivos que acompañan un mensaje concreto tuyo en el hilo
                (elegí el mensaje o usá el último que enviaste).{' '}
                <a
                  href={`#${ID_ANCLA_RESTRICCIONES_ADJUNTOS}`}
                  className={claseEnlaceVerRestriccionesAdjuntos}
                  title="Límites y tipos de archivo permitidos"
                  onClick={abrirPanelAdjuntosSiColapsado}
                >
                  Ver restricciones
                </a>
              </p>
              {mensajeIdAdjunto != null ? (() => {
                const mensajeParaAdjunto = mensajes.find(
                  (msg) => msg.id === mensajeIdAdjunto,
                )
                if (mensajeParaAdjunto != null) {
                  const extracto = obtenerExtractoMensaje(
                    mensajeParaAdjunto.contenido,
                    MAX_CARACTERES_EXTRACTO_MENSAJE_ADJUNTO,
                  )
                  const fecha = formatearFechaTicket(mensajeParaAdjunto.creadoEn)
                  return (
                    <p
                      id="ticket-adjunto-mensaje-seleccion"
                      className="mt-2 text-caption text-foreground-secondary"
                    >
                      <span className="sr-only">Mensaje para adjunto — </span>
                      <span className="font-medium text-foreground">{fecha}</span>
                      {' · '}
                      <span className="break-words text-foreground-muted line-clamp-3">
                        {extracto}
                      </span>
                    </p>
                  )
                }
                return (
                  <p
                    className="mt-2 text-caption text-foreground-secondary"
                    aria-label="Mensaje seleccionado; el detalle no está disponible en el hilo cargado."
                  >
                    Mensaje seleccionado
                    {mensajeIdAdjunto.length >= 8 ? (
                      <span className="text-foreground-muted" aria-hidden>
                        {' '}
                        · …{mensajeIdAdjunto.slice(-8)}
                      </span>
                    ) : null}
                  </p>
                )
              })() : null}
              <div className="mt-3">
                <AdjuntoFileInput
                  label="Subir archivo al mensaje"
                  mostrarRestricciones={false}
                  disabled={
                    ticketCerrado ||
                    mensajeIdAdjunto == null ||
                    subiendoAdjuntoMensaje
                  }
                  errorApi={errorAdjuntoMensajeApi}
                  onArchivoCambio={handleArchivoAdjuntoMensajeCambio}
                />
              </div>
              {subiendoAdjuntoMensaje ? (
                <p className="mt-2 text-body text-foreground-secondary" role="status">
                  {MENSAJE_ESTADO_SUBIENDO_ADJUNTO}
                </p>
              ) : null}
              {errorDescargaAdjunto != null ? (
                <p className="mt-2 text-body text-danger-text" role="alert">
                  {errorDescargaAdjunto}
                </p>
              ) : null}
              {adjuntosMensaje.length > 0 ? (
                <ul className="mt-3 divide-y divide-border rounded-card border border-border bg-surface">
                  {adjuntosMensaje.map((adjunto) => {
                    const adjuntoUi = mapearAdjuntoAFilaUi(adjunto, 'mensaje')
                    return (
                      <AdjuntoListItem
                        key={adjunto.id}
                        adjunto={adjuntoUi}
                        onDescargar={(adjuntoId) => {
                          void handleDescargarAdjunto(adjuntoId)
                        }}
                        obtenerHrefMensaje={(mensajeId) => `#mensaje-${mensajeId}`}
                      />
                    )
                  })}
                </ul>
              ) : (
                <p className="mt-3 text-body text-foreground-muted">
                  {obtenerMensajeVacioAdjuntos(
                    'mensaje',
                    ticketCerrado,
                    subiendoAdjuntoMensaje,
                  )}
                </p>
              )}
                </div>
              </div>
            </div>

          <div
            id={ID_ANCLA_RESTRICCIONES_ADJUNTOS}
            className="scroll-mt-4 rounded-card border border-border-subtle bg-surface-muted px-4 py-3"
            aria-labelledby={`${ID_ANCLA_RESTRICCIONES_ADJUNTOS}-titulo`}
          >
            <h3
              id={`${ID_ANCLA_RESTRICCIONES_ADJUNTOS}-titulo`}
              className="text-caption font-semibold text-foreground-secondary"
            >
              Límites y tipos de archivo
            </h3>
            <RestriccionesAdjuntosTicket className="mt-1" />
          </div>

          <section
            className="rounded-card border border-border bg-surface p-4 shadow-card"
            aria-labelledby="ticket-adjuntos-titulo"
          >
            <h3
              id="ticket-adjuntos-titulo"
              className="flex items-center gap-2 text-section-title font-semibold text-foreground"
            >
              <Paperclip
                className="h-5 w-5 shrink-0 text-primary"
                aria-hidden
              />
              Archivos adjuntos al ticket
            </h3>
            <p className="mt-1 text-caption text-foreground-secondary">
              Para documentación o archivos del caso que no van ligados a un mensaje
              puntual del hilo.{' '}
              <a
                href={`#${ID_ANCLA_RESTRICCIONES_ADJUNTOS}`}
                className={claseEnlaceVerRestriccionesAdjuntos}
                title="Límites y tipos de archivo permitidos"
                onClick={abrirPanelAdjuntosSiColapsado}
              >
                Ver restricciones
              </a>
            </p>
            <div className="mt-3">
              <AdjuntoFileInput
                label="Subir archivo al ticket"
                mostrarRestricciones={false}
                disabled={ticketCerrado || subiendoAdjunto}
                errorApi={errorAdjuntoApi}
                onArchivoCambio={handleArchivoAdjuntoCambio}
              />
            </div>
            {subiendoAdjunto ? (
              <p className="mt-2 text-body text-foreground-secondary" role="status">
                {MENSAJE_ESTADO_SUBIENDO_ADJUNTO}
              </p>
            ) : null}
            {errorDescargaAdjunto != null ? (
              <p className="mt-2 text-body text-danger-text" role="alert">
                {errorDescargaAdjunto}
              </p>
            ) : null}
            {adjuntosTicket.length > 0 ? (
              <ul className="mt-4 divide-y divide-border rounded-card border border-border">
                {adjuntosTicket.map((adjunto) => {
                  const adjuntoUi = mapearAdjuntoAFilaUi(adjunto, 'ticket')
                  return (
                    <AdjuntoListItem
                      key={adjunto.id}
                      adjunto={adjuntoUi}
                      onDescargar={(adjuntoId) => {
                        void handleDescargarAdjunto(adjuntoId)
                      }}
                    />
                  )
                })}
              </ul>
            ) : (
              <p className="mt-3 text-body text-foreground-muted">
                {obtenerMensajeVacioAdjuntos('ticket', ticketCerrado, subiendoAdjunto)}
              </p>
            )}
          </section>
            </div>
          </details>
        </>
      ) : null}
    </div>
  )
}
