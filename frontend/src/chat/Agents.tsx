import { Pencil } from 'lucide-react'
import type { Agent, Labels } from '../models'
import { Button, Field, IconButton } from '../ui/controls'
import { Robot } from '../ui/identity'
import { Modal } from '../ui/Modal'

type Props = { t: Labels; agent: Agent; busy: boolean }
type DialogProps = { t: Labels; onDismiss: () => void }

export function AgentCard({ t, agent, busy, onEdit, onAsk }: Props & { onEdit: () => void; onAsk: () => void }) {
  return <article>
    <div className="row"><span className="status">{agent.status}</span>
      <IconButton disabled={busy} label={t.edit + ' · ' + agent.name} onClick={onEdit}><Pencil size={16} /></IconButton>
    </div>
    <Robot index={agent.index} /><h3>{agent.name}</h3>
    <strong>{agent.specialty}</strong><p>{agent.description}</p>
    <Button className="direct" disabled={busy} onClick={onAsk}>@ {t.mention}</Button>
  </article>
}

export function AgentPicker({ team, t, onPick, onDismiss }: DialogProps & { team: Agent[]; onPick: (agent: Agent) => void }) {
  return <Modal title={t.mention} closeLabel={t.close} onDismiss={onDismiss} sheet className="picker">
    {team.map(agent => <Button key={agent.role} onClick={() => onPick(agent)}>
      <Robot index={agent.index} /><span>{agent.name}<small>{agent.specialty}</small></span>
    </Button>)}
  </Modal>
}

export function AgentEditor({ agent, t, busy, onSave, onDismiss }: Props & DialogProps & { onSave: (name?: string) => void }) {
  return <Modal title={t.edit} heading={<h3>{t[agent.role]}</h3>} closeLabel={t.close} onDismiss={onDismiss}>
    <form onSubmit={event => {
      event.preventDefault()
      const value = String(new FormData(event.currentTarget).get('name')).trim()
      if (value) onSave(value)
    }}>
      <Field label={t.edit} name="name" defaultValue={agent.name} required maxLength={30} />
      <div className="row">
        <Button type="submit" disabled={busy} variant="action">{t.save}</Button>
        <Button disabled={busy} onClick={() => onSave()}>{t.reset}</Button>
      </div>
    </form>
  </Modal>
}
