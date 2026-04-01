import type { TipoSolicitud } from '../types/ticket'

/** Etiquetas de UI para el select de `tipoSolicitud` (valores = dominio backend). */
export const OPCIONES_TIPO_SOLICITUD: ReadonlyArray<{
  value: TipoSolicitud
  etiqueta: string
}> = [
  { value: 'verificacion_estudio', etiqueta: 'Verificación de estudio' },
  { value: 'validacion_reporte', etiqueta: 'Validación de reporte' },
  { value: 'anulacion_factura', etiqueta: 'Anulación de factura' },
  { value: 'validacion_seguro', etiqueta: 'Validación de seguro' },
  { value: 'correccion_administrativa', etiqueta: 'Corrección administrativa' },
  { value: 'otro', etiqueta: 'Otro' },
]

/** Etiqueta de UI para un valor de dominio (listados, detalle, filtros). */
export const obtenerEtiquetaTipoSolicitud = (tipo: TipoSolicitud): string => {
  const op = OPCIONES_TIPO_SOLICITUD.find((o) => o.value === tipo)
  return op != null ? op.etiqueta : tipo
}
