import { ArrowDownRight, ArrowUpRight, MessageSquareText } from 'lucide-react'
import { Brand } from '../src/ui/identity'
import { ProductChat } from './ProductChat'
import { Pointer, ease } from './Motion'
import { solCase } from './solCase'
import type { Section } from './Stage'
import artwork from './sol.svg'
import './intro.css'

export function Intro({ time }: Section) {
  const reveal = ease(time, 5, 5.85)
  const title = ease(time, 11, 11.5)
  const press = ease(time, 4.85, 4.95) - ease(time, 4.95, 5.16)
  return <div className="intro-scene">
    <div className="wordmark"><Brand /></div>
    <div className="intro-hook" style={{ opacity: 1 - reveal, transform: 'translateX(' + (-100 * reveal) + 'px)' }}>
      <div className="sol-art" style={{ transform: 'translateY(' + (-22 * ease(time, 0, 5)) + 'px)' }}>
        <img src={artwork} alt="" draggable="false" />
      </div>
      <div className="intro-content">
        <div className="kicker"><b /> Vadim · Age 12</div>
        <h1>Why prices<br /><em>move</em></h1>
        <div className="open-chat" style={{ transform: 'scale(' + (1 - 0.045 * press) + ')' }}>
          <MessageSquareText size={38} /> Open Chat <ArrowUpRight size={34} />
        </div>
      </div>
      <div className="snapshot">
        <div className="snapshot-top">
          <strong>Solana <span>· SOL</span></strong>
          <strong><ArrowDownRight size={64} strokeWidth={2.5} />−{solCase.drop}</strong>
        </div>
        <div className="snapshot-bottom">
          <span>{solCase.date} · Daily closes</span>
          <span>Data by CoinGecko</span>
        </div>
      </div>
      {reveal < 1 && <Pointer time={time} clicks={[4.85]} path={[[4.08, 708, 851], [4.7, 388, 721]]} />}
    </div>
    <Creator reveal={reveal} title={title} />
  </div>
}

export function Creator({ reveal, title }: { reveal: number; title: number }) {
  return <div className="intro-to-chat" style={{ opacity: reveal, transform: 'translateX(' + (110 * (1 - reveal)) + 'px)' }}>
    <div className="creator">
      <div className="kicker"><b /> SwarmFinance</div>
      <h1>Your AI<br />team</h1>
      <p>For Solana and<br /><em>its memecoins</em></p>
      <div className="hackathon" style={{ opacity: title, transform: 'translateY(' + (28 * (1 - title)) + 'px)' }}>
        Long Tail Hackathon<br /><span>CoinGecko × Superteam</span>
      </div>
    </div>
  </div>
}

export function IntroChat({ time }: Section) {
  return <>
    <ProductChat />
    <Pointer time={time} clicks={[]} path={[
      [5.86, 62, 526], [6.5, 494, 497], [10.55, 494, 497], [11.22, 647, 628],
      [14.9, 647, 628], [15.55, 376, 386],
    ]} />
  </>
}
