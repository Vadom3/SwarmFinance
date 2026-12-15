import { useEffect, useRef, useState } from 'react'

import type { Asset } from './useAssets'
import type { MarketMetrics } from './models'

export type ChartData = {
  source: string
  points: [number, number][]
  summary: MarketMetrics & {
    symbol: string; start_ms: number; end_ms: number
    open: number; last: number; high: number; low: number; change_pct: number
    market_cap: number | null; volume_24h: number | null; change_24h_pct: number | null
    move: { from_ms: number; to_ms: number; change_pct: number }
  }
  report: null | { status: 'queued' | 'running' | 'answered' | 'failed'; answer: string; observed_ms: number }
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
        timer = window.setTimeout(() => read('GET'), pending ? 2500 : 60000)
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
