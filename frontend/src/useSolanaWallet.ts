import { useEffect, useRef, useState } from 'react'
import { getWallets } from '@wallet-standard/app'
import type { Wallet, WalletAccount, WalletWithFeatures } from '@wallet-standard/base'
import type { StandardConnectFeature, StandardDisconnectFeature, StandardEventsFeature } from '@wallet-standard/features'
import { base58 } from '@scure/base'

type Provider = WalletWithFeatures<StandardConnectFeature & StandardEventsFeature & StandardDisconnectFeature>
type Notice = 'walletCancelled' | 'walletError' | 'walletDetached' | 'walletRevoked' | 'walletMismatch' | 'walletSaveError'

function compatible(wallet: Wallet): wallet is Provider {
  const { features } = wallet
  return wallet.chains.some(chain => chain.startsWith('solana:')) &&
    'standard:connect' in features && 'standard:disconnect' in features && 'standard:events' in features
}

function addressOf(accounts: readonly WalletAccount[]) {
  return accounts.find(account => account.chains.some(chain => chain.startsWith('solana:')) &&
    account.publicKey.length === 32 && base58.encode(Uint8Array.from(account.publicKey)) === account.address)?.address
}

export function useSolanaWallet(saved: string | undefined, save: (address: string) => Promise<boolean>) {
  const [saving, setSaving] = useState(false)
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

  function watch(provider: Provider, address: string, id: number) {
    active.current = provider
    unsubscribe.current = provider.features['standard:events'].on('change', change => {
      if (id !== revision.current) return
      if (!compatible(provider) || change.accounts && addressOf(change.accounts) !== address) clear('walletRevoked')
    })
  }

  useEffect(() => {
    // Only resume access already exposed by the wallet. Never start a pairing on load.
    if (!saved || active.current || remote.current || notice || saving) return
    for (const provider of providers) {
      try {
        if (addressOf(provider.accounts) !== saved) continue
        watch(provider, saved, ++revision.current)
        setConnection({ provider, address: saved })
        return
      } catch { clear('walletError'); return }
    }
  }, [saved, providers, notice, saving])

  async function connect(selected?: Provider) {
    if (active.current || remote.current || saving) return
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
      if (saved && address !== saved) {
        clear('walletMismatch')
        void provider.features['standard:disconnect'].disconnect().catch(() => {})
        return
      }
      watch(provider, address, id)
      finishPairing()
      if (!saved) {
        setSaving(true)
        const ok = await save(address)
        setSaving(false)
        if (id !== revision.current) return
        if (!ok) {
          clear('walletSaveError')
          void provider.features['standard:disconnect'].disconnect().catch(() => {})
          return
        }
      }
      setConnection({ provider, address })
    } catch (error) {
      if (id === revision.current) clear((error as {code?: number})?.code === 4001 ||
        (error instanceof Error && /cancel|reject|declin|denied/i.test(error.message)) ? 'walletCancelled' : 'walletError')
    }
  }

  async function disconnect() {
    if (saving) return
    setSaving(true)
    const ok = await save('')
    setSaving(false)
    if (!ok) return setNotice('walletSaveError')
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
  return { saved, saving, providers, metaMask, pending, connection, notice, connect, disconnect, cancel, openApp }
}
