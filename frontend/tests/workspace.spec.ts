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
  const python = existsSync('../.venv/Scripts/python.exe') ? '../.venv/Scripts/python.exe' : '../.venv/bin/python'
  execFileSync(python, ['../backend/manage.py', 'shell', '-c',
    "from research.models import MonitoringPolicy; MonitoringPolicy.objects.update(detection_enabled=True)"], {
    env: { ...process.env, DJANGO_DEBUG: '1', SQLITE_FILENAME: 'browser-test.sqlite3' }, timeout: 15000,
  })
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
      monitoring: events ? { state: 'watching', covered_seconds: 900, window_seconds: 900, threshold_pct: 3,
        reading: { start_ms: now - 900000, end_ms: now, open: .000012, last: .0000125,
          low: .000011, high: .000013, change_pct: 4.167, reached: true } }
        : { state: 'collecting', covered_seconds: 234, window_seconds: 900, threshold_pct: 3 },
      points: [[now - 900000, .000012], [now - 600000, .000011], [now - 300000, .000013], [now, .0000125]],
      summary: { symbol, minutes: +minutes, start_ms: now - 900000, end_ms: now, open: .000012, last: .0000125,
        samples: 4, realized_volatility_pct: 19.25, max_drawdown_pct: -8.333,
        pool: { base: 'BONK', quote: 'WSOL', dex: 'orca', address: 'example-pool', minutes: +minutes,
          url: 'https://www.geckoterminal.com/solana/pools/example-pool', liquidity_usd: 100000,
          volume_usd: null, buys: 0, sells: 12, retrieved_at: '2026-12-13T21:13:00Z' },
        low: .000011, high: .000013, change_pct: 4.167, change_24h_pct: -1.5, market_cap: 10000000, volume_24h: 300000,
        move: { from_ms: now - 600000, to_ms: now - 300000, change_pct: 18.182 } },
      report: analyzed && !events ? { minutes: +minutes, status: phase, answer: phase === 'answered' ? 'Sample BONK report' : phase === 'partial' ? 'Measured BONK' : '', observed_ms: now,
        peers: phase === 'partial' ? [{ coin_id: 'solana', symbol: 'SOL', change_pct: 1.361,
          source: 'https://www.coingecko.com/en/coins/solana' }] : [],
        analysis: phase === 'partial' ? ['The reversal erased the earlier gain.'] : [],
        searched: true, evidence: { start_ms: now - 900000, move: { from_ms: now - 600000, to_ms: now - 300000, change_pct: 18.182 } },
        findings: phase === 'partial' ? [] : [{ text: 'Sample catalyst', published_at: new Date(now - 750000).toISOString(),
          sources: [{ kind: 'web', url: 'https://example.org/update', title: 'Update' }] }] } : null,
      history: events ? [1, 2, 3].map(n => ({
        id: n, event_id: n, minutes: 15, observed_ms: now - 170000 * n, status: n === 2 ? 'partial' : 'answered',
        evidence: { start_ms: now - 170000 * n - 900000, open: .000012, last: .0000125, change_pct: 4.167 },
        findings: n === 1 ? [{ text: 'Sample announcement', published_at: new Date(now - 360000).toISOString(),
          sources: Array.from({ length: 5 }, (_, i) => ({
            kind: 'web', url: 'https://example.org/' + i, title: 'Source ' + i,
          })) }] : [],
      })) : [],
    } })
  })
  await button('Charts').click()
  await expect(button('Turn off')).toBeDisabled()
  await button('Turn on').click()
  await expect(page.locator('.feedControl')).toContainText('Monitoring on')
  await button('Turn off').click()
  await expect(page.locator('.feedControl')).toContainText('Monitoring is off')
  await button('Turn on').click()
  await expect(button('Turn off')).toBeEnabled()
  await page.locator('.feedControl').screenshot({ path: info.outputPath('monitoring.png') })
  await button('BONK').click()
  await button('15 min').click()
  await expect(button('15 min')).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('.quote')).toContainText('0.0000125')
  await expect(page.locator('.marketEvidence')).toContainText('BONK/WSOL')
  await expect(page.locator('.swapCounts')).toContainText('Buys 0')
  await expect(page.locator('.riskStats').last()).toContainText('—')
  await expect(page.locator('.poolHeading a')).toHaveAttribute('href', /geckoterminal.com\/solana\/pools\/example-pool/)
  await expect(page.getByRole('progressbar', { name: 'Collecting prices' })).toHaveAttribute('aria-valuenow', '26')
  await page.locator('.analyst').screenshot({ path: info.outputPath('bonk-monitor.png') })
  await button('Analyze now').click()
  await expect(page.locator('.analyst')).toContainText('Sample BONK report')
  await expect(page.locator('.analyst .catalysts')).toContainText('Sample catalyst')
  await expect(page.locator('.analyst .catalysts a')).toHaveAttribute('href', 'https://example.org/update')
  await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '100')
  events = true
  await button('1 hour').click()
  await expect(page.locator('.liveReading')).toContainText('BONK rose (+4.167%)')
  await expect(page.locator('.liveReading')).toContainText('Pullback from the high')
  await expect(page.locator('.analyst')).toContainText('Sample announcement')
  await expect(page.locator('.plot button')).toHaveCount(3)
  await page.locator('.plot').getByRole('button', { name: /Cause unverified/ }).click()
  await expect(page.getByRole('dialog')).toContainText('No dated source confirmed')
  await expect(page.locator('.reportDialog article a')).toHaveCount(0)
  await page.keyboard.press('Escape')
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
  phase = 'partial'
  await button('1 day').click()
  await expect(page.locator('.analyst')).toContainText('Cause unverified')
  await expect(page.locator('.marketReading')).toContainText('The reversal erased the earlier gain.')
  await page.locator('.analyst summary').click()
  await expect(page.locator('.analyst')).toContainText('Measured BONK')
  await expect(page.locator('.analyst .peerMoves')).toContainText('SOL · +1.361%')
  await page.locator('.analyst').screenshot({ path: info.outputPath('comparison.png') })
  await expect(button('Analyze now')).toHaveCount(0)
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
    "from research.discovery import comparison; from research.models import SolanaAsset; " +
    "assets=list(SolanaAsset.objects.filter(pk__in=['bonk','dogwifcoin'])); " +
    "table=comparison('Compare by volume', assets, [dict(chart,coin_id=a.pk,start_ms=1797199100000,volume_24h=1000+i) for i,a in enumerate(assets)],15); " +
    "patch('research.worker.reply', side_effect=lambda ctx, role, *args, **kw: dict(answer=role+' findings',charts=[chart],comparison=table if role=='coordinator' else None)).start(); run_once()"
  execFileSync(python, ['../backend/manage.py', 'shell', '-c', teamStub], {
    env: { ...process.env, DJANGO_DEBUG: '1', SQLITE_FILENAME: 'browser-test.sqlite3', OPENAI_API_KEY: '', COINGECKO_API_KEY: '' },
    timeout: 15000,
  })
  await expect(page.getByRole('log')).toContainText('coordinator findings', { timeout: 8000 })
  await expect(page.locator('.agent-answer').filter({ hasText: 'researcher findings' })).toContainText('Nova')
  await expect(page.getByRole('log')).toContainText('market findings')
  await expect(page.getByRole('log')).toContainText('The move partly retraced')
  await expect(page.getByRole('table')).toContainText('BONK')
  await expect(page.getByRole('table')).toContainText('WIF')
  await expect(page.locator('.comparison')).toContainText('Metric leader')
  await page.setViewportSize({ width: 360, height: 780 })
  await expect(page.getByRole('table')).toBeVisible()
  expect(await page.locator('.messages').evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true)
  expect(await page.locator('.comparisonScroll').evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true)
  await page.locator('.comparisonScroll').screenshot({ path: info.outputPath('compare.png') })
  await page.reload()
  await button('Chat history').click()
  await button('@Nova SOL news').click()
  await expect(page.locator('.agent-answer')).toHaveCount(4)
  await expect(page.getByRole('table')).toHaveCount(1)
  await page.setViewportSize({ width: 1280, height: 900 })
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
