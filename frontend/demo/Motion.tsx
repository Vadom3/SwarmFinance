export function ease(time: number, from: number, to: number) {
  const x = Math.min(1, Math.max(0, (time - from) / (to - from)))
  return x * x * (3 - 2 * x)
}

type Stop = [at: number, x: number, y: number]

export function Pointer({ time, path, clicks }: { time: number; path: Stop[]; clicks: number[] }) {
  const next = path.findIndex(([at]) => time < at)
  if (next === 0) return null
  const [start, x, y] = path[next < 0 ? path.length - 1 : next - 1]
  const [end, toX, toY] = path[next] ?? [start + 1, x, y]
  const t = ease(time, start, end)
  const click = clicks.find(at => time >= at && time < at + 0.4)
  const progress = click === undefined ? 1 : (time - click) / 0.4
  return <span aria-hidden className="pointer" style={{
    transform: 'translate(' + (x + (toX - x) * t) + 'px, ' + (y + (toY - y) * t) + 'px)',
    opacity: ease(time, path[0][0], path[0][0] + 0.2),
  }}>
    {progress < 1 && [0, 0.19].map(delay => {
      const k = Math.max(0, (progress - delay) / (1 - delay))
      return <i key={delay} style={{ opacity: 1 - k, transform: 'scale(' + (0.25 + 0.95 * k) + ')' }} />
    })}
    <svg width="54" height="62" viewBox="0 0 54 62" style={{ transform: 'scale(' + (1 - 0.18 * Math.sin(progress * Math.PI)) + ')' }}>
      <path d="M3 3 L45 31 L26 34 L38 54 L29 59 L17 38 L5 51 Z"
        stroke="#091323" fill="white" strokeWidth="4" strokeLinejoin="round" />
    </svg>
  </span>
}
