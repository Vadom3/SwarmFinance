import { expect, test } from '@playwright/test'
import { execFileSync } from 'node:child_process'
import { existsSync } from 'node:fs'

test.use({ browserName: 'chromium', channel: 'msedge' })

test('personal chat, history, agent name and profile persist', async ({ page }, info) => {
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  const password = 'Test-only!River_' + crypto.randomUUID().slice(0, 8)
  const username = 'owner_' + crypto.randomUUID()
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('http://127.0.0.1:5174/')
  await button('Create account').click()
  await page.getByLabel('Username').fill(username)
  await page.locator('#password').fill(password)
  await button('Create account').click()
  await expect(page.locator('.agents article')).toHaveCount(4)
  await page.screenshot({ path: info.outputPath('mobile.png'), fullPage: true })
  await button('What can you do?').click()
  await expect(page.getByRole('log')).toContainText('BONK')
  await button('Compare BONK and WIF').click()
  await button('Ask an agent').first().click()
  await page.getByRole('dialog').getByRole('button', { name: /Researcher/ }).click()
  await expect(page.locator('textarea')).toHaveValue('@Researcher Compare BONK and WIF')
  await button('Choose a Solana token').click()
  await page.getByRole('searchbox').fill('dogwifhat')
  await page.getByRole('dialog').getByRole('button', { name: /WIF/ }).click()
  await expect(page.locator('textarea')).toHaveValue('@Researcher Compare BONK and WIF $WIF[dogwifcoin] ')
  await page.locator('textarea').fill('@Researcher Compare BONK and WIF')
  let analyzed = false
  let events = false
  let phase = 'answered'
  await page.route('**/api/charts/**', route => {
    const [, id, minutes] = route.request().url().match(/charts\/by-id\/([\w-]+)\/(\d+)/)!
    const symbol = id === 'bonk' ? 'BONK' : 'SOL'
    if (route.request().method() === 'POST') analyzed = true
    const now = 1797200000000
    return route.fulfill({ json: {
      source: 'https://www.coingecko.com/en/coins/bonk',
      points: [[now - 900000, .000012], [now - 600000, .000011], [now - 300000, .000013], [now, .0000125]],
      summary: { symbol, minutes: +minutes, start_ms: now - 900000, end_ms: now, open: .000012, last: .0000125,
        samples: 4, realized_volatility_pct: 19.25, max_drawdown_pct: -8.333,
        pool: { base: 'BONK', quote: 'WSOL', dex: 'orca', address: 'example-pool', minutes: +minutes,
          url: 'https://www.geckoterminal.com/solana/pools/example-pool', liquidity_usd: 100000,
          volume_usd: null, buys: 0, sells: 12, retrieved_at: '2026-12-13T21:13:00Z' },
        low: .000011, high: .000013, change_pct: 4.167, change_24h_pct: -1.5, market_cap: 10000000, volume_24h: 300000,
        move: { from_ms: now - 600000, to_ms: now - 300000, change_pct: 18.182 } },
      report: analyzed ? { status: phase, answer: phase === 'answered' ? 'Sample BONK report' : '', observed_ms: now } : null,
      history: events ? [1, 2].map(n => ({
        id: n, event_id: n, minutes: 15, observed_ms: now - 170000 * n, status: 'answered',
        evidence: { start_ms: now - 170000 * n - 900000, open: .000012, last: .0000125, change_pct: 4.167 },
        findings: n === 1 ? [{ text: 'Sample announcement', published_at: new Date(now - 360000).toISOString(),
          sources: Array.from({ length: 5 }, (_, i) => ({
            kind: 'web', url: 'https://example.org/' + i, title: 'Source ' + i,
          })) }] : [],
      })) : [],
    } })
  })
  await button('Charts').click()
  await button('BONK').click()
  await button('15 min').click()
  await expect(button('15 min')).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('.quote')).toContainText('0.0000125')
  await expect(page.locator('.marketEvidence')).toContainText('BONK/WSOL')
  await expect(page.locator('.swapCounts')).toContainText('Buys 0')
  await expect(page.locator('.riskStats').last()).toContainText('—')
  await expect(page.locator('.poolHeading a')).toHaveAttribute('href', /geckoterminal.com\/solana\/pools\/example-pool/)
  await button('Analyze now').click()
  await expect(page.locator('.analyst')).toContainText('Sample BONK report')
  await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '100')
  events = true
  await button('1 hour').click()
  await expect(page.locator('.plot button')).toHaveCount(2)
  await page.locator('.plot button').filter({ hasText: '5' }).click()
  await expect(page.getByRole('dialog')).toContainText('Sample announcement')
  await expect(page.locator('.reportDialog article a')).toHaveCount(5)
  await page.screenshot({ path: info.outputPath('event.png') })
  await page.keyboard.press('Escape')
  await page.locator('.reportList button').last().click()
  await expect(page.getByRole('dialog')).toContainText('No relevant dated news')
  await page.keyboard.press('Escape')
  events = false
  phase = 'running'
  await button('1 day').click()
  await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '55')
  phase = 'failed'
  await button('1 hour').click()
  await expect(page.locator('.analyst')).toContainText('Analysis failed')
  await expect(page.getByRole('progressbar')).toHaveCount(0)
  phase = 'answered'
  await button('15 min').click()
  await expect(page.locator('.plot button')).toHaveCount(1)
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390)
  await page.screenshot({ path: info.outputPath('charts.png'), fullPage: true })
  await page.locator('.plot').getByRole('button', { name: 'Largest price step' }).click()
  await expect(page.getByRole('dialog')).toContainText('Sample BONK report')
  await button('Draft a question in Chat').click()
  await expect(page.locator('textarea')).toHaveValue(/@Researcher Compare BONK and WIF\nAnalyze.*news.*\$BONK\[bonk\].*15 min/)
  await expect(page.getByRole('log').locator('.mine')).toHaveCount(0)
  await button('Edit name · Researcher').click()
  await page.getByLabel('Edit name', { exact: true }).filter({ visible: true }).and(page.locator('input')).fill('Nova')
  await button('Save').click()
  await page.getByRole('combobox').selectOption('x')
  await page.locator('textarea').fill('@Nova SOL news')
  const saved = page.waitForResponse(r => r.url().endsWith('/api/chats/') && r.request().method() === 'POST')
  await button('Send').click()
  expect((await (await saved).json()).messages[0].attempt.search_mode).toBe('x')
  await expect(page.getByRole('log')).toContainText('→ Nova')
  await expect(page.getByRole('log')).toContainText('Question queued')
  const python = existsSync('../.venv/Scripts/python.exe') ? '../.venv/Scripts/python.exe' : '../.venv/bin/python'
  const stub = "from unittest.mock import patch; from research.worker import run_once; " +
    "patch('research.worker.answer', return_value=dict(answer='Browser test reply', model='test', snapshot=None, " +
    "search_provider='x_api',sources=[dict(url='https://x.com/sample/status/123',title='@sample',published_at='2026-12-10T12:00:00Z')], citations=[dict(at=18,source=0)])).start(); run_once()"
  execFileSync(python, ['../backend/manage.py', 'shell', '-c', stub], {
    env: { ...process.env, DJANGO_DEBUG: '1', SQLITE_FILENAME: 'browser-test.sqlite3', OPENAI_API_KEY: '', COINGECKO_API_KEY: '' },
    timeout: 15000,
  })
  await expect(page.locator('.agent-answer p')).toHaveText('Browser test reply[1]', { timeout: 8000 })
  await expect(page.locator('.citation')).toHaveAttribute('href', 'https://x.com/sample/status/123')
  await expect(page.locator('.sources a')).toContainText('@sample')
  await expect(page.locator('.sources time')).toHaveAttribute('datetime', '2026-12-10T12:00:00Z')
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390)
  await page.screenshot({ path: info.outputPath('search.png') })
  await expect(page.locator('.agent-answer > strong')).toHaveText('Nova')
  await button('Chat history').click()
  await button('Pin').click()
  await expect(button('Unpin')).toBeEnabled()
  await page.reload()
  await expect(page.getByText('Nova', { exact: true })).toBeVisible()
  await page.setViewportSize({ width: 1280, height: 900 })
  await page.screenshot({ path: info.outputPath('desktop.png') })
  await button('Chat history').click()
  await button('Unpin').click()
  await page.getByRole('searchbox').fill('other')
  await expect(page.getByText('No chats found')).toBeVisible()
  await page.getByRole('searchbox').fill('sol')
  await button('@Nova SOL news').click()
  await expect(page.locator('.agent-answer p')).toHaveText('Browser test reply[1]')
  await expect(page.locator('.sources a')).toHaveAttribute('href', 'https://x.com/sample/status/123')
  await page.locator('textarea').fill('Follow up')
  await button('Send').click()
  await expect(page.getByRole('log')).toContainText('Follow up')
  const teamStub = "from unittest.mock import patch; from research.worker import run_once; " +
    "patch('research.worker.load_context').start(); " +
    "chart=dict(symbol='BONK',minutes=15,open=.000012,last=.0000125,change_pct=4.167,end_ms=1797200000000," +
    "source='https://www.coingecko.com/en/coins/bonk',marked_step=dict(change_pct=18.182,outcome='partial')); " +
    "patch('research.worker.reply', side_effect=lambda ctx, role, *args, **kw: dict(answer=role+' findings',charts=[chart])).start(); run_once()"
  execFileSync(python, ['../backend/manage.py', 'shell', '-c', teamStub], {
    env: { ...process.env, DJANGO_DEBUG: '1', SQLITE_FILENAME: 'browser-test.sqlite3', OPENAI_API_KEY: '', COINGECKO_API_KEY: '' },
    timeout: 15000,
  })
  await expect(page.getByRole('log')).toContainText('coordinator findings', { timeout: 8000 })
  await expect(page.locator('.agent-answer').filter({ hasText: 'researcher findings' })).toContainText('Nova')
  await expect(page.getByRole('log')).toContainText('market findings')
  await expect(page.getByRole('log')).toContainText('The move partly retraced')
  await page.reload()
  await button('Chat history').click()
  await button('@Nova SOL news').click()
  await expect(page.locator('.agent-answer')).toHaveCount(4)
  await button('New chat').click()
  await expect(page.getByRole('log')).not.toContainText('Follow up')
  await button('Chat history').click()
  await button('Delete').click()
  const confirmation = page.getByRole('dialog', { name: 'Delete this conversation permanently?' })
  await expect(confirmation).toContainText('@Nova SOL news')
  await page.keyboard.press('Escape')
  await expect(button('Delete')).toBeFocused()
  await expect(button('@Nova SOL news')).toBeVisible()
  await button('Delete').click()
  await confirmation.getByRole('button', { name: 'Delete', exact: true }).click()
  await expect(page.getByText('No chats found')).toBeVisible()
  await button('Close').click()
  await button('Profile').click()
  await expect(page.locator('.usage tbody tr').first().locator('td')).toHaveText(['2', '0'])
  await button('Today').click()
  await expect(page.locator('.usageBars span')).toHaveCount(24)
  await button('30 days').click()
  await expect(page.locator('.usageBars span')).toHaveCount(30)
  await page.getByRole('slider').press('Home')
  await expect(page.getByRole('slider')).toHaveAttribute('aria-valuenow', '0')
  await button('Avatar 2').click()
  await page.getByRole('combobox').selectOption('pl')
  await expect(button('Czat')).toBeEnabled()
  await page.getByRole('combobox').selectOption('uk')
  await expect(button('Чат')).toBeEnabled()
  await page.reload()
  await button('Що ти вмієш?').click()
  await expect(page.getByRole('log')).toContainText('Вітаю')
  await page.setViewportSize({ width: 360, height: 800 })
  await button('Профіль').click()
  await expect(page.locator('.usage')).toContainText('Вхідні токени')
  await expect(page.locator('.usageBars span')).toHaveCount(7)
  await page.screenshot({ path: info.outputPath('usage.png'), fullPage: true })
  await expect(button('Аватар 2')).toHaveAttribute('aria-pressed', 'true')
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360)
  const next = 'Switched!Violet_Track_' + crypto.randomUUID().slice(0, 8)
  await page.getByLabel('Поточний пароль').fill(password)
  await page.getByLabel('Новий пароль').fill(next)
  await page.getByLabel('Підтвердити пароль').fill(next)
  await button('Змінити пароль').click()
  await expect(page.getByRole('status')).toContainText('Пароль змінено')
  await button('Вийти').click()
  await page.getByLabel('Username').fill(username)
  await page.locator('#password').fill(next)
  await button('Sign in').click()
  await expect(button('Що ти вмієш?')).toBeVisible()
})
