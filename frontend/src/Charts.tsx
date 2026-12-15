import { useState } from 'react'
import { Activity, ArrowRight, ExternalLink } from 'lucide-react'
import type { Labels } from './models'
import { assets, useChart, type ChartData } from './useChart'
import { Button, Choices } from './ui/controls'
import { Modal } from './ui/Modal'
import { LinePlot } from './ui/LinePlot'

type Props = { t: Labels; token: string; analyst: string; onDraft: (question: string) => void }
const windows = [15, 60, 1440]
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
  const [asset, setAsset] = useState(assets[0])
  const [minutes, setMinutes] = useState(1440)
  const periods = props.t.ranges.split(',')
  return <section className="charts">
    <h1>{props.t.charts}</h1>
    <Choices className="assets" options={assets} selected={asset} onSelect={setAsset}
      label={item => item.symbol} render={item => <><span style={{ background: item.color }} />{item.symbol}</>} />
    <div className="chartBox">
      <div className="row"><h2>{asset.label}</h2>
        <Choices className="periods" options={windows} selected={minutes}
          label={m => periods[windows.indexOf(m)]} onSelect={setMinutes} />
      </div>
      <MarketWindow key={asset.symbol + minutes} {...props} asset={asset} minutes={minutes} />
    </div>
  </section>
}

function MarketWindow({ t, asset, minutes, token, analyst, onDraft }: Props & {
  asset: typeof assets[number]; minutes: number
}) {
  const { data, pending, analyze, error, reload } = useChart(asset.symbol, minutes, token)
  const [event, setEvent] = useState<ChartData>()
  const period = t.ranges.split(',')[windows.indexOf(minutes)]
  const warning = error && <div role="alert" className="row demo">{t.chartError}<Button onClick={reload}>{t.reload}</Button></div>
  if (!data) return warning || <p role="status">{t.chartLoading}</p>
  const { summary: s, points, report } = data
  const spread = s.high - s.low
  const line = points.map(([, value]) => spread ? 12 + 76 * (s.high - value) / spread : 50)
  const times = points.map(([ms]) => ms)
  const current = report?.status === 'answered' && report.observed_ms === s.end_ms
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
    <LinePlot line={line} times={times} color={asset.color} markers={[marker]} />
    <div className="row"><small>{time(s.start_ms)}</small><small>{time(s.end_ms)}</small></div>
    <dl className="marketStats">
      {[[t.lowPrice, price(s.low)], [t.highPrice, price(s.high)], [t.startPrice, price(s.open)],
        [t.dayChange, s.change_24h_pct == null ? '—' : percent(s.change_24h_pct)], [t.cap, compact(s.market_cap)],
        [t.dayVolume, compact(s.volume_24h)]].map(([label, value]) =>
        <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
    </dl>
    <Button className="movement" onClick={marker.onSelect}>{marker.icon}{t.bigMove} · {percent(s.move.change_pct)}</Button>
    <div className="analyst">
      <strong>{analyst}</strong>
      <div role="status">
        {pending ? <p>{t.analyzing}</p> : report?.status === 'failed' ? <p>{t.analysisError}</p> :
          report?.answer && <><small>{time(report.observed_ms)}</small><p>{report.answer}</p></>}
      </div>
      {!current && <Button variant="action" disabled={pending || error} onClick={analyze}>{t.analyzeNow}</Button>}
    </div>
    {event && <Modal sheet title={t.bigMove} closeLabel={t.close} onDismiss={() => setEvent(undefined)}
      heading={<strong>{asset.symbol} · {period} · CoinGecko</strong>}>
      <h3>{t.bigMove} · {percent(event.summary.move.change_pct)}</h3>
      <p>{time(event.summary.move.from_ms)} → {time(event.summary.move.to_ms)}</p>
      <p>{event.report?.status === 'answered' && event.report.observed_ms === event.summary.end_ms
        ? event.report.answer : t.moveHint}</p>
      <Button variant="action" onClick={() =>
        onDraft(t.draftChart + ' $' + asset.symbol + ' (' + period + ' · ' + percent(event.summary.move.change_pct)
          + ' · ' + new Date(event.summary.move.from_ms).toISOString() + ' → ' + new Date(event.summary.move.to_ms).toISOString() + ')?')
      }>{t.askChart}<ArrowRight size={18}/></Button>
    </Modal>}
  </>
}
