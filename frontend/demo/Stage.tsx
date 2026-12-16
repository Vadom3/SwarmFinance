import closingFrame from '../../docs/demo/closing-frame.png'
import { Ecosystem, StartupDisplay } from './Ecosystem'
import { Plans, PlanComparison } from './Plans'
import { ChartStory, ChartDisplay } from './ChartStory'
import { Overview, Flow } from './Overview'
import { useLayoutEffect, useRef, type ComponentType } from 'react'
import { Intro, IntroChat } from './Intro'
import { ChatQuestion, QuestionChat } from './ChatQuestion'
import { Tablet } from './Tablet'
import { Team, TeamChat } from './Team'
import { scenes } from './timeline'

export type Section = { time: number; length: number; running?: boolean }
type SceneView = {
  Presentation: ComponentType<Section>
  Display: ComponentType<Section> | null
}
const sections: Record<string, SceneView> = {
  closing: {
    Presentation: () => <img width={1920} height={1080} src={closingFrame} draggable={false}
      alt="Thanks for watching! Scan left to open SwarmFinance and right for Vadim’s videos on X at @pterod4ctyl. Feedback, media support and collaborations are welcome." />,
    Display: null,
  },
  ecosystem: { Presentation: Ecosystem, Display: StartupDisplay },
  plans: { Presentation: Plans, Display: PlanComparison },
  intro: { Presentation: Intro, Display: IntroChat },
  agents: { Presentation: Overview, Display: Flow },
  charts: { Presentation: ChartStory, Display: ChartDisplay },
  followup: {
    Presentation: props => <ChartStory {...props} time={props.time + 36} />,
    Display: props => <ChartDisplay {...props} time={props.time + 36} />,
  },
  case: {
    Presentation: props => caseFrame(props, ChatQuestion, Team),
    Display: props => caseFrame(props, QuestionChat, TeamChat),
  },
}

function caseFrame(props: Section, Question: ComponentType<Section>, Reports: ComponentType<Section>) {
  // Compress the wait for research to leave eight seconds to read the answer.
  if (props.time < 14) return <Question {...props} />
  const elapsed = props.time - 14
  const time = elapsed < 13 ? elapsed * 16 / 13 : elapsed + 3
  return <Reports time={time} length={24} />
}

export function Stage({ index, time, running }: { index: number; time: number; running: boolean }) {
  const box = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const observer = new ResizeObserver(entries => {
      const { width } = entries[0].contentRect
      box.current?.style.setProperty('--scale', String(width / 1920))
    })
    observer.observe(box.current!)
    return () => observer.disconnect()
  }, [])
  const scene = scenes[index]
  const view = sections[scene.id]
  if (!view) throw new Error('Missing demo section ' + scene.id)
  const { Presentation, Display } = view
  const section = { running, time: time - scene.start, length: scene.end - scene.start }
  return <div ref={box} className="screen" aria-label="Audience preview">
    <div className="canvas">
      <Presentation {...section} />
      {Display && <Tablet time={time}><Display {...section} /></Tablet>}
    </div>
  </div>
}
