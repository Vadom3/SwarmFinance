import { QrCode, Wallet } from 'lucide-react'
import type { Labels } from './models'
import type { useSolanaWallet } from './useSolanaWallet'
import { Button } from './ui/controls'

export function WalletPanel({ wallet, t }: { wallet: ReturnType<typeof useSolanaWallet>; t: Labels }) {
  const { providers, metaMask, pending, connection, notice } = wallet
  return <section className="walletPanel">
    <h2><Wallet size={19}/> {t.walletTitle}</h2>
    <p>{t.walletHint}</p>
    {wallet.saving ? <p role="status">{t.walletSaving}</p> : connection ? <>
      <div role="status"><strong>{connection.provider.name}</strong><code dir="ltr">{connection.address}</code></div>
      <Button onClick={wallet.disconnect}>{t.walletDisconnect}</Button>
    </> : pending ? <>
      <p role="status">{t.walletPending} · {pending}</p>
      {wallet.openApp && <Button variant="action" onClick={wallet.openApp}>{t.openMetaMask}</Button>}
      <Button onClick={wallet.cancel}>{t.walletCancel}</Button>
    </> : wallet.saved ? <>
      <div role="status"><strong>{t.walletSaved}</strong><code dir="ltr">{wallet.saved}</code></div>
      <Button onClick={wallet.disconnect}>{t.walletForget}</Button>
    </> : <>
      <Button variant="action" onClick={() => wallet.connect(metaMask)}>
        {!metaMask && <QrCode size={18}/>} {t.walletConnect} · MetaMask
      </Button>
      {providers.filter(p => p.name.toLowerCase() !== 'metamask').map((provider, i) =>
        <Button key={i} variant="action" onClick={() => wallet.connect(provider)}>{t.walletConnect} · {provider.name}</Button>
      )}
      {!metaMask && <p>{t.metaMaskHint}</p>}
    </>}
    {notice && <p role="status">{t[notice]}</p>}
    {(notice === 'walletSession' || notice === 'walletTimeout') &&
      <Button onClick={() => window.location.reload()}>{t.reload}</Button>}
  </section>
}
