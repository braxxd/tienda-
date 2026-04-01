import {
  forwardRef,
  type InputHTMLAttributes,
  type LabelHTMLAttributes,
  useId,
} from 'react'
import { cn } from './cn'

export interface LabelProps extends LabelHTMLAttributes<HTMLLabelElement> {}

export const Label = ({ className, ...rest }: LabelProps) => (
  <label
    className={cn('text-body font-medium text-foreground', className)}
    {...rest}
  />
)

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  invalid?: boolean
}

/** Mismo anillo que `Button` / `TextLink` (`focus-visible` para no competir con clic). */
const inputFocus =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring-focus focus-visible:ring-offset-2 focus-visible:ring-offset-surface focus-visible:border-border-strong'

export const Input = forwardRef<HTMLInputElement, InputProps>(
  (
    {
      className,
      invalid,
      disabled,
      'aria-invalid': ariaInvalid,
      ...rest
    },
    ref,
  ) => {
    const isInvalid = invalid === true || ariaInvalid === true
    return (
      <input
        ref={ref}
        disabled={disabled}
        aria-invalid={isInvalid ? true : ariaInvalid}
        className={cn(
          'w-full min-h-[2.5rem] rounded-control border bg-surface px-3 py-2 text-body text-foreground shadow-sm',
          'placeholder:text-foreground-subtle',
          'transition-colors',
          inputFocus,
          'disabled:cursor-not-allowed disabled:bg-surface-muted disabled:text-foreground-muted',
          isInvalid
            ? 'border-danger-border bg-danger-bg/50 focus-visible:ring-danger/40'
            : 'border-border',
          className,
        )}
        {...rest}
      />
    )
  },
)

Input.displayName = 'Input'

export interface FieldProps extends Omit<InputProps, 'id'> {
  id?: string
  label: string
  error?: string
  /** Contenedor (label + input + error). */
  className?: string
}

export const Field = ({
  label,
  error,
  id: idProp,
  className,
  ...inputProps
}: FieldProps) => {
  const generatedId = useId()
  const id = idProp ?? generatedId
  const errorId = error !== undefined && error !== '' ? `${id}-error` : undefined
  const { 'aria-describedby': ariaDescribedBy, ...restInput } = inputProps
  const describedBy =
    [ariaDescribedBy, errorId].filter(Boolean).join(' ') || undefined
  return (
    <div className={cn('flex flex-col gap-1', className)}>
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        invalid={!!error}
        aria-describedby={describedBy}
        {...restInput}
      />
      {error ? (
        <p id={errorId} role="alert" className="text-caption text-danger-text">
          {error}
        </p>
      ) : null}
    </div>
  )
}
