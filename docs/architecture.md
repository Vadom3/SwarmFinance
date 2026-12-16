# Architecture Overview

This planning-stage description is for contributors designing the MVP and reviewing its technical scope. The [MVP requirements](requirements.md) define the behavior to verify.

## Stakeholders and concerns

| Stakeholder | Main concerns |
| --- | --- |
| Chat user | Ask questions and clarify them during research. Understand how sources and assumptions support the answer. |
| Project contributors | Run specialists concurrently, manage chat state, keep database writes reliable, and reuse the research workflow as the interface evolves. |
| Chart users and administrators | Explore reports and discuss events. Administrators maintain the shared token list. |
| Demo reviewers | Observe two chat scenarios and the chart workflow and see how CoinGecko and Solana data inform the results. |

## System context and responsibilities

One responsive website provides shared chat and chart event windows. CoinGecko supplies both market data and Solana on-chain evidence. Keep network-specific asset identification and data access separate from agent coordination so new networks can be added later. Keep the research workflow reusable for the planned Swarm Control integration.

| Layer | Selected technology | MVP responsibility |
| --- | --- | --- |
| Frontend | React, TypeScript, Vite, Tailwind CSS, Lightweight Charts | Provide mobile-first responsive chat, progress, charts, and event conversations with desktop support. |
| Backend | Django, Django REST Framework | Accept commands over REST and deliver live updates through server-sent events (SSE). |
| Agent execution | Modular Python core and a separate Django worker | Coordinate specialist tasks and process background research. |
| Persistence | SQLite | Store application records such as conversations, messages, and research run state for the MVP. |
| Market data | CoinGecko API | Supply market observations and historical data for analysis and charts. |
| On-chain data | CoinGecko Onchain API | Retrieve Solana token and pool observations for research. |

See the [base stack](adr/0001-mvp-technology-stack.md) and [runtime and data decisions](adr/0002-runtime-and-data.md).

## Reusable frontend components

The [React entry point](../frontend/src/main.tsx) owns session state. [Workspace](../frontend/src/Workspace.tsx) connects navigation, the active screen, dialogs and the shared draft. [useWorkspace](../frontend/src/useWorkspace.ts) handles authenticated requests and account data. Pass values and callbacks to views so they can be rendered without a running API.

| Need | Reuse |
| --- | --- |
| Buttons, labeled fields, password adornments, single selection | [Controls](../frontend/src/ui/controls.tsx). Buttons default to a non-submitting action. Set the submit type explicitly. |
| Dialogs, mobile sheets and confirmation | [Modal and ConfirmDialog](../frontend/src/ui/Modal.tsx). Mount while open. Escape dismisses the active layer and restores focus. |
| Loading, errors and identity | [Feedback](../frontend/src/ui/Feedback.tsx) and [brand and robot portraits](../frontend/src/ui/identity.tsx) |
| Chat, messages and draft editing | [Conversation and Message](../frontend/src/chat/Conversation.tsx), [Composer](../frontend/src/chat/Composer.tsx), [agents](../frontend/src/chat/Agents.tsx) and [history](../frontend/src/chat/History.tsx) |
| Charts | [useChart](../frontend/src/useChart.ts) refreshes the selected window every minute and polls queued reports every 2.5 seconds. [LinePlot](../frontend/src/ui/LinePlot.tsx) preserves actual timestamp spacing. |

Keep shared controls independent of account state and feature imports. Compose feature-specific behavior in screens. For example, an event chat can give Composer its own draft and send callback without inheriting main chat storage. Run the [UI checks](../frontend/tests/ui-modules.test.mjs) and browser scenarios described in the [README](../README.md#verification) after changes.

## Research sources

The [provider configuration](../backend/research/providers.py) reads server-only settings. The [access command](../backend/research/management/commands/check_providers.py) checks local configuration by default. Live probes use fixed HTTPS destinations and header authentication. See the [setup instructions](../README.md#research-access).

The project owner reports CoinGecko access through 31 December 2026. Verify endpoint access and limits before relying on a feed. [CoinGecko News](https://docs.coingecko.com/reference/news) is a candidate for article discovery. [OpenAI web search](https://developers.openai.com/api/docs/guides/tools-web-search) supplies current web evidence in Chat. Use an X marker only for a verified direct post. Keep an article's own attribution when it discusses a post. See [X search setup](../README.md#x-search-setup).

The [search module](../backend/research/search.py) resolves the per-message mode before queuing. Search requests require a completed tool call and at least one usable URL annotation. The server stores plain text, unique links and Unicode code-point offsets for [inline citations](../frontend/src/ui/CitedText.tsx). A citation shows provenance and does not establish reliability. With a token, [X Recent Search](../backend/research/x_search.py) resolves post IDs and authors. GPT-4o mini returns summaries with numeric source indices. The server validates the indices and constructs links from X metadata. Without a token, the worker accepts only direct post URLs from web search.

## Research workflow

**Charts.** The [chart service](../backend/research/charts.py) caches one [CoinGecko market chart](https://docs.coingecko.com/reference/coins-id-market-chart) per asset and server process for 60 seconds. It slices windows relative to the newest sample, rejects prices over 15 minutes old and gaps over 12 minutes, and computes returns from observed endpoints. The 24-hour return uses the full day series. The shared worker alternates chat and chart jobs. Manual jobs persist public statistics and a language-specific report without user messages. Failed manual jobs require an explicit retry. The largest observed step remains accessible below the chart when [event markers](#background-analysis) are present.

**Chat.** Saving a question creates a numbered [attempt](../backend/research/models.py) in the same transaction. The database permits one active attempt per question. Status access follows the question's chat owner. A [worker](../backend/research/worker.py) claims the oldest queued item with a conditional update and plans outside the write transaction. The [reply service](../backend/research/replies.py) loads chat context once. Direct specialist questions and basic greetings get one reply. For team questions, a fixed plan starts the Market Analyst and Researcher concurrently in two threads without database access. Only the Researcher receives the selected search mode.

**Chat controls.** The owner posts `clarify`, `stop` or `retry` to `/api/research/<id>/`. The transaction checks the latest attempt and returns HTTP 409 for stale actions. An unresolved asset pauses work in `waiting_input`. A valid selection saves the exchange and requeues the same attempt. Stop preserves published reports and blocks later writes. Retry increments the attempt number. Follow-ups can reuse recent asset IDs from the same conversation when no explicit asset or discovery category is supplied.

**Solana identity.** The [catalog](../backend/research/catalog.py) imports the [CoinGecko ID map](https://docs.coingecko.com/reference/coins-list) with platform addresses. It accepts native SOL and coins with a Solana mint. Refreshes preserve listing choices and reject unexpected mint changes or a catalog drop over 20%. Missing entries become inactive. A worker only claims queued chart reports for active listings. Reports and price caches use the CoinGecko ID. The legacy ticker route returns HTTP 409 for conflicting listings.

The [selector](../backend/research/selection.py) saves matched IDs with the question before queuing. Ambiguous references trigger a localized clarification without provider calls. The [evidence module](../backend/research/evidence.py) shares chart summaries across the team. The default window is one day, with 15-minute and one-hour selections. A marker draft carries UTC endpoints. The server recomputes its return from matching samples and compares the last price to both endpoints to classify continuation or retracement. A missing match yields a null marked step. Auto search recognizes movement questions in all three languages. Explicit Off still disables web access. Simple SOL quotes and missing SOL charts can use a [CoinGecko snapshot](https://docs.coingecko.com/reference/simple-price).

Only the worker thread writes progress while the attempt is running. It saves each specialist report or error as it arrives, then asks the Coordinator to synthesize available findings. Both failures skip synthesis. A failed synthesis preserves the reports. The final message carries the original source list and market snapshot. Inline citation offsets stay with the original report. It marks runs older than five minutes as failed on the next queue scan. Deleting the chat removes its attempts. Chat polls active attempts up to 90 times per active status, then offers a manual refresh. History restores the latest state. Legacy prepared plans are never resubmitted automatically. Legacy results without specialist reports keep their original presentation.

**Target workflow**

1. The Coordinator leads team research by default. Resolve `@` recipients to stable agent identities across account renames and language changes. Resolve `$` tokens against the admin list using the selected asset identity. Ask for clarification if a ticker matches multiple assets. Pass both selections and conversation context to the requested agent.
2. The Researcher and Market Analyst run concurrently when their tasks are independent. Clarifying questions and user replies are associated with the active conversation and run.
3. The Coordinator reviews the evidence and gaps, requests more research if needed, and publishes one cited response.

Keep agent orchestration independent of the chat presentation so that future changes to how users address agents can reuse the same workflow. Keep externally fetched evidence associated with its source and observation time.

Keep response actions separate from research execution so controls can evolve independently. Track individual attempts for a request. Stop applies to the active attempt and its delegated tasks. Late results from a stopped attempt must not overwrite a retry or appear as its answer.

### Comparison and discovery

The [screen](../backend/research/discovery.py) uses the [CoinGecko markets endpoint](https://docs.coingecko.com/reference/coins-markets) with USD, descending volume and either `solana-ecosystem` or `solana-meme-coins`. Cache each category for 60 seconds. Join the first 100 rows by active catalog ID, exclude missing or nonpositive volume and take up to five candidates. Keep named comparisons independent of this screen. Each specialist receives the same chart observations and ranking. Persist the [comparison table](../frontend/src/chat/ComparisonTable.tsx) with the final reply.

Each ranked metric contributes the count of strictly better rows. The smallest total wins. Tied leaders, missing required data, fewer than two rows or endpoint differences above five minutes suppress a unique leader. Defaults favor higher 24-hour volume and market cap and lower realized volatility. Recognized requests can select these, price change or single-pool liquidity. Arrows capture the applied directions. Free-form constraints and numeric filters are not guaranteed. News informs qualitative risk discussion separately.

## Charts

Keep the supported display ranges and chart type independent of the monitoring rule. Allow a future candlestick view to request open, high, low, and close data while reusing token selection, report history, and timestamped markers. Record the trigger separately from the token and report. Analyze Now uses the same sequential analyst as automatic detection. It does not create a conversation by itself.

**Private event chat.** The first question posts a completed or partial listed `report_id` to `/api/chats/`. The owner’s Chat record references the shared report. Appends cannot change that reference. The worker loads the saved asset, time window and findings for each turn, including retries, and uses the Price Movement Analyst with search off. The panel reuses Chat’s composer, message log and attempt controls. Reopening creates an empty draft. Chat history restores earlier threads. Deleting a thread leaves shared reports intact.

### Market evidence

[Interval comparisons](../backend/research/comparisons.py) use the largest step for a manual analysis and the full event window for a detected move. At manual submission, capture peer returns from already cached chart prices when both timestamps match exactly. At read time, supplement those values from shared answered or partial reports with the same endpoints. Keep one return per other active listed CoinGecko ID and prefer the captured return. This lets an older report gain context after another token is analyzed. There are no extra provider calls. The comparison cannot establish causality or market-wide correlation.

Manual **Analyze now** jobs calculate the market summary from saved CoinGecko observations. [Movement interpretation](../backend/research/interpretation.py) compounds the step and subsequent returns to measure persistence and divides the full period growth factor by that product to reconstruct the preceding return. New samples also give the first observed return to the pre-step level. Pool sell share measures swaps by count over the pool window. It cannot identify net flows.

The same web request receives the asset, direction, time, derived measurements and matched peer returns. A separate qualitative hypothesis can accompany a new manual report. It is not a cited event. The worker targets the largest adjacent price change and filters cited publication times to the 24 hours ending at that step, even on a daily chart. Only timestamped, linked findings are shown as possible explanations. Publication times come from the model and are not independently verified.

An explicit empty result displays an evidence gap. A completed manual or automatic search returning a price recap or unusable citations produces a partial report. Keep measured data visible, discard unsupported news claims and reuse that observation without a second paid search. Failed tool calls remain eligible for manual retry. Opening Charts never starts a model request.

[Market calculations](../backend/research/market.py) use the observed chart samples. Maximum drawdown is the worst percentage decline from a running peak. Realized volatility is 100 times the square root of the sum of squared log returns, without annualization. It requires three or more prices. Sampling frequency affects both measures.

Use the first eligible pair on page one of [CoinGecko Onchain pools](https://docs.coingecko.com/reference/top-pools-contract-address) in provider order. Match the base mint exactly, verify the pool ID against its address and require positive USD reserves and a WSOL, USDC or USDT quote mint. For native SOL, use [wrapped SOL](https://solana.com/developers/docs/tokens/basics/sync-native) for pool data only. This describes one pool. Swap counts cannot establish unique trader counts or net inflows.

Pool volume and swaps use the 15-minute, hourly or daily bucket at retrieval. The latest price sample has a separate timestamp. Save the observation with each manual report. Each server process caches one additional request per mint across ranges for 60 seconds, including unavailable results. A quota error pauses pool lookups for that host for 60 seconds. Missing fields remain null.

For non-search market, movement and coordinator replies, compare explicit percentage magnitudes with rounded chart metrics. An unsupported percentage triggers a calculated summary without another model call. This check cannot verify attribution, direction or claims without a percent sign.

## Background analysis

The [monitoring endpoint](../backend/research/monitoring.py) reads and writes only the signed-in user's subscription. A CSRF-protected PATCH creates or removes one row idempotently. The [Charts controls](../frontend/src/MonitoringControls.tsx) distinguish the saved choice from service availability. Unsubscribed accounts retain completed shared reports. Polling and automatic job claims require at least one active subscriber. Manual jobs remain independent.

The [detector](../backend/research/detection.py) runs independently of browsers and the research worker. An atomic database claim spaces polls by at least 60 seconds across processes. [CoinGecko Simple Price](https://docs.coingecko.com/reference/simple-price) supplies USD prices with `precision=full` and timestamps in batches of up to 50 active listed IDs. Recheck the switch and listings before recording observations. Account for requests as shared monitoring even on provider failure.

Persist a short rolling series per asset. Reject nonpositive, invalid, future, repeated, out-of-order and over-150-second-old samples. A gap over 150 seconds restarts warm-up. After 15 minutes, compare the latest sample with the nearest observed price to 15 minutes earlier, within 60 seconds. Store actual UTC endpoints, USD prices, threshold, signed percentage and sample pairs (Unix seconds, USD).

At or above the absolute threshold (trial default 3%), emit one event on entry into a rise or fall. A sustained crossing stays latched. After a quiet reading, suppress a same-direction recrossing within 15 minutes of the previous event. A reversal can trigger immediately. Save state and events together with a unique asset and end time. If automatic AI is enabled with a positive daily limit, enqueue a single shared investigation inside the event transaction. Events detected while AI is off stay unqueued.

The [investigation service](../backend/research/investigations.py) uses the original USD endpoints, sampled risk and UTC interval. The worker claims the oldest eligible job, including manual requests, with a unique running slot. Check the listing, AI switch and UTC start count before automatic work. An exhausted limit defers queued work until capacity returns. Failed and timed-out starts count. Automatic jobs never retry on their own.

Each automatic investigation requests one [OpenAI Responses API](https://developers.openai.com/api/reference/resources/responses/methods/create) web search with one tool call allowed. An explicit empty result or cited findings complete a report. A successful search with unusable output produces a partial chart marker with no news links. Keep failed tool calls separate. Count intervals in the direction of the move, against it and with unchanged prices. Validate the model-reported UTC publication minute against the 24 hours ending at the observed move. The server checks timestamps and links but does not independently retrieve the articles. Deduplicate URLs and store English, Ukrainian and Polish notes together. A direct X post gets the X icon. Other articles use a globe. A chart icon indicates a measured move without dated news.

Charts returns the latest 50 visible jobs plus running reports and in-window events. A completed event has one marker at its exact end time, with a badge for multiple news links. Vertical placement interpolates the plotted line and offsets nearby markers. History groups reports by local date, newest first, including events outside the displayed period. The progress ring shows queue, processing and delivery milestones, independent of elapsed time.

Keep detection of significant price moves independent of report generation so a busy analyst can retain pending events. Scope each analysis to a token and a distinct move. Track progress and report history per run, and avoid scheduling the same move twice. Event questions carry the selected token, event, and report into the conversation.

Limit background analysis to one active token in the MVP. Keep this limit separate from the analysis logic so future versions can process multiple tokens concurrently with the same report format and UI. The two chat specialists can still run concurrently under MVP-02.

## Accounts and operations

The Django workspace app stores one profile per account and one owner per chat. Message targets use stable role keys. The client loads summaries for local search and requests messages when a chat opens. Creation and first message insertion share a transaction. Deleting a chat cascades to its messages. The [API contract](openapi.yaml) describes session and CSRF requirements.

Use username and password authentication. Scope all conversation access to the signed-in account, including messages attached to shared chart reports. Keep wallet connections optional and independent of sign-in. Restrict Django Admin operations to authorized administrators.

The [wallet hook](../frontend/src/useSolanaWallet.ts) checks that the first compatible Solana address matches its 32-byte public key. The signed-in profile stores one public address via `PATCH /api/profile/`. Django validates its Base58 encoding and decoded length. The address grants no rights, proves no ownership and stays out of agent requests.

On return, React resumes a connection only if a registered Wallet Standard provider already exposes the matching account. Otherwise Profile shows the saved address offline. Provider changes and sign-out preserve the saved address. While an address is saved, Profile hides connection buttons and QR instructions. Disconnect or Remove saved address clears it and restores pairing options. Pairing requires an explicit user action. No private keys or pairing credentials are stored in the profile.

If no compatible MetaMask provider is registered, an explicit button click loads [MetaMask Connect Solana](https://docs.metamask.com/metamask-connect/solana/quickstart/javascript/) on demand. The [adapter](../frontend/src/metaMask.ts) uses the current site origin and Solana mainnet with analytics and automatic registration disabled. The SDK generates the pairing QR or mobile link. The app accepts only the expected MetaMask connection URI for a retry, removes its listener on completion and discards late results. Do not log or publish pairing links or QR images.

QR pairing checks the SwarmFinance login first. The [approval handler](../frontend/src/walletApproval.ts) gives Wallet Standard priority. If MetaMask reports a connection but the request stalls, the handler reads the SDK session after one second. It accepts a fallback only for one valid Solana mainnet address. Pairing expires after 90 seconds. Cancellation and timeout remove listeners and discard late results.

Admin task lists expose metadata and error codes without private messages or model responses. The manual action delegates to the same chart queue and personal usage accounting as **Analyze now**. The worker rechecks provider access.

Keep chat titles, pin state, and dates available for account-scoped history and search. Keep the initial title convention independent of search and display so later naming options can reuse them. Apply the account language to presentation and new answers. Use stable agent identities across translations and preserve source data when localizing a shared report.

### Usage accounting

The [usage recorder](../backend/research/usage.py) collects provider results in the current request or job. Specialist threads inherit the same queue. The parent writes a batch to SQLite when work finishes. A hard process exit before that write can lose measurements. The ledger contains counts, model, job reference, account, area and time without prompts, secrets or response bodies. Removing a chat retains its measurements. Removing an account clears its attribution.

Profile filters events by authenticated owner and UTC period. Chat counts one completed attempt per delivered answer. Chart reads include price calls and cache hits. Only the account requesting a new manual report or retry receives the associated AI cost. Monitoring events have no account. Disabling automatic investigations prevents new automatic claims.

In [hosted member mode](deployment.md#hosted-research-access), the [budget ledger](../backend/research/budget.py) reserves one GPT-4o mini call per direct request or chart report and three per team, with at most one web search per run. It allows up to 1,200 output tokens per call and budgets for the entire 128k input window. A SQLite transaction counts outstanding reservations before any specialist starts. A worker interruption or missing usage keeps the full reservation. Otherwise reported usage replaces it. Local clarifications and reused results consume no runs. Account deletion preserves shared spend. A rejected job reports `budget` without calling OpenAI.

The estimate stores billionths of a US dollar per call. Standard [GPT-4o mini](https://developers.openai.com/api/docs/models/gpt-4o-mini) input, cached input and output use $0.15, $0.075 and $0.60 per million tokens respectively. Cached tokens are a subset of input. Each non-preview [web search](https://developers.openai.com/api/docs/pricing) adds $0.01 and an assumed separate block of 8,000 input tokens. If reported input already includes that block the estimate may be high. Verify totals against provider billing before pricing the product. CoinGecko, X, unknown models and calls missing usage are counted without assigning a price. Hosting and subscriptions are excluded.

The admin comparison uses zero or ten additional chart calls per day at the filtered sample's mean priced successful chart call. These are illustrative scenarios. Staff can filter by area to isolate shared monitoring. No personal API keys, checkout or subscription management are included.

## Persistence and concurrency

SQLite serializes database writes. Concurrent agent work should keep external requests outside database transactions and use short writes for messages and run updates. Verify the concurrent demo and check for lock errors before increasing deployment concurrency. See [SQLite isolation](https://sqlite.org/isolation.html) and [Django guidance on locked databases](https://docs.djangoproject.com/en/dev/ref/databases/#database-is-locked-errors).

## Open decisions

- Framework and runtime versions, event contract, and SSE reconnect behavior.
- AI model provider, search provider, and access to X posts.
- CoinGecko endpoints, Solana metrics, and data freshness targets.
- Physical device and browser compatibility, deployment topology and future usage limits.
