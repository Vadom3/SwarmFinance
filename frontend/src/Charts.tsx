import { useState } from 'react'
import { Activity, ArrowRight, ExternalLink } from 'lucide-react'
import type { Labels } from './models'
import { useChart, type ChartData } from './useChart'
import { useAssets, reference, type Asset } from './useAssets'
import { Button, Choices } from './ui/controls'
import { Modal } from './ui/Modal'
import { LinePlot } from './ui/LinePlot'
import { MarketEvidence } from './MarketEvidence'

type Props = { t: Labels; token: string; analyst: string; onDraft: (question: string) => void }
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
  const [selected, setSelected] = useState<string>()
  const [minutes, setMinutes] = useState(1440)
  const periods = props.t.ranges.split(',')
  if (!assets?.length) return <section className="charts"><h1>{props.t.charts}</h1>
    {error ? <Button onClick={retry}>{props.t.reload}</Button> :
      <p>{assets ? props.t.emptyCharts : props.t.chartLoading}</p>}</section>
  const asset = assets.find(item => item.coin_id === selected) ?? assets[0]
  const color = (item: Asset) => palette[assets.indexOf(item) % palette.length]
  const label = (item: Asset) => assets.some(a => a !== item && a.symbol === item.symbol)
    ? item.symbol + ' · ' + item.coin_id : item.symbol
  return <section className="charts">
    <h1>{props.t.charts}</h1>
    <Choices className="assets" options={assets} selected={asset} onSelect={item => setSelected(item.coin_id)}
      label={label} render={item => <><span style={{ background: color(item) }} />{label(item)}</>} />
    <div className="chartBox">
      <div className="row"><h2>{asset.name}</h2>
        <Choices className="periods" options={windows} selected={minutes}
          label={m => periods[windows.indexOf(m)]} onSelect={setMinutes} />
      </div>
      {asset.mint && <small className="mintAddress">Mint · {asset.mint}</small>}
      <MarketWindow key={asset.coin_id + ':' + minutes} {...props} asset={asset} color={color(asset)} minutes={minutes} />
    </div>
  </section>
}

function MarketWindow({ t, asset, color, minutes, token, analyst, onDraft }: Props & {
  asset: Asset; color: string; minutes: number
}) {
  const { data, pending, analyze, error, reload } = useChart(asset, minutes, token)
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
    <LinePlot line={line} times={times} color={color} markers={[marker]} />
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
        onDraft(t.draftChart + ' ' + reference(asset) + ' (' + period + ' · ' + percent(event.summary.move.change_pct)
          + ' · ' + new Date(event.summary.move.from_ms).toISOString() + ' → ' + new Date(event.summary.move.to_ms).toISOString() + ')?')
      }>{t.askChart}<ArrowRight size={18}/></Button>
    </Modal>}
  </>
}
