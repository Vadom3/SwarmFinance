import { ChartLine, ArrowRight, ChevronRight, ExternalLink, Globe } from 'lucide-react'
import type { Labels } from './models'
import type { ChartData, SavedReport } from './useChart'
import { Button } from './ui/controls'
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

export function ReportProgress({ status, monitoring, t }: {
  status?: SavedReport['status']; monitoring: ChartData['monitoring']; t: Labels
}) {
  const feed = monitoring?.state !== 'off' ? monitoring : undefined
  const feedLabel = !monitoring ? t.feedUnknown : !feed ? t.feedOff : feed.state === 'waiting'
    ? t.feedWaiting : feed.state === 'collecting' ? t.feedCollecting : t.feedWatching
  const period = t.ranges.split(',')[0]
  const detail = feed ? feedLabel + ' · ' + period + ' · ±' + feed.threshold_pct + '%' : feedLabel
  const coverage = feed ? Math.floor(100 * feed.covered_seconds / feed.window_seconds) : 0
  const [value, label] = status === 'partial' ? [0, t.partialReport] :
    status === 'answered' ? [100, t.readyReport] : status === 'failed' ? [0, t.analysisError] :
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
  return <section className="reportList">
    <h3>{t.chartHistory}</h3>
    {reports.map(r => <Button key={r.id} disabled={!r.evidence} onClick={() => open(r)}>
      <span className="reportIcon"><SourceMark report={r}/></span>
      <span>{r.event_id ? t.detected : t.ranges.split(',')[[15, 60, 1440].indexOf(r.minutes)]}
        <small>{date(r.observed_ms)}</small>{r.status === 'partial' && <small>{t.partialReport}</small>}</span>
      {r.evidence ? <b>{percent(r.evidence.change_pct)}</b> :
        <small>{r.status === 'failed' ? t.analysisError : r.status === 'running' ? t.analyzing : t.waiting}</small>}
      {r.evidence && <ChevronRight size={16}/>}
    </Button>)}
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

export function ReportDialog({ report, t, symbol, source, dismiss, draft }: Props & {
  symbol: string; source: string; dismiss: () => void; draft: () => void
}) {
  const data = report.evidence
  if (!data) return null
  return <Modal sheet className="reportDialog" title={symbol + ' · ' + (report.event_id ? t.detected : t.chartHistory)}
    closeLabel={t.close} onDismiss={dismiss}>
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
    <Button variant="action" onClick={draft}>{t.askChart}<ArrowRight size={18}/></Button>
  </Modal>
}
