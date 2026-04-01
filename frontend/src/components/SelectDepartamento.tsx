import { useId, type ChangeEvent } from 'react'
import { useDepartamentos } from '../departamentos/departamentos-context'
import { Button, cn, Label } from './ui'

export interface SelectDepartamentoProps {
  /** Valor controlado: id del departamento o cadena vacía. */
  value: string
  onChange: (departamentoId: string) => void
  etiqueta: string
  /** Si `true`, primera opción con valor `""` (filtros “todos”). */
  permitirVacio?: boolean
  textoOpcionVacia?: string
  /** `name` del `<select>` (p. ej. `departamento_solicitante_id` en filtros de tickets). */
  name?: string
  ariaDescribedBy?: string
  deshabilitado?: boolean
  requerido?: boolean
}

/** Misma base que `Input` en `field.tsx` y selects de filtros en `TicketsPage`. */
const focusVisibleRingControl =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring-focus focus-visible:ring-offset-2 focus-visible:ring-offset-surface focus-visible:border-border-strong'

const selectClasesDepartamento = cn(
  'w-full min-h-[2.5rem] rounded-control border border-border bg-surface px-3 py-2 text-body text-foreground shadow-sm',
  'transition-colors',
  focusVisibleRingControl,
  'disabled:cursor-not-allowed disabled:bg-surface-muted disabled:text-foreground-muted',
)

/**
 * Select de departamentos alimentado por `useDepartamentos` (Fase 3.3 — formularios y filtros).
 * Fase 3.4 — lista vacía, error de red y reintento.
 *
 * Sin `permitirVacio`, el placeholder `value=""` se mantiene tras cargar (deshabilitado) para que el valor
 * controlado no quede desincronizado con lo que muestra el navegador si solo hubiera opciones con UUID.
 */
export const SelectDepartamento = ({
  value,
  onChange,
  etiqueta,
  permitirVacio = false,
  textoOpcionVacia = 'Todos',
  name,
  ariaDescribedBy,
  deshabilitado = false,
  requerido = false,
}: SelectDepartamentoProps) => {
  const idBase = useId()
  const idSelect = `${idBase}-select-dept`
  const {
    departamentos,
    isLoading,
    error,
    esListaVacia,
    recargar,
  } = useDepartamentos()
  const selectInhabilitado =
    deshabilitado || isLoading || error != null || esListaVacia

  const handleChange = (e: ChangeEvent<HTMLSelectElement>) => {
    onChange(e.target.value)
  }

  const handleReintentar = () => {
    void recargar()
  }

  const describedByIds = [
    ariaDescribedBy ?? null,
    error != null ? `${idSelect}-error` : null,
    esListaVacia && error == null ? `${idSelect}-vacio` : null,
  ].filter(Boolean) as string[]

  return (
    <div className="flex flex-col gap-1">
      <Label htmlFor={idSelect}>
        {etiqueta}
        {requerido ? <span className="text-danger-text"> *</span> : null}
      </Label>
      <select
        id={idSelect}
        name={name}
        className={selectClasesDepartamento}
        value={value}
        onChange={handleChange}
        disabled={selectInhabilitado}
        required={requerido}
        aria-busy={isLoading}
        aria-invalid={error != null}
        aria-describedby={
          describedByIds.length > 0 ? describedByIds.join(' ') : undefined
        }
      >
        {permitirVacio ? (
          <option value="">{isLoading ? 'Cargando…' : textoOpcionVacia}</option>
        ) : (
          <option value="" disabled={!isLoading}>
            {isLoading ? 'Cargando departamentos…' : 'Seleccioná un departamento'}
          </option>
        )}
        {departamentos.map((d) => (
          <option key={d.id} value={d.id}>
            {d.nombre}
            {d.esImagen ? ' (Imagen)' : ''}
          </option>
        ))}
      </select>
      {error != null ? (
        <div className="mt-2 space-y-2" role="alert">
          <p id={`${idSelect}-error`} className="text-caption text-danger-text">
            {error}
          </p>
          <Button type="button" variant="secondary" size="sm" onClick={handleReintentar}>
            Reintentá
          </Button>
        </div>
      ) : null}
      {esListaVacia && error == null ? (
        <p
          id={`${idSelect}-vacio`}
          className="mt-2 rounded-control border border-warning-border bg-warning-bg px-2 py-1.5 text-caption text-warning-text"
        >
          No hay departamentos registrados. Cargá datos en el sistema o contactá al administrador.
        </p>
      ) : null}
    </div>
  )
}
