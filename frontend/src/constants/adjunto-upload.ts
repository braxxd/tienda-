/**
 * Lista blanca de adjuntos: debe mantenerse alineada con
 * `backend/internal/domain/adjunto_tipos_mime.go` y límites en el mismo paquete.
 */

/**
 * Nombre del campo en `FormData` y en `<input type="file" name="…">` para subidas multipart.
 * Debe coincidir con `r.FormFile("archivo")` en
 * `handleSubirAdjuntoTicket` / `handleSubirAdjuntoMensaje` (backend).
 */
export const ADJUNTO_CAMPO_FORMULARIO_ARCHIVO = 'archivo' as const
export const ADJUNTO_TIPOS_MIME_PERMITIDOS = [
  'image/jpeg',
  'image/png',
  'image/gif',
  'image/webp',
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.ms-powerpoint',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'text/plain',
  'text/csv',
] as const

export type AdjuntoMimePermitido = (typeof ADJUNTO_TIPOS_MIME_PERMITIDOS)[number]

/** Extensiones típicas asociadas a cada MIME (filtro de diálogo + inferencia si `file.type` viene vacío). */
export const ADJUNTO_EXTENSIONES_POR_CATEGORIA: readonly string[] = [
  '.jpg',
  '.jpeg',
  '.png',
  '.gif',
  '.webp',
  '.pdf',
  '.doc',
  '.docx',
  '.xls',
  '.xlsx',
  '.ppt',
  '.pptx',
  '.txt',
  '.csv',
]

/**
 * Valor de `accept` en <input type="file">: mismos MIME que la API + extensiones.
 */
export const ADJUNTO_INPUT_ACCEPT = [
  ...ADJUNTO_TIPOS_MIME_PERMITIDOS,
  ...ADJUNTO_EXTENSIONES_POR_CATEGORIA,
].join(',')

export const ADJUNTO_LIMITE_TEXTO_BYTES = 256 << 10
export const ADJUNTO_LIMITE_IMAGEN_BYTES = 5 << 20
export const ADJUNTO_LIMITE_DOCUMENTO_BYTES = 10 << 20
export const ADJUNTO_LIMITE_MAXIMO_ABSOLUTO_BYTES = ADJUNTO_LIMITE_DOCUMENTO_BYTES

/**
 * Texto de UI para límites y tipos (detalle de ticket, demo, etc.).
 * Debe coincidir con la política de {@link validarArchivoAdjuntoCliente} y el backend.
 */
export const TEXTO_RESTRICCIONES_ADJUNTOS_UI =
  'Formatos permitidos: imágenes (JPEG, PNG, GIF, WebP), PDF, TXT, CSV y Office (Word, Excel, PowerPoint). Tamaños máximos según tipo (texto 256\u00a0KiB, imágenes 5\u00a0MiB, documentos 10\u00a0MiB).' as const

const conjuntoMimePermitido = new Set<string>(ADJUNTO_TIPOS_MIME_PERMITIDOS)

const mapaExtensionAMime: Readonly<Record<string, AdjuntoMimePermitido>> = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.pdf': 'application/pdf',
  '.doc': 'application/msword',
  '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  '.xls': 'application/vnd.ms-excel',
  '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  '.ppt': 'application/vnd.ms-powerpoint',
  '.pptx':
    'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  '.txt': 'text/plain',
  '.csv': 'text/csv',
}

/** Mensajes idénticos a `backend/internal/errores/errores.go` (ErrConMensaje de adjuntos). */
export const MENSAJES_API_ADJUNTOS = {
  tipoNoPermitido:
    'Tipo de archivo no permitido. Use imágenes (JPEG, PNG, GIF, WebP), PDF, texto plano, CSV u Office (Word, Excel, PowerPoint) en formatos admitidos',
  ticketCerrado: 'No se pueden adjuntar archivos a un ticket cerrado',
  contenidoNoCoincide: 'El contenido del archivo no coincide con el tipo declarado',
  archivoVacio: 'El archivo está vacío o no se pudo leer',
  entradaInvalida: 'entrada inválida',
} as const

export function normalizarTipoMimeCliente(raw: string): string {
  const s = raw.trim()
  if (!s) return ''
  const parte = s.split(';')[0]?.trim().toLowerCase() ?? ''
  return parte
}

export function esMimeAdjuntoPermitido(mimeNormalizado: string): boolean {
  if (!mimeNormalizado) return false
  return conjuntoMimePermitido.has(mimeNormalizado)
}

export function inferirMimeAdjuntoDesdeNombre(nombreArchivo: string): string {
  const ultimoPunto = nombreArchivo.lastIndexOf('.')
  if (ultimoPunto < 0) return ''
  const ext = nombreArchivo.slice(ultimoPunto).toLowerCase()
  return mapaExtensionAMime[ext] ?? ''
}

export function obtenerMimeParaValidacionCliente(archivo: File): string {
  const desdeTipo = normalizarTipoMimeCliente(archivo.type)
  if (desdeTipo) return desdeTipo
  return inferirMimeAdjuntoDesdeNombre(archivo.name)
}

export function limiteMaximoBytesAdjuntoPorTipo(mimeNormalizado: string): number {
  switch (mimeNormalizado) {
    case 'text/plain':
    case 'text/csv':
      return ADJUNTO_LIMITE_TEXTO_BYTES
    case 'image/jpeg':
    case 'image/png':
    case 'image/gif':
    case 'image/webp':
      return ADJUNTO_LIMITE_IMAGEN_BYTES
    default:
      return ADJUNTO_LIMITE_DOCUMENTO_BYTES
  }
}

/** Replica el texto de `errores.ErrorAdjuntoTamanoExcedeLimite` (Go). */
export function mensajeErrorTamanoAdjuntoApi(limiteBytes: number): string {
  if (limiteBytes >= 1048576) {
    const mib = Math.floor(limiteBytes / (1024 * 1024))
    return `El archivo supera el tamaño máximo permitido para su tipo (máximo ${mib} MiB)`
  }
  if (limiteBytes >= 1024) {
    const kib = Math.floor(limiteBytes / 1024)
    return `El archivo supera el tamaño máximo permitido para su tipo (máximo ${kib} KiB)`
  }
  return `El archivo supera el tamaño máximo permitido para su tipo (máximo ${limiteBytes} bytes)`
}

export interface ResultadoValidacionAdjuntoCliente {
  ok: true
  mimeNormalizado: string
  limiteBytes: number
}

export interface ResultadoValidacionAdjuntoClienteError {
  ok: false
  mensaje: string
}

export type ValidacionAdjuntoCliente =
  | ResultadoValidacionAdjuntoCliente
  | ResultadoValidacionAdjuntoClienteError

/**
 * Validación previa al envío; usa los mismos criterios y mensajes que la API cuando es posible.
 */
export function validarArchivoAdjuntoCliente(archivo: File): ValidacionAdjuntoCliente {
  if (archivo.size === 0) {
    return { ok: false, mensaje: MENSAJES_API_ADJUNTOS.archivoVacio }
  }
  const mime = obtenerMimeParaValidacionCliente(archivo)
  if (!esMimeAdjuntoPermitido(mime)) {
    return { ok: false, mensaje: MENSAJES_API_ADJUNTOS.tipoNoPermitido }
  }
  const limite = limiteMaximoBytesAdjuntoPorTipo(mime)
  if (archivo.size > ADJUNTO_LIMITE_MAXIMO_ABSOLUTO_BYTES) {
    return { ok: false, mensaje: MENSAJES_API_ADJUNTOS.entradaInvalida }
  }
  if (archivo.size > limite) {
    return { ok: false, mensaje: mensajeErrorTamanoAdjuntoApi(limite) }
  }
  return { ok: true, mimeNormalizado: mime, limiteBytes: limite }
}
