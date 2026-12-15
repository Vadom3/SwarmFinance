# Product Concept

## Overview

SwarmFinance is a multi-agent AI research platform for the CoinGecko and Superteam Long Tail Hackathon. The goal is to help people research a Solana token or memecoin in a few clicks and a few minutes. The home page opens the shared agent chat. Charts connects price movements to relevant news and events. The final logo and visual identity are still open.

Beginners can ask for plain-language explanations, investors can discover and compare candidates, and traders can inspect event markers and news on memecoin charts. These are examples of a broad audience.

## Market coverage

The MVP covers SOL and Solana tokens, including memecoins. Chat can analyze, compare, and discover assets across the available Solana universe using CoinGecko data. On-chain analysis is scoped to Solana. Only Charts and automatic monitoring use the narrower list maintained by administrators.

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

For team research, the Coordinator interprets the request, plans the work, and delegates to two specialists that can run concurrently.

- The **Researcher Agent** finds relevant news, official announcements, and project information, and checks the reliability of its sources.
- The **Market Analyst Agent** evaluates relevant market data, such as prices, historical trends, volume, liquidity, and market capitalization. It also examines Solana on-chain activity where relevant to the question.

While research is underway, agents can ask clarifying questions in the shared chat. The user can reply or add context during the run. The Coordinator reviews the findings together, requests additional research when needed, and delivers a single answer in the same conversation.

Users can copy a response, stop active research, or retry a request.

## Chat demo scenarios

| User question | What the answer should cover |
| --- | --- |
| **“What’s the most promising token to invest in?”** | Compare the tokens named by the user. If the user supplies no candidates, the agents shortlist tokens from the Solana ecosystem. Use criteria such as time horizon and risk tolerance to assess the candidates against market data, news, and project developments. Explain which token best fits the criteria among the candidates reviewed, what could change the conclusion, and where the evidence is limited. |
| **“Is SOL worth buying?”** | Assess SOL or another supported Solana asset using market trends, news, and on-chain activity. Explain the case for and against buying, material risks, and how the assessment depends on the time horizon and assumptions. |

## Charts and background analysis

Charts opens with an overview of price lines for the Solana tokens and memecoins listed by administrators. Selecting an asset opens its detailed line chart with 15-minute, 1-hour, and 1-day ranges. **Analyze Now** requests a run directly on that screen. The token shows **Analyzing** when work starts, or **Queued** while the analyst is busy. The report becomes available in place and the analyst continues with pending work.

Show current price, 24-hour price change, market capitalization, trading volume, liquidity, and the token mint address where applicable. Include the latest analysis and earlier reports. All-time high is optional and holder count is deferred. Future versions may offer a choice of line or candlestick charts and additional ranges of 30 minutes, one week, one month, and one year.

The fourth agent, the **Price Movement Analyst**, investigates significant rises and falls without a chat request. All listed tokens use the same 15-minute price change window. To conserve AI credits, each distinct qualifying move triggers one report. The passage of 15 minutes alone triggers no report.

The agent analyzes one token at a time. If another qualifying move occurs during analysis, the agent finishes the current report before taking the next pending move. A large circular progress indicator fills as the analysis advances.

The agent compares price and volume changes with news, official announcements, available on-chain events, and public posts such as those on X (Twitter). It checks source reliability and timing. Users can open current and earlier reports from a token's chart. Each report shows the period, size and direction of the move, update time, and a timeline with sources. When the evidence cannot explain the move, the report says so.

Once a background report is ready, publish its markers at the event times. Group overlapping sources for one move under a single source icon with a numeric badge. Opening the marker reveals all associated sources. If no external event is established, mark the observed price move and explain the uncertainty.

The event panel supports a compact summary, an expanded report with sources, and a full-screen conversation. Each new opening starts a fresh conversation grounded in the same token, event, and report. Resizing the open panel preserves the current conversation.

### Two histories

- **Chat history** stores the user's research requests and conversations, including earlier discussions opened from markers. Return here to read or continue a previous thread.
- **Charts history** lists the background analyst's reports by token and date, newest first. Selecting an entry opens its report and locates the corresponding chart event when available.

## Mobile-first website

One responsive website adapts to small and large screens. Design for phones first and support the same research, chart, and event workflows on desktop.

See the [UI design references](docs/design-references.md) for the mobile journey, event marker behavior, component studies, and open design choices.

## Data sources and answer quality

**CoinGecko** supplies market data for price analysis, historical trends, charts, and comparisons, as well as Solana on-chain data. The specific metrics and endpoints remain open.

Final answers cite their sources, identify when time-sensitive data was observed, and distinguish observed facts from interpretations and possible scenarios. When data is missing, the answer states the gap. The platform must never invent market data or guarantee future returns.

## MVP scope and future flexibility

All three scenarios in the [MVP requirements](docs/requirements.md) are required. The research team will later integrate into the existing Warm Control ecosystem. The core should accommodate additional networks, interaction formats, and concurrent background analyses. Paid token listings are a possible future business model.

## Planned enhancements

The first proposed improvement to the two demo scenarios is an evidence table showing the key observations, their sources, and when they were recorded. For token comparisons, the table should make it easy to compare candidates on the same criteria.

| Candidate feature | What it adds |
| --- | --- |
| Check token risks | Assess liquidity, holder concentration, and upcoming unlocks when data is available. Reuse the checks in token comparisons. |
| Screen tokens by criteria | Extend Solana shortlisting with user-defined filters and show why each candidate qualifies. |
| Refresh previous research | Compare new evidence with an earlier analysis and identify conclusions that need revisiting. |
| Watchlist and alerts | Track user-defined conditions and show the evidence that triggered an alert. This requires background checks. |
