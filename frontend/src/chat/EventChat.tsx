import { useState } from 'react'
import { LockKeyhole } from 'lucide-react'
import type { Chat, Profile } from '../models'
import { useWorkspace } from '../useWorkspace'
import { Composer } from './Composer'
import { MessageLog } from './Conversation'

type Props = { token: string; reportId: number; profile: Profile; onSaved: (chat: Chat) => void }

export function EventChat({ token, ...embedded }: Props) {
  const [draft, setDraft] = useState('')
  const { team, t, busy, error, thread, onAttempt, control, send } = useWorkspace(token, embedded)
  return <section className="eventChat">
    <h3><LockKeyhole size={16}/> {t.privateEvent}</h3>
    <small>{t.eventSaved}</small>
    {thread && <MessageLog {...{ team, t, busy, thread, onAttempt, control }}>{null}</MessageLog>}
    {error && <p role="alert">{error}</p>}
    <Composer value={draft} onChange={setDraft} busy={busy} placeholder={t.eventQuestion}
      note={team.find(a => a.role === 'movement')?.name} sendLabel={t.send}
      onSend={async text => { if (await send(text, 'off')) setDraft('') }}/>
  </section>
}
