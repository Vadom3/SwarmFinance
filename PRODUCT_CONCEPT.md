# Product Concept

## Overview

SwarmFinance is a multi-agent AI research platform for the CoinGecko and Superteam Long Tail Hackathon. The goal is to help people research a Solana token or memecoin in a few clicks and a few minutes. The home page opens the shared agent chat. Charts lets users investigate whether dated news might explain a price move. The final logo and visual identity are still open.

Beginners can ask for plain-language explanations, investors can discover and compare candidates, and traders can inspect event markers and news on memecoin charts. These are examples of a broad audience.

## Market coverage

Chat supports SOL and tokens in the synchronized Solana catalog, including memecoins. With no named tokens, discovery screens the first 100 CoinGecko category results by 24-hour volume and selects up to five eligible assets. Charts and monitoring use the list maintained by administrators. See [market data and Solana coverage](README.md#how-solana-is-used).

## Accounts

Users register and sign in with a username and password. All conversations, including follow-ups on chart events, belong to the account and remain available across sessions and devices until deleted.

## Navigation and profile

- **Chat** opens after sign-in. The conversation comes first, followed by portrait cards showing each agent's avatar, name, specialty, and description. Users can create, reopen, delete, search by title, and pin chats within Chat. History is grouped by date.
- **Charts** contains the background analyst's progress, token reports, analysis history, and event conversations. Agent information and history stay within their respective workflows.
- **Profile** shows the username, optional avatar, research statistics, personal API usage and estimated research costs. The MVP requires no purchase or subscription. Users can change their password, connect or disconnect a Solana wallet, choose a language, and sign out.

The account language setting covers the interface, agent display names, replies, and report text. The MVP supports English, Ukrainian, and Polish.

Automatic chat title generation and renaming are deferred. A future onboarding guide could introduce the service using the same portrait card layout.

## Administration

Administrators use Django Admin to manage listed tokens, inspect background tasks and agent errors, monitor API usage, and trigger analysis manually. Daily usage limits are optional for the private MVP. The design should allow administrators to configure limits later.

## Chat research

A new chat starts empty with a centered **What can you do?** button and a message field at the bottom. Users can type immediately or tap the button for a greeting, a short explanation of the team's capabilities, and example tasks. The agent cards stay below the chat throughout the conversation.

The **Coordinator Agent** leads the conversation. Users can address a specific agent with `@` and identify an administrator-listed token with `$`. For example, if JUP is listed, `@Researcher What news could affect $JUP?` directs a question about that token to the Researcher. A token mention alone leaves the Coordinator in charge. Plain-language research still covers available Solana assets outside the list.

Each agent starts with a localized role name and a simple static robot avatar. Users can rename agents for their own account. The cards below the chat show current status. Agents post concise updates when they have a plan, an analysis finding, or a completed assignment. Generated names and avatars are deferred.

For team research, the server follows a fixed workflow. Two specialist roles work in parallel on a shared market snapshot.

- The **Researcher Agent** can search the web for news and announcements when search is enabled. It looks for dated evidence and provides source links when available.
- The **Market Analyst Agent** interprets price changes, historical risk metrics, volume and market capitalization. When available, it also considers the reserves and swap activity of one Solana DEX pool per token.

The app can ask the user to clarify an ambiguous token before research starts. The Coordinator summarizes the available reports. Users can ask follow-up questions in the same conversation.

Users can copy a response, stop active research, or retry a request.

## Chat demo scenarios

| User question | What the answer should cover |
| --- | --- |
| **“Compare $BONK and $WIF over the last 24 hours by liquidity and volatility.”** | Show sampled price volatility and the USD reserves of the selected pool for each token, with sources and timestamps. Explain trade-offs within this sample. News can add context but does not affect the ranking. |
| **“Is SOL worth buying?”** | Assess SOL or another supported Solana asset using market trends, news, and on-chain activity. Explain the case for and against buying, material risks, and how the assessment depends on the time horizon and assumptions. |

## Charts and background analysis

Charts opens with an overview of price lines for the Solana tokens and memecoins listed by administrators. Selecting an asset opens its detailed line chart with 15-minute, 1-hour, and 1-day ranges. **Analyze Now** requests a run directly on that screen. The token shows **Analyzing** when work starts, or **Queued** while the analyst is busy. The report becomes available in place and the analyst continues with pending work.

Show current price, 24-hour price change, market capitalization, trading volume, liquidity, and the token mint address where applicable. Include the latest analysis and earlier reports. All-time high is optional and holder count is deferred. Future versions may offer a choice of line or candlestick charts and additional ranges of 30 minutes, one week, one month, and one year.

The **Price Movement Analyst** investigates the largest observed price step on request. Separately, an opt-in feed checks listed tokens over a 15-minute window. Paid automatic investigations are disabled on the hosted demo. If enabled by an administrator, qualifying moves can queue reports subject to configured limits.

The agent analyzes one token at a time. If another qualifying move occurs during analysis, the agent finishes the current report before taking the next pending move. A large circular progress indicator fills as the analysis advances.

The analyst looks for dated public sources that could explain the observed move. Users can open current and earlier reports from a token's chart. Each report shows the period, size and direction of the move. When the search produces no usable dated evidence, the report marks the cause as unverified. Pool statistics describe a rolling window at retrieval and cannot establish why the price moved.

Once a background report is ready, publish its markers at the event times. Group overlapping sources for one move under a single source icon with a numeric badge. Opening the marker reveals all associated sources. If no external event is established, mark the observed price move and explain the uncertainty.

The event panel supports a compact summary, an expanded report with sources, and a full-screen conversation. Each new opening starts a fresh conversation grounded in the same token, event, and report. Resizing the open panel preserves the current conversation.

### Two histories

- **Chat history** stores the user's research requests and conversations, including earlier discussions opened from markers. Return here to read or continue a previous thread.
- **Charts history** lists the background analyst's reports by token and date, newest first. Selecting an entry opens its report and locates the corresponding chart event when available.

## Mobile-first website

One responsive website adapts to small and large screens. Design for phones first and support the same research, chart, and event workflows on desktop.

See the [UI design references](docs/design-references.md) for the mobile journey, event marker behavior, component studies, and open design choices.

## Data sources and answer quality

**CoinGecko** supplies coin-level market data and Solana pool observations. The backend computes returns, realized volatility and drawdown. Web search provides a separate source of context. See [market evidence](docs/architecture.md#market-evidence).

Users can check a generated interpretation against the linked market observations, timestamps and any search citations. A single observed drawdown cannot establish an asset's overall risk. The platform must never invent market data or guarantee future returns.

## MVP scope and future flexibility

All three scenarios in the [MVP requirements](docs/requirements.md) are required. SwarmFinance will become the crypto research team in Swarm Control, Vadym’s startup for bringing specialized AI teams together. The integration is planned after the hackathon. The core should accommodate additional networks, interaction formats, and concurrent background analyses.

The planned business model has two tiers. Free would include a research allowance. Pro would expand research capacity and add ongoing investigations. Pricing and limits are undecided. The MVP has no checkout. See the [three-minute demo](docs/demo-plan.md) for the presentation flow.

## Planned enhancements

The first proposed improvement to the two demo scenarios is an evidence table showing the key observations, their sources, and when they were recorded. For token comparisons, the table should make it easy to compare candidates on the same criteria.

| Candidate feature | What it adds |
| --- | --- |
| Check token risks | Assess liquidity, holder concentration, and upcoming unlocks when data is available. Reuse the checks in token comparisons. |
| Screen tokens by criteria | Extend Solana shortlisting with user-defined filters and show why each candidate qualifies. |
| Refresh previous research | Compare new evidence with an earlier analysis and identify conclusions that need revisiting. |
| Watchlist and alerts | Track user-defined conditions and show the evidence that triggered an alert. This requires background checks. |
