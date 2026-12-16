import { Check } from 'lucide-react'
import { Brand, Robot } from '../src/ui/identity'
import { copy } from '../src/copy'
import { QuestionCopy } from './ChatQuestion'
import { ease, Pointer } from './Motion'
import { ProductChat } from './ProductChat'
import { solCase, solFrames } from './solCase'
import type { Section } from './Stage'
import './team.css'

const marketAt = 10.9
const combineAt = 12.22
const answerAt = 16
const t = copy.en

function Portrait({ index, active, done }: { index: number; active: boolean; done: boolean }) {
  return <div className="portrait" data-active={active} data-done={done}>
    <Robot index={index} />
    {done && <b><Check size={23} strokeWidth={3} /></b>}
  </div>
}

function Convergence({ time }: { time: number }) {
  return <svg className="convergence" viewBox="0 0 442 74" fill="none" aria-hidden>
    {[marketAt, combineAt].map((at, i) => {
      const curve = 'M105 1 V14 Q105 33 126 33 H200 Q221 33 221 54 V74'
      const progress = ease(time, at, at + .85)
      return <g key={at} transform={i ? 'translate(442 0) scale(-1 1)' : undefined}>
        <path d={curve} stroke="#38526a" strokeWidth="4" />
        <path d={curve} pathLength="1" stroke="#58e3b1" strokeWidth="5"
          strokeDasharray="1" strokeDashoffset={1 - progress} />
      </g>
    })}
  </svg>
}

export function Team({ time }: Section) {
  const opening = 1 - ease(time, 0, .35)
  const reveal = ease(time, .25, .85)
  const complete = time >= answerAt
  return <div className="intro-scene">
    <div className="wordmark"><Brand /></div>
    {opening > 0 && <QuestionCopy time={14} reveal={opening} />}
    <div className="team-copy" style={{ opacity: reveal, transform: 'translateY(' + 24 * (1 - reveal) + 'px)' }}>
      {time >= 20.5 ? <div className="case-next" style={{ opacity: ease(time, 20.5, 20.85) }}>
        <div className="kicker"><b /> Up next</div>
        <h1>Crypto news<br /><em>on the chart</em></h1>
      </div> : <>
      <div className="kicker"><b /> SOL · {solCase.date}</div>
      {complete ? <div className="case-result" style={{ opacity: ease(time, 16, 16.35) }}>
        <h1>Wider<br /><em>sell-off</em></h1>
        <strong>−{solCase.drop} SOL</strong>
        <p>{solCase.volumeMultiple} trading volume</p>
        <small>Daily data · CoinGecko</small>
        <p>Security fears may have fueled selling.</p>
        <p style={{ opacity: ease(time, 18, 18.5) }}>No confirmed hack.</p>
      </div> : <>
      <h1>Two specialists.<br /><em>One answer.</em></h1>
      <div className="team-flow">
        <div className="specialists">
          <div>
            <Portrait index={2} active={time < marketAt} done={time >= marketAt} />
            <strong>{t.market}</strong>
          </div>
          <div>
            <Portrait index={1} active={time < combineAt} done={time >= combineAt} />
            <strong>{t.researcher}</strong>
          </div>
        </div>
        <Convergence time={time} />
        <Portrait index={0} active={time >= combineAt && !complete} done={complete} />
        <strong>{t.coordinator}</strong>
      </div></>}</>}
    </div>
  </div>
}

export function TeamChat({ time }: Section) {
  const thread = time >= answerAt ? solFrames.complete
    : time >= combineAt ? solFrames.combining
    : time >= marketAt ? solFrames.marketReady : solFrames.researching
  const emphasis = time >= answerAt ? 'answer' : time >= combineAt ? 'combining'
    : time >= 4.7 && time < 10 ? 'parallel'
    : time >= .95 && time < 4.45 ? 'plan' : undefined
  const scroll = 268 * (ease(time, 4.38, 5.18) - ease(time, 9.91, 10.78))
  return <>
    <ProductChat thread={thread} expand={1 + .74 * ease(time, 10.02, marketAt)}
      scroll={scroll} emphasis={emphasis} />
    <Pointer time={time} clicks={[]} path={[
      [-.25, 1072, 477], [.37, 1072, 477], [1, 925, 328],
      [4.4, 925, 328], [5.06, 883, 585], [8.52, 883, 585], [9.18, 580, 585],
      [9.97, 580, 585], [10.63, 1073, 346], [13.2, 1073, 346], [13.86, 1073, 542],
      [15.65, 1073, 542], [16.3, 1122, 536], [21.45, 1122, 536], [22.25, 1038, 41],
    ]} />
  </>
}
