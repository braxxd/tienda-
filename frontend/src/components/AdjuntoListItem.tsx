import { Button } from './ui'
import {
  obtenerEtiquetaOrigenAdjunto,
  obtenerIconoAdjuntoPorMime,
} from '../lib/adjunto-presentacion'
import type { AdjuntoFilaUi } from '../types/adjunto-fila-ui'

export interface AdjuntoListItemProps {
  adjunto: AdjuntoFilaUi
  onDescargar: (adjuntoId: string) => void
  descargando?: boolean
  obtenerHrefMensaje?: (mensajeId: string) => string
  onVerMensaje?: (mensajeId: string) => void
}

export const AdjuntoListItem = ({
  adjunto,
  onDescargar,
  descargando = false,
  obtenerHrefMensaje,
  onVerMensaje,
}: AdjuntoListItemProps) => {
  const IconoAdjunto = obtenerIconoAdjuntoPorMime(adjunto.mime)
  const etiquetaOrigen = obtenerEtiquetaOrigenAdjunto(adjunto.origen)
  const mostrarEnlaceMensaje =
    adjunto.origen === 'mensaje' &&
    adjunto.mensajeId != null &&
    adjunto.mensajeId !== '' &&
    (obtenerHrefMensaje != null || onVerMensaje != null)
  const mensajeIdEnlace =
    mostrarEnlaceMensaje && adjunto.mensajeId != null ? adjunto.mensajeId : null
  const hrefMensaje =
    mensajeIdEnlace != null && obtenerHrefMensaje != null
      ? obtenerHrefMensaje(mensajeIdEnlace)
      : null
  return (
    <li className="flex flex-col gap-3 px-3 py-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0">
        <div className="flex items-start gap-2">
          <IconoAdjunto
            className="mt-0.5 h-4 w-4 shrink-0 text-foreground-muted"
            aria-hidden
          />
          <p className="break-all text-body font-medium text-foreground">
            {adjunto.nombre}
          </p>
        </div>
        <p className="mt-1 text-caption text-foreground-muted">
          <span className="font-medium text-foreground-secondary">
            {etiquetaOrigen}
          </span>{' '}
          · {adjunto.tamanoTexto} · {adjunto.fechaTexto}
        </p>
        {mostrarEnlaceMensaje ? (
          hrefMensaje != null ? (
            <a
              href={hrefMensaje}
              className="mt-1 inline-flex text-caption font-medium text-primary underline underline-offset-2 hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring-focus focus-visible:ring-offset-2 focus-visible:ring-offset-surface rounded-sm"
            >
              Ver mensaje
            </a>
          ) : (
            <button
              type="button"
              className="mt-1 inline-flex text-caption font-medium text-primary underline underline-offset-2 hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring-focus focus-visible:ring-offset-2 focus-visible:ring-offset-surface rounded-sm"
              onClick={() => {
                if (mensajeIdEnlace != null && onVerMensaje != null) {
                  onVerMensaje(mensajeIdEnlace)
                }
              }}
            >
              Ver mensaje
            </button>
          )
        ) : null}
      </div>
      <Button
        size="sm"
        variant="secondary"
        className="shrink-0"
        disabled={descargando}
        aria-label={`Descargar archivo ${adjunto.nombre} (${etiquetaOrigen.toLowerCase()})`}
        onClick={() => {
          onDescargar(adjunto.id)
        }}
      >
        Descargar
      </Button>
    </li>
  )
}
