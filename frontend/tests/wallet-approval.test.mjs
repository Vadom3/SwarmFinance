import { test } from 'node:test'
import assert from 'node:assert/strict'
import { base58 } from '@scure/base'
import { waitForApproval } from '../src/walletApproval.ts'

const mainnet = 'solana:5eykt4UsFv8P8NJdTREpY1vzqKqZKvdp'
const publicKey = new Uint8Array(32).fill(17)
const address = base58.encode(publicKey)
const granted = mainnet + ':' + address
const stalled = () => new Promise(() => {})

function fixture(t, accounts = [granted]) {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const listeners = new Map()
  const controller = new AbortController()
  const session = { sessionScopes: { [mainnet]: { accounts } } }
  const core = {
    status: 'connecting',
    provider: { getSession: async () => session },
    on(name, fn) {
      listeners.set(name, fn)
      return () => listeners.delete(name)
    },
  }
  function approve() {
    core.status = 'connected'
    listeners.get('stateChanged')?.('connected')
    listeners.get('wallet_sessionChanged')?.(session)
    t.mock.timers.tick(1001)
  }
  t.after(() => assert.equal(listeners.size, 0))
  return { approve, controller, start: (connect = stalled) => waitForApproval({ core }, connect, controller.signal) }
}

test('phone approval completes pairing even when connect never returns', async t => {
  const { start, approve } = fixture(t)
  const pending = start()
  await Promise.resolve()
  approve()
  assert.equal(await pending, address)
})

test('normal Wallet Standard approval wins without waiting for fallback', async t => {
  const { start } = fixture(t)
  assert.equal(await start(async () => ({ accounts: [{ address, publicKey, chains: ['solana:mainnet'] }] })), address)
})

for (const accounts of [[], [granted, granted], ['other:' + address], [mainnet + ':invalid']]) {
  test('ignore missing or ambiguous grant ' + JSON.stringify(accounts).length, async t => {
    const { start, approve, controller } = fixture(t, accounts)
    const pending = start()
    approve()
    await new Promise(resolve => setImmediate(resolve))
    controller.abort()
    await assert.rejects(pending, { name: 'AbortError' })
  })
}

test('late phone approval cannot complete a cancelled request', async t => {
  const { start, approve, controller } = fixture(t)
  const pending = start()
  controller.abort()
  approve()
  await assert.rejects(pending, { name: 'AbortError' })
})
