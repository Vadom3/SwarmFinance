import { useRef, useState, type ReactNode } from 'react'
import type { Agent, SearchMode, Tab } from './models'
import { useWorkspace } from './useWorkspace'
import { IconButton, SelectField } from './ui/controls'
import { Alert, LoadingScreen } from './ui/Feedback'
import { Navigation } from './Navigation'
import { ProfileScreen } from './ProfileScreen'
import { useSolanaWallet } from './useSolanaWallet'
import { Charts } from './Charts'
import { Conversation } from './chat/Conversation'
import { Composer } from './chat/Composer'
import { EventChat } from './chat/EventChat'
import { AgentCard, AgentEditor, AgentPicker } from './chat/Agents'
import { HistoryDialog } from './chat/History'
import { TokenPicker } from './chat/TokenPicker'
import './workspace.css'

type Props = { username: string; token: string; logo: ReactNode; logout: () => void }
type Overlay = 'history' | 'picker' | 'tokens' | { editing: Agent }

export function Workspace({ username, token, logo, logout }: Props) {
  const workspace = useWorkspace(token)
  const { profile, thread, chats, t, busy, error, team, update } = workspace
  const wallet = useSolanaWallet(username, profile?.wallet_address, wallet_address => update({ wallet_address }))
  const [tab, setTab] = useState<Tab>('chat')
  const [overlay, setOverlay] = useState<Overlay>()
  const [help, setHelp] = useState(false)
  const [draft, setDraft] = useState('')
  const [mode, setMode] = useState<SearchMode>('auto')
  const composer = useRef<HTMLTextAreaElement>(null)
  const dismiss = () => setOverlay(undefined)

  if (!profile) return <LoadingScreen error={error} retry={() => location.reload()} retryLabel={t.reload} />

  function clearDraft() {
    setDraft('')
    setHelp(false)
    dismiss()
  }

  function compose(value: string) {
    if (thread?.report_id) workspace.reset()
    dismiss()
    setTab('chat')
    setDraft(value)
    requestAnimationFrame(() => composer.current?.focus())
  }

  function mention(agent: Agent) {
    const previous = team.find(item => draft.startsWith('@' + item.name + ' '))
    const body = previous ? draft.slice(previous.name.length + 2) : draft.replace(/^@$/, '')
    compose('@' + agent.name + ' ' + body)
  }

  return <div className="desk">
    <Navigation logo={logo} t={t} avatar={profile.avatar} busy={busy} active={tab}
      onNavigate={key => { setTab(key); workspace.clearError() }} />
    <main>
      <Alert message={error} />
      {tab === 'chat' && <>
        <Conversation t={t} busy={busy} thread={thread} team={team} help={help} onAttempt={workspace.onAttempt} control={workspace.control}
          onHistory={() => setOverlay('history')} onNew={() => { workspace.reset(); clearDraft() }}
          onHelp={() => setHelp(true)} onExample={example => compose([draft, example].filter(Boolean).join(' '))}>
          <Composer inputRef={composer} value={draft} busy={busy} onChange={setDraft}
            placeholder={workspace.waiting ? t.clarify : t.ask} limit={workspace.waiting ? 500 : 4000} sendLabel={t.send}
            note={thread?.report_id ? <span>{t.privateEvent} · #{thread.report_id} · {t.eventSaved}</span> :
              workspace.waiting ? <span>{t.waiting_input} · {workspace.waiting.text.slice(0, 60)}</span> : <span className="search-mode">
              <SelectField label={t.searchMode} value={mode} disabled={busy}
                onChange={event => setMode(event.target.value as SearchMode)}>
                <option value="auto">{t.auto}</option><option value="web">{t.web}</option>
                <option value="x">X</option><option value="off">{t.off}</option>
              </SelectField>
              <span>{t.note}</span>
            </span>}
            onSend={async text => { if (await workspace.send(text, thread?.report_id ? 'off' : mode)) setDraft('') }}
            leading={!thread?.report_id && <>{!workspace.waiting && <IconButton className="mention" disabled={busy} label={t.mention}
              onClick={() => setOverlay('picker')}>@</IconButton>}
              <IconButton className="mention" disabled={busy} label={t.pickToken}
                onClick={() => setOverlay('tokens')}>$</IconButton></>} />
        </Conversation>
        <h2>{t.team}</h2>
        <div className="agents">{team.map(agent =>
          <AgentCard key={agent.role} agent={agent} t={t} busy={busy}
          onEdit={() => setOverlay({ editing: agent })} onAsk={() => mention(agent)} />)}</div>
      </>}
      {tab === 'charts' && <Charts t={t} token={token} analyst={profile.names.movement ?? t.movement}
        conversation={id => <EventChat key={id} reportId={id} profile={profile} token={token} onSaved={workspace.remember}/>}
        onDraft={question => compose([draft, question].filter(Boolean).join('\n'))} />}
      {tab === 'profile' && <ProfileScreen wallet={wallet} t={t} busy={busy} username={username} logout={logout} profile={profile}
        update={update} chatCount={chats.length} changePassword={workspace.changePassword} />}
    </main>
    {overlay === 'picker' && <AgentPicker t={t} team={team} onPick={mention} onDismiss={dismiss} />}
    {overlay === 'tokens' && <TokenPicker t={t} onDismiss={dismiss}
      onPick={value => compose([draft.trimEnd(), value].filter(Boolean).join(' ') + ' ')} />}
    {overlay === 'history' && <HistoryDialog chats={chats} t={t} language={profile.language} busy={busy}
      onDismiss={dismiss} onOpen={async id => { if (await workspace.open(id)) clearDraft(); else dismiss() }}
      onPin={async chat => { if (!await workspace.pin(chat)) dismiss() }}
      onDelete={async id => {
        if (!await workspace.remove(id)) dismiss()
        else if (thread?.id === id) clearDraft()
      }} />}
    {typeof overlay === 'object' && <AgentEditor t={t} busy={busy} agent={overlay.editing}
      onDismiss={dismiss} onSave={async value => {
        const names = { ...profile.names }
        if (value) names[overlay.editing.role] = value
        else delete names[overlay.editing.role]
        await update({ names })
        dismiss()
      }} />}
  </div>
}
