import { expect, test } from '@playwright/test'
import { resolve } from 'node:path'

test.use({ channel: 'msedge', viewport: { width: 360, height: 800 } })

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
