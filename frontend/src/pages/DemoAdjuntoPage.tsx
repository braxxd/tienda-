import { useState } from 'react'
import { AdjuntoFileInput } from '../components/AdjuntoFileInput'

export const DemoAdjuntoPage = () => {
  const [errorApi, setErrorApi] = useState<string | null>(null)
  const [archivoListo, setArchivoListo] = useState<string | null>(null)

  return (
    <div>
      <h1 className="text-xl font-semibold text-gray-800">
        Sistema de Tickets - Departamento Imagen
      </h1>
      <section
        className="mt-6 max-w-lg rounded-lg border border-gray-200 bg-white p-4 shadow-sm"
        aria-labelledby="adjunto-demo-titulo"
      >
        <h2 id="adjunto-demo-titulo" className="text-sm font-semibold text-gray-800">
          Adjuntos
        </h2>
        <p className="mt-1 text-xs text-gray-600">
          <code className="rounded bg-gray-100 px-1">accept</code> y validación
          cliente coinciden con la API. Si{' '}
          <code className="rounded bg-gray-100 px-1">POST</code> devuelve error,
          asigne{' '}
          <code className="rounded bg-gray-100 px-1">
            extraerMensajeErrorApiTrasAutenticado(res)
          </code>{' '}
          (tras <code className="rounded bg-gray-100 px-1">apiRequestAutenticado</code>) o{' '}
          <code className="rounded bg-gray-100 px-1">extraerMensajeErrorApi</code> si la llamada es
          pública (p. ej. login).
        </p>
        <AdjuntoFileInput
          className="mt-4"
          label="Archivo"
          errorApi={errorApi}
          onArchivoCambio={({ archivo, errorValidacion }) => {
            if (errorValidacion) {
              setArchivoListo(null)
              return
            }
            setArchivoListo(archivo?.name ?? null)
          }}
        />
        <button
          type="button"
          className="mt-3 text-xs text-gray-500 underline"
          onClick={() => {
            setErrorApi(null)
          }}
        >
          Limpiar error de API (demo)
        </button>
        <button
          type="button"
          className="ml-3 mt-3 text-xs text-gray-500 underline"
          onClick={() => {
            setErrorApi(
              'El contenido del archivo no coincide con el tipo declarado',
            )
          }}
        >
          Simular error API (demo)
        </button>
        {archivoListo ? (
          <p className="mt-2 text-xs text-gray-600">
            Listo para subir:{' '}
            <span className="font-mono">{archivoListo}</span>
          </p>
        ) : null}
      </section>
    </div>
  )
}
