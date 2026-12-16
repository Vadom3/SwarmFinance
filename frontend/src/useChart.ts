import { useEffect, useRef, useState } from 'react'

import type { Asset } from './useAssets'
import type { MarketMetrics, Source } from './models'

export type SavedReport = {
  id: number; event_id: number | null; observed_ms: number; minutes: number
  status: 'queued' | 'running' | 'answered' | 'partial' | 'failed'
  error_code?: 'budget'
  searched?: boolean
  analysis?: string[]
  peers?: { coin_id: string; symbol: string; source: string; change_pct: number }[]
  evidence?: MarketMetrics & { start_ms: number; open: number; last: number; change_pct: number; analyst_note?: string
    move?: { from_ms: number; to_ms: number; change_pct: number
      outcome?: 'continued' | 'partial' | 'reversed' | 'pending' | 'unchanged' } }
  answer?: string
  findings?: { published_at: string; text: string; sources: (Source & { kind: 'web' | 'x' })[] }[]
}

export type ChartData = {
  monitoring?: { state: 'off' } | {
    state: 'waiting' | 'collecting' | 'watching'
    threshold_pct: number; window_seconds: number; covered_seconds: number
    reading?: { start_ms: number; end_ms: number; open: number; last: number
      low: number; high: number; change_pct: number; reached: boolean }
  }
  history?: SavedReport[]
  source: string
  points: [number, number][]
  summary: MarketMetrics & {
    symbol: string; start_ms: number; end_ms: number
    open: number; last: number; high: number; low: number; change_pct: number
    market_cap: number | null; volume_24h: number | null; change_24h_pct: number | null
    move: { from_ms: number; to_ms: number; change_pct: number }
  }
  report: SavedReport | null
}

export function useChart({ coin_id }: Asset, minutes: number, token: string) {
  const [data, setData] = useState<ChartData>()
  const [error, setError] = useState(false)
  const requested = useRef(false)
  const [submitting, setSubmitting] = useState(false)
  const [version, setVersion] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    let timer: number
    async function read(method: 'GET' | 'POST') {
      try {
        const path = '/api/charts/by-id/' + encodeURIComponent(coin_id) + '/' + minutes + '/'
        const response = await fetch(path, {
          method, headers: { 'X-CSRFToken': token },
          signal: AbortSignal.any([controller.signal, AbortSignal.timeout(21000)]),
        })
        if (response.status === 403) location.reload()
        if (!response.ok) throw new Error('chart')
        const result: ChartData = await response.json()
        if (controller.signal.aborted) return
        setData(result)
        setError(false)
        const pending = result.report?.status === 'queued' || result.report?.status === 'running'
        const investigating = result.history?.some(r => r.status === 'running')
        const waiting = result.history?.some(r => r.status === 'queued')
        timer = window.setTimeout(() => read('GET'), pending || investigating ? 2500 : waiting ? 10000 : 60000)
      } catch {
        if (controller.signal.aborted) return
        setError(true)
        timer = window.setTimeout(() => read('GET'), 60000)
      } finally {
        if (!controller.signal.aborted) setSubmitting(false)
      }
    }
    void read(requested.current ? 'POST' : 'GET')
    requested.current = false
    return () => { controller.abort(); window.clearTimeout(timer) }
  }, [coin_id, minutes, token, version])
  const pending = submitting || data?.report?.status === 'queued' || data?.report?.status === 'running'
  const reload = () => setVersion(v => v + 1)
  function analyze() {
    requested.current = true
    setSubmitting(true)
    reload()
  }
  return { data, error, pending, analyze, reload }
}
