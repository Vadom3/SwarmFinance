# SwarmFinance submission plan for Long Tail AI Agents

Review snapshot · 15 December 2026, 22:43 UTC · Remote `main` at `4c3b578` and the local working copy.

**Strong fit for AI Agents. Submission readiness is unconfirmed.** A Solana token researcher sees a sudden drop and needs to know whether other tokens moved at the same time and whether dated reporting supports an explanation. The strongest demonstration is the agent showing its measurements and declining to invent a cause.

The [AI Agents listing](https://superteam.fun/earn/listing/long-tail-ai-agents-with-coingecko-data) sets the cutoff at **15 December 2026, 23:59:59 UTC** (16 December, 00:59:59 in Warsaw). The [build window](https://superteam.fun/earn/hackathon/long-tail) is 1–15 December. The 12 December date concerned complimentary API access. The listing gives no scoring weights. Priorities below are recommendations.

**Suggested order for the remaining hour.** Check eligibility immediately. Spend 15 minutes on the README and release files, 25 on a real walkthrough and recording, then 10 on upload and signed-out checks. Reserve the final 10 minutes for the form if eligible. Defer extensive documentation cleanup and further Demo Studio scenes if time runs short.

## Resolve before submitting

| Priority | Finding | Completion check |
| --- | --- | --- |
| P0 · Eligibility | [Superteam Earn terms, §§3.1–3.5](https://superteam.fun/earn/terms-of-use.pdf#page=3) bar users under 14. Ages 14–18 require parent or guardian consent. | Verify actual participant eligibility, registration and [regional restrictions](https://support.coingecko.com/articles/1193865412-excluded-countries-list) privately. If the presenter is under 14, do not have them use Earn. An eligible adult should clarify any team arrangement with the [organizers](https://t.me/+uEoXo_kXpe84NjM9) before proceeding. Preserve accurate authorship. Enter this project only in AI Agents. |
| P0 · Public GitHub | Git could read [main](https://github.com/Vadom3/SwarmFinance), but anonymous requests to the repo, GitHub API and raw README returned 404. | After a final privacy and secret review, the owner makes the intended revision public. A signed-out reviewer can open it, clone it and see the images. Pushing a commit alone cannot confirm public access. |
| P0 · Working product | The [app](https://kingofpterodactyls.pythonanywhere.com/) returned HTTP 200. [Hosted checks](release-checks.md) used simulated providers for member access. Paid generation and search under these limits are unverified. | With approved credits, use a fresh ordinary account. Run one team question with search, inspect the answer, open a pool link and reopen history. Record UTC time, revision, observed result and remaining demo capacity. Confirm a saved report is available to another member before relying on it. |
| P0 · Video | No final public recording link was found in the repository. Demo Studio marks three scenes ready through 00:52 and uses scripted states. | Record the working build. Publish at most 3 minutes on YouTube, Loom or X. Verify playback signed out with the link, then put the app, repository and video URLs in the submission. |
| P0 · Integrity | Leaked keys and fabricated results disqualify an entry. The local secret review covers 17 commits through `4c3b578`. | Recheck the final diff, history, screenshots, narration and video for secrets and personal information. Exclude real environment files, private chats, database files, wallet pairing material and deployment archives. Keep [the blank example](../.env.example). |

## What the judge should see

The [track criteria](https://superteam.fun/earn/listing/long-tail-ai-agents-with-coingecko-data) cover five areas and a track-specific question about autonomous work and evidence.

| Criterion | Existing evidence | Best documentation improvement |
| --- | --- | --- |
| Usefulness | One question connects market moves, peer tokens and dated news. | Lead with one user and one decision. Can the researcher attribute this drop to an event or should the cause remain open? |
| CoinGecko data | Prices drive event selection, risk calculations, screening and comparisons. | Trace one displayed value to its source, UTC interval, calculation and limitation. Keep web reporting separate. |
| Execution | Django worker, saved reports, tests and a hosted app exist. | Put the live link and a short judge walkthrough first. Group the three local terminals together and test from a clean clone. |
| Solana integration | Exact mints identify tokens. Pool reserves, rolling volume and swaps describe one Solana DEX pair. | Show the pair, DEX, retrieval time and GeckoTerminal link. Explain WSOL for pool lookup. Wallet access is optional and cannot prove ownership. |
| Design and demo | The two local screenshots show the same type of report. | Keep one clear report and add a real team answer and pool or comparison view. Aim for three legible captures within the required two to four. |
| Agent reliability and grounding | A fixed workflow dispatches specialists, combines results and preserves partial evidence. | Show one real run from input to synthesis and one case with insufficient evidence. State which operations require a user or an active subscription. |

## README and repository changes in order

1. **Make the first screen useful.** Suggested opening copy follows.

   > SwarmFinance helps Solana researchers check a sudden token move before attributing it to a headline. Ask one question to compare timestamped prices, inspect a Solana pool and see which explanations have dated evidence.

   Follow with **Open app · Watch demo · Run locally**, then registration, the shared [demo limits](deployment.md#hosted-research-access) and a wallet-free path. Try **What changed for $SOL in the past 24 hours? Check the news.** Expect specialist findings and a synthesis with source links or an explicit evidence gap. For a second check, try **Compare $BONK and $WIF over the last 24 hours by liquidity and volatility.** Explain how to inspect a saved report if the shared budget is exhausted. Live prices will change.

2. **Publish the missing material together.** Remote `main` has setup and `.env.example`. Only the local [README](../README.md) contains dedicated **How CoinGecko API is used** and **How Solana is used** sections and embeds `docs/sol-report.png` and `docs/bonk-report.png`. Both images were untracked. Retain the sections. Check every linked file in the final tree, including any retained demo instructions and their dependencies. Design studies are illustrative. Use product captures for judging.

3. **Show what was built during the event.** The first local commit was documentation on 12 December (`e741452`). Chat and charts (`da6436c`), pools (`6ae94b2`), comparisons (`f9bf642`) and report conversations (`167216f`) followed on 15 December. Confirm prior work with the author. For a pre-existing project the README must identify the separate feature built from 1 December. For a new project a short dated scope statement is useful. Swarm Control integration remains future work.

4. **Make setup reproducible.** Put Python 3.14, Node 24, dependencies, root `.env` setup, matching CoinGecko plan and OpenAI key before first use. X is optional. Group migration, Django server, `research_worker` and Vite startup in order. Include the local URL and expected result. Distinguish keyless account checks from paid research. Move extended admin, monitoring, wallet and X instructions below the walkthrough or into linked guides.

5. **Check attribution in every view.** Follow the [attribution guide](https://brand.coingecko.com/resources/attribution-guide). Use linked “Price data by [CoinGecko](https://www.coingecko.com/)” and “On-chain data provided by [GeckoTerminal](https://www.geckoterminal.com/)” near their respective data. Check Chat, Charts, tables, history, screenshots and video frames. [Pool details](../frontend/src/MarketEvidence.tsx) currently link the pair and say “CoinGecko Onchain”. [Comparisons](../frontend/src/chat/ComparisonTable.tsx) have a generic CoinGecko footer. Verify explicit credit for each data type even when cropped. Any UI copy fixes are separate from this plan.

6. **Align documentation with the build.** Distinguish local spending from hosted member limits. The hosted release references `research.0012_research_spend`, while the migration and `budget.py` were untracked. Reconcile the release source before publishing. Correct [architecture](architecture.md) and record the departure from [ADR 0002](adr/0002-runtime-and-data.md) where [HTTP polling](../frontend/src/useAttempt.ts) and [SVG plots](../frontend/src/ui/LinePlot.tsx) replace the planned SSE and Lightweight Charts. Mark the [pre-development plan](development-roadmap.md) as historical. Keep operational details in [release checks](release-checks.md).

## Evidence to reuse

React and TypeScript call Django REST endpoints. SQLite stores private chats, attempts, shared chart reports and usage records. The [worker](../backend/research/worker.py) shares a snapshot between Market Analyst and Researcher, runs them concurrently and asks the Coordinator to synthesize available findings. The Price Movement Analyst handles chart investigations separately. Price checks require opt-in. The hosted demo disables paid automatic investigations. Manual **Analyze now** is available within budget.

| Source | Product use and boundary |
| --- | --- |
| [CoinGecko ID map](../backend/research/catalog.py) and [category markets](../backend/research/discovery.py) | `/coins/list` resolves IDs and Solana mints. Discovery selects up to five eligible tokens from the first 100 `/coins/markets` category results by volume. |
| [Market charts](../backend/research/charts.py) and [simple prices](../backend/research/detection.py) | `/coins/{id}/market_chart` supplies samples for returns, largest absolute adjacent move, volatility and drawdown. A separate detector uses `/simple/price` over a rolling 15-minute window. |
| [Solana pools](../backend/research/market.py) | `/onchain/networks/solana/tokens/{mint}/pools` supplies the first eligible pair. Reserves are a snapshot. Rolling swap counts cannot identify users or net flows. |
| [Web search](../backend/research/investigations.py) and [optional X search](../backend/research/x_search.py) | Dated reporting supplies context. Verify publisher timestamps manually. A coincident event cannot establish causation. |

**Local snapshot only.** On 15 December the development database contained 6,863 active catalog entries, three listed assets (SOL, BONK, WIF) and 16 manual chart reports. Fifteen were partial and none contained dated findings. Present this as evidence of how the app handles uncertainty. A successful sourced explanation still needs a real example. These counts describe neither the hosted database nor user adoption.

**Historical example.** From 22:30 to 22:35 UTC on 14 December, [SOL](https://www.coingecko.com/en/coins/solana) fell 1.361% and [BONK](https://www.coingecko.com/en/coins/bonk) fell 1.689%. Price data by [CoinGecko](https://www.coingecko.com/). Both local screenshots match saved reports. Compare the shared step only, since the reports end at different times. The search did not establish a cause. The SOL report also recorded an [Orca WSOL/USDC pool](https://www.geckoterminal.com/solana/pools/Czfq3xZZDmsdGdUyrNLtRhGc47cXcZtLG4crryfu44zE) at 12:46:47 UTC on 15 December. On-chain data provided by [GeckoTerminal](https://www.geckoterminal.com/). That later snapshot cannot explain the earlier drop.

## Recording and final check

Use the running app for the main evidence. The local `frontend/demo/solCase.ts` contains prewritten replies about 3–4 December. The [CoinGecko historical table](https://www.coingecko.com/en/coins/solana/historical_data) supports the daily closes and volumes. Those figures belong to a different event. Omit the reconstruction or label it clearly as scripted, and never present it as a generated response or an explanation for 14 December.

| Time | Show |
| --- | --- |
| 0:00–0:15 | The researcher's question and the dated SOL drop. |
| 0:15–1:00 | A genuine Chat request, both specialists and the Coordinator. Label shortened waits. |
| 1:00–1:35 | One Solana pool with source and time. Show how to verify its mint or pair. |
| 1:35–2:25 | The saved SOL and BONK interval, the evidence gap and a follow-up about recovery. |
| 2:25–2:45 | Where to repeat the workflow. Leave room before the 3-minute limit. |

**Verified locally during this review.** 104 Django tests and 9 frontend unit checks passed on the working copy. A clean public clone, real hosted generation, phone wallet pairing and final video playback remain unverified. Wallet pairing is outside the proposed walkthrough.

**Last check.** Open all three submission links signed out. Confirm the README images render and the video plays. Keep supplementary documents in the repo. No trading, new smart contract, new data provider or pitch deck is required by this track.
