# Architecture Overview

This planning-stage description is for contributors designing the MVP and reviewing its technical scope. The [MVP requirements](requirements.md) define the behavior to verify.

## Stakeholders and concerns

| Stakeholder | Main concerns |
| --- | --- |
| Chat user | Ask questions and clarify them during research. Understand how sources and assumptions support the answer. |
| Project contributors | Run specialists concurrently, manage chat state, keep database writes reliable, and reuse the research workflow as the interface evolves. |
| Demo reviewers | Observe both demo scenarios and see how CoinGecko and Solana data inform the results. |

## System context and responsibilities

The user interacts with one shared chat. The application obtains web evidence, CoinGecko market data, and Solana on-chain evidence, and uses an AI model to support agent work. The exact model, web research service, and Solana data provider are open decisions.

| Layer | Selected technology | MVP responsibility |
| --- | --- | --- |
| Frontend | React | Present the conversation, agent questions, run progress, and cited answers. |
| Backend | Django | Own conversation state and coordinate research runs, agent work, and external data access. |
| Persistence | SQLite | Store application records such as conversations, messages, and research run state for the MVP. |
| Market data | CoinGecko API | Supply market observations and historical data for analysis and charts. |
| On-chain data | Solana ecosystem | Supply on-chain evidence. Select metrics and choose RPC or indexed data based on the demo needs. |

See the [stack decision](adr/0001-mvp-technology-stack.md) and the official references for [React](https://react.dev/learn), [Django database support](https://docs.djangoproject.com/en/dev/ref/databases/), [CoinGecko](https://docs.coingecko.com/), and [Solana RPC](https://solana.com/developers/docs/rpc).

## Research workflow

1. The user submits a question in the shared chat. The Coordinator starts a run and assigns work.
2. The Researcher and Market Analyst run concurrently when their tasks are independent. Clarifying questions and user replies are associated with the active conversation and run.
3. The Coordinator reviews the evidence and gaps, requests more research if needed, and publishes one cited response.

Keep agent orchestration independent of the chat presentation so that future changes to how users address agents can reuse the same workflow. Keep externally fetched evidence associated with its source and observation time.

## Persistence and concurrency

SQLite serializes database writes. Concurrent agent work should keep external requests outside database transactions and use short writes for messages and run updates. Verify the concurrent demo and check for lock errors before increasing deployment concurrency. See [SQLite isolation](https://sqlite.org/isolation.html) and [Django guidance on locked databases](https://docs.djangoproject.com/en/dev/ref/databases/#database-is-locked-errors).

## Open decisions

- Framework and runtime versions and the frontend toolchain.
- Chat transport, event contract, and reconnect behavior.
- Agent execution mechanism, AI model provider, and web research provider.
- CoinGecko endpoints, Solana metrics and data provider, and data freshness targets.
- Authentication, deployment topology, and operational limits.
