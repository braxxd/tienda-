interface ProximamentePaginaProps {
  titulo: string
  descripcion?: string
}

/** Placeholder hasta F3+ (listados, formularios, API). */
export const ProximamentePagina = ({
  titulo,
  descripcion = 'Sección en preparación (F3+).',
}: ProximamentePaginaProps) => {
  return (
    <div>
      <h1 className="text-xl font-semibold text-gray-800">{titulo}</h1>
      <p className="mt-2 text-sm text-gray-600">{descripcion}</p>
      <p className="mt-4 rounded-md border border-dashed border-gray-300 bg-gray-50 px-3 py-2 text-xs text-gray-500">
        Próximamente: contenido conectado al backend.
      </p>
    </div>
  )
}
