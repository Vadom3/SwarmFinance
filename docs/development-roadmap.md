# Pre-development decision plan

Use this agenda to resolve the open questions before coding. The [MVP requirements](requirements.md) already cover three scenarios, four agents, and mobile-first delivery. The [stack decision](adr/0001-mvp-technology-stack.md) covers Django, React, and SQLite.

## How to run the discussion

Work through one topic at a time. The product owner decides scope, user behavior, and spending limits. Engineering checks feasibility and presents a recommendation with trade-offs. Record each outcome as agreed, deferred, or blocked. For a blocker, name the missing information and who can resolve it. Update the linked documents as decisions are agreed.

## Discussion order

| Round | Questions to settle | Output |
| --- | --- | --- |
| 1. Product scope — agreed | All 20 capabilities are in scope across three scenarios on one responsive site. See [positioning and market coverage](../PRODUCT_CONCEPT.md). | Fast Solana research for a broad audience. Swarm Control integration follows the MVP. The product name is SwarmFinance. The final logo remains open. |
| 2. User journey — in progress | Account access, navigation, profile, history, and languages are agreed in [MVP-16 through MVP-23](requirements.md#accounts-and-administration). Can users move event discussions into the main chat? | A path through each scenario, including empty, loading, error, and return states. Update the [design references](design-references.md). |
| 3. Research behavior | How are candidates filtered and ranked? When should agents clarify? Which tasks and findings can users see? What happens on changed instructions, cancellation, missing evidence, or disagreement? | A sample request, expected answer structure, and acceptance checks for each chat scenario. |
| 4. Chart behavior | Which tokens launch first? Over the agreed 15-minute window, what percentage triggers a report? How often are prices sampled? What starts the first report, and when does a repeated move count as new? | Example timelines for a quiet market, a spike, and two overlapping events. Confirm progress, history, and marker behavior. |
| 5. Data and cost | Which CoinGecko fields and Solana metrics support each claim? Which model, search, and optional X sources are available? What are the request limits and fallback sources? | Map each input to a source, freshness target, attribution, and fallback. Estimate cost per chat and background report plus daily limits. |
| 6. Technical boundaries | How do agents exchange results, retain context, retry, and stop? Which records are private or shared? How are chat updates delivered and resumed? What hosting constraints affect background work? | A concise [architecture](architecture.md) update with data relationships, interface examples, execution limits, and open risks. Record approved significant decisions in [ADRs](adr/README.md). |

The owner confirmed access to a funded OpenAI API account, CoinGecko, and PythonAnywhere Hacker. Before enabling automatic research, measure model tokens and search calls for one chat request and one background report. Keep spending limits in private configuration and reserve funds for the demo.

Next, review responsive layouts, loading, failure, and recovery states. Confirm visibility of reports triggered by Analyze Now. In parallel, confirm the opening demo scenario, track, registration, and exact cutoff. Consult the [official hackathon page](https://superteam.fun/earn/hackathon/long-tail) and [AI Agents listing](https://superteam.fun/earn/listing/long-tail-ai-agents-with-coingecko-data) for submission constraints. The listed build window ends on 15 December 2026.

## Ready to start

- [ ] The first user journey has a concrete input, expected result, failure behavior, and an observable acceptance check.
- [ ] The team has identified the data and access required for that journey, the spending limit, and a fallback for unavailable sources.
- [ ] The mobile interaction, agent responsibilities, and minimum data and interface contracts agree across the relevant documents.
- [ ] Each remaining issue has a named decision point. Flag any issue that would block the first journey or force a redesign. Defer cosmetic details until the relevant screen is designed.
- [ ] The product owner confirms the first implementation task and gives the go-ahead to code.
