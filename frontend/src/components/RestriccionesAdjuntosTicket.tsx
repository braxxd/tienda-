import { TEXTO_RESTRICCIONES_ADJUNTOS_UI } from '../constants/adjunto-upload'
import { cn } from './ui/cn'

export interface RestriccionesAdjuntosTicketProps {
  className?: string
}

/**
 * Bloque único de límites y tipos permitidos para adjuntos (patrón A — una fuente de verdad).
 */
export const RestriccionesAdjuntosTicket = ({
  className,
}: RestriccionesAdjuntosTicketProps) => (
  <p
    className={cn('text-caption text-foreground-muted', className)}
    role="note"
  >
    {TEXTO_RESTRICCIONES_ADJUNTOS_UI}
  </p>
)
