import { useCallback, useEffect, useRef, useState } from 'react'

type Feed = { active: boolean; available: boolean; threshold_pct: number; ai_limit: number }

export function useMonitoring(token: string) {
  const [feed, setFeed] = useState<Feed>()
  const [pending, setPending] = useState(false)
  const [error, setError] = useState(false)
  const current = useRef<AbortController | null>(null)

  const request = useCallback(async (active?: boolean) => {
    const writing = active !== undefined
    if (!writing && current.current) return
    current.current?.abort()
    const controller = new AbortController()
    current.current = controller
    if (writing) setPending(true)
    try {
      const response = await fetch('/api/monitoring/', {
        signal: AbortSignal.any([controller.signal, AbortSignal.timeout(10000)]),
        ...(writing ? { method: 'PATCH', body: JSON.stringify({ active }),
          headers: { 'Content-Type': 'application/json', 'X-CSRFToken': token } } : {}),
      })
      if (!response.ok) throw new Error('monitoring')
      const result: Feed = await response.json()
      if (controller.signal.aborted) return
      setFeed(result)
      setError(false)
    } catch {
      if (!controller.signal.aborted) setError(true)
    } finally {
      if (current.current === controller) {
        current.current = null
        setPending(false)
      }
    }
  }, [token])

  useEffect(() => {
    void request()
    const timer = window.setInterval(() => void request(), 15000)
    return () => {
      window.clearInterval(timer)
      current.current?.abort()
      current.current = null
    }
  }, [request])
  return { feed, pending, error, request }
}
