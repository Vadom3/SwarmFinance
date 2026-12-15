import { useId, type ReactNode } from 'react'
import { IconButton } from './controls'

type Marker = { label: string; icon: ReactNode; index: number; onSelect: () => void }
type Props = { line: readonly number[]; times?: readonly number[]; color: string; markers?: Marker[] }

// Y coordinates run from 0 (top) to 100 (bottom). Preserve uneven time spacing.
export function LinePlot({ line, times, color, markers = [] }: Props) {
  const gradient = useId()
  if (line.length < 2) return null
  const x = (index: number) => times
    ? 100 * (times[index] - times[0]) / (times[times.length - 1] - times[0])
    : 100 * index / (line.length - 1)
  const points = line.map((y, i) => x(i) + ',' + y).join(' ')
  return <div className="plot">
    <svg viewBox="0 0 100 100" aria-hidden="true" preserveAspectRatio="none">
      <defs><linearGradient id={gradient} x1="0" x2="0" y1="0" y2="1">
        <stop stopColor={color} stopOpacity=".24" /><stop offset="1" stopColor={color} stopOpacity="0" />
      </linearGradient></defs>
      <polygon points={'0,100 ' + points + ' 100,100'} fill={'url(#' + gradient + ')'} />
      <polyline points={points} fill="none" stroke={color} strokeWidth="2.5"
        vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
    </svg>
    {markers.map(({ label, icon, index, onSelect }) => line[index] !== undefined &&
      <IconButton key={index + label} label={label}
        style={{ left: x(index) + '%', top: line[index] + '%' }} onClick={onSelect}>{icon}</IconButton>)}
  </div>
}
