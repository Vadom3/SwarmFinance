# MVP Requirements

The [product concept](../PRODUCT_CONCEPT.md) defines three required scenarios. The MVP covers SOL and Solana tokens, including memecoins. Apply this boundary to research, comparisons, discovery, on-chain data, and chart listings.

| ID | Requirement | Acceptance check |
| --- | --- | --- |
| MVP-01 | The signed-in home page opens the user's chat with the research team. The Coordinator delegates research questions to the Researcher and Market Analyst and combines their findings. | Sign in, submit a demo question, and verify that both specialists contribute to one coordinated answer in the same chat. |
| MVP-02 | The Researcher and Market Analyst can run concurrently when their tasks are independent. | Check that both tasks start before either completes in a run with independent work. |
| MVP-03 | Agents can ask clarifying questions during a run. The user's reply or additional context in the shared chat can inform that run. | Trigger a clarification, answer it in the shared chat, and verify that the final answer reflects the reply. |
| MVP-04 | A user can ask a follow-up that refers to an earlier question or result in the same conversation. | Ask for a narrower comparison after an initial answer and verify that the system uses the earlier context correctly. |
| MVP-05 | The Market Analyst uses CoinGecko data for market analysis and includes relevant Solana on-chain evidence in the Solana demo. | Verify that the Solana answer attributes a market observation to CoinGecko and identifies the source for an on-chain observation. |
| MVP-06 | The final answer cites sources, dates time-sensitive observations, and distinguishes evidence from scenarios. It identifies material data gaps and avoids guarantees of returns. | Compare the cited facts and numeric claims with their sources. Repeat with a required data source unavailable and verify that the answer identifies the gap without inventing a value. |
| MVP-07 | Chat supports comparisons and single-asset research across available Solana assets, including those outside the admin list. | Run a comparison, a SOL assessment, and an assessment of an available Solana memecoin absent from Charts. Check assumptions, evidence, and risks. Confirm an asset exclusive to another chain is identified as outside MVP coverage. |
| MVP-08 | The token comparison uses the candidates supplied by the user. If the user supplies no candidates, agents select a shortlist from the Solana ecosystem and identify the strongest candidate among the tokens reviewed when the evidence supports a result. | Run a comparison with an explicit list and verify that the answer compares those candidates. Repeat with no list and verify that the answer identifies the Solana candidates reviewed, explains the criteria, and supports its conclusion with evidence. |
| MVP-15 | The Researcher searches the web for relevant news and checks the sources behind its findings. | Use a known Solana announcement. Verify the cited page, publisher, and event date support the reported claim. Check that unconfirmed explanations are labeled. |

## Main chat interactions

| ID | Requirement | Acceptance check |
| --- | --- | --- |
| MVP-24 | A new chat shows a centered, localized “What can you do?” button and a bottom composer. | Open a fresh chat and verify the thread is empty. Type a request directly. In another new chat, select help and verify the greeting, capabilities, and example tasks appear in the selected language. |
| MVP-25 | The Coordinator leads the shared conversation. Users can address an individual agent with an `@` mention. | Ask a team question, then address a specialist with `@`. Verify the named agent responds in the same thread with the relevant context and a visible sender name. |
| MVP-26 | The four agent cards remain below the chat throughout the conversation. | Check their position before the first message, during research, and after the answer. Verify they remain accessible without expanding a collapsed row. |
| MVP-27 | The MVP supports copying a response, stopping active research, and retrying a request. | Copy an answer and compare its text. Stop a running request and confirm it stops without posting a late answer. Retry once and verify one new attempt in the same conversation. |
| MVP-28 | Each agent has a static robot avatar and a localized role name by default. A user can set a personal display name. | Verify all four defaults. Rename one agent, reload, and mention it. Confirm the correct specialist receives the message and another account retains its own names. |
| MVP-29 | A `$` mention identifies a token on the shared admin list for questions or research. It can accompany an `@` mention. | With JUP listed, ask about `$JUP` alone and then with `@Researcher`. Verify the same asset reaches the Coordinator and the specialist respectively. Check that a token absent from the list remains available through ordinary Solana research when supported. |
| MVP-30 | Agent cards show current status. Agents post attributed updates for completed plans, analysis findings, and finished assignments. | Follow a multi-agent run. Check each working agent's card and match chat updates to actual milestones. Verify the Coordinator delivers a final synthesis and routine status changes stay on cards. |

## Charts and background research

| ID | Requirement | Acceptance check |
| --- | --- | --- |
| MVP-09 | Administrators manage one shared list of tokens for the Charts page and background research. | Add and remove tokens in the admin panel. Open Charts from the home page as two different users. Verify both see the same listed tokens and that unlisted tokens trigger no new background analyses. |
| MVP-10 | The Price Movement Analyst processes distinct qualifying rises and falls in listed tokens one at a time, using a shared 15-minute window. | Simulate a qualifying rise and then a qualifying drop on a second token during the first run. Verify sequential reports. Repeat the same observation and pass a quiet 15-minute period. Neither should start another AI analysis. |
| MVP-11 | A large circular progress indicator fills as analysis advances. | Observe partial progress during a run. Verify full completion coincides with report availability and a failed run does not show success. |
| MVP-12 | Users can open a token's latest report and its analysis history. | Complete two runs for a token. Open both reports and check their periods, timestamps, price changes, sources, and treatment of uncertainty against MVP-06. |
| MVP-13 | Prominent chart markers identify the source type with distinct icons and open an event explanation with an embedded conversation. | Show an X post and a web article. Verify distinct, legible icons anchored to the correct times. Select each by click, tap, or keyboard and check the explanation and source. Ask a follow-up and verify that switching markers updates the conversation context. |
| MVP-31 | Charts opens with price lines for the shared list. Each token detail view supports 15m, 1h, and 1d line charts. | Open Charts with several listed assets, select one, and switch through all three ranges. Verify the asset stays selected and the displayed time span changes independently of the 15-minute detection window. |
| MVP-32 | Token details include current price, 24-hour change, market cap, trading volume, liquidity, and the mint address where applicable. | Check values, units, measurement periods, and address against the selected asset's data. Change the chart range and verify the daily change still covers 24 hours. Mark unavailable metrics clearly. |
| MVP-33 | A completed background report makes its markers available on the chart. | Observe an active run, then complete it. Verify the new marker points to the event time, opens the matching report, and distinguishes a measured move from an uncertain cause. |
| MVP-34 | Analyze Now requests analysis in place on the token screen. The analyst continues processing queued work afterward. | During a quiet period, select Analyze Now. Verify the screen stays open, status changes to Analyzing, and a report appears. Repeat while busy and verify the request waits for the current run. |
| MVP-35 | The event panel supports compact, expanded, and full-screen states. Reopening a marker starts a fresh thread with the event context. | Ask a question, resize the panel through all three states, and verify messages persist. Close and reopen the same marker. Verify the report is present, the conversation is empty, and the previous thread is available in Chat history. |
| MVP-36 | Chat history contains personal research conversations. Charts history groups background reports by date, newest first, with links to their chart events. | Create a personal thread and two background reports on different dates. Verify their respective histories, ordering, and links. Confirm the shared report never displays private messages. |
| MVP-37 | Overlapping sources for a single price move share a marker with a numeric badge. | For five sources on one move, verify a single marker exposes all five sources. Verify a separate move remains independently accessible. |

## Accounts and administration

| ID | Requirement | Acceptance check |
| --- | --- | --- |
| MVP-16 | Users register and sign in with a username and password. | Register, sign out, verify that an incorrect password fails, and sign in again to reach AI Chat. |
| MVP-17 | Save all main and event conversations to the user's account. | Start both types of chat on a phone. Sign in from another browser, reopen both, and continue with context. Verify a different account cannot read either conversation, including via a direct link. |
| MVP-18 | Profile remembers one optional public Solana address across sessions and distinguishes saved addresses from live connections. | Connect, reload, sign out and return. Verify the address survives, stays private to the account and clears on explicit disconnect or removal. Check chat access without a wallet. Repeat on phone and desktop with MetaMask. |
| MVP-19 | Authorized administrators use Django Admin to manage token listings, inspect tasks, errors and API usage, and request a manual analysis. | Trigger analysis for a listed token, inspect the task and usage, and check a failed task's error. Verify ordinary accounts cannot access these controls. |

Personal cost tracking in Profile is required. Daily quotas are optional for the private MVP. Purchases, subscriptions and payment processing are outside this release.

## Navigation, history, and language

| ID | Requirement | Acceptance check |
| --- | --- | --- |
| MVP-20 | Use Chat, Charts, and Profile as primary destinations. Keep agent information and history inside Chat and Charts. | Open Chat and verify the conversation precedes four portrait cards with avatar, name, specialty, and description. Reach saved chats within Chat and background progress and report history within Charts. Check that Agents and History have no separate navigation buttons. |
| MVP-21 | Users can create, reopen, delete, search by title, pin, and unpin their chats. Group history by date in reverse chronological order. | Create chats across two dates. Search for a title, reopen the match, pin it, and reload. Verify the pin persists, unpin it, then delete it and verify it disappears from history and search. |
| MVP-22 | Profile shows the username, optional avatar, completed research count, personal API usage and estimated costs. Users can change their password and sign out. | Compare Profile with recorded Chat and manual Charts usage. Verify unavailable rates are labeled, reused reports add no duplicate AI cost and another account cannot see these totals. Check avatar, password change and sign-out. |
| MVP-23 | Profile offers English, Ukrainian, and Polish for interface text, agent display names, replies, and reports. | Switch to each language, reopen the account, and check navigation, cards, a new chat reply, a chart event reply, and report text. Verify token symbols, figures, and source links stay accurate. |

Save a chat on its first submitted question. Use the first 60 characters of the trimmed question as its title. Help alone creates no history entry. Group unpinned chats by the local date of the latest message. Pinning preserves that date. AI titles and manual renaming are deferred.

## Mobile-first web experience

**MVP-14** — One responsive website supports both chat scenarios and the Charts workflow on small and large screens. Design for touch first.

Acceptance checks

- At 360 and 390 CSS pixels wide, read an answer, switch to Charts, select a token, and open an event by touch without relying on hover, zooming, or horizontal page scrolling.
- Open the on-screen keyboard in both chats. Verify the input and send control remain visible and usable. Close the event and confirm the selected token and chart period are preserved.
- Repeat the workflows on desktop using mouse and keyboard.

The price change threshold, initial report trigger, exact Solana metrics, deployment scale, and response-time targets remain open. See the [architecture overview](architecture.md).
