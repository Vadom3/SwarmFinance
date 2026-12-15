import { Activity, Pause, Play } from 'lucide-react'
import type { Labels } from './models'
import { Button } from './ui/controls'
import type { useMonitoring } from './useMonitoring'

export function MonitoringControls({ feed, pending, error, request, t }:
  ReturnType<typeof useMonitoring> & { t: Labels }) {
  return <section className="feedControl" aria-label={t.feedTitle} aria-busy={pending}>
    <div>
      <strong><Activity size={17} />{t.feedTitle}</strong>
      {feed && !error && <>
        <span role="status">{!feed.active ? t.feedOff : feed.available ? t.feedOn : t.feedPaused} · {t.ranges.split(',')[0]} · ±{feed.threshold_pct}%</span>
        <small>{t.feedScope} · {feed.ai_limit ? t.feedLimit + ' ' + feed.ai_limit : t.feedNoAI}</small>
      </>}
      {error && <span role="alert">{t.feedUnknown}</span>}
    </div>
    {error ? <Button onClick={() => request()}>{t.reload}</Button> :
      feed && <div className="feedButtons">
        <Button disabled={pending || feed.active} onClick={() => request(true)}>
          <Play size={15}/>{t.feedStart}
        </Button>
        <Button disabled={pending || !feed.active} onClick={() => request(false)}>
          <Pause size={15}/>{t.feedStop}
        </Button>
      </div>}
  </section>
}
