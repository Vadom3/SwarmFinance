import { memo, useCallback, useState, type ReactNode, type CSSProperties } from 'react'
import { createPortal } from 'react-dom'
import { Navigation } from '../src/Navigation'
import { AgentCard } from '../src/chat/Agents'
import { Composer } from '../src/chat/Composer'
import { Conversation } from '../src/chat/Conversation'
import { copy } from '../src/copy'
import { getTeam, type Thread } from '../src/models'
import { IconButton, SelectField } from '../src/ui/controls'
import { Brand } from '../src/ui/identity'
import styles from '../src/styles.css?inline'
import workspace from '../src/workspace.css?inline'
import recording from './product.css?inline'

const css = [styles, workspace, recording].join('\n').replaceAll(':root', ':host')
const t = copy.en
const noop = () => {}

type ChatFrame = {
  draft?: string
  focused?: boolean
  showAuto?: boolean
  thread?: Thread
  expand?: number
  scroll?: number
  emphasis?: 'plan' | 'parallel' | 'combining' | 'answer'
}

function ChatView({ draft = '', focused, showAuto, thread, expand = 0, scroll = 0, emphasis }: ChatFrame) {
  const team = getTeam(t, {})
  const attempt = thread?.messages.at(-1)?.attempt
  if (attempt?.status === 'queued') team[0].status = t.queued
  if (attempt?.status === 'running') {
    const result = attempt.result
    for (const agent of team) {
      if (agent.role === 'coordinator') agent.status = result?.stage === 'researching' ? t.coordinating : t.running
      if (agent.role === 'researcher' && !result?.reports?.researcher) agent.status = t.researching
      if (agent.role === 'market' && !result?.reports?.market) agent.status = t.analyzing
    }
  }
  const style = {
    '--typed': JSON.stringify(draft),
    '--log-space': expand * 240 + 'px',
    '--scroll': -scroll + 'px',
  } as CSSProperties
  return <div className="desk" lang="en" inert style={style} data-focused={focused}
    data-auto={showAuto} data-emphasis={emphasis}>
    <Navigation logo={<Brand />} t={t} avatar={0} active="chat" busy={false} onNavigate={noop} />
    <main>
      <Conversation t={t} team={team} thread={thread} busy={false} help={false} control={async () => false}
        onHistory={noop} onNew={noop} onHelp={noop} onExample={noop} onAttempt={noop}>
        <Composer value={draft} busy={false} onChange={noop} onSend={noop} placeholder={t.ask} sendLabel={t.send}
          leading={<>
            <IconButton className="mention" label={t.mention}>@</IconButton>
            <IconButton className="mention" label={t.pickToken}>$</IconButton>
          </>}
          note={<span className="search-mode">
            <SelectField label={t.searchMode} defaultValue="auto">
              <option value="auto">{t.auto}</option><option value="web">{t.web}</option>
              <option value="x">X</option><option value="off">{t.off}</option>
            </SelectField>
            <span>{t.note}</span>
          </span>} />
      </Conversation>
      <h2>{t.team}</h2>
      <div className="agents">{team.map(agent =>
        <AgentCard key={agent.role} t={t} agent={agent} busy={false} onAsk={noop} onEdit={noop} />)}
      </div>
    </main>
  </div>
}

export const ProductChat = memo(function ProductChat(props: ChatFrame) {
  return <ProductSurface><ChatView {...props} /></ProductSurface>
})

export function ProductSurface({ children }: { children: ReactNode }) {
  const [root, setRoot] = useState<ShadowRoot | null>(null)
  const attach = useCallback((node: HTMLDivElement | null) => {
    if (node) setRoot(node.shadowRoot ?? node.attachShadow({ mode: 'open' }))
  }, [])
  return <div data-product-chat="" ref={attach}>
    {root && createPortal(<><style>{css}</style>{children}</>, root)}
  </div>
}
