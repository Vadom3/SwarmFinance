import { Fragment, useState, type ReactNode } from 'react'
import { ChartLine, ChevronRight, ExternalLink, Globe, Maximize, Minimize2, Expand } from 'lucide-react'
import type { Labels } from './models'
import type { ChartData, SavedReport } from './useChart'
import { Button, Choices } from './ui/controls'
import { Modal } from './ui/Modal'
import { ProgressRing } from './ui/ProgressRing'

type Props = { t: Labels; report: SavedReport }
const date = (ms: number) => new Date(ms).toLocaleString(document.documentElement.lang)
const percent = (n: number) => (n / 100).toLocaleString(document.documentElement.lang,
  { style: 'percent', signDisplay: 'exceptZero', maximumFractionDigits: 3 })

export function SourceMark({ report }: Pick<Props, 'report'>) {
  const links = report.findings?.flatMap(f => f.sources) ?? []
  return <>
    {!links.length ? <ChartLine size={20} /> : links[0].kind === 'x'
      ? <strong aria-hidden="true">𝕏</strong> : <Globe size={20} />}
    {links.length > 1 && <span className="sourceCount">{links.length}</span>}
  </>
}

export function ReportProgress({ status, errorCode, monitoring, t }: {
  errorCode?: SavedReport['error_code']
  status?: SavedReport['status']; monitoring: ChartData['monitoring']; t: Labels
}) {
  const feed = monitoring?.state !== 'off' ? monitoring : undefined
  const feedLabel = !monitoring ? t.feedUnknown : !feed ? t.feedOff : feed.state === 'waiting'
    ? t.feedWaiting : feed.state === 'collecting' ? t.feedCollecting : t.feedWatching
  const period = t.ranges.split(',')[0]
  const detail = feed ? feedLabel + ' · ' + period + ' · ±' + feed.threshold_pct + '%' : feedLabel
  const coverage = feed ? Math.floor(100 * feed.covered_seconds / feed.window_seconds) : 0
  const [value, label] = status === 'partial' ? [0, t.partialReport] :
    status === 'answered' ? [100, t.readyReport] : status === 'failed' ? [0, errorCode === 'budget' ? t.budgetLimit : t.analysisError] :
    status === 'running' ? [55, t.analyzing] : status === 'queued' ? [10, t.waiting] : [coverage, feedLabel]
  const center = status ? undefined : !feed ? '—' :
    feed.state === 'watching' ? period : undefined
  return <div className={'reportProgress ' + (status ?? feed?.state ?? 'idle')}>
    {status === 'failed' || status === 'partial' ? <strong className="failedRing" aria-hidden="true">{status === 'partial' ? '?' : '!'}</strong> :
      <ProgressRing value={value} label={label} center={center} />}
    <div><strong>{label}</strong>
      {status ? <small>{detail}</small> : feed && <small>{period} · ±{feed.threshold_pct}%</small>}
    </div>
  </div>
}

export function ReportList({ reports, t, open }: {
  reports: SavedReport[]; t: Labels; open: (report: SavedReport) => void
}) {
  if (!reports.length) return null
  const sorted = [...reports].sort((a, b) => b.observed_ms - a.observed_ms)
  const day = (r: SavedReport) => new Date(r.observed_ms).toLocaleDateString(document.documentElement.lang,
    { year: 'numeric', month: 'long', day: 'numeric' })
  return <section className="reportList">
    <h3>{t.chartHistory}</h3>
    {sorted.map((r, i) => <Fragment key={r.id}>
      {(!i || day(sorted[i - 1]) !== day(r)) && <h4>{day(r)}</h4>}
      <Button disabled={!r.evidence || !['answered', 'partial'].includes(r.status)} onClick={() => open(r)}>
      <span className="reportIcon"><SourceMark report={r}/></span>
      <span>{r.event_id ? t.detected : t.ranges.split(',')[[15, 60, 1440].indexOf(r.minutes)]}
        <small>{date(r.observed_ms)}</small>{r.status === 'partial' && <small>{t.partialReport}</small>}</span>
      {r.evidence ? <b>{percent(r.evidence.change_pct)}</b> :
        <small>{r.error_code === 'budget' ? t.budgetLimit : r.status === 'failed' ? t.analysisError :
          r.status === 'running' ? t.analyzing : t.waiting}</small>}
      {r.evidence && <ChevronRight size={16}/>}
    </Button></Fragment>)}
  </section>
}

export function Catalysts({ report, t }: Props) {
  const data = report.evidence
  if (!data || (!report.searched && !report.event_id)) return null
  const step = data.move
  const change = step?.change_pct ?? data.change_pct
  const peers = report.peers ?? []
  const aligned = peers.every(p => p.change_pct * change > 0)
  const analysis = report.analysis ?? []
  return <section className="catalysts">
    {analysis.length > 0 && <div className="marketReading">
      <h3>{t.interpretation}</h3>
      {analysis.map(line => <p key={line}>{line}</p>)}
    </div>}
    {data.analyst_note && <article><strong>{t.modelReading}</strong><p>{data.analyst_note}</p></article>}
    {!!report.findings?.length && <h3>{t.catalysts}</h3>}
    {report.status === 'partial' ? <p className="caution">{t.unverifiedNews}</p> :
      !report.findings?.length ? <p>{t.noCatalyst}</p> : <p className="caution">{t.uncertain}</p>}
    {report.findings?.map(f => <article key={f.sources[0].url}>
      <small>{Date.parse(f.published_at) < (step?.from_ms ?? data.start_ms) ? t.beforeMove : t.duringMove} · {date(Date.parse(f.published_at))}</small>
      <p>{f.text}</p>
      {f.sources.map(s => <a key={s.url} href={s.url} target="_blank" rel="noreferrer">
        {s.kind === 'x' ? '𝕏' : <Globe size={16}/>} {new URL(s.url).hostname} · {s.title}
      </a>)}
    </article>)}
    <details open={!analysis.length}>
      <summary>{t.measuredDetails}</summary>
      {step && <p>{t.bigMove} · {percent(step.change_pct)}<br/>{date(step.from_ms)} → {date(step.to_ms)}</p>}
      {!analysis.length && step?.outcome && <p>{t[step.outcome]}</p>}
      {peers.length ? <div className="peerMoves">
        <strong>{t.sameWindow}</strong>
        {peers.map(p => <a key={p.coin_id} href={p.source} target="_blank" rel="noreferrer">
          {p.symbol} · {percent(p.change_pct)} · CoinGecko <ExternalLink size={14}/>
        </a>)}
        {!analysis.length && <p>{aligned ? t.alignedMove : t.mixedMove}</p>}
      </div> : !report.findings?.length && <small>{t.missingPeers}</small>}
      {!report.event_id && <p>{report.answer}</p>}
    </details>
  </section>
}

export function EventPanel({ t, title, dismiss, children }: {
  t: Labels; title: string; dismiss: () => void; children: ReactNode
}) {
  const [size, setSize] = useState(0)
  const labels = t.panelSizes.split(',')
  return <Modal sheet className={'reportDialog panelSize' + size} title={title}
    closeLabel={t.close} onDismiss={dismiss}>
    <Choices className="panelSizes" options={[0, 1, 2]} selected={size} onSelect={setSize}
      label={i => labels[i]} render={i => {
        const Icon = [Minimize2, Expand, Maximize][i]
        return <><Icon size={16}/><span>{labels[i]}</span></>
      }}/>
    {children}
  </Modal>
}

export function ReportDialog({ report, t, symbol, source, dismiss, children }: Props & {
  symbol: string; source: string; dismiss: () => void; children: ReactNode
}) {
  const data = report.evidence
  if (!data) return null
  return <EventPanel t={t} title={symbol + ' · ' + (report.event_id ? t.detected : t.chartHistory)} dismiss={dismiss}>
    <h2>{percent(data.change_pct)} · {t.ranges.split(',')[[15, 60, 1440].indexOf(report.minutes)]}</h2>
    <p>{date(data.start_ms)} → {date(report.observed_ms)}</p>
    <a target="_blank" rel="noreferrer" href={source}>CoinGecko · USD {data.open} → {data.last} <ExternalLink size={14}/></a>
    {data.max_drawdown_pct != null && <dl className="riskStats">
      <div><dt>{t.drawdown}</dt><dd>{percent(data.max_drawdown_pct)}</dd></div>
      <div><dt>{t.volatility}</dt><dd>{data.realized_volatility_pct == null ? '—' :
        percent(data.realized_volatility_pct)}</dd></div>
    </dl>}
    <Catalysts report={report} t={t}/>
    {!report.searched && !report.event_id && <p>{report.answer}</p>}
    {children}
  </EventPanel>
}
