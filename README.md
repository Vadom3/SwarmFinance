# SwarmFinance

[Watch the three-minute product demo](https://kingofpterodactyls.pythonanywhere.com/demo/) with optional English captions.

Use the pinned play button on sign-in, registration, Chat, Charts or Profile to open the demo in a new tab without losing your draft.

SwarmFinance is a multi-agent AI research platform for the CoinGecko and Superteam Long Tail Hackathon. One responsive website lets users research and compare Solana tokens and memecoins in chat, then explore news and price movements on Charts.

Sign in to try the hosted hackathon agents without providing API keys. Each account can start up to 25 funded runs per rolling day, subject to the [shared demo budget](docs/deployment.md#hosted-research-access). Saved results remain available when a limit is reached.

## How CoinGecko API is used

Try **How did $BONK move over the last 24 hours? Check the news.** in Chat. The backend retrieves [USD price samples, market cap and 24-hour volume](https://docs.coingecko.com/reference/coins-id-market-chart). It calculates returns, realized volatility and maximum drawdown from those samples. The Market Analyst interprets the figures while the Researcher checks public sources when web search is enabled. The Coordinator summarizes the available evidence. Web search is separate from CoinGecko.

The [price monitor](backend/research/detection.py) polls `/simple/price` for listed assets when enabled and subscribed. The hosted demo has paid automatic investigations disabled. Use **Analyze now** to request a chart report.

## How Solana is used

Try **Compare $BONK and $WIF over the last 24 hours by liquidity and volatility.** The backend maps supported tokens to Solana mint addresses and queries [CoinGecko Onchain](https://docs.coingecko.com/reference/top-pools-contract-address) for pools on the Solana network. When available, it selects one eligible pool per asset and shows its USD reserves, rolling volume and swap counts. SOL uses wrapped SOL for this pool lookup. These figures describe a single pool. Market prices and 24-hour trading volume come from CoinGecko's coin-level data.

An optional wallet connection shares a public Solana address. The app does not sign transactions, move funds or verify wallet ownership.

### Example from saved reports

Between 22:30 and 22:35 UTC on 14 December 2026, the sampled USD prices of [SOL](https://www.coingecko.com/en/coins/solana) and [BONK](https://www.coingecko.com/en/coins/bonk) fell 1.361% and 1.689% respectively. The search found no dated source that explained the move. These original screenshots show local time (UTC+1). The reports have different end times, so only the five-minute step is compared. Price data by [CoinGecko](https://www.coingecko.com/).

| SOL and its comparison with BONK | BONK and the evidence gap |
| --- | --- |
| [![Saved SOL report and same-interval BONK move](docs/sol-report.png)](docs/sol-report.png) | [![Saved BONK report with the cause marked unverified](docs/bonk-report.png)](docs/bonk-report.png) |

### Investigate a move

To investigate a marker, open its pulse icon and draft a question in Chat. Send the draft with **Auto** or **Web** to search for dated events. The server checks both UTC timestamps against the selected window and recalculates the move. The report separates the marked step, subsequent movement and overall return. A matching headline alone cannot establish cause.

Open **Charts** for CoinGecko USD prices of SOL, BONK and WIF. Choose 15 minutes, one hour or one day. The pulse icon marks the largest absolute percentage move between adjacent samples. **Analyze now** requests a Price Movement Analyst report with a web search for possible causes. Opening a chart alone does not call OpenAI. Reports for the same observation, range, asset and language are shared. Check the report timestamp before comparing it with newer prices. See the [MVP work plan](docs/work-plan.md).

Charts and detailed Chat answers show realized volatility, maximum drawdown and a single Solana pool when available. Open the pair link to check the pool on GeckoTerminal. Liquidity is the reserve value at retrieval. Volume and swap counts cover the selected rolling period. A dash means unavailable. The 24-hour price change stays independent of the selected period. See [market evidence](docs/architecture.md#market-evidence).

### Solana catalog and shared listings

Select **$** next to the chat input to browse listed assets. Search the synchronized CoinGecko catalog by name, ticker or exact Solana mint. The picker inserts a reference such as `$JUP[jupiter-exchange-solana]` to preserve identity across listing changes. Combine it with a named agent, for example `@Researcher $JUP`. A unique listed match takes priority for a ticker. If matches remain ambiguous, select a specific result or provide its mint. Native SOL has no token mint.

Migrations seed SOL, BONK and WIF and link existing reports to their CoinGecko IDs. With the server credentials configured, run the following command after migration and whenever the catalog needs refreshing. It uses one CoinGecko request and does not automatically list new tokens.

```powershell
$env:DJANGO_DEBUG = '1'
.\.venv\Scripts\python.exe backend/manage.py sync_solana
```

In **Django Admin → Research → Solana assets**, search for a token, verify its mint and use the list or unlist action. Edit **Position** to change display order. Open Charts again or wait up to one minute to refresh the list. Unlisting preserves reports and Chat access to active assets. Data availability varies by token.

## Profile and administration

Sign in with a username and password. Under **Profile → Solana wallet**, choose **Connect · MetaMask** or another detected wallet. With MetaMask installed in the browser, approve the connection there. Otherwise, scan the desktop QR code in MetaMask Mobile. On a phone, use **Open MetaMask** if the app does not open automatically. Approve address sharing and check the Solana address in Profile.

Profile keeps the public address across reloads and sign-ins. A saved address can appear while the wallet is offline. **Disconnect** or **Remove saved address** clears it from Profile. The wallet or SDK may retain site permissions. See [wallet verification status](docs/release-checks.md) for what has been tested.

In **Django Admin → Research**, inspect Attempts and Chart reports for task status and error codes. To request a paid manual report, select one active listed Solana asset and choose the 15-minute analysis action. The action requires asset change and chart report add permissions plus provider access. Existing reports for the same observation and language are reused.

## Deployment

The [PythonAnywhere guide](docs/deployment.md) covers the release archive, private settings, static files, workers and rollback. Run the isolated rehearsal before publishing. The production WSGI entry point and workers share one SQLite database outside the release.

## Local development

Tested with Python 3.14 and Node.js 24 on Windows. Run these PowerShell commands from the repository root.

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r backend/requirements.txt
$env:DJANGO_DEBUG = '1'
.\.venv\Scripts\python.exe backend/manage.py migrate
.\.venv\Scripts\python.exe backend/manage.py runserver 127.0.0.1:8000
```

In a second terminal, run one worker for chat and chart analysis from the same root with the same SQLite database.

```powershell
$env:DJANGO_DEBUG = '1'
.\.venv\Scripts\python.exe backend/manage.py research_worker
```

Use `research_worker --once` to process at most one question and exit. Without a worker, messages stay queued. Set credentials before starting it. A full team run normally makes three GPT-4o mini requests, with search tools available only to the Researcher. A direct specialist mention or simple greeting uses one reply. OpenAI calls are billable with no application spending cap. The current question and up to three previously answered exchanges from the same chat go to OpenAI with `store: false`.

### Chat controls

Open a completed report from a source marker or **Charts → Analysis history**. Ask the Price Movement Analyst about that saved window in **Private event chat**. The first message saves a private thread under the symbol and report number in **Chat history**. Resizing keeps messages and drafts. Reopening the marker starts fresh. Answers use a billable model call with saved evidence and no new web search. Opening a report alone makes no model call.

- When asked to identify an asset, select a match or send a single ticker, mint or `$BONK[bonk]`. The same attempt resumes. Reopen the chat to see the clarification.
- After comparing assets, try “Only compare their liquidity over one hour.” Name a specific asset to narrow the selection.
- **Copy answer** copies the agent's text. **Stop research** prevents late results from appearing. Requests already sent can still incur charges.
- **Retry request** starts a new billable attempt with the original agent and search mode. Chat shows the latest attempt. Failed calls never retry automatically.

### Usage and costs

Open **Profile → Usage and costs** for today's hourly estimates or daily totals over 7 or 30 calendar days in UTC. Select a bar to inspect a period. Refresh to include recently finished work. Chat and Charts show separate counts. Team research counts once even when several agents answer. The first requester of a shared chart report gets the AI usage. Retrieving the report again can fetch prices but does not repeat the model call.

Tracking starts with the usage migration. Prior usage is unavailable. The USD subtotal estimates standard GPT-4o mini calls and web searches. Calls with unknown prices or missing token data are excluded and counted separately. No purchase or payment is required. See the [calculation and limitations](docs/architecture.md#usage-accounting).

For staff access, use an authorized Django administrator at `http://127.0.0.1:8000/admin/`. To provision the first local administrator, run `.\.venv\Scripts\python.exe backend/manage.py createsuperuser` in the configured Django environment. **Usage events** shows filtered records and totals. Manual requests remain available when automation is off.

### Price monitoring

Open **Charts → Price monitoring** and select **Turn on** or **Turn off** for your account. The choice covers all listed assets and persists across devices. Turning it off hides live monitoring and automatic markers. Completed reports and **Analyze now** stay available. Other users keep their own settings.

Keep the `monitor_prices` process running. Active subscribers share one feed. With no active subscribers, polling and new automatic investigation starts pause. Open Charts pages refresh the preference every 15 seconds. The selected asset's ring shows price coverage.

**What the data suggests** breaks the period into the return before the largest step, the step itself and the subsequent move. A full retracement can coexist with a loss over the day. Expand **Prices and comparisons** to check timestamps and peer returns. New manual searches can also include a separate analyst hypothesis. Historical reports gain the calculated interpretation without a new model call.

**Other tokens in the same interval** compares the largest step or detected move with other listed assets. Only observations matching both endpoints qualify. The comparison uses saved reports and available CoinGecko chart data without another paid search. A shared direction is a clue, not proof of cause.

**Price move measured · Cause unverified** means the web search returned no usable dated explanation. Open the saved figures in **Analysis history**. Reopening this observation does not repeat the search. A new observation can start another paid search. Missing cost estimates do not imply free requests.

The ring under **Price Movement Analyst** appears before the first report. While collecting prices, the percentage measures the time between the first and latest fresh detector samples against the 15-minute window. A full ring labeled with the period means the feed is watching for a move. During analysis the ring switches to job milestones. Only a delivered report shows 100%. The feed status stays visible under the job label.

New accounts start with monitoring off. Existing active accounts inherit the previous feed setting on upgrade. On fresh installations **Detection enabled** permits polling once someone subscribes. Administrators can pause the service without changing preferences. Automatic AI starts disabled.

Automatic investigations require **Enabled**, a positive **Daily event limit**, the feed and the research worker. Keep paid automation off until approved. Zero blocks automatic starts. The limit counts attempts per UTC day, including failures, and does not guarantee a dollar ceiling. Paused jobs can resume when capacity returns. Stopping detection alone leaves queued investigations eligible.

On Charts, open **Analysis history** or select a source marker to inspect the original interval, price change and dated evidence. A number groups multiple links for one move. News timing alone cannot establish cause. **Analyze now** includes a paid web search even when automation is off. Look for dated links under **Possible reasons for the move**. If a search returns only a price recap, open the chart icon to review the recorded move and the unverified-cause warning. No news link is shown for an unsupported claim. Earlier price-only reports remain unchanged. Run `.\.venv\Scripts\python.exe backend/manage.py test research.test_investigations` to exercise automatic investigations offline.

To run the feed after approving the polling cost, set **Threshold pct** (trial default 3), turn on **Detection enabled** and run one process from the project root using the same environment and database as Django.

```powershell
.\.venv\Scripts\python.exe backend/manage.py monitor_prices
```

The browser can close. The process must stay running. Use `--once` for a single due check. Allow at least 15 minutes of fresh samples. Inspect **Movement events** for rises and falls and filter **Usage events** by Monitoring for API calls. Stop with Ctrl+C or turn off detection. A long gap requires fresh history.

With SOL, BONK and WIF together, the feed uses at most 1,440 CoinGecko requests per 24 hours at one poll per minute. [Detection rules](docs/architecture.md#background-analysis) cover timing and duplicates. Run `.\.venv\Scripts\python.exe backend/manage.py test research.test_detection` for an offline replay.

### Compare and discover tokens

Ask **Compare BONK and WIF over 1 hour by liquidity** or **Find five meme coins by volume**. Use `$` for ambiguous symbols. Named comparisons include assets outside Charts. Without names, discovery selects up to five active catalog matches by 24-hour volume from the first 100 [CoinGecko category results](https://docs.coingecko.com/reference/coins-markets). The general Solana category can include stablecoins and wrapped assets.

The table shows measured windows, sources, prices, returns, volume, capitalization, pool liquidity and risk. Arrows mark ranked columns and preferred directions. A dash means unavailable. A leader describes only this sample and cannot predict returns. [Ranking details](docs/architecture.md#comparison-and-discovery)

### Search in Chat

The selector below the composer applies to each message until changed or the workspace reloads. **Auto** uses English, Ukrainian and Polish keywords for news, sources and events. Greetings and simple SOL price requests normally skip search. **Web** requests a search even if the wording has no keyword. **Off** disables web search while keeping CoinGecko snapshots. **X** uses direct recent search when configured, otherwise it searches the public web for indexed X posts.

Search uses the billable [OpenAI web search tool](https://developers.openai.com/api/docs/guides/tools-web-search). Avoid sensitive information in queries. Select a numbered citation or a source card to open the original page. Search replies and citations are restored with chat history.

In a third terminal, start the frontend from the same root.

```powershell
Set-Location frontend
npm.cmd ci
npm.cmd run dev
```

Open [SwarmFinance locally](http://127.0.0.1:5173/). Vite proxies `/api` to Django. Create a test account and send a question. Use the clock icon to search, pin, reopen, or delete chats. Use **+** for a fresh conversation. Profile controls the language, avatar, password, and sign-out. Account management and saved chat history work without provider keys.

### Configuration

Set Django runtime variables in the server process. The research configuration separately reads the repository root `.env` file. Explicit process values take precedence.

- `DJANGO_DEBUG=1` enables local HTTP development. With no `DJANGO_SECRET_KEY`, a new development key is generated on each server start and existing sessions expire.
- Outside local development set a private, persistent `DJANGO_SECRET_KEY` and comma-separated `DJANGO_ALLOWED_HOSTS`. HTTPS and secure cookies are required when debug mode is off.
- `SQLITE_FILENAME` defaults to `db.sqlite3` under `backend`. Browser tests use a separate `browser-test.sqlite3`.

### X search setup

1. Sign in to the [X Developer Console](https://console.x.com/), create a SwarmFinance [app](https://docs.x.com/fundamentals/developer-apps) and generate its app-only Bearer Token.
2. Set `X_BEARER_TOKEN` in the root `.env` without the word `Bearer`. The worker reloads it on each question. X requires separate [pay-per-use credits](https://docs.x.com/x-api/getting-started/pricing).
3. Choose X and ask `Find posts by @solana in the last 24 hours`. Check the source heading, handle, publication time and post link. A web result is not proof of API access.

The [recent endpoint](https://docs.x.com/x-api/posts/search-recent-posts) covers up to seven days. Use @handles, $tickers or quoted topics. One request asks for up to ten posts with author data, excluding reposts. X receives selected terms and a time filter. OpenAI receives post text for synthesis. The app saves the summary and cited links, authors and dates. An X error never triggers an automatic paid fallback.

### Research access

Copy [.env.example](.env.example) to `.env` if missing. Keep keys out of Git, logs and frontend variables. Set `COINGECKO_API_KEY` and `OPENAI_API_KEY`. The Analyst plan uses [Pro authentication](https://docs.coingecko.com/reference/authentication) with `COINGECKO_PLAN=pro`. Use `demo` only with a [Demo key](https://docs.coingecko.com/v3.0.1/reference/authentication). The default model is [GPT-4o mini](https://developers.openai.com/api/docs/models/gpt-4o-mini).

```powershell
$env:DJANGO_DEBUG = '1'
.\.venv\Scripts\python.exe backend/manage.py check_providers
.\.venv\Scripts\python.exe backend/manage.py check_providers --live
```

The first command validates local settings without network access. The second uses two CoinGecko calls for SOL price and [Solana pools](https://docs.coingecko.com/reference/top-pools-network), plus an OpenAI [model list check](https://developers.openai.com/api/reference/resources/models/methods/list). Both exit with an error for invalid configuration. A successful lookup does not verify billing, generation or [web search](https://developers.openai.com/api/docs/guides/tools-web-search). Neither command generates text.

### Verification

From the repository root, run the API tests, [UI component checks](docs/architecture.md#reusable-frontend-components), type check, production build, and browser tests. The browser tests require Microsoft Edge, start isolated servers on ports 8001 and 5174, and use the built frontend.

```powershell
$env:DJANGO_DEBUG = '1'
.\.venv\Scripts\python.exe backend/manage.py test accounts workspace research
Set-Location frontend
npm.cmd run test:ui
npm.cmd run build
.\node_modules\.bin\playwright.cmd test
```

## Documentation

| Document | What it covers |
| --- | --- |
| [Product concept](PRODUCT_CONCEPT.md) | Product vision, agent roles, and demo scenarios |
| [UI design references](docs/design-references.md) | Mobile screens, chart markers, component palette, and open design choices |
| [MVP requirements](docs/requirements.md) | Required behavior and how to verify it |
| [MVP work plan](docs/work-plan.md) | Delivery milestones and acceptance checks |
| [Three-minute demo](docs/demo-plan.md) | Run Demo Studio with `npm run demo` in `frontend`. Rehearse the SOL question, parallel research and sourced answer in a separate audience window. |
| [Release checks](docs/release-checks.md) | Local coverage and outstanding hosted checks for all 37 requirements |
| [Account, workspace and research API](docs/openapi.yaml) | Authentication, sessions, profile settings, chats, messages and plan status |
| [Pre-development decision plan](docs/development-roadmap.md) | Open questions, discussion order, and readiness to start coding |
| [Architecture overview](docs/architecture.md) | Technology choices, system responsibilities, and open design questions |
| [Documentation guide](docs/documentation-guide.md) | Writing and maintenance rules, references, and the documentation backlog |
| [Architecture decision records](docs/adr/README.md) | Index of technical decisions and their rationale |
