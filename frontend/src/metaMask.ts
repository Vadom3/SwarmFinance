import { createSolanaClient } from '@metamask/connect-solana'

function createClient() {
  return createSolanaClient({
    dapp: { name: 'SwarmFinance', url: window.location.origin },
    api: { supportedNetworks: { mainnet: 'https://api.mainnet-beta.solana.com' } },
    skipAutoRegister: true,
    analytics: { enabled: false },
  })
}

let client: ReturnType<typeof createClient> | undefined
let closing: Promise<void> | undefined

export function releaseMetaMask() {
  const previous = client
  client = undefined
  if (previous) {
    closing = previous.then(sdk => sdk.disconnect()).catch(() => {})
  }
}

export async function metaMaskClient() {
  if (closing) await closing
  client ??= createClient().catch(error => {
    client = undefined
    throw error
  })
  return client
}
