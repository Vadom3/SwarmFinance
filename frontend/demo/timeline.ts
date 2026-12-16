import narration from '../../docs/demo/teleprompter.srt?raw'
import slowNarration from '../../docs/demo/teleprompter-slow.srt?raw'

export type Scene = {
  id: string
  title: string
  start: number
  end: number
  cue: string
  ready: boolean
}

export type Line = { start: number; end: number; text: string }

export const duration = 180

const params = new URLSearchParams(location.search)
const overview: Scene = {
  id: 'agents', title: 'How the AI team works', start: 17, end: 52, ready: true,
  cue: 'Follow CoinGecko data into the two parallel reports. Charts has its own monitoring agent.',
}
export const scenes: Scene[] = [
  {
    id: 'intro', title: 'Meet SwarmFinance', start: 0, end: 17, ready: true,
    cue: 'Chat opens automatically at 00:05 with all four agent cards.',
  },
  overview,
  {
    id: 'case', title: 'Why did SOL fall?', start: 52, end: 87, ready: true,
    cue: 'Send at 01:03. Watch both reports, then hold the answer and point to Charts.',
  },
  {
    id: 'charts', title: 'Listed tokens and chart markers', start: 87, end: 123, ready: true,
    cue: 'Select SOL, trace the illustrative move and open the marker at 01:44. Hold on the linked news.',
  },
  {
    id: 'followup', title: 'Ask about the move', start: 123, end: 139, ready: true,
    cue: 'Send the follow-up at 02:08. Compare the news timestamp with the start of the drop.',
  },
  {
    id: 'plans', title: 'Planned tiers · Free and Pro', start: 139, end: 152, ready: true,
    cue: 'Introduce Free, then highlight the paid Pro subscription at 02:26.',
  },
  {
    id: 'ecosystem', title: 'Where SwarmFinance goes next', start: 152, end: 168, ready: true,
    cue: 'Show the pitch and prize, then explain the planned crypto research team.',
  },
  {
    id: 'closing', title: 'Thanks for watching!', start: 168, end: duration, ready: true,
    cue: 'Hold both QR codes still and unobstructed until 03:00.',
  },
]

const review = scenes.findIndex(scene => params.has(scene.id) && scene.ready)
if (review >= 0) {
  for (const scene of scenes.slice(review + 1)) scene.ready = false
}
export const startTime = scenes[review]?.start ?? 0
export const readyUntil = scenes.find(scene => !scene.ready)?.start ?? duration

function timestamp(value: string) {
  const [hours, minutes, seconds, milliseconds] = value.split(/[:,]/).map(Number)
  return hours * 3600 + minutes * 60 + seconds + milliseconds / 1000
}

function parseTrack(track: string): Line[] {
  return track.trim().split(/\r?\n\s*\r?\n/).map(block => {
    const [number, timing, ...words] = block.split(/\r?\n/)
    const [start, end] = timing.split(/\s+-->\s+/).map(timestamp)
    const text = words.join(' ').trim()
    if (!(start >= 0 && start < end && end <= duration) || !text) {
      throw new Error(`Invalid teleprompter cue ${number}`)
    }
    return { start, end, text }
  })
}

export const slow = params.has('slow')
export const lines = parseTrack(slow ? slowNarration : narration)

export function formatTime(seconds: number): string {
  const whole = Math.max(0, Math.floor(seconds))
  const pad = (value: number) => String(value).padStart(2, '0')
  return `${pad(Math.floor(whole / 60))}:${pad(whole % 60)}`
}

function indexAt(track: { start: number }[], time: number) {
  // Hold a sentence through the subtitle gap until the next one starts.
  for (let i = track.length - 1; i > 0; i--) {
    if (time >= track[i].start) return i
  }
  return 0
}

export function lineIndex(time: number): number {
  return indexAt(lines, time)
}

export function sceneIndex(time: number): number {
  return indexAt(scenes, time)
}
