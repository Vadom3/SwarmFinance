import { useState } from 'react'
import { RefreshCw } from 'lucide-react'
import type { Labels } from './models'
import { useUsage, type Totals } from './useUsage'
import { Choices, IconButton } from './ui/controls'

function usd(nano: number, priced: number, unknown: number) {
  if (!priced && unknown) return '—'
  return (nano / 1e9).toLocaleString(document.documentElement.lang, {
    style: 'currency', currency: 'USD', maximumFractionDigits: nano && nano < 10000 ? 9 : 6,
  })
}

export function UsagePanel({ t }: { t: Labels }) {
  const [days, setDays] = useState(7)
  const [selected, setSelected] = useState<number>()
  const { data, error, refresh } = useUsage(days)
  const periods = [1, 7, 30]
  const header = <>
    <div className="row"><h2>{t.usageTitle}</h2>
      <IconButton label={t.reload} onClick={refresh}><RefreshCw size={16} /></IconButton>
    </div>
    <Choices className="periods" options={periods} selected={days} onSelect={n => { setSelected(undefined); setDays(n) }}
      label={n => [t.today, t.weekUsage, t.monthUsage][periods.indexOf(n)]} />
  </>
  if (error || !data) return <section className="usage">{header}<p>{error ? t.error : '…'}</p></section>

  const { chat, charts } = data.areas
  const unknown = chat.unknown + charts.unknown
  const priced = chat.priced + charts.priced
  const count = days === 1 ? 24 : days
  const step = days === 1 ? 3600000 : 86400000
  const start = Date.parse(data.start)
  const values = new Map(data.series.map(item => [Date.parse(item.bucket), item]))
  const max = Math.max(1, ...data.series.map(item => item.nano_usd))
  const date = (ms: number) => new Date(ms).toLocaleDateString(document.documentElement.lang, {
    day: 'numeric', month: 'short', timeZone: 'UTC',
  })
  const last = Math.min(count - 1, Math.floor((Date.parse(data.as_of) - start) / step))
  const active = selected === undefined ? last : Math.min(selected, last)
  function labelAt(i: number) {
    const ms = start + i * step
    const point = values.get(ms)
    const label = days === 1 ? i + ':00 UTC' : date(ms)
    return label + ' · ' + (point ? usd(point.nano_usd, point.priced, point.unknown) : '—')
  }
  const rows: [keyof Totals, string][] = [
    ['completed', t.runs], ['openai', t.modelCalls], ['inputs', t.tokensIn], ['cached', t.tokensCached],
    ['outputs', t.tokensOut], ['searches', t.webCalls], ['gecko', t.geckoCalls],
    ...(chat.x + charts.x ? [['x', 'X API'] as [keyof Totals, string]] : []),
    ['cache_hits', t.cacheHits], ['failures', t.providerFailures],
  ]
  return <section className="usage">
    {header}
    <div className="usageTotal"><small>{t.estimate} · USD</small>
      <strong>{usd(chat.nano_usd + charts.nano_usd, priced, unknown)}</strong>
    </div>
    <div className="usageBars" role="slider" tabIndex={0} aria-label={t.estimate + ' · UTC'}
      aria-valuenow={active} aria-valuetext={labelAt(active)} aria-valuemin={0} aria-valuemax={last}
      onKeyDown={event => {
        const next = new Map([['ArrowLeft', active - 1], ['ArrowDown', active - 1], ['ArrowRight', active + 1],
          ['ArrowUp', active + 1], ['Home', 0], ['End', last]]).get(event.key)
        if (next === undefined) return
        event.preventDefault()
        setSelected(Math.min(last, Math.max(0, next)))
      }}
      onPointerDown={event => {
        const rect = event.currentTarget.getBoundingClientRect()
        setSelected(Math.max(0, Math.min(last, Math.floor((event.clientX - rect.left) / rect.width * count))))
      }}>
      {Array.from({ length: count }, (_, i) => {
        const ms = start + i * step
        const point = values.get(ms)
        return <span key={ms} title={labelAt(i)} className={i > last ? 'future' : i === active ? 'selected' : ''}>
          <i style={{ height: ((point?.nano_usd ?? 0) / max * 100) + '%' }} />
        </span>
      })}
    </div>
    <div className="row usageAxis"><small>{days === 1 ? '00:00' : date(start)}</small><small>{labelAt(active)}</small>
      <small>{days === 1 ? '23:59' : date(Date.parse(data.as_of))}</small></div>
    {unknown > 0 && <p className="unpriced">{t.unknownCost} · {unknown}</p>}
    <table><thead><tr><th scope="col">{t.usageMetric}</th><th scope="col">{t.chat}</th><th scope="col">{t.charts}</th></tr></thead>
      <tbody>{rows.map(([field, label]) => <tr key={field}><th scope="row">{label}</th>
        {[chat, charts].map((area, i) => <td key={i}>{area[field].toLocaleString(document.documentElement.lang)}</td>)}
      </tr>)}</tbody>
      <tfoot><tr><th scope="row">{t.estimate}</th>
        {[chat, charts].map((area, i) => <td key={i}>{usd(area.nano_usd, area.priced, area.unknown)}</td>)}
      </tr></tfoot>
    </table>
    <p>{t.usageHint}</p>
  </section>
}
