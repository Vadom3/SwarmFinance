import { useEffect, useState } from 'react'

export type Totals = {
  completed: number; inputs: number; cached: number; outputs: number; searches: number
  openai: number; gecko: number; x: number; cache_hits: number; failures: number
  nano_usd: number; unknown: number; priced: number
}

type Usage = {
  days: number
  start: string
  as_of: string
  areas: { chat: Totals; charts: Totals }
  series: { bucket: string; nano_usd: number; priced: number; unknown: number }[]
}

export function useUsage(days: number) {
  const [data, setData] = useState<Usage>()
  const [error, setError] = useState(false)
  const [version, setVersion] = useState(0)
  useEffect(() => {
    const controller = new AbortController()
    async function read() {
      try {
        setError(false)
        const response = await fetch('/api/profile/usage/?days=' + days, {
          signal: AbortSignal.any([controller.signal, AbortSignal.timeout(10000)]),
        })
        if (response.status === 403) location.reload()
        if (!response.ok) throw new Error('usage')
        const result: Usage = await response.json()
        if (!controller.signal.aborted) setData(result)
      } catch {
        if (!controller.signal.aborted) setError(true)
      }
    }
    void read()
    return () => controller.abort()
  }, [days, version])
  return { data: data?.days === days ? data : undefined, error, refresh: () => setVersion(v => v + 1) }
}
