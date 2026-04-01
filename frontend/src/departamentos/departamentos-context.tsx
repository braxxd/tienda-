/**
 * **Fase 3.2 — Dónde guardar los datos (departamentos).**
 *
 * **Estrategia elegida: contexto global** (`DepartamentosProvider` montado en `main.tsx`).
 *
 * - **Una sola carga** al arrancar la app (y **`recargar`** manual si hace falta), reutilizable en cualquier
 *   pantalla con `useDepartamentos()` — adecuado para `<select>`, filtros por id y etiquetas de nombre.
 * - **No** React Query / SWR: no están en dependencias; el catálogo es acotado y este patrón evita
 *   complejidad y bundles extra. Si más adelante se necesita deduplicación avanzada o stale-while-revalidate,
 *   se puede migrar manteniendo la misma forma de consumo en los componentes.
 * - **Descartado:** cargar solo “en la pantalla que lo necesita” — repetiría `GET /api/departamentos` y
 *   duplicaría estado al navegar entre rutas.
 *
 * **Fase 3.4 — Casos borde:** lista vacía con 200 (`esListaVacia`); error HTTP vs red (`esApiNetworkError` +
 * mensaje); **`recargar`** en UI (`SelectDepartamento`, Perfil, Tickets).
 */
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import { esApiNetworkError } from '../lib/api-network-error'
import {
  parsearListadoDepartamentos,
  solicitarListadoDepartamentos,
} from '../lib/departamentos-api'
import type { Departamento } from '../types/departamento'

export interface ValorDepartamentosContext {
  /**
   * Lista completa. El backend ordena por nombre (`departamentos` en servicio) — lista directa para
   * `<select>` / listas.
   */
  departamentos: Departamento[]
  /**
   * Resolución por id (p. ej. filtro que solo guarda `departamentoId` o fila de tabla con id).
   */
  obtenerDepartamentoPorId: (id: string) => Departamento | undefined
  isLoading: boolean
  error: string | null
  /**
   * Último fallo fue por red/timeout (`ApiNetworkError`). Mensaje orientado a reintento.
   */
  errorEsDeRed: boolean
  /**
   * `true` cuando el último GET respondió **200** y el array está vacío (no hay filas en BD). Fase 3.4.
   */
  esListaVacia: boolean
  recargar: () => Promise<void>
}

const DepartamentosContext = createContext<ValorDepartamentosContext | null>(
  null,
)

export const DepartamentosProvider = ({ children }: { children: ReactNode }) => {
  const [departamentos, setDepartamentos] = useState<Departamento[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [errorEsDeRed, setErrorEsDeRed] = useState(false)
  const [ultimaCargaHttpOk, setUltimaCargaHttpOk] = useState(false)

  const recargar = useCallback(async () => {
    setIsLoading(true)
    setError(null)
    setErrorEsDeRed(false)
    try {
      const res = await solicitarListadoDepartamentos()
      if (!res.ok) {
        setDepartamentos([])
        setUltimaCargaHttpOk(false)
        setError(
          `No se pudieron cargar los departamentos (código ${String(res.status)}).`,
        )
        return
      }
      const lista = await parsearListadoDepartamentos(res)
      setDepartamentos(lista)
      setUltimaCargaHttpOk(true)
      setError(null)
    } catch (err) {
      setDepartamentos([])
      setUltimaCargaHttpOk(false)
      if (esApiNetworkError(err)) {
        setErrorEsDeRed(true)
        setError(err.message)
        return
      }
      setError('No se pudieron cargar los departamentos (respuesta inválida).')
    } finally {
      setIsLoading(false)
    }
  }, [])

  useEffect(() => {
    void recargar()
  }, [recargar])

  const mapaPorId = useMemo(() => {
    const m = new Map<string, Departamento>()
    for (const d of departamentos) {
      m.set(d.id, d)
    }
    return m
  }, [departamentos])

  const obtenerDepartamentoPorId = useCallback(
    (id: string) => mapaPorId.get(id),
    [mapaPorId],
  )

  const esListaVacia =
    !isLoading &&
    ultimaCargaHttpOk &&
    departamentos.length === 0 &&
    error == null

  const value = useMemo<ValorDepartamentosContext>(
    () => ({
      departamentos,
      obtenerDepartamentoPorId,
      isLoading,
      error,
      errorEsDeRed,
      esListaVacia,
      recargar,
    }),
    [
      departamentos,
      obtenerDepartamentoPorId,
      isLoading,
      error,
      errorEsDeRed,
      esListaVacia,
      recargar,
    ],
  )

  return (
    <DepartamentosContext.Provider value={value}>
      {children}
    </DepartamentosContext.Provider>
  )
}

export const useDepartamentos = (): ValorDepartamentosContext => {
  const ctx = useContext(DepartamentosContext)
  if (ctx == null) {
    throw new Error('useDepartamentos debe usarse dentro de DepartamentosProvider')
  }
  return ctx
}
