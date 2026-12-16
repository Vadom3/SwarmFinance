import type { ReactNode } from 'react'
import { ChartSpline, MessageSquare, UserRound } from 'lucide-react'
import type { Labels, Tab } from './models'
import { Robot } from './ui/identity'
import { Button } from './ui/controls'
import { DemoLink } from './ui/DemoLink'

type Props = {
  logo: ReactNode
  active: Tab
  t: Labels
  avatar: number
  busy: boolean
  onNavigate: (tab: Tab) => void
}

export function Navigation({ logo, active, t, avatar, busy, onNavigate }: Props) {
  return <header><div>{logo}
    <nav>{([['chat', MessageSquare], ['charts', ChartSpline], ['profile', UserRound]] as const).map(([key, Icon]) =>
      <Button key={key} aria-current={active === key ? 'page' : undefined} disabled={busy} onClick={() => onNavigate(key)}>
        {key === 'profile' && avatar ? <Robot index={avatar - 1} /> : <Icon size={18} />}{t[key]}
      </Button>)}</nav>
    <DemoLink label={t.watchDemo} />
  </div></header>
}
