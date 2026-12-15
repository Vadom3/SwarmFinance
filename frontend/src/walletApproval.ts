import { base58 } from '@scure/base'
import type { SolanaClient } from '@metamask/connect-solana'
import type { WalletAccount } from '@wallet-standard/base'

const mainnet = 'solana:5eykt4UsFv8P8NJdTREpY1vzqKqZKvdp'

export function addressOf(accounts: readonly WalletAccount[]) {
  return accounts.find(account => account.chains.some(chain => chain.startsWith('solana:')) &&
    account.publicKey.length === 32 && base58.encode(Uint8Array.from(account.publicKey)) === account.address)?.address
}

// Only use a fresh, unambiguous grant from the current MetaMask session.
// With multiple accounts the Wallet Standard adapter must select the address.
function grantedAddress(session: Awaited<ReturnType<SolanaClient['core']['provider']['getSession']>>) {
  const accounts = session?.sessionScopes?.[mainnet]?.accounts
  if (accounts?.length !== 1 || !accounts[0].startsWith(mainnet + ':')) return
  const address = accounts[0].slice(mainnet.length + 1)
  if (!/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(address)) return
  if (base58.decode(address).length === 32) return address
}

export function waitForApproval(
  sdk: SolanaClient,
  connect: () => Promise<{ accounts: readonly WalletAccount[] }>,
  signal: AbortSignal,
) {
  return new Promise<string>((resolve, reject) => {
    const { core } = sdk
    let done = false
    let checking = false
    let timer: ReturnType<typeof setTimeout> | undefined
    const stop = () => {
      done = true
      clearTimeout(timer)
      offSession()
      offState()
      signal.removeEventListener('abort', abort)
    }
    const fail = (error: unknown) => { if (!done) { stop(); reject(error) } }
    const abort = () => fail(signal.reason)
    const accept = (address: string) => { if (!done) { stop(); resolve(address) } }
    // The phone may approve and close the QR dialog before connect() returns.
    // Give the adapter first choice, then check the SDK's own session once.
    function checkSession() {
      if (done || checking || timer !== undefined) return
      timer = setTimeout(async () => {
        timer = undefined
        if (done || core.status !== 'connected') return
        checking = true
        try {
          const address = grantedAddress(await core.provider.getSession())
          if (address && core.status === 'connected') accept(address)
        } catch { /* The original request can still complete. */ }
        finally { checking = false }
      }, 1000)
    }
    const offSession = core.on('wallet_sessionChanged', session => {
      if (!session?.sessionScopes?.[mainnet]) {
        clearTimeout(timer)
        timer = undefined
        return
      }
      checkSession()
    })
    const offState = core.on('stateChanged', state => {
      if (state === 'connected') checkSession()
    })
    signal.addEventListener('abort', abort, { once: true })
    if (signal.aborted) return abort()
    Promise.resolve().then(() => {
      signal.throwIfAborted()
      return connect()
    }).then(({ accounts }) => {
      const address = addressOf(accounts)
      if (address) accept(address)
      else fail(new Error(accounts.length ? 'Invalid account' : 'Cancelled'))
    }).catch(fail)
    if (core.status === 'connected') checkSession()
  })
}
