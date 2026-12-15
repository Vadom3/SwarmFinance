import { expect, test } from '@playwright/test'
import { resolve } from 'node:path'
import { base58 } from '@scure/base'
import { copy } from '../src/copy'

test.use({ channel: 'msedge' })

for (const language of ['en', 'uk', 'pl'] as const) for (const width of [360, 1280]) {
  test(`optional wallet, profile totals and chat access ${language} ${width}`, async ({ page }) => {
    const t = copy[language]
    const address = base58.encode(new Uint8Array(32).fill(17))
    await page.setViewportSize({ width, height: 800 })
    const requests: string[] = []
    let saved = ''
    await page.route('**/*', route => {
      const request = route.request()
      const path = new URL(request.url()).pathname
      if (path === '/' || path.startsWith('/assets/')) {
        return route.fulfill({ path: resolve('dist', path === '/' ? 'index.html' : path.slice(1)) })
      }
      if (path === '/api/profile/' && request.method() === 'PATCH') {
        expect(request.postDataJSON()).toEqual({ wallet_address: saved ? '' : address })
        saved = request.postDataJSON().wallet_address
      } else requests.push(request.url() + request.postData() + JSON.stringify(request.headers()))
      const area = { completed: 3, openai: 4, inputs: 100, cached: 10, outputs: 20, searches: 1, gecko: 2,
        cache_hits: 0, failures: 0, nano_usd: 1000000, priced: 1, unknown: 0, x: 0 }
      const data: Record<string, unknown> = {
        '/api/auth/session/': { username: 'demo', csrfToken: 'test' },
        '/api/profile/': { names: {}, language, avatar: 0, wallet_address: saved },
        '/api/chats/': [],
        '/api/profile/usage/': { days: 7, start: '2026-12-09T00:00:00Z', as_of: '2026-12-15T12:00:00Z',
          areas: { chat: area, charts: { ...area, completed: 2 } }, series: [] },
      }
      return route.fulfill({ json: data[path] ?? {} })
    })
    const button = (name: string) => page.getByRole('button', { name, exact: true })
    const wallet = page.locator('.walletPanel')
    await page.goto('https://demo.invalid/')
    await expect(button(t.help)).toBeVisible()
    await expect(page.locator('.agents')).toContainText(t.movement)
    await button(t.profile).click()
    await expect(wallet).toContainText(t.metaMaskHint)
    await expect(page.locator('.usage tbody tr').first().locator('td')).toHaveText(['3', '2'])
    await page.evaluate(address => {
      let n = 0
      const chains = ['solana:mainnet']
      const account = { chains, publicKey: new Uint8Array(32).fill(17), address }
      const provider = { name: 'Test wallet', chains, accounts: [], features: {
        'standard:connect': { connect: async () => {
          n++
          if (n === 1) throw { code: 4001 }
          if (n === 2) return { accounts: [{ ...account, address: 'invalid' }] }
          if (n === 3) await new Promise<void>(done => window.addEventListener('late', () => done(), { once: true }))
          return { accounts: [account] }
        } },
        'standard:events': { on: (_: string, fn: Function) => {
          const change = () => fn({ accounts: [] })
          window.addEventListener('revoke', change)
          return () => window.removeEventListener('revoke', change)
        } },
        'standard:disconnect': { disconnect: async () => { document.body.dataset.disconnected = 'yes' } },
      } }
      window.dispatchEvent(new CustomEvent('wallet-standard:register-wallet', {
        detail: ({ register }: { register: Function }) => register(provider),
      }))
    }, address)
    const connect = button(t.walletConnect + ' · Test wallet')
    await connect.click()
    await expect(wallet).toContainText(t.walletCancelled)
    await connect.click()
    await expect(wallet).toContainText(t.walletError)
    await connect.click()
    await button(t.walletCancel).click()
    await page.evaluate(() => window.dispatchEvent(new Event('late')))
    await expect(wallet).not.toContainText(address)
    await connect.click()
    await expect(wallet.locator('code')).toHaveText(address)
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)
    await button(t.chat).click()
    await button(t.profile).click()
    await expect(wallet.locator('code')).toHaveText(address)
    await page.evaluate(() => window.dispatchEvent(new Event('revoke')))
    await expect(wallet).toContainText(t.walletRevoked)
    await expect(wallet).toContainText(t.walletSaved)
    await expect(wallet.getByRole('button')).toHaveCount(1)
    await expect(wallet).not.toContainText(t.metaMaskHint)
    await button(t.walletForget).click()
    await connect.click()
    await button(t.walletDisconnect).click()
    await expect(page.locator('body')).toHaveAttribute('data-disconnected', 'yes')
    await expect(wallet).not.toContainText(address)
    await connect.click()
    await expect(wallet.locator('code')).toHaveText(address)
    await page.reload()
    await button(t.profile).click()
    await expect(wallet).toContainText(t.walletSaved)
    await expect(wallet.locator('code')).toHaveText(address)
    await expect(wallet.getByRole('button')).toHaveCount(1)
    await expect(button(t.walletForget)).toBeVisible()
    await expect(wallet).not.toContainText(t.metaMaskHint)
    await page.evaluate(address => {
      const chains = ['solana:mainnet']
      const provider = { name: 'Authorized', chains,
        accounts: [{ chains, address, publicKey: new Uint8Array(32).fill(17) }],
        features: {
          'standard:connect': { connect: () => { throw Error('Unexpected pairing') } },
          'standard:disconnect': { disconnect: async () => {} },
          'standard:events': { on: () => () => {} },
        } }
      window.dispatchEvent(new CustomEvent('wallet-standard:register-wallet', {
        detail: ({ register }: { register: Function }) => register(provider),
      }))
    }, address)
    await expect(button(t.walletDisconnect)).toBeVisible()
    await expect(wallet).toContainText('Authorized')
    await page.reload()
    await button(t.profile).click()
    await button(t.walletForget).click()
    await expect(wallet.locator('code')).toHaveCount(0)
    await expect(button(t.walletConnect + ' · MetaMask')).toBeVisible()
    await expect(wallet).toContainText(t.metaMaskHint)
    await page.reload()
    await button(t.profile).click()
    await expect(wallet).not.toContainText(address)
    await button(t.chat).click()
    await expect(button(t.help)).toBeVisible()
    expect(requests.join('')).not.toContain(address)
  })
}
