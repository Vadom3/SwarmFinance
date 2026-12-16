# SwarmFinance MVP delivery plan

The [37 MVP requirements](requirements.md) define acceptance. Steps 1–7 cover the presentation priorities. Steps 8–10 complete the wider MVP. Each step ends with a working demonstration, regression tests and updated English documentation. Keep the existing Django, React and SQLite stack.

## Starting point

- Local accounts, personal chat history, agent cards, direct mentions, parallel research, web citations and saved replies are connected. See the [workspace checks](../frontend/tests/workspace.spec.ts) and [queue tests](../backend/research/test_attempts.py).
- SOL, BONK and WIF have live CoinGecko charts for 15 minutes, one hour and one day. The current pulse marker identifies the largest observed step. Manual reports use market data. A marker can draft a web research question in Chat.
- Verification of a live dated catalyst and production operation remain pending.
- Step 1 is implemented locally. [Usage tests](../backend/research/test_usage.py) cover account isolation, UTC ranges, automatic job control, failures and report reuse. A temporary live SOL run recorded three Chat model calls, one search and one chart model call. Repeating the chart request added no AI call. The [calculation](architecture.md#usage-accounting) estimates provider usage and still needs invoice reconciliation.

- Step 2 is implemented locally. The [catalog checks](../backend/research/test_catalog.py) cover shared admin listings, stable identity, duplicate symbols and unlisted Chat access. A live Jupiter lookup returned hourly price observations. See [catalog refresh and listing instructions](../README.md#solana-catalog-and-shared-listings).

- Step 3 is implemented locally. [Market checks](../backend/research/test_market.py) cover pool selection, unavailable metrics, rate limits, range changes and risk calculations. Live checks matched pool reserves and swap counts to CoinGecko for all nine SOL, BONK and WIF chart windows. Market Analyst compared SOL with unlisted JUP over one hour.

- Step 4 is implemented locally. New users opt in individually on Charts. [Offline replay tests](../backend/research/test_detection.py) exercise distinct moves, restart suppression, gaps, unlisting and failures. Two isolated command runs in the same minute fetched SOL, BONK and WIF in one live CoinGecko call with zero AI calls. See [price monitoring](../README.md#price-monitoring).

- Step 5 is implemented locally with paid automation disabled and a zero daily start limit. [Investigation fixtures](../backend/research/test_investigations.py) cover sequential claims, UTC limits, failures, report reuse and dated links. [Browser checks](../frontend/tests/workspace.spec.ts) cover progress, history and grouped markers. Verify real publisher timestamps and search output before unattended activation.

### Step 5.1 verification

On 15 December 2026 an isolated replay of saved BONK prices triggered at −0.5525% using a 0.5% test threshold. The live threshold stayed at ±3%. One GPT-4o mini web search returned a price recap without usable dated evidence. The provider reported 9,006 input and 601 output tokens. Cost was unavailable. The temporary database did not affect Profile or shared usage totals.

The original run failed with `no_sources`. Offline regression checks now retain the measured move as a partial report without a second search. Browser fixtures cover both partial markers and grouped links. Before unattended operation, verify a dated article against its original publisher and reconcile the provider charge.

### Step 6 verification

Live CoinGecko checks returned one-day charts and pool data for BONK and WIF and for five discovered Solana meme coins. [Offline tests](../backend/research/test_discovery.py) verify selection, shared agent inputs, ranking, incomplete data and history with simulated model responses. Browser tests check narrow screens and persistence. Review a live Coordinator conclusion before the demo.

### Step 7 verification

On 2026-12-15, PythonAnywhere staging completed SQLite migrations and static collection. After verifying the WSGI backup, we switched the domain to SwarmFinance. The live HTTPS site rendered the React sign-in page and `/api/auth/session/` returned an anonymous session with a CSRF token. HTTPS enforcement is enabled. HSTS covers the exact host without preload.

One Always-on task answered a queued clarification. The [hackathon configuration](deployment.md#hosted-research-access) opens research to active accounts with a shared budget. CoinGecko SOL market and Solana pool checks passed, and OpenAI listed the configured model. The live Charts page displayed rolling summaries for SOL, BONK and WIF. Automatic AI investigations remain disabled. Paid generation and web search still require live verification.

### Reading the Charts monitor

The ring measures coverage of the rolling 15-minute price window. Once fresh observations cover that window, the analyst shows the measured return, price range, recovery or pullback and threshold result under the ring. The summary uses stored CoinGecko prices independently of the visible chart range. It makes no additional provider calls and does not attribute a cause. Stale or incomplete windows show a waiting message.

Completed background findings appear inline when there is no current manual report and the background result is newer. Earlier reports remain in history. **Analyze now** requests a separate investigation with paid web search.

The [release rehearsal](../deploy/verify.py) checks migrations, admin static collection, the React entry point, HTTPS redirects, secure session cookies, CSRF, both idle queues and SQLite backup recovery in an extracted archive. Follow the [deployment guide](deployment.md) for hosting. Confirm the public URL, provider access, worker restart and walkthroughs on the actual host before marking deployment complete.

## Presentation priorities

| Step | Work and dependencies | Acceptance check | Requirements |
| --- | --- | --- | --- |
| 1. Cost tracking in Profile | Show completed research, OpenAI input and output tokens, web searches, CoinGecko calls and estimated costs for the signed-in account. Separate Chat and manual Charts activity. Track shared monitoring in Django Admin with an automation switch. | Reconcile one run and a cached repeat against provider usage. Check account isolation, missing rates and zero background AI calls when disabled. Estimate quiet-day and busy-day platform costs. | MVP-19, MVP-22 |
| 2. Token identity and listings | Resolve Solana assets by name, ticker or mint through CoinGecko. Handle native SOL separately. Replace fixed chart lists with shared Django Admin listings. Use stable IDs for $ mentions. | Two users see the same listings. Clarify duplicate symbols. Removing an asset stops new monitoring while ordinary Chat can still research it. Reject assets exclusive to another chain. | MVP-07, MVP-09, MVP-19, MVP-29, MVP-31 |
| 3. Market and on-chain data | Use step 2 identities for time-aligned quotes, history, liquidity, pool identity, buys and sells. Label source, units, clock and pool selection. Handle provider limits and missing fields. | Research SOL and an unlisted Solana token. Verify a pool observation against its source. Switch chart ranges without changing the daily metric or detection window. Missing data stays unavailable. | MVP-05, MVP-06, MVP-31, MVP-32 |
| 4. Continuous detection | Use one server-side feed for listed assets. Evaluate rolling 15-minute changes without AI. Persist distinct events and suppress repeat triggers across restarts. Keep detection independent of the browser. | Replay recorded rises, falls, quiet periods and data gaps. Two qualifying moves produce two events. Repeated samples and stale data produce none. Run with the browser closed and verify zero model calls. | MVP-09, MVP-10, MVP-19 |
| 5. Event investigations | Combine steps 1, 3 and 4. Queue one movement investigation at a time. Retain Analyze now. Check dated news against event time, save shared evidence, show circular progress and publish grouped source markers with report history. | Queue a second token during a run. Verify one report per distinct event, reuse across viewers, correct source icons and counts, explicit uncertainty and no false success on failure. Test the automatic path with fixtures before paid activation. | MVP-06, MVP-10, MVP-11, MVP-12, MVP-15, MVP-19, MVP-33, MVP-34, MVP-37 |
| 6. Comparisons and discovery | Build on steps 2–3. Compare the exact user list in a responsive table. Without a list, shortlist available Solana assets using stated criteria. Show evidence, risks, coverage and gaps. This step can proceed alongside steps 4–5. | Compare BONK and WIF over the same period on a phone. Repeat without names. Show which candidates were evaluated and why a winner can or cannot be justified. | MVP-05, MVP-06, MVP-07, MVP-08 |
| 7. Deploy and rehearse | Deploy Django, React, SQLite and the worker to PythonAnywhere. Verify HTTPS, server-only secrets, migrations, backups, restart recovery, logs and provider access. Document startup and recovery. | Run the three walkthroughs below on phone and desktop. Confirm isolation across two accounts and no duplicate paid work after restart. Record actual calls, costs where known and remaining gaps. | MVP-01, MVP-02, MVP-14, MVP-16, MVP-23, MVP-30 |

### Presentation walkthroughs

1. **Research.** Ask what changed for SOL in the last day. Verify both specialist reports, the Coordinator's conclusion, a dated market observation, a Solana pool metric and a relevant source or an explicit evidence gap.
2. **Comparison.** Compare BONK and WIF, then request a shortlist without giving names. Verify consistent periods, criteria and limitations.
3. **Charts.** Detect a move with the browser closed, reopen Charts, inspect the marker and run a manual investigation. Show a saved report to another user without exposing private conversations. Label recorded replays clearly. Never present fixtures as live results.

## Wider MVP

Step 10.1 adds MetaMask Connect for desktop QR pairing and mobile app handoff. The [browser checks](../frontend/tests/metamask.spec.ts) exercise cancellation and retry offline. The [PythonAnywhere smoke test](release-checks.md) passed on 2026-12-15. Physical wallet approval remains pending.

Step 10 adds optional Wallet Standard connection and read-only task status in Admin. Eligible staff can request one paid chart investigation at a time. See [release checks](release-checks.md) for verified local scenarios and pending device and hosted validation.

Step 9 is implemented locally. [Event tests](../backend/research/test_investigations.py) cover report access, isolation, follow-ups and deletion. The [mobile walkthrough](../frontend/tests/event-chat.spec.ts) checks grouped links, panel sizes, reopening and history with simulated responses. After building in `frontend`, run `npx playwright test -c playwright.offline.config.ts` with Edge installed. Apply `workspace.0003_event_conversations` before restarting the web app and worker.

Step 8 is implemented locally. [Queue tests](../backend/research/test_attempts.py) exercise ownership, clarification, cancellation and repeated retries. [Context tests](../backend/research/test_replies.py) cover follow-ups. The [mobile browser test](../frontend/tests/chat-controls.spec.ts) uses simulated responses and a clipboard stub. For deployment, apply `research.0011_chat_controls`, reload Django and restart the worker with the matching build.

| Step | Deliverable | Acceptance check | Requirements |
| --- | --- | --- | --- |
| 8. Shared chat controls | Complete clarification within a running job, contextual follow-ups, copy, stop and retry. Preserve localized help, renamed agents, mentions and live card status. | Answer a clarification, narrow the previous result, stop a running job and reject late output. Retry creates one attempt. Reopen the chat and check search, pins, dates and deletion. | MVP-01, MVP-02, MVP-03, MVP-04, MVP-17, MVP-20, MVP-21, MVP-24, MVP-25, MVP-26, MVP-27, MVP-28, MVP-30 |
| 9. Event conversations | Open private event conversations within the marker panel. Support compact, expanded and full-screen layouts. Keep account chat history separate from shared dated reports. | Resize without losing messages. Reopening starts a fresh thread. Restore the earlier discussion from Chat. Verify another account can see only the shared report. | MVP-12, MVP-13, MVP-17, MVP-20, MVP-35, MVP-36, MVP-37 |
| 10. Accounts and release | Connect and disconnect an optional Solana wallet. Verify Profile totals, account settings, admin permissions, translations and responsive layouts. | Test sign-in without a wallet, connection cancellation, disconnect, password change, avatars and counts. Repeat all walkthroughs in English, Ukrainian and Polish. Recheck all 37 acceptance criteria on the deployed build. | MVP-14, MVP-16, MVP-18, MVP-19, MVP-22, MVP-23 |

## Cost and activation decisions

- Trial settings for SOL, BONK and WIF use one poll per minute, a 3% threshold and 15-minute same-direction suppression. The measurement window is fixed at 15 minutes. Confirm these settings and the spending ceiling before unattended activation.
- Keep unattended paid research off until the owner approves those settings. Test the budget stop before enabling it. Manual research remains available. Record a blocked activation as pending for MVP-10.
- Profile estimates show provider costs for information only. This release has no checkout, paid plans or credit purchases. The planned Free and Pro tiers are described in the [product concept](../PRODUCT_CONCEPT.md). Set prices and allowances after measuring usage.
