import { ChevronDown } from 'lucide-react'
import { type FormEvent, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ROL_USUARIO } from '../auth/roles-app'
import { useSesionClaims } from '../auth/auth-context'
import {
  Button,
  Card,
  CardBody,
  CardHeader,
  Label,
  TextLink,
  cn,
} from '../components/ui'
import { OPCIONES_TIPO_SOLICITUD } from '../constants/tipo-solicitud-opciones'
import { construirCuerpoCrearTicketSolicitante } from '../lib/construir-crear-ticket-solicitante'
import {
  extraerErroresValidacionCrearTicket,
  resolverMensajeErrorTickets,
} from '../lib/errores-tickets'
import { MENSAJE_FALLBACK_CREAR_TICKET } from '../lib/mensajes-fallback-ui'
import { crearTicketSolicitante } from '../lib/tickets-api'
import type { TipoSolicitud } from '../types/ticket'

/** `code` inline en intro / detalle técnico / card (superficie neutra). */
const claseCodeIntroCabecera =
  'rounded-sm border border-border-subtle bg-surface-muted px-1.5 py-0.5 font-mono text-caption text-foreground-secondary'

/** `code` dentro de avisos warning: mismo matiz que `text-warning-text`, legible sobre `bg-warning-bg`. */
const claseCodeEnBloqueWarning =
  'rounded-sm border border-warning-border bg-white/90 px-1.5 py-0.5 font-mono text-caption text-warning-text'

/** Mismo anillo que `Button` / `TextLink` en `focus-visible` (alineado a `TicketsPage`). */
const focusVisibleRing =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring-focus focus-visible:ring-offset-2 focus-visible:ring-offset-surface'

/** Select nativo: mismo anillo que `Input` en `field.tsx` y filtros del listado. */
const focusVisibleRingControl = cn(
  focusVisibleRing,
  'focus-visible:border-border-strong',
)

const selectClasesFiltroTicketNuevo = cn(
  'w-full min-h-[2.5rem] rounded-control border border-border bg-surface px-3 py-2 text-body text-foreground shadow-sm',
  'transition-colors',
  focusVisibleRingControl,
  'disabled:cursor-not-allowed disabled:bg-surface-muted disabled:text-foreground-muted',
)

/** Espejo de `Input` en `field.tsx` para `<textarea>` (opción 3a, sin componente en ui). */
const textareaClasesEspejoInput = (invalid: boolean) =>
  cn(
    'w-full min-h-[6rem] rounded-control border bg-surface px-3 py-2 text-body text-foreground shadow-sm',
    'placeholder:text-foreground-subtle',
    'transition-colors',
    focusVisibleRingControl,
    'disabled:cursor-not-allowed disabled:bg-surface-muted disabled:text-foreground-muted',
    invalid
      ? 'border-danger-border bg-danger-bg/50 focus-visible:ring-danger/40'
      : 'border-border',
  )

/**
 * Alta de ticket (solicitante) — `POST /api/tickets`. Ruta `/tickets/nuevo`.
 */
export const TicketNuevoPage = () => {
  const navigate = useNavigate()
  const { usuarioTieneRol } = useSesionClaims()
  const esAdmin = usuarioTieneRol(ROL_USUARIO.administrador)
  const [tipoSolicitud, setTipoSolicitud] = useState<TipoSolicitud | ''>('')
  const [descripcion, setDescripcion] = useState('')
  const [errorCrear, setErrorCrear] = useState<string | null>(null)
  const [errorTipoSolicitud, setErrorTipoSolicitud] = useState<string | null>(null)
  const [errorDescripcion, setErrorDescripcion] = useState<string | null>(null)
  const [enviandoCrear, setEnviandoCrear] = useState(false)

  const handleCrearTicketSolicitante = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setErrorCrear(null)
    setErrorTipoSolicitud(null)
    setErrorDescripcion(null)
    if (esAdmin) {
      return
    }
    if (tipoSolicitud === '') {
      setErrorTipoSolicitud('Elegí un tipo de solicitud.')
      return
    }
    const desc = descripcion.trim()
    if (desc === '') {
      setErrorDescripcion('La descripción es obligatoria.')
      return
    }
    setEnviandoCrear(true)
    try {
      const cuerpo = construirCuerpoCrearTicketSolicitante({
        tipoSolicitud,
        descripcion: desc,
      })
      const ticket = await crearTicketSolicitante(cuerpo)
      navigate(`/tickets/${encodeURIComponent(ticket.id)}`, {
        state: { mensajeExito: 'Ticket creado correctamente.' },
      })
    } catch (err) {
      const erroresValidacion = extraerErroresValidacionCrearTicket(err)
      if (erroresValidacion.tipoSolicitud != null) {
        setErrorTipoSolicitud(erroresValidacion.tipoSolicitud)
      }
      if (erroresValidacion.descripcion != null) {
        setErrorDescripcion(erroresValidacion.descripcion)
      }
      setErrorCrear(
        resolverMensajeErrorTickets(err, MENSAJE_FALLBACK_CREAR_TICKET),
      )
    } finally {
      setEnviandoCrear(false)
    }
  }

  return (
    <div className={cn('flex min-w-0 w-full flex-col gap-8 md:gap-section')}>
      <section
        className="flex min-w-0 w-full flex-col gap-3"
        aria-labelledby="ticket-nuevo-page-h1"
      >
        <TextLink to="/tickets" variant="default" className="text-body">
          ← Volver al listado
        </TextLink>
        <h1 id="ticket-nuevo-page-h1" className="text-page-title font-semibold text-foreground">
          Nuevo ticket
        </h1>
        <p className="text-body text-foreground-secondary">
          Podés crear una solicitud nueva: elegí el tipo y describí tu caso. El departamento que la va a
          atender lo asigna el sistema automáticamente según tu usuario.
        </p>
        <details className="group w-full min-w-0">
          <summary
            id="ticket-nuevo-detalle-tecnico-summary"
            aria-controls="ticket-nuevo-detalle-tecnico-panel"
            className={cn(
              'flex w-full min-h-[2.5rem] min-w-0 cursor-pointer list-none items-center gap-2 rounded-control px-3 py-2 text-left text-caption font-medium text-foreground-secondary',
              'bg-transparent hover:bg-surface-muted',
              focusVisibleRing,
              '[&::-webkit-details-marker]:hidden',
            )}
          >
            <ChevronDown
              className="h-4 w-4 shrink-0 text-foreground-secondary transition-transform duration-200 group-open:rotate-180"
              aria-hidden
            />
            <span>Detalle técnico (API)</span>
          </summary>
          <div
            id="ticket-nuevo-detalle-tecnico-panel"
            className="mt-2 min-w-0 max-w-full break-words text-caption text-foreground-secondary [&_code]:break-all"
          >
            La petición usa{' '}
            <code className={claseCodeIntroCabecera}>POST /api/tickets</code> con los campos{' '}
            <code className={claseCodeIntroCabecera}>tipoSolicitud</code> y{' '}
            <code className={claseCodeIntroCabecera}>descripcion</code> en el JSON. El departamento
            solicitante lo determina el backend según tu usuario.
          </div>
        </details>
      </section>
      <Card className="min-w-0" aria-labelledby="ticket-nuevo-form-titulo">
        <CardHeader>
          <h2 id="ticket-nuevo-form-titulo" className="m-0">
            Datos del ticket
          </h2>
        </CardHeader>
        <CardBody className="space-y-4">
          {esAdmin ? (
            <p
              className="min-w-0 max-w-full break-words rounded-control border border-warning-border bg-warning-bg px-3 py-2 text-body text-warning-text"
              role="status"
            >
              Tu rol es administrador: para crear tickets el backend exige{' '}
              <code className={claseCodeEnBloqueWarning}>departamentoSolicitanteId</code> en el JSON. Este
              formulario es solo para el flujo solicitante; usá otro flujo o pantalla de admin cuando esté
              disponible.
            </p>
          ) : null}
          {errorCrear != null ? (
            <div
              className="min-w-0 max-w-full overflow-hidden rounded-card border border-danger-border bg-danger-bg px-4 py-3 text-danger-text"
              role="alert"
            >
              <p className="break-words text-body">{errorCrear}</p>
            </div>
          ) : null}
          <form
            className="w-full max-w-lg space-y-4"
            aria-labelledby="ticket-nuevo-form-titulo"
            onSubmit={(e) => void handleCrearTicketSolicitante(e)}
            aria-busy={enviandoCrear}
          >
          <div className="flex flex-col gap-1">
            <Label htmlFor="ticket-tipo-solicitud">
              Tipo de solicitud <span className="text-danger-text">*</span>
            </Label>
            <p
              id="ticket-tipo-solicitud-ayuda"
              className="text-caption text-foreground-secondary"
            >
              Elegí el tipo que mejor describa tu pedido; así encaminamos la solicitud al equipo que
              corresponde.
            </p>
            <select
              id="ticket-tipo-solicitud"
              className={cn(
                selectClasesFiltroTicketNuevo,
                errorTipoSolicitud != null
                  ? 'border-danger-border bg-danger-bg/50 focus-visible:ring-danger/40'
                  : 'border-border',
              )}
              value={tipoSolicitud}
              onChange={(e) =>
                setTipoSolicitud(e.target.value as TipoSolicitud | '')
              }
              disabled={esAdmin || enviandoCrear}
              required
              aria-describedby={
                errorTipoSolicitud != null
                  ? 'ticket-tipo-solicitud-ayuda ticket-tipo-solicitud-error'
                  : 'ticket-tipo-solicitud-ayuda'
              }
              aria-invalid={errorTipoSolicitud != null}
            >
              <option value="">Seleccioná un tipo…</option>
              {OPCIONES_TIPO_SOLICITUD.map((op) => (
                <option key={op.value} value={op.value}>
                  {op.etiqueta}
                </option>
              ))}
            </select>
            {errorTipoSolicitud != null ? (
              <p
                id="ticket-tipo-solicitud-error"
                className="text-caption text-danger-text"
                role="alert"
              >
                {errorTipoSolicitud}
              </p>
            ) : null}
          </div>
          <div className="flex flex-col gap-1">
            <Label htmlFor="ticket-desc">
              Descripción <span className="text-danger-text">*</span>
            </Label>
            <p
              id="ticket-desc-ayuda"
              className="text-caption text-foreground-secondary"
            >
              Contá qué necesitás, cuándo pasó y qué probaste, si aplica.
            </p>
            <textarea
              id="ticket-desc"
              rows={4}
              className={textareaClasesEspejoInput(errorDescripcion != null)}
              value={descripcion}
              onChange={(e) => setDescripcion(e.target.value)}
              placeholder="Detalle de la solicitud"
              disabled={esAdmin || enviandoCrear}
              required
              aria-describedby={
                errorDescripcion != null
                  ? 'ticket-desc-ayuda ticket-desc-error'
                  : 'ticket-desc-ayuda'
              }
              aria-invalid={errorDescripcion != null}
            />
            {errorDescripcion != null ? (
              <p
                id="ticket-desc-error"
                className="text-caption text-danger-text"
                role="alert"
              >
                {errorDescripcion}
              </p>
            ) : null}
          </div>
          <Button
            type="submit"
            variant="primary"
            size="md"
            className="w-full sm:w-auto"
            disabled={esAdmin || enviandoCrear}
            aria-busy={enviandoCrear}
          >
            {enviandoCrear ? 'Enviando…' : 'Crear ticket'}
          </Button>
          </form>
        </CardBody>
      </Card>
    </div>
  )
}
