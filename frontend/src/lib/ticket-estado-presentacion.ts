import type { BadgeVariant } from '../components/ui/badge'
import type { EstadoTicket } from '../types/ticket'

export interface PresentacionEstadoTicket {
  etiqueta: string
  variant: BadgeVariant
}

/**
 * Etiqueta en español y variante de `Badge` alineada a tokens del tema claro.
 */
export const obtenerPresentacionEstado = (
  estado: EstadoTicket,
): PresentacionEstadoTicket => {
  switch (estado) {
    case 'pendiente':
      return { etiqueta: 'Pendiente', variant: 'neutral' }
    case 'en_proceso':
      return { etiqueta: 'En proceso', variant: 'primary' }
    case 'finalizado':
      return { etiqueta: 'Finalizado', variant: 'success' }
    case 'cancelado':
      return { etiqueta: 'Cancelado', variant: 'danger' }
  }
}
