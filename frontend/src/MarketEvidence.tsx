import { ExternalLink } from 'lucide-react'
import type { Labels, MarketMetrics } from './models'

type Props = { data: MarketMetrics; t: Labels; compact?: boolean }

export function MarketEvidence({ data, t, compact }: Props) {
  const { pool, minutes, samples } = data
  const locale = document.documentElement.lang
  const range = t.ranges.split(',')[[15, 60, 1440].indexOf(minutes)]
  const percent = (n?: number | null) => n == null ? '—' :
    (n / 100).toLocaleString(locale, { style: 'percent', maximumFractionDigits: 3 })
  const usd = (n: number | null) => n == null ? '—' : n.toLocaleString(locale, {
    style: 'currency', currency: 'USD', maximumFractionDigits: 2,
  })
  const buys = pool?.buys
  const sells = pool?.sells
  const total = buys != null && sells != null ? buys + sells : 0
  const result = <>
    <dl className="riskStats">
      <div><dt>{t.volatility}</dt><dd>{percent(data.realized_volatility_pct)}</dd></div>
      <div><dt>{t.drawdown}</dt><dd>{percent(data.max_drawdown_pct)}</dd></div>
    </dl>
    <small>{range} · {t.samples} {samples ?? '—'}</small>
    {pool ? <>
      <div className="poolHeading">
        <a href={pool.url} target="_blank" rel="noopener noreferrer" title={pool.address}>
          {pool.base}/{pool.quote} · {pool.dex} <ExternalLink size={14} />
        </a>
        <span>{range}</span>
      </div>
      <dl className="riskStats">
        <div><dt>{t.liquidity}</dt><dd>{usd(pool.liquidity_usd)}</dd></div>
        <div><dt>{t.poolVolume}</dt><dd>{usd(pool.volume_usd)}</dd></div>
      </dl>
      <div className="swapCounts">
        <span>{t.buys} <b>{buys?.toLocaleString(locale) ?? '—'}</b></span>
        <span>{t.sells} <b>{sells?.toLocaleString(locale) ?? '—'}</b></span>
      </div>
      {total > 0 && <div className="swapShare" aria-hidden="true">
        <i style={{ width: ((buys ?? 0) / total * 100) + '%' }} />
      </div>}
      <small>CoinGecko Onchain · {t.fetched} {new Date(pool.retrieved_at).toLocaleString(locale)}</small>
      <small>{t.poolRule}</small>
      <details className="poolAddress"><summary>{t.poolAddress}</summary><code>{pool.address}</code></details>
    </> : <small>{t.poolMissing}</small>}
  </>
  return compact
    ? <details className="marketEvidence"><summary>{t.marketEvidence} · {range}</summary>{result}</details>
    : <section className="marketEvidence"><strong>{t.marketEvidence}</strong>{result}</section>
}
