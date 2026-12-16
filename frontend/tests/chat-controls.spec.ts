import { expect, test } from '@playwright/test'
import { resolve } from 'node:path'
import { copy } from '../src/copy'

test.use({ channel: 'msedge', viewport: { width: 360, height: 800 } })

for (const language of ['en', 'uk', 'pl'] as const) test('demo limits in chat and charts ' + language, async ({ page }) => {
  const t = copy[language]
  const chat = { id: 1, title: 'Analyze SOL', updated: new Date().toISOString(), pinned: false }
  const attempt = { id: 1, status: 'failed', error_code: 'budget' }
  const end = Date.UTC(2026, 11, 14, 12)
  const report = { ...attempt, event_id: null, minutes: 1440, observed_ms: end }
  const summary = { start_ms: end - 86400000, end_ms: end, minutes: 1440, symbol: 'SOL',
    low: 100, high: 104, open: 100, last: 104, change_pct: 4, market_cap: null, volume_24h: null,
    move: { from_ms: end - 600000, to_ms: end, change_pct: 4 } }
  const data: Record<string, unknown> = {
    '/api/auth/session/': { username: 'demo', csrfToken: 'test' },
    '/api/profile/': { names: {}, language, avatar: 0 },
    '/api/chats/': [chat],
    '/api/chats/1/': { ...chat, messages: [{ id: 1, target: 'coordinator', text: chat.title, attempt }] },
    '/api/assets/': [{ name: 'Solana', coin_id: 'solana', symbol: 'SOL', listed: true }],
    '/api/monitoring/': { active: false, available: true, threshold_pct: 3, ai_limit: 0 },
    '/api/charts/by-id/solana/1440/': { history: [report], report, summary, source: 'https://example.org',
      points: [[summary.start_ms, 100], [end - 600000, 101], [end, 104]] },
  }
  await page.route('**/*', route => {
    const path = new URL(route.request().url()).pathname
    if (path === '/' || path.startsWith('/assets/')) {
      return route.fulfill({ path: resolve('dist', path === '/' ? 'index.html' : path.slice(1)) })
    }
    return route.fulfill({ json: data[path] ?? {} })
  })
  await page.goto('https://demo.invalid/')
  const click = (name: string) => page.getByRole('button', { name, exact: true }).click()
  const demo = page.getByRole('link', { name: t.watchDemo })
  await expect(demo).toHaveAttribute('href', '/demo/')
  await expect(demo).toHaveAttribute('target', '_blank')
  for (const width of [320, 391, 641, 821, 1440, 360]) {
    await page.setViewportSize({ width, height: 800 })
    await expect(demo).toBeInViewport({ ratio: 1 })
    expect(await page.locator('header').evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true)
  }
  await click(t.history)
  await click(chat.title)
  await expect(page.getByRole('log')).toContainText(t.budgetLimit)
  await click(t.charts)
  await expect(page.locator('.reportProgress')).toContainText(t.budgetLimit)
  await expect(page.locator('.reportList')).toContainText(t.budgetLimit)
  await page.mouse.wheel(0, 1200)
  await expect(demo).toBeInViewport()
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360)
  await click(t.profile)
  await expect(demo).toBeInViewport()
})

test('guests can watch the demo from either auth form', async ({ page }) => {
  await page.route('**/*', route => {
    const path = new URL(route.request().url()).pathname
    if (path === '/api/auth/session/') return route.fulfill({ json: { username: null, csrfToken: 'test' } })
    if (path.endsWith('.mp4')) return route.abort()
    return route.fulfill({ path: resolve('dist', path === '/' ? 'index.html' : path.slice(1)) })
  })
  await page.goto('https://demo.invalid/')
  await expect(page.getByRole('heading', { name: 'Welcome back' })).toBeVisible()
  const demo = page.getByRole('link', { name: 'Watch demo' })
  await expect(demo).toBeInViewport()
  await page.locator('.switch button').click()
  await expect(demo).toHaveAttribute('href', '/demo/')
  await page.setViewportSize({ width: 1440, height: 800 })
  await expect(demo).toBeInViewport()
})

test('clarify, stop, retry and copy on a phone', async ({ page }) => {
  const chat = { id: 1, title: 'Which asset?', updated: new Date().toISOString(), pinned: false }
  const prompt = 'Select one asset'
  const actions: string[] = []
  let attempt = { id: 1, status: 'waiting_input', result: { answer: prompt },
    exchanges: [] as { prompt: string, reply: string }[] }
  await page.addInitScript(() => Object.defineProperty(navigator, 'clipboard', {
    value: { writeText: async (text: string) => { document.body.dataset.copied = text } },
  }))
  await page.route('**/*', route => {
    const request = route.request()
    const path = new URL(request.url()).pathname
    if (path === '/' || path.startsWith('/assets/')) {
      return route.fulfill({ path: resolve('dist', path === '/' ? 'index.html' : path.slice(1)) })
    }
    if (path.startsWith('/api/research/')) {
      if (request.method() === 'POST') {
        const { action, text } = request.postDataJSON()
        actions.push(action)
        if (action === 'clarify') attempt.exchanges.push({ prompt, reply: text })
        if (action === 'retry') attempt.id++
        attempt.status = action === 'stop' ? 'stopped' : 'queued'
      } else if (attempt.id === 2) {
        attempt.status = 'answered'
        attempt.result = { answer: 'Saved findings' }
      }
      return route.fulfill({ json: attempt })
    }
    const data: Record<string, unknown> = {
      '/api/auth/session/': { username: 'demo', csrfToken: 'test' },
      '/api/profile/': { names: {}, language: 'en', avatar: 0 },
      '/api/chats/': [chat],
      '/api/chats/1/': { ...chat, messages: [{ id: 1, target: 'coordinator', text: chat.title, attempt }] },
    }
    return route.fulfill({ json: data[path] ?? {} })
  })
  const click = (name: string) => page.getByRole('button', { name, exact: true }).click()
  await page.goto('https://demo.invalid/')
  await click('Chat history')
  await click(chat.title)
  await expect(page.getByRole('log')).toContainText(prompt)
  await page.locator('textarea').fill('$BONK')
  await click('Send')
  await expect(page.getByRole('log')).toContainText('$BONK')
  await click('Stop research')
  await click('Retry request')
  await click('Copy answer')
  await expect(page.locator('body')).toHaveAttribute('data-copied', 'Saved findings')
  await page.reload()
  await click('Chat history')
  await click(chat.title)
  await expect(page.getByRole('log')).toContainText('$BONK')
  await expect(page.getByRole('log')).toContainText('Saved findings')
  expect(actions).toEqual(['clarify', 'stop', 'retry'])
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360)
})
