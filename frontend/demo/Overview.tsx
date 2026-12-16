import { Activity, ChartNoAxesCombined, Database, Globe, MessagesSquare, Newspaper, Waves } from 'lucide-react'
import { Brand, Robot } from '../src/ui/identity'
import { ease } from './Motion'
import type { Section } from './Stage'
import './overview.css'

const beats = [
  [0, 'Solana', 'tokens', 'One network. SOL and its memecoins.'],
  [5, 'Market', 'data', 'Price history and trading volume from CoinGecko.'],
  [10, 'Solana', 'pools', 'Liquidity and swap counts for one pool per token.'],
  [15, 'One', 'question', 'Two AI agents research it in parallel.'],
  [20, 'Two', 'reports', 'News and market data, side by side.'],
  [26, 'Price', 'moves', 'A separate AI agent investigates sharp price moves.'],
  [31, 'One', 'answer', 'The Coordinator brings both reports together.'],
] as const

function appear(time: number, at: number) {
  const progress = ease(time, at, at + .5)
  return { opacity: progress, transform: 'translateY(' + 22 * (1 - progress) + 'px)' }
}

export function Overview({ time }: Section) {
  const [at, title, accent, detail] = beats.filter(([start]) => time >= start).at(-1)!
  return <div className="intro-scene">
    <div className="wordmark"><Brand /></div>
    <div className="flow-caption" style={appear(time, at)}>
      <div className="kicker"><b />{at < 15 ? 'Crypto research' : at === 26 ? 'Charts' : 'AI team'}</div>
      <h1>{title}<br /><em>{accent}</em></h1>
      <p>{detail}</p>
    </div>
  </div>
}

// Draw each connection in stage coordinates so a seek restores the same frame.
function Wire({ d, time, start }: { d: string; time: number; start: number }) {
  const phase = ((time - start) / 1.65) % 1
  return <svg className="flow-wire" style={{ opacity: ease(time, start, start + .4) }} aria-hidden>
    <path d={d} stroke="#32657a" strokeWidth="4" fill="none" />
    <path d={d} pathLength="1" stroke="#62f3cb" strokeWidth="7" strokeLinecap="round"
      strokeDasharray=".13 1" strokeDashoffset={.14 - phase * 1.14} fill="none" />
  </svg>
}

function DataFlow({ time }: Section) {
  return <>
    <div className="flow-label">Solana ecosystem</div>
    <div className="flow-tokens">
      {['SOL', 'BONK', 'WIF'].map((token, i) => <div key={token} style={appear(time, .25 + i * .65)}>
        <strong>{token}</strong>{['Solana', 'Bonk', 'dogwifhat'][i]}
      </div>)}
    </div>
    {[244, 630, 1016].map(x => <Wire key={x} time={time} start={3.5}
      d={'M' + x + ' 246 C' + x + ' 330 630 265 630 355'} />)}
    <div className="flow-api" style={appear(time, 3.9)}><Database size={58} />CoinGecko API</div>
    <Wire time={time} start={4.6} d="M630 480 C630 561 340 493 340 600" />
    <Wire time={time} start={9.1} d="M630 480 C630 561 920 493 920 600" />
    <div className="flow-pair data-pair">
      <section style={appear(time, 5)}><ChartNoAxesCombined />Market data
        <span>USD prices · 24h volume</span><code>/coins/&#123;id&#125;/market_chart</code>
      </section>
      <section style={appear(time, 9.7)}><Waves />Solana onchain
        <span>Pool liquidity · Buys &amp; sells</span><code>/onchain/networks/solana/<br />tokens/&#123;mint&#125;/pools</code>
      </section>
    </div>
  </>
}

function Agents({ time }: Section) {
  const charts = time >= 26 && time < 31
  const result = time >= 31
  return <>
    <div className="flow-question"><MessagesSquare size={47} /> Your question</div>
    {[340, 920].map(x => <Wire key={x} time={time} start={15}
      d={'M630 118 C630 188 ' + x + ' 110 ' + x + ' 210'} />)}
    <div className="flow-pair agent-pair" style={{ opacity: charts ? .5 : 1 }}>
      {['Researcher', 'Market Analyst'].map((name, i) =>
        <section key={name} style={appear(time, 15.4)}>
          <Robot index={i+1} />{name}
          <span>{i ? <ChartNoAxesCombined /> : <Globe />}{i ? 'CoinGecko API' : 'Web search'}</span>
          <small>{i ? 'Price & volume trends' : 'News & announcements'}</small>
        </section>)}
    </div>
    {time < 26 && <div style={{ opacity: 1 - ease(time, 25.3, 25.9) }}>
      {[340, 920].map(x => <Wire key={x} time={time} start={17}
        d={'M' + x + ' 535 v95'} />)}
      <div className="flow-pair flow-evidence">
        <section style={appear(time, 17.8)}><Newspaper />Dated sources</section>
        <section style={appear(time, 17.8)}><ChartNoAxesCombined />Market report</section>
      </div>
    </div>}
    {[340, 920].map(x => <Wire key={x} time={time} start={30.95}
      d={'M' + x + ' 535 C' + x + ' 613 630 550 630 642'} />)}
    {result ? <div className="flow-result" style={appear(time, 31)}>
      <Robot index={0} /><div>Coordinator<span>One answer with sources</span></div>
    </div> : <div className="flow-monitor" style={appear(time, 25.7)}>
      <Robot index={3} /><div>Price Movement Analyst<span>Charts · Monitors listed tokens</span></div>
      <Activity size={80} style={{ transform: 'scaleY(' + (.8 + .2 * Math.cos(time * 5)) + ')' }} />
    </div>}
  </>
}

export function Flow(props: Section) {
  const mix = ease(props.time, 14.45, 15.25)
  return <div className="flow">
    {mix < 1 && <div style={{ opacity: 1 - mix }}><DataFlow {...props} /></div>}
    {mix > 0 && <div style={{ opacity: mix }}><Agents {...props} /></div>}
  </div>
}
