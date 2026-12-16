import { Fragment, useState, type ReactNode } from 'react'
import { Check, Copy, RotateCcw, Square } from 'lucide-react'
import type { AgentReply, Attempt, Control, Labels, Role } from '../models'
import { useAttempt } from '../useAttempt'
import { Button } from '../ui/controls'
import { CitedText } from '../ui/CitedText'
import { MarketEvidence } from '../MarketEvidence'
import { ComparisonTable } from './ComparisonTable'

type Props = {
  attempt: Attempt
  author: string
  t: Labels
  names: Map<Role, string>
  busy: boolean
  control: Control
  onUpdate: (attempt: Attempt) => void
}

function CopyReply({ text, t }: { text: string; t: Labels }) {
  const [state, setState] = useState<'idle' | 'copied' | 'error'>('idle')
  async function copy() {
    try {
      await navigator.clipboard.writeText(text)
      setState('copied')
      window.setTimeout(() => setState('idle'), 2000)
    } catch { setState('error') }
  }
  return <>
    <Button onClick={copy} aria-live="polite">{state === 'copied'
      ? <><Check size={16}/>{t.copied}</> : <><Copy size={16}/>{t.copyReply}</>}</Button>
    {state === 'error' && <small role="alert">{t.copyFailed}</small>}
  </>
}

function Answer({ author, result, t, children }: { author: string; result: AgentReply; t: Labels; children?: ReactNode }) {
  if (!result.answer) return null
  const locale = document.documentElement.lang
  const price = (value: number) => value.toLocaleString(locale, { maximumSignificantDigits: 7 })
  const change = (value: number) => (value / 100).toLocaleString(locale, {
    style: 'percent', signDisplay: 'exceptZero', maximumFractionDigits: 3,
  })
  return <article className="agent-answer">
    <strong>{author}</strong>
    <CitedText text={result.answer} sources={result.sources} citations={result.citations}
      heading={result.search_provider === 'x_api' ? t.directX : result.search_provider === 'x_web' ? t.indexedX : t.sources} />
    {result.snapshot && <a href="https://www.coingecko.com/en/coins/solana" target="_blank" rel="noreferrer">
      CoinGecko · SOL ${result.snapshot.usd} · {new Date(result.snapshot.as_of).toLocaleString(document.documentElement.lang)}
    </a>}
    {result.comparison && <ComparisonTable data={result.comparison} t={t} />}
    {!result.comparison && result.charts?.map(chart => <div key={chart.source}>
      <a href={chart.source} target="_blank" rel="noreferrer">
        CoinGecko · {chart.symbol} · {t.ranges.split(',')[[15, 60, 1440].indexOf(chart.minutes)]}
        {' · $'}{price(chart.open)} → ${price(chart.last)} ({change(chart.change_pct)})
        {' · '}{new Date(chart.end_ms).toLocaleString(locale)}
      </a>
      {chart.marked_step && <div>{t.markedMove} · {change(chart.marked_step.change_pct)} · {t[chart.marked_step.outcome]}</div>}
      {chart.marked_step === null && <div>{t.unverifiedMove}</div>}
      {chart.pool !== undefined && <MarketEvidence data={chart} t={t} compact />}
    </div>)}
    <div className="replyActions"><CopyReply text={result.answer} t={t}/>{children}</div>
  </article>
}

function failure(code: string | undefined, mode: Attempt['search_mode'], t: Labels) {
  if (code === 'budget') return t.budgetLimit
  if (code === 'no_candidates') return t.noCandidates
  const xError = (['x_query', 'x_auth', 'x_credits', 'x_rate', 'x_empty', 'x_failed'] as const)
    .find(key => key === code)
  return xError ? t[xError] : code === 'no_sources' ? (mode === 'x' ? t.noPosts : t.noSources)
    : code === 'search_failed' ? t.searchFailed
    : code === 'auth' ? t.authIssue : code === 'quota' ? t.quotaIssue
    : code === 'model' ? t.modelIssue : t.failed
}

export function ResearchStatus({ attempt, author, t, names, busy, control, onUpdate }: Props) {
  const { paused, refresh } = useAttempt(attempt, onUpdate)
  const { result, status, search_mode: mode } = attempt
  const reports = result?.reports
  const searching = mode === 'x' ? t.searchingX : mode === 'web' ? t.searching : t.running
  const running = result?.stage === 'synthesizing' ? t.synthesizing : reports ? t.coordinating : searching
  const active = status === 'queued' || status === 'running' || status === 'waiting_input'
  const action = active
    ? <Button disabled={busy} className="stopRun" onClick={() => control(attempt.id, 'stop')}>
        <Square size={14}/>{t.stopRun}</Button>
    : <Button disabled={busy} title={t.retryCost} onClick={() => control(attempt.id, 'retry')}>
        <RotateCcw size={16}/>{t.retryRun}</Button>
  return <>
    {attempt.exchanges?.map((pair, i) => <Fragment key={i}>
      <article><strong>{author}</strong><p>{pair.prompt}</p></article>
      <article className="mine"><strong>{t.you}</strong><p>{pair.reply}</p></article>
    </Fragment>)}
    {reports && <article className="research-status">
      <strong>{author}</strong><p>{t.teamPlan}</p>
    </article>}
    {reports && (Object.keys(reports) as (keyof typeof reports)[]).map(role => {
      const report = reports[role]
      const name = names.get(role) ?? t[role]
      if (!report) return null
      return report.error_code
        ? <article key={role} className="research-status"><strong>{name}</strong><p>{failure(report.error_code, mode, t)}</p></article>
        : <Answer key={role} author={name} result={report} t={t} />
    })}
    {status === 'answered' && result?.answer ? <Answer author={author} result={result} t={t}>{action}</Answer> :
      <article className="research-status" role="status">
        <strong>{author}</strong>
        {status === 'waiting_input' ? <>
          <p>{result?.answer}</p>
          <div className="examples">{attempt.options?.map(option =>
            <Button key={option.coin_id} disabled={busy} onClick={() =>
              control(attempt.id, 'clarify', '$' + option.symbol + '[' + option.coin_id + ']')}>
              {option.name} · {option.coin_id}
            </Button>)}</div>
        </> : paused && active ? <Button onClick={refresh}>{t.refreshPlan}</Button> :
          <p>{status === 'failed' || status === 'answered' ? failure(attempt.error_code, mode, t) :
            status === 'running' ? running : t[status]}</p>}
        <div className="replyActions">{action}</div>
      </article>}
  </>
}
