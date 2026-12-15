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

export async function metaMaskClient() {
  client ??= createClient().catch(error => {
    client = undefined
    throw error
  })
  return client
}
