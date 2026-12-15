import { expect, test } from '@playwright/test'
import { resolve } from 'node:path'
import { copy } from '../src/copy'

test.use({ channel: 'msedge', viewport: { width: 360, height: 800 } })

for (const language of ['en', 'uk', 'pl'] as const) test('private event panel and history ' + language, async ({ page }) => {
  const t = copy[language]
  const end = Date.UTC(2026, 11, 14, 12)
  const summary = { start_ms: end - 900000, end_ms: end, minutes: 15, symbol: 'SOL',
    low: 100, high: 104, open: 100, last: 104, change_pct: 4, market_cap: null, volume_24h: null,
    move: { from_ms: end - 600000, to_ms: end, change_pct: 4 } }
  const history = [1, 0].map(day => ({
    id: 21 + day, event_id: 7 + day, minutes: 15, observed_ms: end - 86400000 * day,
    status: 'answered', evidence: summary, analysis: ['Event ' + (21 + day)],
    findings: [{ text: 'Announcement', published_at: new Date(end).toISOString(),
      sources: Array.from({ length: 5 }, (_, i) => ({ kind: 'web', url: 'https://example.org/' + i, title: 'Source ' + i })) }],
  }))
  const sent: number[] = []
  const chat = { id: 1, title: 'SOL · #21 · Why?', updated: new Date().toISOString(), pinned: false, report_id: 21 }
  const thread = { ...chat, messages: [{ id: 1, text: 'Why?', target: 'movement',
    attempt: { id: 1, status: 'answered', result: { answer: 'Private reply' } } }] }
  await page.route('**/*', route => {
    const request = route.request()
    const path = new URL(request.url()).pathname
    if (path === '/' || path.startsWith('/assets/')) {
      return route.fulfill({ path: resolve('dist', path === '/' ? 'index.html' : path.slice(1)) })
    }
    if (path === '/api/chats/' && request.method() === 'POST') {
      sent.push(request.postDataJSON().report_id)
      return route.fulfill({ json: thread })
    }
    const data: Record<string, unknown> = {
      '/api/auth/session/': { username: 'demo', csrfToken: 'test' },
      '/api/profile/': { names: {}, language, avatar: 0 },
      '/api/chats/': sent.length ? [chat] : [], '/api/chats/1/': thread,
      '/api/assets/': [{ name: 'Solana', coin_id: 'solana', symbol: 'SOL', listed: true }],
      '/api/monitoring/': { active: true, available: true, threshold_pct: 3, ai_limit: 0 },
      '/api/charts/by-id/solana/1440/': { history, summary, source: 'https://example.org',
        points: [[end - 900000, 100], [end - 600000, 101], [end, 104]] },
    }
    return route.fulfill({ json: data[path] ?? {} })
  })
  const click = (name: string) => page.getByRole('button', { name, exact: true }).click()
  await page.goto('https://demo.invalid/')
  await click(t.charts)
  await expect(page.locator('.reportList h4')).toHaveCount(2)
  const marker = page.locator('.plot button').filter({ hasText: '5' })
  await marker.click()
  const panel = page.getByRole('dialog')
  await expect(panel).toContainText('Event 21')
  await expect(panel.locator('article a')).toHaveCount(5)
  await panel.locator('textarea').fill('Why?')
  await click(t.send)
  await expect(panel).toContainText('Private reply')
  await panel.locator('textarea').fill('Another question')
  for (const size of t.panelSizes.split(',').reverse()) {
    await click(size)
    await expect(panel).toContainText('Private reply')
    await expect(panel.locator('textarea')).toHaveValue('Another question')
    expect(await panel.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true)
  }
  await page.keyboard.press('Escape')
  await marker.click()
  await expect(panel.locator('textarea')).toHaveValue('')
  await expect(panel).not.toContainText('Private reply')
  await page.keyboard.press('Escape')
  await page.locator('.reportList button').last().click()
  await expect(panel).toContainText('Event 22')
  await page.keyboard.press('Escape')
  await click(t.chat)
  await click(t.history)
  await click(chat.title)
  await expect(page.getByRole('log')).toContainText('Private reply')
  expect(sent).toEqual([21])
})
