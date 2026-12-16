import { ChartNoAxesCombined, Newspaper, Plus } from 'lucide-react'
import { solCase, solFrames } from './solCase'
import { Brand } from '../src/ui/identity'
import { ease, Pointer } from './Motion'
import { ProductChat } from './ProductChat'
import type { Section } from './Stage'
import './question.css'

const question = solCase.question
const focusAt = 1
const sendAt = 11

function draftAt(time: number) {
  // Leave a short pause at the question mark before typing the news request.
  const split = question.indexOf('?') + 1
  const count = time < 6.8
    ? Math.min(split, Math.floor((time - 1.48) * split / 4.93))
    : split + Math.floor((time - 6.8) * (question.length - split) / 1.94)
  return question.slice(0, Math.max(0, count))
}

export function ChatQuestion({ time }: Section) {
  return <div className="intro-scene">
    <div className="wordmark"><Brand /></div>
    <QuestionCopy time={time} reveal={ease(time, 0, 0.4)} />
  </div>
}

export function QuestionCopy({ time, reveal }: { time: number; reveal: number }) {
  return <div className="question-copy" style={{ opacity: reveal, transform: 'translateY(' + 30 * (1 - reveal) + 'px)' }}>
      <div className="kicker"><b /> SOL · {solCase.date}</div>
      <h1>Why did<br />SOL fall<br /><em>{solCase.drop}?</em></h1>
      <div className="question-topics">
        <span style={{ opacity: ease(time, .83, 1.35) }}><ChartNoAxesCombined /> Price data</span>
        <span style={{ opacity: ease(time, 2.4, 3) }}><Plus /> <Newspaper /> News</span>
      </div>
  </div>
}

export function QuestionChat({ time }: Section) {
  const sent = time >= sendAt + .39
  const thread = !sent ? undefined : time < sendAt + 1.19 ? solFrames.queued : solFrames.researching
  return <>
    <ProductChat draft={sent ? '' : draftAt(time)} focused={time >= focusAt && !sent}
      showAuto={time >= 9 && time < 10.36} thread={thread} expand={ease(time, sendAt + .39, sendAt + 1.17)} />
    <Pointer time={time} clicks={[focusAt, sendAt]} path={[
      [-.25, 376, 386], [.26, 376, 386], [.88, 212, 377], [1.32, 212, 377],
      [1.96, 860, 300], [8.52, 860, 300], [9.18, 188, 434], [10.18, 188, 434],
      [10.85, 1167, 377], [11.39, 1167, 377], [12.02, 1072, 477],
    ]} />
  </>
}
