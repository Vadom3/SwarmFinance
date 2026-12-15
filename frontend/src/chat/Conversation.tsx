import { Fragment, useLayoutEffect, useRef, type ReactNode } from 'react'
import { History, Plus, Sparkles } from 'lucide-react'
import type { Agent, Attempt, Control, Labels, Thread } from '../models'
import { Button } from '../ui/controls'
import { ResearchStatus } from './ResearchStatus'

type Props = {
  team: Agent[]
  control: Control
  onAttempt: (attempt: Attempt) => void
  t: Labels
  busy: boolean
  thread?: Thread
  help: boolean
  onHistory: () => void
  onNew: () => void
  onHelp: () => void
  onExample: (example: string) => void
  children: ReactNode
}

export function Message({ author, children, mine }: { author: string; children: ReactNode; mine?: boolean }) {
  return <article className={mine ? 'mine' : undefined}><strong>{author}</strong>{children}</article>
}

export function MessageLog({ team, t, busy, thread, onAttempt, control, children }: Pick<Props,
  'team' | 't' | 'busy' | 'thread' | 'onAttempt' | 'control' | 'children'>) {
  const log = useRef<HTMLDivElement>(null)
  const follow = useRef(true)
  useLayoutEffect(() => {
    follow.current = true
  }, [thread?.id, thread?.messages.length])
  useLayoutEffect(() => {
    const node = log.current
    if (node && follow.current) {
      const last = node.lastElementChild as HTMLElement | null
      node.scrollTop = thread && last ? last.offsetTop - node.offsetTop : 0
    }
  }, [thread])
  const names = new Map(team.map(agent => [agent.role, agent.name]))

  return <div className="messages" ref={log} role="log" onScroll={event => {
    const node = event.currentTarget
    follow.current = node.scrollHeight - node.clientHeight - node.scrollTop < 48
  }}>
    {children}
    {thread?.messages.map(m => <Fragment key={m.id}>
      <Message mine author={'→ ' + (names.get(m.target) ?? t[m.target])}><p>{m.text}</p></Message>
      {m.attempt && <ResearchStatus key={m.attempt.id} attempt={m.attempt} t={t} names={names} onUpdate={onAttempt}
        author={names.get(m.target) ?? t[m.target]} busy={busy} control={control} />}
    </Fragment>)}
  </div>
}

export function Conversation({ team, t, busy, thread, help, onHistory, onNew, onHelp, onExample, onAttempt, control, children }: Props) {
  return <section className="conversation">
    <div className="toolbar">
      <Button disabled={busy} aria-label={t.history} title={t.history} onClick={onHistory}><History size={18} />{t.shortHistory}</Button>
      <h1>{thread?.title ?? t.chat}</h1>
      <Button disabled={busy} title={t.fresh} onClick={onNew}><Plus size={18} />{t.fresh}</Button>
    </div>
    <MessageLog {...{ team, t, busy, thread, onAttempt, control }}>
      {!thread && !help && <Button className="capabilities" onClick={onHelp}><Sparkles />{t.help}</Button>}
      {help && <Message author={team.find(a => a.role === 'coordinator')?.name ?? t.coordinator}>
        <p>{t.intro}</p>
        <div className="examples">{[t.why, t.compare].map(example =>
          <Button key={example} disabled={busy} onClick={() => onExample(example)}>{example}</Button>)}</div>
      </Message>}
    </MessageLog>
    {children}
  </section>
}
