import type { ReactNode, Ref } from 'react'
import { ArrowUp } from 'lucide-react'
import { IconButton } from '../ui/controls'

type Props = {
  inputRef?: Ref<HTMLTextAreaElement>
  value: string
  onChange: (value: string) => void
  onSend: (text: string) => void
  placeholder: string
  sendLabel: string
  busy: boolean
  leading?: ReactNode
  note?: ReactNode
  limit?: number
}

export function Composer({ inputRef, value, onChange, onSend, placeholder, sendLabel, busy, leading, note, limit = 4000 }: Props) {
  const disabled = busy || !value.trim() || value.length > limit
  return <>
    <form className="composer" onSubmit={event => {
      event.preventDefault()
      if (!disabled) onSend(value.trim())
    }}>
      {leading}
      <textarea ref={inputRef} rows={1} maxLength={limit} value={value} readOnly={busy}
        onChange={e => onChange(e.target.value)} placeholder={placeholder} aria-label={placeholder}
        onKeyDown={e => {
          if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
            e.preventDefault()
            e.currentTarget.form?.requestSubmit()
          }
        }} />
      <IconButton type="submit" label={sendLabel} disabled={disabled}><ArrowUp /></IconButton>
    </form>
    <small>{value.length >= limit * .975 && <span role="status" className="text-amber-300">{value.length} / {limit} · </span>}{note}</small>
  </>
}
