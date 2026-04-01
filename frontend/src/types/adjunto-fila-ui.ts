/**
 * Modelo de presentación para filas de adjuntos en UI.
 * No reemplaza los tipos de API; solo unifica cómo se renderiza cada item.
 */
export interface AdjuntoFilaUi {
  id: string
  nombre: string
  tamanoTexto: string
  fechaTexto: string
  origen: 'mensaje' | 'ticket'
  mime: string
  mensajeId?: string
}
