import { useLayoutEffect, useRef } from 'react'
import { Network } from 'lucide-react'
import { Brand, Robot } from '../src/ui/identity'
import { getTeam } from '../src/models'
import { copy } from '../src/copy'
import type { Section } from './Stage'
import { ease } from './Motion'
import pitch from './pitch.mp4'
import award from './award.mp4'
import './ecosystem.css'

const team = getTeam(copy.en, {})

export function Ecosystem({ time }: Section) {
  const phase = time < 3.5 ? 0 : time < 6 ? 1 : time < 10 ? 2 : 3
  return <div className="intro-scene">
    <div className="wordmark"><Brand /></div>
    <div className="flow-caption ecosystem-copy">
      <div className="kicker"><b />{phase < 2 ? 'My startup' : 'The ecosystem'}</div>
      <h1>Swarm<br/><em>Control</em></h1>
      {phase === 1 ? <p><strong>$500</strong>Demo Day prize</p> :
        <p>{['Demo Day in Warsaw', '', 'Specialized AI teams in one place.', 'SwarmFinance will handle crypto research.'][phase]}</p>}
    </div>
  </div>
}

function Clip({ src, time, running }: { src: string; time: number; running: boolean }) {
  const ref = useRef<HTMLVideoElement>(null)
  useLayoutEffect(() => {
    const video = ref.current!
    const play = running && time >= 0
    if (!play) video.pause()
    const position = Math.max(0, time)
    if (Math.abs(video.currentTime - position) > (play ? .12 : .012)) video.currentTime = position
    if (play && video.paused && !video.ended) void video.play().catch(() => video.pause())
  }, [time, running])
  return <video ref={ref} src={src} muted playsInline preload="auto" hidden={time < 0}/>
}

export function StartupDisplay({ time, running = false }: Section) {
  const reveal = ease(time, 5.7, 6.15)
  return <div className="startup">
    {time < 3.5 && <Clip key="pitch" src={pitch} time={time} running={running}/>}
    {time < 6 && <Clip key="award" src={award} time={time - 3.5} running={running}/>}
    <div className="startup-map" style={{ opacity: reveal }}>
      <div className="startup-hub"><Network size={68}/>Swarm Control</div>
      <div className="startup-branch" style={{ transform: 'scaleY(' + ease(time, 6.3, 7.4) + ')' }}/>
      <div className="startup-team" style={{ opacity: ease(time, 7.2, 8) }}>
        <div className="startup-label">Planned integration</div>
        <Brand />
        <p>Crypto research team</p>
        <div className="startup-agents">
          {team.map((agent, i) => {
            const progress = ease(time, 9.5 + i * .55, 10.1 + i * .55)
            return <div key={agent.role} style={{ opacity: progress, transform: 'translateY(' + 30 * (1 - progress) + 'px)' }}>
              <Robot index={i}/>{agent.name}
            </div>
          })}
        </div>
      </div>
    </div>
  </div>
}
