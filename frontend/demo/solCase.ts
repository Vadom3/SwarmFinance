import type { AgentReply, Attempt, Thread } from '../src/models'

// Daily closes and reported volumes in CoinGecko's historical table.
// Keep this replay independent of the current date and the user's timezone.
const close = [68.79, 57.54]
const volume = [2346182888, 9388841716]
export const solCase = {
  date: '3–4 Dec 2026',
  drop: ((1 - close[1] / close[0]) * 100).toFixed(2) + '%',
  volumeMultiple: (volume[1] / volume[0]).toFixed(0) + '×',
  question: 'Why did $SOL fall on December 4? Check the news.',
}

const prices = { title: 'CoinGecko · SOL closes and volume · Dec 3–4',
  url: 'https://www.coingecko.com/en/coins/solana/historical_data' }
const warning = { title: 'US cryptography statement · Dec 2',
  url: 'https://www.nsa.gov/Press-Room/Press-Releases-Statements/Press-Release-View/article/4662453/joint-statement-from-oncd-nsa-and-cisa-on-recent-advances-in-cryptographic-and/' }
const response = { title: 'Solana’s post-quantum plan · Dec 3',
  url: 'https://solana.com/news/solana-is-going-post-quantum' }
export const coverage = { title: 'Crypto market sell-off · Dec 4',
  url: 'https://www.nasdaq.com/articles/crypto-market-today-dec-4-bitcoin-crashes-below-50000-first-time-2024-quantum-fears-deepen' }

const market: AgentReply = {
  answer: `SOL fell ${solCase.drop}, from $${close[0]} to $${close[1]}. Trading volume was ${solCase.volumeMultiple} the previous day’s level.`,
  sources: [prices],
}

const researcher: AgentReply = {
  answer: 'US officials flagged AI-related risks to cryptography. Solana said assets were safe against known attacks.',
  search_provider: 'web',
  sources: [warning, response],
}

const summary: AgentReply = {
  answer: `SOL fell ${solCase.drop} as crypto markets sold off. Trading volume rose to ${solCase.volumeMultiple} the previous day’s level. Fears about future attacks on wallets may have fueled selling. The sources report no confirmed hack of Solana.`,
  search_provider: 'web',
  sources: [prices, coverage, warning, response],
}

type Result = NonNullable<Attempt['result']>

function frame(stage: Result['stage'], reports: Result['reports'] = {}): Thread {
  const complete = stage === 'complete'
  return {
    id: 1, pinned: false, updated: '', title: solCase.question.slice(0, 60),
    messages: [{
      id: 1, text: solCase.question, target: 'coordinator',
      attempt: {
        id: 1, search_mode: 'web', error_code: '',
        status: !stage ? 'queued' : complete ? 'answered' : 'running',
        result: stage ? {
          agents: ['market', 'researcher'], synthesis: true, stage, reports,
          ...(complete ? summary : {}),
        } : null,
      },
    }],
  }
}

export const solFrames = {
  queued: frame(undefined),
  researching: frame('researching'),
  marketReady: frame('researching', { market }),
  combining: frame('synthesizing', { market, researcher }),
  complete: frame('complete', { market, researcher }),
}
