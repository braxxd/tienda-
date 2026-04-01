/**
 * Formato unificado para fechas ISO del API de tickets (hilo, metadatos, adjuntos).
 * Misma región y estilo que el hilo de mensajes en detalle.
 */
export const formatearFechaTicket = (iso: string): string => {
  try {
    const d = new Date(iso)
    return new Intl.DateTimeFormat('es-AR', {
      dateStyle: 'short',
      timeStyle: 'short',
    }).format(d)
  } catch {
    return iso
  }
}
