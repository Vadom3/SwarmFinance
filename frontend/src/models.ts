import type { copy } from './copy'

export type Labels = typeof copy.en
export type Tab = 'chat' | 'charts' | 'profile'
export const agents = [
  ['coordinator', 'plan', 'd1'], ['researcher', 'news', 'd2'],
  ['market', 'metrics', 'd3'], ['movement', 'signals', 'd4'],
] as const
export type Role = typeof agents[number][0]
export type Profile = { language: keyof typeof copy; avatar: number; names: Partial<Record<Role, string>>; wallet_address: string }
export type Chat = { id: number; title: string; pinned: boolean; updated: string; report_id?: number | null }
export type SearchMode = 'auto' | 'web' | 'x' | 'off'
export type Source = { url: string; title: string; published_at?: string }
export type Citation = { at: number; source: number }
export type MarketMetrics = {
  minutes: number
  samples?: number
  realized_volatility_pct?: number | null
  max_drawdown_pct?: number
  pool?: {
    address: string; url: string; dex: string; base: string; quote: string
    base_mint: string; quote_mint: string; retrieved_at: string; minutes: number
    liquidity_usd: number; volume_usd: number | null; buys: number | null; sells: number | null
  } | null
}
export type Criterion = 'volume_24h' | 'market_cap' | 'liquidity' | 'volatility' | 'change_pct'
export type Comparison = {
  minutes: number
  criteria: Criterion[]
  lower: Criterion[]
  category?: 'solana-ecosystem' | 'solana-meme-coins'
  screened?: number
  eligible?: number
  leader: string | null
  reason: 'ranked' | 'missing' | 'timing' | 'tie'
  rows: (Record<Criterion, number | null> & {
    symbol: string; coin_id: string; name: string; source: string; rank: number | null
    start_ms: number | null; end_ms: number | null; last: number | null; max_drawdown_pct: number | null
    pool_url: string | null; pool_time: string | null
  })[]
}
export type AgentReply = {
  comparison?: Comparison
  answer?: string
  model?: string
  error_code?: string
  search_provider?: 'x_api' | 'x_web' | 'web' | 'off'
  sources?: Source[]
  citations?: Citation[]
  snapshot?: { as_of: string; usd: number } | null
  charts?: (MarketMetrics & {
    symbol: string; source: string; end_ms: number
    open: number; last: number; change_pct: number
    marked_step?: { change_pct: number; outcome: 'continued' | 'partial' | 'reversed' | 'pending' | 'unchanged' } | null
  })[]
}
export type Attempt = {
  id: number
  search_mode: Exclude<SearchMode, 'auto'>
  status: 'queued' | 'running' | 'prepared' | 'answered' | 'failed' | 'stopped' | 'waiting_input'
  exchanges?: { prompt: string; reply: string }[]
  options?: { name: string; symbol: string; coin_id: string; mint: string }[]
  error_code: string
  result: AgentReply & {
    agents: Role[]
    synthesis: boolean
    stage?: 'researching' | 'synthesizing' | 'complete'
    reports?: Partial<Record<'market' | 'researcher', AgentReply>>
  } | null
}
export type Question = { id: number; target: Role; text: string; attempt: Attempt | null }
export type Control = (id: number, action: 'stop' | 'retry' | 'clarify', text?: string) => Promise<boolean>
export type Thread = Chat & { messages: Question[] }

export type Agent = { role: Role; index: number; name: string; specialty: string; description: string; status: string }
export function getTeam(t: Labels, names: Profile['names']): Agent[] {
  return agents.map(([role, specialty, description], index) => ({
    role, index, name: names[role] ?? t[role], specialty: t[specialty], description: t[description], status: t.idle,
  }))
}
