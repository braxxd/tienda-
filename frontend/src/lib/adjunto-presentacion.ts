import {
  File,
  FileImage,
  FileSpreadsheet,
  FileText,
  FileType2,
  FileVideo,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { formatearFechaTicket } from './formatear-fecha-ticket'
import type { AdjuntoFilaUi } from '../types/adjunto-fila-ui'

export const obtenerIconoAdjuntoPorMime = (mime: string): LucideIcon => {
  const mimeNormalizado = mime.trim().toLowerCase()
  if (mimeNormalizado.startsWith('image/')) return FileImage
  if (mimeNormalizado === 'application/pdf') return FileText
  if (mimeNormalizado.startsWith('text/')) return FileText
  if (mimeNormalizado.includes('sheet') || mimeNormalizado.includes('excel'))
    return FileSpreadsheet
  if (mimeNormalizado.includes('wordprocessingml') || mimeNormalizado.includes('msword'))
    return FileType2
  if (mimeNormalizado.includes('presentation') || mimeNormalizado.includes('powerpoint'))
    return FileVideo
  return File
}

export const formatearTamanoAdjunto = (bytes: number): string => {
  if (bytes < 1024) return `${String(bytes)} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KiB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MiB`
}

export const formatearFechaAdjunto = (fecha: string): string =>
  formatearFechaTicket(fecha)

export const obtenerEtiquetaOrigenAdjunto = (
  origen: AdjuntoFilaUi['origen'],
): string => {
  if (origen === 'mensaje') return 'En un mensaje'
  return 'En el ticket'
}
