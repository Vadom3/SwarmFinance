import type { ReactNode } from 'react'
import { ease } from './Motion'
import './tablet.css'

// Extrude the perimeter of the glass so the metal edge follows the same
// perspective as the display, including the rounded corners.
const width = 1336
const height = 976
const radius = 68
const arcSteps = 16
const edges = ['top', 'right', 'bottom', 'left']

function rim() {
  const segments = []
  for (const [side, name] of edges.entries()) {
    const horizontal = side % 2 === 0
    const length = (horizontal ? width : height) - 2 * radius
    const cx = side < 2 ? width - radius : radius
    const cy = side === 0 || side === 3 ? radius : height - radius
    const theta = (side - 1) * Math.PI / 2
    const x = cx + radius * Math.cos(theta) + length * Math.sin(theta)
    const y = cy + radius * Math.sin(theta) - length * Math.cos(theta)
    segments.push(<i key={name} className={'edge edge-' + name} style={{
      width: length + 1,
      transform: 'translate(' + x + 'px,' + y + 'px) rotate(' + 90 * side + 'deg) rotateX(-90deg)',
    }} />)
    const step = Math.PI / (2 * arcSteps)
    for (let i = 0; i < arcSteps; i++) {
      const angle = theta + i * step
      const startX = cx + radius * Math.cos(angle)
      const startY = cy + radius * Math.sin(angle)
      const specular = Math.pow(Math.cos(angle * 2 + 0.7), 12)
      const light = 39 - 20 * Math.sin(angle) + specular * 38
      segments.push(<i key={name + i} className="edge" style={{
        width: 2 * radius * Math.sin(step / 2) + 1,
        backgroundColor: 'hsl(207 15% ' + light + '%)',
        transform: 'translate(' + startX + 'px,' + startY + 'px) rotate(' +
          (angle + Math.PI / 2 + step / 2) + 'rad) rotateX(-90deg)',
      }} />)
    }
  }
  return segments
}

const band = rim()

// Absolute demo time keeps the shell steady when the screen content changes.
export function Tablet({ time, children }: { time: number; children: ReactNode }) {
  const entrance = 1 - ease(time, 5, 6.65)
  const tilt = 1 - ease(time, 6.65, 14.9)
  const scale = 0.961 - 0.055 * tilt - 0.07 * entrance
  const transform = [
    'translate(' + (564 + 22 * tilt + 75 * entrance) + 'px,' + (37 - 18 * tilt) + 'px)',
    'perspective(3450px)',
    'scale3d(' + [scale, scale, scale].join(',') + ')',
    'rotateZ(' + (-1.45 - 3.25 * tilt - 2.2 * entrance) + 'deg)',
    'rotateY(' + (9 + 14 * tilt + 14 * entrance) + 'deg)',
    'rotateX(' + (3 + 2 * tilt + 2 * entrance) + 'deg)',
  ].join(' ')

  return <div className="tablet-rig" style={{ opacity: ease(time, 5, 5.85) }}>
    <div className="tablet-body" style={{ width, height, borderRadius: radius, transform }}>
      <div className="tablet-back" aria-hidden />
      {band}
      <div className="tablet-keys" aria-hidden><i /><i /><i /></div>
      <div className="tablet-front">
        <div className="tablet-camera" aria-hidden />
        <div className="tablet-display">{children}</div>
        <div className="tablet-reflection" aria-hidden
          style={{ backgroundPositionX: (12 + 46 * tilt + 42 * entrance) + '%' }} />
      </div>
    </div>
  </div>
}
