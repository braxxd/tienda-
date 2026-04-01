import {
  useCallback,
  useId,
  useRef,
  useState,
  type ChangeEventHandler,
  type DragEventHandler,
} from 'react'
import {
  ADJUNTO_CAMPO_FORMULARIO_ARCHIVO,
  ADJUNTO_INPUT_ACCEPT,
  TEXTO_RESTRICCIONES_ADJUNTOS_UI,
  validarArchivoAdjuntoCliente,
} from '../constants/adjunto-upload'
import { Label } from './ui/field'
import { cn } from './ui/cn'

const ETIQUETA_ZONA_SOLTAR_PREDETERMINADA =
  'Zona para soltar un archivo. También podés elegir archivo con el botón.' as const

function sincronizarArchivoEnInputFile(
  input: HTMLInputElement,
  archivo: File,
): void {
  const dataTransfer = new DataTransfer()
  dataTransfer.items.add(archivo)
  const lista = dataTransfer.files
  const inputConArchivos = input as HTMLInputElement & {
    files: FileList | null
  }
  inputConArchivos.files = lista
}

export interface AdjuntoFileInputProps {
  id?: string
  label: string
  name?: string
  disabled?: boolean
  className?: string
  /** Si `false`, no muestra el párrafo de límites (el padre puede usar `RestriccionesAdjuntosTicket`). */
  mostrarRestricciones?: boolean
  /** Mensaje del cuerpo JSON de la API (`error`); prioridad sobre validación local. */
  errorApi?: string | null
  onArchivoCambio?: (payload: {
    archivo: File | null
    errorValidacion: string | null
  }) => void
  /** `aria-label` de la zona de soltar (el `<input type="file">` sigue siendo la vía principal). */
  ariaLabelZonaSoltar?: string
}

export const AdjuntoFileInput = ({
  id: idProp,
  label,
  name = ADJUNTO_CAMPO_FORMULARIO_ARCHIVO,
  disabled = false,
  className = '',
  mostrarRestricciones = true,
  errorApi = null,
  onArchivoCambio,
  ariaLabelZonaSoltar = ETIQUETA_ZONA_SOLTAR_PREDETERMINADA,
}: AdjuntoFileInputProps) => {
  const generatedId = useId()
  const inputId = idProp ?? `adjunto-${generatedId}`
  const idPistaZona = `${inputId}-zona-soltar-pista`
  const inputRef = useRef<HTMLInputElement>(null)
  const profundidadArrastreRef = useRef(0)
  const [errorLocal, setErrorLocal] = useState<string | null>(null)
  const [arrastreActivo, setArrastreActivo] = useState(false)

  const mensajeVisible = errorApi ?? errorLocal

  const aplicarArchivoElegido = useCallback(
    (
      archivo: File | null,
      input: HTMLInputElement | null,
      sincronizarInputTrasDrop: boolean,
    ) => {
      setErrorLocal(null)
      if (!archivo) {
        onArchivoCambio?.({ archivo: null, errorValidacion: null })
        if (input) input.value = ''
        return
      }
      const resultado = validarArchivoAdjuntoCliente(archivo)
      if (!resultado.ok) {
        setErrorLocal(resultado.mensaje)
        onArchivoCambio?.({ archivo: null, errorValidacion: resultado.mensaje })
        if (input) input.value = ''
        return
      }
      if (sincronizarInputTrasDrop && input) {
        sincronizarArchivoEnInputFile(input, archivo)
      }
      onArchivoCambio?.({ archivo, errorValidacion: null })
    },
    [onArchivoCambio],
  )

  const reiniciarEstadoArrastre = useCallback(() => {
    profundidadArrastreRef.current = 0
    setArrastreActivo(false)
  }, [])

  const handleChange: ChangeEventHandler<HTMLInputElement> = (e) => {
    const input = e.currentTarget
    const archivo = input.files?.[0] ?? null
    aplicarArchivoElegido(archivo, input, false)
  }

  const handleDragEnter: DragEventHandler<HTMLDivElement> = (e) => {
    e.preventDefault()
    e.stopPropagation()
    if (disabled) return
    profundidadArrastreRef.current += 1
    setArrastreActivo(true)
  }

  const handleDragLeave: DragEventHandler<HTMLDivElement> = (e) => {
    e.preventDefault()
    e.stopPropagation()
    if (disabled) return
    profundidadArrastreRef.current -= 1
    if (profundidadArrastreRef.current <= 0) {
      profundidadArrastreRef.current = 0
      setArrastreActivo(false)
    }
  }

  const handleDragOver: DragEventHandler<HTMLDivElement> = (e) => {
    e.preventDefault()
    e.stopPropagation()
    if (disabled) return
    e.dataTransfer.dropEffect = 'copy'
  }

  const handleDrop: DragEventHandler<HTMLDivElement> = (e) => {
    e.preventDefault()
    e.stopPropagation()
    reiniciarEstadoArrastre()
    if (disabled) return
    const input = inputRef.current
    if (!input) return
    const archivo = e.dataTransfer.files?.[0] ?? null
    aplicarArchivoElegido(archivo, input, true)
  }

  return (
    <div className={className}>
      <Label htmlFor={inputId}>{label}</Label>
      <div
        role="group"
        aria-label={ariaLabelZonaSoltar}
        onDragEnter={handleDragEnter}
        onDragLeave={handleDragLeave}
        onDragOver={handleDragOver}
        onDrop={handleDrop}
        className={cn(
          'mt-1 rounded-control border-2 border-dashed p-3 transition-colors',
          arrastreActivo
            ? 'border-primary bg-primary-soft'
            : 'border-border bg-surface',
          disabled && 'pointer-events-none opacity-50',
        )}
      >
        <input
          ref={inputRef}
          id={inputId}
          name={name}
          type="file"
          accept={ADJUNTO_INPUT_ACCEPT}
          disabled={disabled}
          onChange={handleChange}
          className="block w-full text-body text-foreground-muted file:mr-3 file:rounded-control file:border-0 file:bg-surface-muted file:px-3 file:py-1.5 file:text-body file:font-medium file:text-foreground hover:file:bg-surface-hover disabled:cursor-not-allowed"
          aria-invalid={mensajeVisible ? true : undefined}
          aria-describedby={
            mensajeVisible
              ? `${inputId}-error ${idPistaZona}`
              : idPistaZona
          }
        />
        <p id={idPistaZona} className="mt-2 text-caption text-foreground-muted">
          Podés soltar un archivo aquí; el selector de archivos es la opción principal.
        </p>
      </div>
      {mostrarRestricciones ? (
        <p className="mt-1 text-caption text-foreground-muted">
          {TEXTO_RESTRICCIONES_ADJUNTOS_UI}
        </p>
      ) : null}
      {mensajeVisible ? (
        <p
          id={`${inputId}-error`}
          role="alert"
          className="mt-2 text-caption text-danger-text"
        >
          {mensajeVisible}
        </p>
      ) : null}
    </div>
  )
}
