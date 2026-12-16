import { ExternalLink, Globe, LockKeyhole, X } from 'lucide-react'
import { Composer } from '../src/chat/Composer'
import { MessageLog } from '../src/chat/Conversation'
import { getTeam, type Thread } from '../src/models'
import { Navigation } from '../src/Navigation'
import { copy } from '../src/copy'
import { Choices } from '../src/ui/controls'
import { Brand } from '../src/ui/identity'
import { LinePlot } from '../src/ui/LinePlot'
import { SourceMark } from '../src/ChartReports'
import type { SavedReport } from '../src/useChart'
import { ease, Pointer } from './Motion'
import { ProductChat, ProductSurface } from './ProductChat'
import { coverage, solFrames } from './solCase'
import type { Section } from './Stage'
import styles from './chart-story.css?inline'

const t = copy.en
const noop = () => {}
const tokens = ['SOL', 'BONK', 'WIF']
const colors = ['#58e6b4', '#ffb85b', '#b598ff']
const beats = [
  [0, 'Listed', 'tokens', 'Switch between Solana and its memecoins.'],
  [5, 'CoinGecko', 'API', 'Price history and trading volume in the app.'],
  [10, 'Price', 'alert', 'A sharp move prompts a search for relevant news.'],
  [14, 'Open the', 'marker', 'See what the analyst found.'],
  [18, 'Read the', 'report', 'Compare the timing of the move and the news.'],
  [25, 'Check the', 'source', 'The article gives context. Timing alone cannot prove cause.'],
  [31, 'One', 'view', 'The chart, the analysis and the original source.'],
  [36, 'Ask the', 'analyst', 'How soon after the news did SOL fall?'],
  [42.5, '11 minutes', 'later', '22:34 · News published\n22:45 · Drop begins'],
  [47, 'Assess', 'the risk', 'Check the timeline before reacting to a headline.'],
] as const

export function ChartStory({ time }: Section) {
  const [at, title, accent, detail] = beats.filter(([start]) => time >= start).at(-1)!
  return <div className="intro-scene">
    <div className="wordmark"><Brand /></div>
    <div className="flow-caption" style={{ opacity: ease(time, at, at + .38) }}>
      <div className="kicker"><b /> Charts</div>
      <h1 style={{ fontSize: title.length > 7 ? 84 : 102 }}>{title}<br/><em>{accent}</em></h1>
      <p style={{ whiteSpace: 'pre-line', fontSize: at === 42.5 ? 35 : undefined }}>{detail}</p>
    </div>
  </div>
}

// Synthetic five-minute samples. Index 204 is 23:00 UTC in a 06:00–06:00 window.
function series(anchors: number[], seed: number) {
  return Array.from({ length: 289 }, (_, i) => {
    const x = i / 3
    const a = Math.floor(x)
    const p = x - a
    const trend = anchors[a] + ((anchors[a + 1] ?? anchors[a]) - anchors[a]) * p
    return trend + (i % 3 ? Math.sin(i * seed) * .12 : 0)
  })
}
function curve(knots: [number, number][], seed: number) {
  const anchors = Array.from({ length: 97 }, (_, i) => {
    const right = knots.findIndex(([at]) => at >= i)
    const [b, end] = knots[right]
    if (b === i) return end
    const [a, start] = knots[right - 1]
    return start + (end - start) * (i - a) / (b - a) + .24 * Math.sin(seed * i)
  })
  const values = series(anchors, seed)
  const low = Math.min(...values)
  const high = Math.max(...values)
  return values.map(v => 12 + 76 * (high - v) / (high - low))
}
const sol = curve([[0,62],[11,63],[19,61],[27,61.8],[34,60],[48,61.5],[58,60.5],[67,60],[68,57.6],[74,58.4],[80,57.1],[89,59],[96,58.6]], 1.7)
const bonk = curve([[0,18],[15,17],[34,18.3],[51,17.1],[65,17.8],[80,16.3],[96,16.9]], 2.4)
const article = {
  published_at: '2026-12-04T22:34:00Z',
  text: 'Crypto prices fell across the market as investors worried about future threats to wallet security.',
  sources: [{ ...coverage, kind: 'web' as const }],
}
const report: SavedReport = {
  id: 1, event_id: 1, status: 'answered', minutes: 15,
  observed_ms: Date.parse('2026-12-04T23:00:00Z'), findings: [article],
}
const marker = { index: 204, label: 'SOL · Open event report', icon: <SourceMark report={report}/>, onSelect: noop }

const question = 'How soon after the news did SOL fall?'
const team = getTeam(t, {})
function exchange(answered: boolean): Thread {
  return {
    id: 2, pinned: false, updated: '', title: question,
    messages: [{ id: 2, target: 'movement', text: question, attempt: {
      id: 2, search_mode: 'off', error_code: '', status: answered ? 'answered' : 'queued',
      result: answered ? {
        agents: ['movement'], synthesis: false, stage: 'complete',
        answer: 'The article appeared at 22:34 UTC. SOL started falling at 22:45, 11 minutes later. The timing alone cannot tell us whether the news caused the drop.',
        sources: [],
      } : null,
    } }],
  }
}
const waiting = exchange(false)
const answered = exchange(true)

function FollowUp({ time }: { time: number }) {
  const sent = time >= 41.3
  const pending = sent && time < 42.5
  const draft = sent ? '' : question.slice(0, Math.floor(question.length * ease(time, 37.55, 40.3)))
  return <section className="eventChat" data-typing={time >= 37.25 && !sent}>
    <h3><LockKeyhole size={24}/> {t.privateEvent}</h3>
    <small>{t.eventSaved}</small>
    {sent && <MessageLog t={t} busy={pending} team={team} thread={pending ? waiting : answered}
      control={async () => false} onAttempt={noop}>{null}</MessageLog>}
    <Composer value={draft} onChange={noop} onSend={noop} busy={pending} sendLabel={t.send}
      placeholder={t.eventQuestion} note={t.movement}/>
  </section>
}

function ChartView({ time }: { time: number }) {
  const selected = time >= 3.35
  const i = selected ? 0 : 1
  const draw = selected ? ease(time, 3.35, 5.5) : 1
  const open = time >= 17.28
  return <ProductSurface>
    <style>{styles}</style>
    <div className="desk chart-story" lang="en" inert>
      <Navigation logo={<Brand />} t={t} avatar={0} active="charts" busy={false} onNavigate={noop}/>
      <div className="charts">
        <h1>Charts</h1>
        <Choices className="assets" options={tokens} selected={tokens[i]} onSelect={noop} label={s => s}
          render={s => <><span style={{ background: colors[tokens.indexOf(s)] }}/>{s}</>}/>
        <div className="chartBox">
          <div className="row"><h2>{selected ? 'Solana' : 'Bonk'}</h2>
            <Choices className="periods" options={t.ranges.split(',')} selected="1 day" onSelect={noop} label={s => s}/>
          </div>
          <div className="quote">{selected ? '$58.60' : '$0.00000169'} <span className="down">{selected ? '−5.48%' : '−6.11%'} · 1 day</span></div>
          <div className="chartSource">USD · Dec 4–5, 2026</div>
          <div style={{ clipPath: draw === 1 ? undefined : 'inset(0 ' + (100 - draw * 100) + '% 0 0)' }}>
            <LinePlot line={selected ? sol : bonk} color={colors[i]} markers={time >= 13 ? [marker] : []}/>
          </div>
          <div className="row"><span>Dec 4 · 06:00 UTC</span><span>Dec 5 · 06:00 UTC</span></div>
          <div className="watch">Price Movement Analyst · {time < 10 ? 'Watching for price moves' : time < 13 ? 'Checking news for this move…' : 'Report ready · 1 source'}</div>
        </div>
      </div>
      {open && <div className="event-shade" style={{ opacity: ease(time, 17.28, 17.6) }}>
        <section className="event-card reportDialog" style={{ transform: 'translateY(' + 40 * (1 - ease(time,17.28,17.7)) + 'px)' }}>
          <div className="row"><strong>SOL · Detected movement</strong><X/></div>
          <div className="report-scroll" style={{ transform: 'translateY(' + (-490 * ease(time, 36, 36.85)) + 'px)' }}>
          <h2>−4.00% · 15 min</h2>
          <div>Dec 4 · 22:45–23:00 UTC · $60.00 → $57.60</div>
          <div className="catalysts">
            <h3>Possible reasons for the move</h3>
            <article><small>Before the move · Dec 4, 22:34 UTC</small>
              <p>{article.text}</p>
              <a href={coverage.url} target="_blank" rel="noreferrer"><Globe/> nasdaq.com · {coverage.title} <ExternalLink/></a>
            </article>
            <div className="caution">Timing alone cannot establish the cause.</div>
          </div>
          {time >= 36 && <FollowUp time={time}/>}
          </div>
        </section>
      </div>}
    </div>
  </ProductSurface>
}

export function ChartDisplay({ time }: Section) {
  return <>
    {time < .55 ? <ProductChat thread={solFrames.complete} expand={1.74} emphasis="answer"/> : <ChartView time={time}/>}
    <Pointer time={time} clicks={[.25, 3.1, 17, 37.25, 41]} path={[
      [-.25,1038,41],[.58,1038,41],[1.35,627,184],[2.43,627,184],[3,215,184],[3.56,215,184],
      [4.1,138,507],[6,740,472],[9.8,740,472],[10.7,833,608],[13.2,833,608],
      [14,960,630],[16.4,960,630],[16.93,860,444 + sol[204] * 2.8],[17.4,860,444 + sol[204] * 2.8],
      [18,1020,345],[22,1020,345],[23,976,586],[27,976,586],[28,1140,700],
      [36.45,1140,700],[37.16,374,668],[37.56,374,668],[38,950,500],
      [40.3,950,500],[40.93,1025,668],[41.32,1025,668],[42,1108,547],
    ]}/>
  </>
}
