import { useEffect, useState } from 'react'
import type { Attempt } from './models'

export function useAttempt(initial: Attempt, onUpdate: (attempt: Attempt) => void) {
  const [paused, setPaused] = useState(false)
  const [version, setVersion] = useState(0)

  useEffect(() => {
    if (initial.status !== 'queued' && initial.status !== 'running') return
    const controller = new AbortController()
    let timer: number
    let polls = 0

    async function poll() {
      try {
        const response = await fetch('/api/research/' + initial.id + '/', {
          signal: AbortSignal.any([controller.signal, AbortSignal.timeout(8000)]),
        })
        if (response.status === 403) location.reload()
        if (!response.ok) throw new Error('status')
        const latest: Attempt = await response.json()
        if (controller.signal.aborted) return
        onUpdate(latest)
        if (latest.status === 'queued' || latest.status === 'running') {
          if (++polls >= 90) setPaused(true)
          else timer = window.setTimeout(poll, 2000)
        }
      } catch {
        if (!controller.signal.aborted) setPaused(true)
      }
    }

    timer = window.setTimeout(poll, version ? 0 : 800)
    return () => {
      controller.abort()
      window.clearTimeout(timer)
    }
  }, [initial.id, initial.status, version, onUpdate])

  return { paused, refresh: () => { setPaused(false); setVersion(v => v + 1) } }
}
