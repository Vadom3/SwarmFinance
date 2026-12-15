import { test, expect } from '@playwright/test'
import { resolve } from 'node:path'

test.use({ channel: 'msedge' })

for (const mobile of [false, true]) test('MetaMask browser SDK ' + (mobile ? 'mobile' : 'desktop'), async ({ browser }) => {
  const page = await browser.newPage(mobile ? {
    viewport: { width: 360, height: 800 }, isMobile: true, hasTouch: true,
    userAgent: 'Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Mobile Safari/537.36',
  } : {})
  let loaded = false
  let signedIn = true
  await page.routeWebSocket(/.*/, () => {})
  await page.route('**/*', route => {
    const url = new URL(route.request().url())
    const path = url.pathname
    if (url.hostname !== 'demo.invalid') return route.abort()
    if (path === '/') return route.fulfill({ path: resolve('dist/index.html'),
      headers: { 'Content-Security-Policy': 'sandbox allow-scripts allow-same-origin' } })
    if (path.startsWith('/assets/')) {
      if (path.startsWith('/assets/metaMask-')) loaded = true
      return route.fulfill({ path: resolve('dist', path.slice(1)) })
    }
    const data: Record<string, unknown> = {
      '/api/auth/session/': { username: signedIn ? 'demo' : null, csrfToken: 'test' },
      '/api/profile/': { names: {}, language: 'en', avatar: 0 },
      '/api/chats/': [],
    }
    return route.fulfill({ json: data[path] ?? {} })
  })
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  try {
    await page.goto('https://demo.invalid/')
    await button('Profile').click()
    const connect = button('Connect · MetaMask')
    await expect(connect).toBeVisible()
    signedIn = false
    await connect.click()
    await expect(page.locator('.walletPanel')).toContainText('Could not verify your SwarmFinance session')
    signedIn = true
    expect(loaded).toBe(false)
    for (let attempt = 0; attempt < 2; attempt++) {
      await connect.click()
      if (mobile) {
        await expect(button('Open MetaMask')).toBeVisible()
        await expect(page.locator('mm-install-modal')).toHaveCount(0)
        await button('Cancel').click()
      } else {
        const modal = page.locator('mm-install-modal')
        await expect(modal.locator('#sdk-mm-qrcode svg')).toBeVisible()
        await modal.locator('.closeButton').click()
        await expect(modal).toBeHidden()
      }
      await expect(connect).toBeVisible()
      await expect(page.locator('.walletPanel code')).toHaveCount(0)
    }
    expect(loaded).toBe(true)
  } finally { await page.close() }
})
