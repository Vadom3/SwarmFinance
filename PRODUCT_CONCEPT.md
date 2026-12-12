# Product Concept

## Overview

The product is a chat-based AI platform for cryptocurrency market research, developed for the Long Tail Hackathon by CoinGecko and Superteam. It gives users a team of specialized agents that work together to investigate market questions and deliver reasoned answers backed by data and sources.

The product is intended for a broad audience, including people exploring a token for the first time and people who already follow crypto markets. An initial target segment remains open.

## How it works

The user enters a question in the shared chat. The **Coordinator Agent** interprets the request, plans the research, and delegates work to two specialists that can run concurrently.

- The **Researcher Agent** finds relevant news, official announcements, and project information, and checks the reliability of its sources.
- The **Market Analyst Agent** evaluates relevant market data, such as prices, historical trends, volume, liquidity, and market capitalization. It also examines Solana on-chain activity where relevant to the question.

While research is underway, agents can ask clarifying questions in the shared chat. The user can reply or add context during the run. The Coordinator reviews the findings together, requests additional research when needed, and delivers a single answer in the same conversation.

## Demo scenarios

| User question | What the answer should cover |
| --- | --- |
| **“What’s the most promising token to invest in?”** | Compare the tokens named by the user. If the user supplies no candidates, the agents shortlist tokens from the Solana ecosystem. Use criteria such as time horizon and risk tolerance to assess the candidates against market data, news, and project developments. Explain which token best fits the criteria among the candidates reviewed, what could change the conclusion, and where the evidence is limited. |
| **“Is Solana worth buying?”** | Assess SOL using market trends, relevant news, and Solana on-chain activity. Explain the case for buying, the main risks, and how the assessment depends on the user’s time horizon and assumptions. |

## Data sources and answer quality

**CoinGecko** supplies market data for price analysis, historical trends, charts, and comparisons. **Solana** is the blockchain whose on-chain activity the platform can analyze. The specific on-chain metrics and how to obtain them will be decided in a later stage.

Final answers cite their sources, identify when time-sensitive data was observed, and distinguish observed facts from interpretations and possible scenarios. When data is missing, the answer states the gap. The platform must never invent market data or guarantee future returns.

## MVP scope and future flexibility

The MVP demonstrates a complete research cycle in one shared chat. It supports concurrent work by the two specialist agents, interaction with the user during a run, a coordinated answer with sources, and follow-up questions in the same conversation.

Future versions should be able to change how users address and interact with agents while reusing the research workflow. The platform should also support reuse of its components in a broader multi-agent platform. The technology stack, detailed architecture, and interface design will be defined in later stages.

## Planned enhancements

The first proposed improvement to the two demo scenarios is an evidence table showing the key observations, their sources, and when they were recorded. For token comparisons, the table should make it easy to compare candidates on the same criteria.

| Candidate feature | What it adds |
| --- | --- |
| Explain a price move | Show a timeline of price, volume, news, and available on-chain events. Distinguish documented events from possible causes. |
| Check token risks | Assess liquidity, holder concentration, and upcoming unlocks when data is available. Reuse the checks in token comparisons. |
| Screen tokens by criteria | Extend Solana shortlisting with user-defined filters and show why each candidate qualifies. |
| Refresh previous research | Compare new evidence with an earlier analysis and identify conclusions that need revisiting. |
| Watchlist and alerts | Track user-defined conditions and show the evidence that triggered an alert. This requires background checks. |

Explaining a price move is the first proposed additional scenario. The [MVP requirements](docs/requirements.md) define the committed demo scope.
