import { ChartLine, ArrowRight, ChevronRight, ExternalLink, Globe } from 'lucide-react'
import type { Labels } from './models'
import type { SavedReport } from './useChart'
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

export function ReportProgress({ status, t }: { status: SavedReport['status']; t: Labels }) {
  if (status === 'failed') return <p role="alert">{t.analysisError}</p>
  const [value, label] = status === 'answered' ? [100, t.readyReport] :
    status === 'running' ? [55, t.analyzing] : [10, t.waiting]
  return <div className="reportProgress"><ProgressRing value={value} label={label} /><strong>{label}</strong></div>
}

export function ReportList({ reports, t, open }: {
  reports: SavedReport[]; t: Labels; open: (report: SavedReport) => void
}) {
  if (!reports.length) return null
  return <section className="reportList">
    <h3>{t.chartHistory}</h3>
    {reports.map(r => <Button key={r.id} disabled={r.status !== 'answered'} onClick={() => open(r)}>
      <span className="reportIcon"><SourceMark report={r}/></span>
      <span>{r.event_id ? t.detected : t.ranges.split(',')[[15, 60, 1440].indexOf(r.minutes)]}
        <small>{date(r.observed_ms)}</small></span>
      {r.evidence ? <b>{percent(r.evidence.change_pct)}</b> :
        <small>{r.status === 'failed' ? t.analysisError : r.status === 'running' ? t.analyzing : t.waiting}</small>}
      {r.status === 'answered' && <ChevronRight size={16}/>}
    </Button>)}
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
    {report.event_id ? <>
      <p className="caution">{t.uncertain}</p>
      {!report.findings?.length && <p>{t.noCatalyst}</p>}
      {report.findings?.map(f => <article key={f.sources[0].url}>
        <small>{Date.parse(f.published_at) < data.start_ms ? t.beforeMove : t.duringMove} · {date(Date.parse(f.published_at))}</small>
        <p>{f.text}</p>
        {f.sources.map(s => <a key={s.url} href={s.url} target="_blank" rel="noreferrer">
          {s.kind === 'x' ? '𝕏' : <Globe size={16}/>} {new URL(s.url).hostname} · {s.title}
        </a>)}
      </article>)}
    </> : <p>{report.answer}</p>}
    <Button variant="action" onClick={draft}>{t.askChart}<ArrowRight size={18}/></Button>
  </Modal>
}
