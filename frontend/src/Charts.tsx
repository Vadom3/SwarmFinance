import { useState, type ReactNode } from 'react'
import { Activity, ArrowRight, ExternalLink } from 'lucide-react'
import type { Labels } from './models'
import { useChart, type ChartData, type SavedReport } from './useChart'
import { Catalysts, EventPanel, ReportDialog, ReportList, ReportProgress, SourceMark } from './ChartReports'
import { useAssets, reference, type Asset } from './useAssets'
import { Button, Choices } from './ui/controls'
import { LinePlot } from './ui/LinePlot'
import { MarketEvidence } from './MarketEvidence'
import { MonitoringControls } from './MonitoringControls'
import { useMonitoring } from './useMonitoring'

type Props = { t: Labels; token: string; analyst: string; onDraft: (question: string) => void
  conversation: (reportId: number) => ReactNode }
const windows = [15, 60, 1440]
const palette = ['#58e6b4', '#ffb85b', '#b598ff', '#69bbff', '#f991aa']
const locale = () => document.documentElement.lang
const price = (value: number) => value.toLocaleString(locale(), {
  style: 'currency', currency: 'USD', maximumSignificantDigits: 7,
})
const compact = (value: number | null) => value === null ? '—' :
  value.toLocaleString(locale(), { style: 'currency', currency: 'USD', notation: 'compact', maximumFractionDigits: 2 })
const percent = (value: number) => (value / 100).toLocaleString(locale(), {
  style: 'percent', signDisplay: 'exceptZero', maximumFractionDigits: 3,
})
const time = (ms: number) => new Date(ms).toLocaleString(locale(), { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })

export function Charts(props: Props) {
  const { rows: assets, error, retry } = useAssets()
  const monitoring = useMonitoring(props.token)
  const controls = <MonitoringControls {...monitoring} t={props.t} />
  const [selected, setSelected] = useState<string>()
  const [minutes, setMinutes] = useState(1440)
  const periods = props.t.ranges.split(',')
  if (!assets?.length) return <section className="charts"><h1>{props.t.charts}</h1>
    {controls}
    {error ? <Button onClick={retry}>{props.t.reload}</Button> :
      <p>{assets ? props.t.emptyCharts : props.t.chartLoading}</p>}</section>
  const asset = assets.find(item => item.coin_id === selected) ?? assets[0]
  const color = (item: Asset) => palette[assets.indexOf(item) % palette.length]
  const label = (item: Asset) => assets.some(a => a !== item && a.symbol === item.symbol)
    ? item.symbol + ' · ' + item.coin_id : item.symbol
  return <section className="charts">
    <h1>{props.t.charts}</h1>
    {controls}
    <Choices className="assets" options={assets} selected={asset} onSelect={item => setSelected(item.coin_id)}
      label={label} render={item => <><span style={{ background: color(item) }} />{label(item)}</>} />
    <div className="chartBox">
      <div className="row"><h2>{asset.name}</h2>
        <Choices className="periods" options={windows} selected={minutes}
          label={m => periods[windows.indexOf(m)]} onSelect={setMinutes} />
      </div>
      {asset.mint && <small className="mintAddress">Mint · {asset.mint}</small>}
      <MarketWindow key={asset.coin_id + ':' + minutes} {...props} asset={asset} color={color(asset)} minutes={minutes}
        feed={monitoring.error ? undefined : monitoring.feed} />
    </div>
  </section>
}

function FeedReading({ monitoring, symbol, t }: {
  monitoring: ChartData['monitoring']; symbol: string; t: Labels
}) {
  if (!monitoring || monitoring.state === 'off') return null
  const r = monitoring.reading
  if (!r || monitoring.state !== 'watching') return <small>{t.feedBuilding}</small>
  const direction = r.change_pct > 0 ? t.feedRose : r.change_pct < 0 ? t.feedFell : t.feedFlat
  return <section className="marketReading liveReading">
    <h3>{t.feedReading} · {t.ranges.split(',')[0]}</h3>
    <small>CoinGecko · {time(r.start_ms)} → {time(r.end_ms)}</small>
    <p><b>{symbol} {direction} ({percent(r.change_pct)})</b> · {price(r.open)} → {price(r.last)}<br/>
      {t.feedRange} · {price(r.low)} – {price(r.high)}</p>
    {r.high > r.low && <p>{r.change_pct < 0 && r.last > r.low || r.last === r.high
      ? <>{t.feedBounce} · {percent((r.last / r.low - 1) * 100)}</>
      : <>{t.feedPullback} · {percent((r.last / r.high - 1) * 100)}</>}</p>}
    <p>{r.reached ? t.feedHit : t.feedBelow} (±{monitoring.threshold_pct}%)</p>
    <small>{t.feedOnly}</small>
  </section>
}

function MarketWindow({ t, asset, color, minutes, token, analyst, onDraft, feed, conversation }: Props & {
  asset: Asset; color: string; minutes: number; feed: ReturnType<typeof useMonitoring>['feed']
}) {
  const { data, pending, analyze, error, reload } = useChart(asset, minutes, token)
  const [event, setEvent] = useState<ChartData>()
  const [selected, setSelected] = useState<SavedReport>()
  const period = t.ranges.split(',')[windows.indexOf(minutes)]
  const warning = error && <div role="alert" className="row demo">{t.chartError}<Button onClick={reload}>{t.reload}</Button></div>
  if (!data) return warning || <p role="status">{t.chartLoading}</p>
  const { summary: s, points, report, history = [] } = data
  const monitoring: ChartData['monitoring'] = !feed ? data.monitoring : !feed.active || !feed.available ? { state: 'off' } :
    data.monitoring?.state === 'off' ? { state: 'waiting', threshold_pct: feed.threshold_pct,
      window_seconds: 900, covered_seconds: 0 } : data.monitoring
  const live = monitoring?.state !== 'off'
  const job = !live ? undefined : history.find(r => r.event_id && r.status === 'running') ??
    history.find(r => r.event_id && r.status === 'queued')
  const spread = s.high - s.low
  const line = points.map(([, value]) => spread ? 12 + 76 * (s.high - value) / spread : 50)
  const times = points.map(([ms]) => ms)
  const current = (report?.status === 'answered' || report?.status === 'partial') && report.observed_ms === s.end_ms
  const completed = live && history.find(r => r.event_id && r.evidence &&
    (r.status === 'answered' || r.status === 'partial'))
  const shown = completed && !current && (!report || completed.observed_ms > report.observed_ms) ? completed : report
  const progress = job ?? shown ?? (live && history[0]?.event_id ? history[0] : undefined)
  const markers = history.filter(r => live && r.event_id && (r.status === 'answered' || r.status === 'partial') &&
    r.observed_ms >= s.start_ms && r.observed_ms <= s.end_ms).map(r => ({
    label: t.detected + ' · ' + time(r.observed_ms) + ' · ' + (r.status === 'partial'
      ? t.partialReport : t.sources + ' ' + (r.findings?.flatMap(f => f.sources).length ?? 0)),
    icon: <SourceMark report={r}/>, index: times.findIndex(ms => ms >= r.observed_ms),
    at: r.observed_ms, onSelect: () => setSelected(r),
  }))
  const marker = {
    label: t.bigMove, icon: <Activity size={20} />, index: times.indexOf(s.move.to_ms),
    onSelect: () => setEvent(data),
  }
  return <>
    {warning}
    <div className="quote"><strong>{price(s.last)}</strong>
      <span className={s.change_pct < 0 ? 'down' : 'up'}>{percent(s.change_pct)} · {period}</span>
    </div>
    <a className="chartSource" href={data.source} target="_blank" rel="noreferrer">
      CoinGecko · USD · {time(s.end_ms)} <ExternalLink size={14} />
    </a>
    <LinePlot line={line} times={times} color={color} markers={markers.length ? markers : [marker]} />
    <div className="row"><small>{time(s.start_ms)}</small><small>{time(s.end_ms)}</small></div>
    <dl className="marketStats">
      {[[t.lowPrice, price(s.low)], [t.highPrice, price(s.high)], [t.startPrice, price(s.open)],
        [t.dayChange, s.change_24h_pct == null ? '—' : percent(s.change_24h_pct)], [t.cap, compact(s.market_cap)],
        [t.dayVolume, compact(s.volume_24h)]].map(([label, value]) =>
        <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
    </dl>
    <Button className="movement" onClick={marker.onSelect}>{marker.icon}{t.bigMove} · {percent(s.move.change_pct)}</Button>
    <MarketEvidence data={s} t={t} />
    <div className="analyst">
      <strong>{analyst}</strong>
      <div role="status">
        <ReportProgress t={t} monitoring={error ? undefined : monitoring}
          errorCode={progress?.error_code}
          status={pending ? (report?.status === 'running' ? 'running' : 'queued') : progress?.status} />
        {!error && <FeedReading t={t} symbol={asset.symbol} monitoring={monitoring}/>}
        {!pending && shown && (shown.evidence || shown.answer) && <>
          <strong>{shown.event_id ? t.detected : t.ranges.split(',')[windows.indexOf(shown.minutes)]}</strong>
          <small>{time(shown.observed_ms)}</small>
          <Catalysts report={shown} t={t}/>
          {!shown.searched && !shown.event_id && <p>{shown.answer}</p>}
          {shown.event_id && !shown.analysis?.length && !shown.findings?.length && <p>{shown.answer}</p>}
        </>}
      </div>
      {!current && <Button variant="action" disabled={pending || error} onClick={analyze}>{t.analyzeNow}</Button>}
      {!current && !pending && <small>{t.chartSearch}</small>}
    </div>
    <ReportList reports={history} t={t} open={setSelected} />
    {selected?.evidence && <ReportDialog report={selected} t={t} source={data.source} symbol={asset.symbol}
      dismiss={() => setSelected(undefined)}>{conversation(selected.id)}</ReportDialog>}
    {event && <EventPanel t={t} title={asset.symbol + ' · ' + period + ' · CoinGecko'} dismiss={() => setEvent(undefined)}>
      <h3>{t.bigMove} · {percent(event.summary.move.change_pct)}</h3>
      <p>{time(event.summary.move.from_ms)} → {time(event.summary.move.to_ms)}</p>
      {event.report?.evidence && event.report.observed_ms === event.summary.end_ms &&
        <Catalysts report={event.report} t={t}/>}
      {(!event.report?.searched || event.report.observed_ms !== event.summary.end_ms) &&
        <p>{event.report?.answer && event.report.observed_ms === event.summary.end_ms
          ? event.report.answer : t.moveHint}</p>}
      <Button variant="action" onClick={() =>
        onDraft(t.draftChart + ' ' + reference(asset) + ' (' + period + ' · ' + percent(event.summary.move.change_pct)
          + ' · ' + new Date(event.summary.move.from_ms).toISOString() + ' → ' + new Date(event.summary.move.to_ms).toISOString() + ')?')
      }>{t.askChart}<ArrowRight size={18}/></Button>
      {event.report?.id && event.report.observed_ms === event.summary.end_ms &&
        ['answered', 'partial'].includes(event.report.status) && conversation(event.report.id)}
    </EventPanel>}
  </>
}
