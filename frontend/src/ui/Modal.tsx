import { useLayoutEffect, useRef, type ReactNode } from 'react'
import { X } from 'lucide-react'
import { Button, IconButton } from './controls'

type Props = {
  title: string
  heading?: ReactNode
  closeLabel: string
  onDismiss: () => void
  children: ReactNode
  className?: string
  sheet?: boolean
}

type ConfirmProps = Pick<Props, 'title' | 'closeLabel' | 'onDismiss'> & {
  detail: string
  action: string
  onConfirm: () => void
}

export function ConfirmDialog({ detail, action, onConfirm, ...props }: ConfirmProps) {
  return <Modal {...props}>
    <p>{detail}</p>
    <Button className="danger" onClick={onConfirm}>{action}</Button>
  </Modal>
}

export function Modal({ title, heading, closeLabel, onDismiss, children, className = '', sheet }: Props) {
  const ref = useRef<HTMLDialogElement>(null)
  useLayoutEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    return () => dialog.close()
  }, [])

  return <dialog ref={ref} aria-label={title} className={sheet ? 'sheet ' + className : className}
    onCancel={event => {
      // React propagates cancel to parent dialogs. Dismiss only the topmost one.
      event.stopPropagation()
      event.preventDefault()
      onDismiss()
    }}>
    <div className="row">
      {heading ?? <h3>{title}</h3>}
      <IconButton label={closeLabel} onClick={onDismiss}><X /></IconButton>
    </div>
    {children}
  </dialog>
}
