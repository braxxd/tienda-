/** Pantalla breve mientras `sesionInicializada` es false (bootstrap). */
export const CargandoSesion = () => {
  return (
    <div
      className="flex min-h-screen flex-col items-center justify-center bg-gray-50 p-4"
      role="status"
      aria-live="polite"
      aria-busy="true"
    >
      <p className="text-sm font-medium text-gray-700">Cargando sesión…</p>
      <p className="mt-1 text-xs text-gray-500">
        Comprobando almacenamiento y tokens.
      </p>
    </div>
  )
}
