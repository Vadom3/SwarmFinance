# ADR 0002 — Select the MVP runtime, hosting, and data sources

**Status** — Accepted

## Context

The MVP needs a responsive chat, interactive charts, and background research. The team has a PythonAnywhere environment and CoinGecko API access.

## Decision

Extend [ADR 0001](0001-mvp-technology-stack.md) with TypeScript, Vite, Tailwind CSS, and Lightweight Charts for React. Use Django REST Framework for HTTP commands, SSE for updates, and a modular Python agent core with a separate Django worker. Deploy on PythonAnywhere with SQLite. Use CoinGecko for market and Solana on-chain data.

## Consequences

The project owner has a paid PythonAnywhere Hacker plan. Plan for one [always-on task](https://www.pythonanywhere.com/forums/topic/31698/) for the Django worker. Verify slot availability, streaming, reconnects, and concurrent SQLite access on the target deployment. Check CoinGecko access again before expiry. Model and web search selection remain open.
