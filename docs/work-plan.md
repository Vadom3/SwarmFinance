# MVP work plan

The [requirements](requirements.md) define acceptance. Each milestone ends with a working demonstration, a documentation update, and checks for the affected behavior. Keep the existing authentication, chat storage, and profile APIs in use.

## Proposed presentation sprint

Keep **Analyze now** available. Demonstrate monitoring with SOL, BONK and WIF. Leave unattended paid research disabled until its budget and trigger settings are approved. Broader token coverage in Chat does not automatically expand monitoring.

| Step | Deliverable | Exit check |
| --- | --- | --- |
| 1 | Measure provider use for manual research and a shared price feed. Count CoinGecko calls, model tokens and web searches separately. | Estimate a quiet day and a volatile day from measured usage. Flag unknown costs. |
| 2 | Detect moves over a rolling 15-minute window using shared price samples without model calls. Group repeated triggers for the same move. | Replay a real recorded move and a quiet period. Show one event for the move, none for the quiet period and zero AI calls. |
| 3 | Run one investigation per selected event. Compare dated news with market observations and save the report with its marker. | A manual trigger works. A second viewer reuses the same report. Missing evidence is explicit. Test the automatic path with provider fixtures and a stop control. |
| 4 | Resolve available Solana tokens in Chat through CoinGecko by name, ticker or mint. Add pool liquidity and trade counts where available. | Identify an asset beyond the three monitored tokens, clarify ambiguous matches and show pool identity, source and time. |
| 5 | Compare user-selected tokens in one table with aligned periods, risks and evidence. | Compare BONK and WIF on a phone. Missing values remain visibly unavailable. |
| 6 | Deploy Django, React, SQLite and the worker to PythonAnywhere. Rehearse the full demo. | Verify sign-in, worker restart, saved reports, citations and mobile layout. Demonstrate detection with the browser closed and paid automation disabled. |

**Commercial decision after measurement.** Compare a managed subscription with included usage against customer-provided model keys for private research. A model key leaves shared market data and hosting costs with the service. Decide how to fund public reports separately. No price, billing integration or customer key storage is approved for this sprint.

## Earlier sprint — SOL research in Chat

Target one local end-to-end demonstration within milestone 3. Use the existing Django, SQLite and React app. The remaining frontend states can follow this demonstration.

| Elapsed time | Work | Exit check |
| --- | --- | --- |
| 00–15 min | Check Django, migrations, account isolation and [research access](../README.md#research-access). | CoinGecko Analyst returned SOL price and pool data. GPT-4o mini answered a status question and a SOL question with a CoinGecko snapshot in an isolated smoke test. A separate live web search returned two cited Solana documentation sources. |
| 15–40 min | Add an owner-scoped research attempt linked to a question, persisted results, a status endpoint and one worker command. Update OpenAPI. | Verified locally with a real worker, status polling and history restoration. Ownership, stale jobs and rollback are covered by [queue tests](../backend/research/test_attempts.py). Direct specialist requests use one reply. |
| 40–70 min | Connect Market Analyst to CoinGecko for SOL price, 24-hour change, volume and one identified Solana pool metric. | Compare timestamps, units and sources with the response. Handle timeouts, missing values and rate limits. |
| 70–95 min | Connect Researcher to available news or web search. Keep article URLs and publication dates. | Search and inline citations work for all roles. Direct X search passed fixture tests. Verify live access with a Bearer Token and credits. Independent source verification remains open. |
| 95–125 min | Have Coordinator launch both independent tasks concurrently, assemble evidence and save one cited response in the account language. | Parallel execution, partial failure and saved reports passed queue tests. A live SOL run returned a snapshot, a web source and a summary. Usage accounting remains open. |
| 125–150 min | Connect React Chat to the worker through Django. Show progress and restore the answer from history. | Bounded polling displays reports and agent activity. The browser test restores both reports and the summary after reload using stubbed providers. |
| 150–180 min | Freeze features. Test isolation, missing sources, slow providers, duplicate submissions and one live walkthrough. | Record actual provider use, cost if available, test results and launch commands. Document remaining gaps. |

**Demo question.** What changed for SOL over the last 24 hours, and what evidence might explain it?

**Time limit.** If access is blocked after 15 minutes, continue with deterministic fixtures in tests only. Never display them as live analysis. Without model access, show only verified observations and label the AI answer unavailable. Without live evidence, report the blocker. Neither fallback counts as a successful live multi-agent demo.

The presentation sprint above sets the current order. The milestones below track the broader MVP.

## Milestones

| Milestone | Deliverable and exit check | Requirements |
| --- | --- | --- |
| 1. Foundation — verified locally | Django, React, and SQLite. [API tests](../backend/accounts/tests.py) and the [browser check](../frontend/tests/auth.spec.ts) cover registration, session restoration, invalid credentials, and sign-out. | MVP-16, first part of MVP-14 |
| 2. Personal workspace — verified locally | [API tests](../backend/workspace/tests.py) cover ownership and password changes. [Browser tests](../frontend/tests/workspace.spec.ts) cover chat history, search, pins, deletion, agent names and profile preferences. Live replies, event chats and research counts depend on later milestones. | MVP-17, 20–24, 26, 28 (workspace scope) |
| 2A. Frontend walkthrough | Try the help examples, choose an agent, explore the chart preview and draft a question from a marker. Verify phone and desktop layouts. | MVP-20, 24, 26, 28, chart interaction preview |
| 2B. Frontend states | Integrate progress and cited results during the backend sprint. Review stop/retry, comparison, report history and event sheets afterwards. Check empty, error and loading states in all three languages. | [Design references](design-references.md) |
| 3. SOL research | Retrieve attributed CoinGecko market and Solana pool data, run web research in parallel, and synthesize a cited answer. Verify clarification, follow-up, cancellation, retry, and missing-source behavior. Measure one run's cost. | MVP-01–06, 15, 25, 27, 30 |
| 4. Discovery and comparison | Compare a user list, then discover Solana candidates without one. Verify agent and token mentions, asset identity, assumptions, and risks. | MVP-07–08, 29 |
| 5. Charts and monitoring | Live SOL, BONK and WIF charts passed all nine range checks. Manual analysis, shared duplicate prevention and marker drafts are connected. Remaining work includes admin listings, unattended 15-minute detection, source attribution, progress and history browsing. | MVP-09–12, 19, 31–34 |
| 6. Event conversations | Open grouped source markers, ask about an event, close and reopen, then restore the previous private thread from history. | MVP-13, 35–37 |
| 7. Integration and release | Verify optional wallet connection, profile statistics, translations, and all workflows on phone and desktop. Test PythonAnywhere worker, SSE reconnects, and database contention. Rehearse all three scenarios from a clean setup. | MVP-14, 18, 22–23 and regression checks |

## Decisions before dependent work

- Chat generation uses GPT-4o mini without an application spending cap. Confirm separate controls before public deployment. Search is billable.
- Before enabling unattended analysis, confirm the token list, trigger threshold, sampling cadence, repeat suppression, report visibility and spending ceiling.
- Before release, verify deploy settings, live links, repository visibility, attribution, screenshots, and submission requirements. Use the [decision agenda](development-roadmap.md) for remaining questions.
