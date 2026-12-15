# ADR 0001 — Use Django, React, and SQLite for the MVP

**Status** — Accepted

## Context

SwarmFinance needs a web chat, server-side research coordination, and persistent conversation state for the hackathon MVP. Two specialists need to run concurrently, and the conversation experience may evolve after the demo.

## Decision

Use Django for the backend, React for the web frontend, and SQLite for MVP persistence. Choose framework versions, supporting libraries, and deployment settings during implementation planning.

## Consequences

- The frontend and backend need a defined interface for chat messages, research progress, and final answers.
- SQLite provides file-based persistence and allows one writer at a time. Keep writes short and check for contention under concurrent agent activity.
- Revisit the database choice if the deployment requires sustained concurrent writes and the MVP write pattern no longer meets its needs.

See [Django database support](https://docs.djangoproject.com/en/dev/ref/databases/), [React documentation](https://react.dev/learn), and [SQLite isolation](https://sqlite.org/isolation.html).
