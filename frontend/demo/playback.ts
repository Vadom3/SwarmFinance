import { useCallback, useEffect, useRef, useState } from 'react'
import { readyUntil, sceneIndex, scenes, startTime } from './timeline'

type Clock = { position: number; start: number | null }
const initial: Clock = { position: startTime, start: null }
const now = () => performance.timeOrigin + performance.now()
const current = (clock: Clock, at: number) => clock.position +
  (clock.start === null ? 0 : Math.max(0, at - clock.start) / 1000)

export function expand() {
  if (document.fullscreenElement) void document.exitFullscreen()
  else void document.documentElement.requestFullscreen()
}

// Exchange playback anchors only. Both windows can render independently, even
// when the browser throttles animation frames in the background window.
export function usePlayback(output: boolean) {
  const [clock, setClock] = useState(initial)
  const [frame, setFrame] = useState(now)
  const [windowState, setWindowState] = useState<'closed' | 'open' | 'blocked'>('closed')
  const screen = useRef<Window | null>(null)
  const running = clock.start !== null
  const time = Math.min(readyUntil, current(clock, frame))
  const countdown = running ? Math.max(0, Math.ceil((clock.start! - frame) / 1000)) : 0
  const index = sceneIndex(Math.min(time, readyUntil - 0.001))

  const apply = useCallback((value: Clock) => {
    setFrame(now())
    setClock(value)
    if (!output) screen.current?.postMessage({ type: 'clock', value }, location.origin)
  }, [output])

  const command = useCallback((key: string) => {
    if (key === 'f') return expand()
    if (output) {
      window.opener?.postMessage({ type: 'key', key }, location.origin)
      return
    }
    const at = now()
    const position = Math.min(readyUntil, current(clock, at))
    if (key === ' ') {
      if (running && position < readyUntil) apply({ position, start: null })
      else apply({ position: position >= readyUntil ? startTime : position, start: at })
    } else if (key === 'r') apply(initial)
    else if (key === 'count') apply({ position: startTime, start: at + 3000 })
    else if (key === 'ArrowLeft' || key === 'ArrowRight') {
      const target = scenes[index + (key === 'ArrowLeft' ? -1 : 1)]
      if (target?.ready && target.start < readyUntil) apply({ position: target.start, start: null })
    }
  }, [apply, clock, index, output, running])

  useEffect(() => {
    if (!running) return
    let id: number
    function tick() {
      const instant = now()
      if (current(clock, instant) >= readyUntil) {
        apply({ position: readyUntil, start: null })
      } else {
        setFrame(instant)
        id = requestAnimationFrame(tick)
      }
    }
    id = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(id)
  }, [clock, running, apply])

  useEffect(() => {
    function receive(event: MessageEvent) {
      if (event.origin !== location.origin) return
      if (output) {
        if (event.source === window.opener && event.data?.type === 'clock') apply(event.data.value)
      } else if (screen.current && event.source === screen.current) {
        if (event.data?.type === 'ready') {
          setWindowState('open')
          screen.current.postMessage({ type: 'clock', value: clock }, location.origin)
        } else if (event.data?.type === 'key') command(event.data.key)
      }
    }
    function shortcut(event: KeyboardEvent) {
      if (event.repeat || event.metaKey || event.ctrlKey || event.altKey) return
      const key = event.key.length === 1 ? event.key.toLowerCase() : event.key
      if (event.target instanceof HTMLInputElement && key.startsWith('Arrow')) return
      if (![' ', 'r', 'f', 'ArrowLeft', 'ArrowRight'].includes(key)) return
      event.preventDefault()
      command(key)
    }
    window.addEventListener('message', receive)
    window.addEventListener('keydown', shortcut)
    return () => {
      window.removeEventListener('message', receive)
      window.removeEventListener('keydown', shortcut)
    }
  }, [apply, clock, output, command])

  useEffect(() => {
    if (output) window.opener?.postMessage({ type: 'ready' }, location.origin)
    if (windowState !== 'open') return
    const id = window.setInterval(() => {
      if (screen.current?.closed) setWindowState('closed')
    }, 500)
    return () => clearInterval(id)
  }, [output, windowState])

  function openOutput() {
    if (screen.current && !screen.current.closed) return screen.current.focus()
    const url = new URL(location.href)
    url.searchParams.set('output', '1')
    screen.current = window.open(url.href, '_blank', 'popup,width=1280,height=720')
    if (!screen.current) setWindowState('blocked')
  }

  return { time, index, running, countdown, command, windowState, openOutput,
    seek: (position: number) => apply({ position, start: null }) }
}
