import { useEffect, useState } from 'react'

export type Asset = {
  coin_id: string; name: string; symbol: string; mint: string | null; listed: boolean
}

export function reference(asset: Asset) {
  return '$' + (/^[\w-]+$/.test(asset.symbol) ? asset.symbol : '') + '[' + asset.coin_id + ']'
}

export function useAssets(query = '') {
  const [results, setResults] = useState<{ query: string; rows?: Asset[] }>()
  const [revision, setRevision] = useState(0)
  useEffect(() => {
    const controller = new AbortController()
    async function read() {
      try {
        const response = await fetch('/api/assets/' + (query ? '?q=' + encodeURIComponent(query) : ''), {
          signal: AbortSignal.any([controller.signal, AbortSignal.timeout(10000)]),
        })
        if (response.status === 403) location.reload()
        if (!response.ok) throw new Error('assets')
        const rows: Asset[] = await response.json()
        if (!controller.signal.aborted) setResults({ query, rows })
      } catch {
        if (!controller.signal.aborted) setResults({ query })
      }
    }
    const timer = window.setTimeout(read, query ? 240 : 0)
    const refresh = query ? undefined : window.setInterval(read, 60000)
    return () => {
      controller.abort()
      window.clearTimeout(timer)
      window.clearInterval(refresh)
    }
  }, [query, revision])
  const ready = results?.query === query
  return { rows: ready ? results.rows : undefined, error: ready && !results.rows,
    retry: () => { setResults(undefined); setRevision(value => value + 1) } }
}
