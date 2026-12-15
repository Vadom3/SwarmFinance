import { useId, type ComponentProps, type ReactNode } from 'react'

type ButtonProps = ComponentProps<'button'> & { variant?: 'primary' | 'action' | 'plain' }

export function Button({ type = 'button', variant = 'plain', className = '', ...props }: ButtonProps) {
  return <button type={type} className={['ui-button', variant, className].join(' ')} {...props} />
}

export function IconButton({ label, ...props }: ButtonProps & { label: string }) {
  return <Button aria-label={label} title={label} {...props} />
}

type FieldProps = ComponentProps<'input'> & { label: string; leading?: ReactNode; trailing?: ReactNode; hideLabel?: boolean }

export function Field({ label, leading, trailing, id, hideLabel, ...props }: FieldProps) {
  const generated = useId()
  const inputId = id ?? generated
  const input = <input id={inputId} {...props} />
  return <>
    <label className={hideLabel ? 'sr-only' : undefined} htmlFor={inputId}>{label}</label>
    {leading || trailing ? <div className="field">{leading}{input}{trailing}</div> : input}
  </>
}

export function SelectField({ label, ...props }: ComponentProps<'select'> & { label: string }) {
  return <label>{label}<select {...props} /></label>
}

type ChoicesProps<T> = {
  className: string
  options: readonly T[]
  selected: T
  label: (option: T) => string
  render?: (option: T) => ReactNode
  onSelect: (option: T) => void
  disabled?: boolean
}

export function Choices<T>({ className, options, selected, label, render, disabled, onSelect }: ChoicesProps<T>) {
  return <div className={className}>
    {options.map(option => <Button key={label(option)} aria-label={label(option)}
      disabled={disabled} aria-pressed={selected === option} onClick={() => onSelect(option)}>
      {render ? render(option) : label(option)}
    </Button>)}
  </div>
}
