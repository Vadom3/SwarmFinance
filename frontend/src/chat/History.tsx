import { useState } from 'react'
import { Pin, PinOff, Trash2 } from 'lucide-react'
import type { Chat, Labels } from '../models'
import { Button, Field, IconButton } from '../ui/controls'
import { ConfirmDialog, Modal } from '../ui/Modal'

type Props = {
  t: Labels
  language: string
  chats: Chat[]
  busy: boolean
  onOpen: (id: number) => void
  onPin: (chat: Chat) => void
  onDelete: (id: number) => void
  onDismiss: () => void
}

export function HistoryDialog({ t, language, chats, busy, onOpen, onPin, onDelete, onDismiss }: Props) {
  const [search, setSearch] = useState('')
  const [pending, setPending] = useState<Chat>()
  const groups = new Map<string, Chat[]>()
  const date = new Intl.DateTimeFormat(language, { dateStyle: 'medium' })
  for (const chat of chats) {
    if (!chat.title.toLowerCase().includes(search.trim().toLowerCase())) continue
    const heading = chat.pinned ? t.pinned : date.format(new Date(chat.updated))
    if (!groups.has(heading)) groups.set(heading, [])
    groups.get(heading)!.push(chat)
  }

  return <Modal title={t.history} closeLabel={t.close} onDismiss={onDismiss}>
    <Field type="search" hideLabel label={t.search} placeholder={t.search} value={search} onChange={e => setSearch(e.target.value)} />
    {!groups.size && <p>{t.empty}</p>}
    {[...groups].sort(([a],[b]) => Number(b === t.pinned) - Number(a === t.pinned)).map(([heading, items]) =>
      <section key={heading}><h2>{heading}</h2>
        {items.map(chat => <div key={chat.id} className="row">
          <Button className="title" disabled={busy} onClick={() => onOpen(chat.id)}>{chat.title}</Button>
          <IconButton disabled={busy} label={chat.pinned ? t.unpin : t.pin} onClick={() => onPin(chat)}>
            {chat.pinned ? <PinOff size={18} /> : <Pin size={18} />}
          </IconButton>
          <IconButton disabled={busy} label={t.remove} onClick={() => setPending(chat)}><Trash2 size={18} /></IconButton>
        </div>)}
      </section>)}
    {pending && <ConfirmDialog title={t.confirm} detail={pending.title} closeLabel={t.close} action={t.remove}
      onDismiss={() => setPending(undefined)} onConfirm={() => {
        setPending(undefined)
        onDelete(pending.id)
      }} />}
  </Modal>
}
