import type { ReactNode } from 'react'

/** Contenedor de tarjeta — alineado con bloques de filtros en `TicketsPage`; contraste sobre `bg-gray-50` del layout. */
export const CLASE_TARJETA_SECCION_HOME =
  'w-full min-w-0 rounded-lg border border-gray-200 bg-white p-4 shadow-sm'

/** Título de sección dentro de la tarjeta (`h2`). */
export const CLASE_TITULO_TARJETA_SECCION_HOME = 'text-sm font-semibold text-gray-900'

/** Cuerpo bajo el título: texto secundario / placeholders. */
export const CLASE_CUERPO_TARJETA_SECCION_HOME = 'mt-3 text-sm text-gray-600'

export interface TarjetaSeccionHomeProps {
  /** Debe coincidir con `aria-labelledby` del `<section>` que envuelve la tarjeta (mismo valor que el `id` del `h2`). */
  idTitulo: string
  titulo: string
  children: ReactNode
  /** Opcional: `max-w-md`, etc. */
  className?: string
}

/**
 * Patrón de tarjeta para la home autenticada (Fase 1): borde, fondo blanco, título y cuerpo.
 */
export const TarjetaSeccionHome = ({
  idTitulo,
  titulo,
  children,
  className = '',
}: TarjetaSeccionHomeProps) => {
  const clasesTarjeta = [CLASE_TARJETA_SECCION_HOME, className].filter(Boolean).join(' ')
  return (
    <div className={clasesTarjeta}>
      <h2 id={idTitulo} className={CLASE_TITULO_TARJETA_SECCION_HOME}>
        {titulo}
      </h2>
      <div className={`${CLASE_CUERPO_TARJETA_SECCION_HOME} flex flex-col gap-3`}>{children}</div>
    </div>
  )
}
