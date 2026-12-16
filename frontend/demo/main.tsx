import { createRoot } from 'react-dom/client'
import {
  Captions, Check, ChevronLeft, ChevronRight, Expand, EyeOff, MonitorUp,
  MousePointer2, Pause, Play, RotateCcw, Timer,
} from 'lucide-react'
import { Brand } from '../src/ui/identity'
import { Stage } from './Stage'
import { duration, formatTime, lineIndex, lines, readyUntil, scenes, slow } from './timeline'
import { usePlayback, expand } from './playback'
import './studio.css'

const output = new URLSearchParams(location.search).has('output')
if (output) document.title = 'SwarmFinance · Audience'
const number = (i: number) => String(i + 1).padStart(2, '0')

function Prompter({ time, index, seek }: { time: number; index: number; seek: (time: number) => void }) {
  const cue = lineIndex(Math.min(time, readyUntil - 0.001))
  const line = lines[cue]
  const next = lines[cue + 1]
  const section = scenes[index]
  const words = line.text.split(' ')
  const word = Math.floor((time - line.start) * words.length / (line.end - line.start))
  const track = lines.filter(item => item.start >= section.start && item.start < section.end)
  return <aside className="prompter">
    <div className="prompt-top">
      <strong><Captions size={20} /> {slow ? 'Natural pace' : 'Teleprompter'}</strong>
      <span><EyeOff size={14} /> Private</span>
    </div>
    <div className="speech">
      <div className="speech-time">
        <time>{formatTime(line.start)}</time>
        <div className="speech-jump">
          {track.map(item => <button key={item.start}
            onClick={() => seek(item.start)} aria-current={line === item}
            aria-label={'Jump to ' + formatTime(item.start)} title={item.text} />)}
        </div>
      </div>
      <p className="current-line">{words.map((text, i) =>
        <span key={i} className={i === word ? 'spoken' : ''}>{text}{' '}</span>)}</p>
      <div className="next-line">
        {next && next.start < readyUntil
          ? <><small>Up next</small><p>{next.text}</p></>
          : <><small>End of preview</small><p>Hold until {formatTime(readyUntil)}.</p></>}
      </div>
    </div>
    <div className="direction">
      <MousePointer2 size={18} />
      <span>{section.cue}</span>
    </div>
  </aside>
}

function Studio() {
  const { time, index, countdown, running, command, windowState, openOutput, seek } = usePlayback(output)
  const scene = scenes[index]
  const done = time >= readyUntil
  const play = done ? 'Replay' : running ? 'Pause' : 'Play'
  const stage = <Stage running={running} time={time} index={index} />
  if (output) return <main className="audience" onDoubleClick={expand}>{stage}</main>
  return <main className="studio">
    <header>
      <div className="studio-title"><Brand /><span>Demo Studio</span></div>
      <div className="studio-actions">
        {windowState === 'blocked' && <span role="alert">Allow pop-ups to open the audience window.</span>}
        <button type="button" className="expand" onClick={expand} title="Full screen (F)" aria-label="Full screen">
          <Expand size={18} />
        </button>
        <button type="button" className="output-button" onClick={openOutput}>
          {windowState === 'open' ? <Check size={18} /> : <MonitorUp size={18} />}
          {windowState === 'open' ? 'Show audience window' : 'Open audience window'}
        </button>
      </div>
    </header>
    <div className="workspace">
      <Prompter time={time} index={index} seek={seek} />
      <section className="preview">
        {stage}
        {countdown > 0 && <div className="countdown">{countdown}</div>}
      </section>
      <section className="transport" aria-label="Playback controls">
        <div className="transport-row">
          <div className="section-title">
            <span>{number(index)} <i>/ {scenes.length}</i></span>
            <strong>{scene.title}</strong>
          </div>
          <div className="buttons">
            <button onClick={() => command('r')} title="Reset (R)" aria-label="Reset"><RotateCcw size={19} /></button>
            <button onClick={() => command('ArrowLeft')} disabled={index === 0} title="Previous section" aria-label="Previous section">
              <ChevronLeft size={24} />
            </button>
            <button className="play" onClick={() => command(' ')} aria-label={play} title={play + ' (Space)'}>
              {running ? <Pause size={21} fill="currentColor" /> : <Play size={21} fill="currentColor" />}
            </button>
            <button onClick={() => command('ArrowRight')} disabled={!scenes[index + 1]?.ready} title="Next section" aria-label="Next section">
              <ChevronRight size={24} />
            </button>
            <button className="count" title="Start from zero after a private 3-second countdown" disabled={running}
              aria-label="Start with countdown" onClick={() => command('count')}><Timer size={18} /> 3s</button>
          </div>
          <div className="counter">
            <time>{formatTime(time)} <i>/ {formatTime(readyUntil)}</i></time>
            <span>{done ? 'Preview complete' : formatTime(Math.ceil(readyUntil - time)) + ' left'}</span>
          </div>
        </div>
        <input aria-label="Seek preview" type="range" min={0} max={readyUntil} step={0.01} value={time}
          style={{ backgroundSize: (time / readyUntil * 100) + '% 4px, 100% 4px' }}
          onChange={event => seek(Number(event.target.value))} />
        <div className="filmstrip">
          <div className="track-info"><span>Full demo</span><time>{formatTime(duration)}</time></div>
          <div className="track">
            {scenes.map((item, i) => <button key={item.id} className={index === i ? 'selected' : ''}
              style={{ flex: item.end - item.start }} disabled={!item.ready} onClick={() => seek(item.start)}
              title={formatTime(item.start) + ' · ' + item.title + (item.ready ? '' : ' (planned)')}
              aria-label={item.title + (item.ready ? '' : ' (planned)')}>{number(i)}</button>)}
          </div>
        </div>
      </section>
      <footer>
        <span><b />{scenes.filter(item => item.ready).length} of {scenes.length} sections available</span>
        <span className="keys"><kbd>Space</kbd> Play / pause <kbd>R</kbd> Reset <kbd>F</kbd> Full screen</span>
      </footer>
    </div>
  </main>
}

createRoot(document.getElementById('root')!).render(<Studio />)
