import { useEffect, useRef, useState } from 'react'
import { getWallets } from '@wallet-standard/app'
import type { Wallet, WalletAccount, WalletWithFeatures } from '@wallet-standard/base'
import type { StandardConnectFeature, StandardDisconnectFeature, StandardEventsFeature } from '@wallet-standard/features'
import { base58 } from '@scure/base'

type Provider = WalletWithFeatures<StandardConnectFeature & StandardEventsFeature & StandardDisconnectFeature>
type Notice = 'walletCancelled' | 'walletError' | 'walletDetached' | 'walletRevoked'

function compatible(wallet: Wallet): wallet is Provider {
  const { features } = wallet
  return wallet.chains.some(chain => chain.startsWith('solana:')) &&
    'standard:connect' in features && 'standard:disconnect' in features && 'standard:events' in features
}

function addressOf(accounts: readonly WalletAccount[]) {
  return accounts.find(account => account.chains.some(chain => chain.startsWith('solana:')) &&
    account.publicKey.length === 32 && base58.encode(Uint8Array.from(account.publicKey)) === account.address)?.address
}

export function useSolanaWallet() {
  const [providers, setProviders] = useState<Provider[]>([])
  const [pending, setPending] = useState<string>()
  const remote = useRef(false)
  const [link, setLink] = useState<string>()
  const stopLinks = useRef<(() => void) | undefined>(undefined)
  const [connection, setConnection] = useState<{ provider: Provider; address: string }>()
  const [notice, setNotice] = useState<Notice>()
  const revision = useRef(0)
  const active = useRef<Provider | undefined>(undefined)
  const unsubscribe = useRef<(() => void) | undefined>(undefined)

  function finishPairing() {
    stopLinks.current?.()
    stopLinks.current = undefined
    setLink(undefined)
    setPending(undefined)
  }

  function clear(message?: Notice) {
    revision.current++
    remote.current = false
    active.current = undefined
    unsubscribe.current?.()
    unsubscribe.current = undefined
    setConnection(undefined)
    finishPairing()
    setNotice(message)
  }

  useEffect(() => {
    const registry = getWallets()
    function refresh() {
      const list = registry.get().filter(compatible)
      setProviders(list)
      if (!remote.current && active.current && !list.includes(active.current)) clear('walletRevoked')
    }
    const added = registry.on('register', refresh)
    const removed = registry.on('unregister', refresh)
    refresh()
    return () => {
      revision.current++
      added()
      removed()
      unsubscribe.current?.()
      stopLinks.current?.()
      if (remote.current) void active.current?.features['standard:disconnect'].disconnect().catch(() => {})
      active.current = undefined
    }
  }, [])

  async function connect(selected?: Provider) {
    if (active.current || remote.current) return
    remote.current = !selected
    const id = ++revision.current
    setNotice(undefined)
    setPending(selected?.name ?? 'MetaMask')
    try {
      const sdk = selected ? undefined : await (await import('./metaMask')).metaMaskClient()
      if (id !== revision.current) return
      const provider = selected ?? sdk?.getWallet()
      if (!provider || !compatible(provider)) return clear('walletError')
      stopLinks.current = sdk?.core.on('display_uri', uri => {
        if (revision.current === id && uri.startsWith('metamask://connect/mwp?p=')) setLink(uri)
      })
      active.current = provider
      const { accounts } = await provider.features['standard:connect'].connect()
      if (id !== revision.current) return
      const address = addressOf(accounts)
      if (!address) return clear(accounts.length ? 'walletError' : 'walletCancelled')
      unsubscribe.current = provider.features['standard:events'].on('change', change => {
        if (id !== revision.current) return
        if (!compatible(provider) || change.accounts && addressOf(change.accounts) !== address) clear('walletRevoked')
      })
      setConnection({ provider, address })
      finishPairing()
    } catch (error) {
      if (id === revision.current) clear((error as {code?: number})?.code === 4001 ||
        (error instanceof Error && /cancel|reject|declin|denied/i.test(error.message)) ? 'walletCancelled' : 'walletError')
    }
  }

  async function disconnect() {
    const provider = active.current
    clear()
    const id = revision.current
    try { await provider?.features['standard:disconnect'].disconnect() }
    catch { if (id === revision.current) setNotice('walletDetached') }
  }

  const metaMask = providers.find(p => p.name.toLowerCase() === 'metamask')
  function cancel() {
    const provider = remote.current ? active.current : undefined
    clear('walletCancelled')
    void provider?.features['standard:disconnect'].disconnect().catch(() => {})
  }

  const openApp = link ? () => window.location.assign(link) : undefined
  return { providers, metaMask, pending, connection, notice, connect, disconnect, cancel, openApp }
}
