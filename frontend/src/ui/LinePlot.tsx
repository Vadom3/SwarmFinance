import { useId, type ReactNode } from 'react'
import { IconButton } from './controls'

type Marker = { label: string; icon: ReactNode; index: number; at?: number; onSelect: () => void }
type Props = { line: readonly number[]; times?: readonly number[]; color: string; markers?: Marker[] }

// Y coordinates run from 0 (top) to 100 (bottom). Preserve uneven time spacing.
export function LinePlot({ line, times, color, markers = [] }: Props) {
  const gradient = useId()
  if (line.length < 2) return null
  const x = (index: number) => times
    ? 100 * (times[index] - times[0]) / (times[times.length - 1] - times[0])
    : 100 * index / (line.length - 1)
  const points = line.map((y, i) => x(i) + ',' + y).join(' ')
  const placed: { left: number; top: number }[] = []
  function position(index: number, at?: number) {
    let left = x(index), top = line[index]
    if (times && at != null && index > 0) {
      const ratio = (at - times[index - 1]) / (times[index] - times[index - 1])
      left = x(index - 1) + ratio * (left - x(index - 1))
      top = line[index - 1] + ratio * (top - line[index - 1])
    }
    const offsets = [0, -23, 23, -46, 46, -69, 69]
    top += offsets.find(d => top + d >= 6 && top + d <= 94 &&
      placed.every(p => Math.abs(p.left - left) > 16 || Math.abs(p.top - top - d) > 21)) ?? 0
    placed.push({ left, top })
    return { left: left + '%', top: top + '%' }
  }
  return <div className="plot">
    <svg viewBox="0 0 100 100" aria-hidden="true" preserveAspectRatio="none">
      <defs><linearGradient id={gradient} x1="0" x2="0" y1="0" y2="1">
        <stop stopColor={color} stopOpacity=".24" /><stop offset="1" stopColor={color} stopOpacity="0" />
      </linearGradient></defs>
      <polygon points={'0,100 ' + points + ' 100,100'} fill={'url(#' + gradient + ')'} />
      <polyline points={points} fill="none" stroke={color} strokeWidth="2.5"
        vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
    </svg>
    {markers.map(({ label, icon, index, at, onSelect }) => line[index] !== undefined &&
      <IconButton key={(at ?? index) + label} label={label}
        style={position(index, at)} onClick={onSelect}>{icon}</IconButton>)}
  </div>
}
