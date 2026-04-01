import { useEffect, useState } from 'react'
import {
  parsearDepartamento,
  solicitarDepartamentoPorId,
} from '../lib/departamentos-api'
import type { Departamento } from '../types/departamento'
import { useDepartamentos } from './departamentos-context'

interface EstadoFetch {
  departamento: Departamento | null
  error: string | null
  loading: boolean
}

const estadoInicialFetch: EstadoFetch = {
  departamento: null,
  error: null,
  loading: false,
}

/**
 * Resuelve un departamento por id: primero la caché del listado; si no está (p. ej. id en URL antigua),
 * hace **`GET /api/departamentos/{id}`** (Fase 3.3 opcional).
 */
export const useDepartamentoDetalleOpcional = (
  id: string | null | undefined,
): {
  departamento: Departamento | undefined
  isLoading: boolean
  error: string | null
} => {
  const {
    isLoading: listaCargando,
    obtenerDepartamentoPorId,
    error: errorLista,
  } = useDepartamentos()
  const [fetchState, setFetchState] = useState<EstadoFetch>(estadoInicialFetch)
  const idNormalizado =
    id != null && typeof id === 'string' && id.trim() !== '' ? id.trim() : null
  const desdeCache =
    idNormalizado != null ? obtenerDepartamentoPorId(idNormalizado) : undefined
  useEffect(() => {
    if (idNormalizado == null) {
      setFetchState(estadoInicialFetch)
      return
    }
    if (desdeCache != null) {
      setFetchState(estadoInicialFetch)
      return
    }
    if (listaCargando) {
      return
    }
    let activo = true
    setFetchState({ departamento: null, error: null, loading: true })
    void (async () => {
      try {
        const res = await solicitarDepartamentoPorId(idNormalizado)
        if (!activo) {
          return
        }
        const d = await parsearDepartamento(res)
        if (d == null) {
          setFetchState({
            departamento: null,
            error: 'No encontramos ese departamento.',
            loading: false,
          })
          return
        }
        setFetchState({ departamento: d, error: null, loading: false })
      } catch {
        if (activo) {
          setFetchState({
            departamento: null,
            error: 'No pudimos cargar el departamento.',
            loading: false,
          })
        }
      }
    })()
    return () => {
      activo = false
    }
  }, [idNormalizado, desdeCache, listaCargando])
  const departamento = desdeCache ?? fetchState.departamento ?? undefined
  const isLoading =
    listaCargando ||
    (idNormalizado != null &&
      desdeCache == null &&
      fetchState.loading)
  const error = errorLista ?? fetchState.error
  return { departamento, isLoading, error }
}
