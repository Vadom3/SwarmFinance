import { ChartSpline, Check, Radar } from 'lucide-react'
import { Brand } from '../src/ui/identity'
import { ease } from './Motion'
import type { Section } from './Stage'
import './plans.css'

const plans = [
  { name: 'Free', icon: ChartSpline, subtitle: 'On demand',
    features: ['Token charts', 'Limited AI research', 'Follow-up questions'] },
  { name: 'Pro', icon: Radar, subtitle: 'Paid subscription',
    features: ['Everything in Free', 'More AI research', 'Ongoing investigations'] },
]

export function Plans({ time }: Section) {
  const pro = time >= 7
  return <div className="intro-scene">
    <div className="wordmark"><Brand /></div>
    <div className="flow-caption plan-caption">
      <div className="kicker"><b /> Business model</div>
      <h1>Free<br/><em>+ Pro</em></h1>
      <p style={{ opacity: 1 - ease(time, 6.6, 7) + ease(time, 7, 7.4) }}>
        {pro ? 'Agents keep watching for sharp price moves.' : 'Ask about a token when you need an answer.'}
      </p>
    </div>
  </div>
}

export function PlanComparison({ time }: Section) {
  return <div className="plan-board">
    <div className="plan-label">Planned tiers</div>
    <div className="plan-grid">
      {plans.map(({name, icon: Icon, subtitle, features}, index) => {
        const progress = ease(time, index * .24, index * .24 + .6)
        const start = index ? 7 : 1.8
        const active = time >= start && (index === 1 || time < 7)
        return <section key={name} data-active={active} style={{
          opacity: progress, transform: 'translateY(' + 36 * (1 - progress) + 'px)',
        }}>
          <Icon size={80} strokeWidth={1.6} />
          <h2>{name}</h2>
          <p>{subtitle}</p>
          <ul>{features.map((feature, i) => <li key={feature}
            style={{ opacity: .46 + .54 * ease(time, start + i * .85, start + i * .85 + .45) }}>
            <Check size={36}/>{feature}
          </li>)}</ul>
        </section>
      })}
    </div>
  </div>
}
