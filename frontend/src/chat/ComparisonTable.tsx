import type { Comparison, Criterion, Labels } from '../models'

type Row = Comparison['rows'][number]

export function ComparisonTable({ data, t }: { data: Comparison; t: Labels }) {
  const locale = document.documentElement.lang
  const usd = (n: number | null, compact = true) => n == null ? '—' : n.toLocaleString(locale, {
    style: 'currency', currency: 'USD', notation: compact ? 'compact' : 'standard',
    maximumSignificantDigits: compact ? 4 : 7,
  })
  const pct = (n: number | null) => n == null ? '—' : (n / 100).toLocaleString(locale, {
    style: 'percent', maximumFractionDigits: 3, signDisplay: 'exceptZero',
  })
  const date = (ms: number) => new Date(ms).toLocaleString(locale, {
    month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit',
  })
  const period = t.ranges.split(',')[[15, 60, 1440].indexOf(data.minutes)]
  const metrics: [Criterion | 'last' | 'max_drawdown_pct', string, (r: Row) => React.ReactNode][] = [
    ['last', t.comparePrice, r => usd(r.last, false)],
    ['change_pct', 'Δ · ' + period, r => pct(r.change_pct)],
    ['volume_24h', t.dayVolume, r => usd(r.volume_24h)],
    ['market_cap', t.cap, r => usd(r.market_cap)],
    ['liquidity', t.liquidity, r => r.pool_url ? <a href={r.pool_url} target="_blank" rel="noreferrer"
      title={r.pool_time ?? undefined}>{usd(r.liquidity)}</a> : '—'],
    ['volatility', t.volatility, r => pct(r.volatility)],
    ['max_drawdown_pct', t.drawdown, r => pct(r.max_drawdown_pct)],
  ]
  const winner = data.rows.find(r => r.coin_id === data.leader)
  return <section className="comparison">
    <strong>{t.compareTitle} · {period}</strong>
    {data.category && <small>
      <a href={'https://www.coingecko.com/en/categories/' + data.category} target="_blank" rel="noreferrer">
        CoinGecko · {data.category === 'solana-meme-coins' ? 'Solana Meme' : 'Solana'}
      </a>
      {t.screened} {data.screened} · {t.eligible} {data.eligible} · {t.sample} ({data.rows.length})
    </small>}
    <b>{winner ? t.leader + ' · ' + winner.symbol :
      data.reason === 'tie' ? t.compareTie : data.reason === 'timing' ? t.compareClock : t.compareGap}</b>
    <div className="comparisonScroll" role="region" aria-label={t.compareTitle} tabIndex={0}>
      <table>
        <thead><tr><th scope="col">USD</th>{data.rows.map(r => <th scope="col" key={r.coin_id}>
          <a href={r.source} target="_blank" rel="noreferrer" title={r.coin_id}>
            {r.rank && '#' + r.rank + ' '}{r.symbol}
          </a>
          <small>{r.name}</small>
        </th>)}</tr></thead>
        <tbody>
          {metrics.map(([key, title, render]) => <tr key={key}>
            <th scope="row">{title}{data.criteria.some(k => k === key) && <em>{data.lower.some(k => k === key) ? ' ↓' : ' ↑'}</em>}</th>
            {data.rows.map(r => <td key={r.coin_id}>{render(r)}</td>)}
          </tr>)}
          <tr><th scope="row">{t.observed}</th>{data.rows.map(r => <td key={r.coin_id}>
            {r.start_ms && r.end_ms ? <small>{date(r.start_ms)}<br/>→ {date(r.end_ms)}</small> : '—'}
          </td>)}</tr>
        </tbody>
      </table>
    </div>
    <small>CoinGecko · {t.compareRule}</small>
  </section>
}
