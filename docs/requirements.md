# MVP Requirements

The [product concept](../PRODUCT_CONCEPT.md) defines the product goals and demo scenarios. The requirements below describe the intended behavior and the checks to run when the MVP is available.

| ID | Requirement | Acceptance check |
| --- | --- | --- |
| MVP-01 | A user can submit a research question in a shared chat. The Coordinator delegates work to the Researcher and Market Analyst and combines their findings. | Submit a demo question and verify that both specialists contribute to one coordinated answer in the same chat. |
| MVP-02 | The Researcher and Market Analyst can run concurrently when their tasks are independent. | Check that both tasks start before either completes in a run with independent work. |
| MVP-03 | Agents can ask clarifying questions during a run. The user's reply or additional context in the shared chat can inform that run. | Trigger a clarification, answer it in the shared chat, and verify that the final answer reflects the reply. |
| MVP-04 | A user can ask a follow-up that refers to an earlier question or result in the same conversation. | Ask for a narrower comparison after an initial answer and verify that the system uses the earlier context correctly. |
| MVP-05 | The Market Analyst uses CoinGecko data for market analysis and includes relevant Solana on-chain evidence in the Solana demo. | Verify that the Solana answer attributes a market observation to CoinGecko and identifies the source for an on-chain observation. |
| MVP-06 | The final answer cites sources, dates time-sensitive observations, and distinguishes evidence from scenarios. It identifies material data gaps and avoids guarantees of returns. | Compare the cited facts and numeric claims with their sources. Repeat with a required data source unavailable and verify that the answer identifies the gap without inventing a value. |
| MVP-07 | The MVP supports both demo scenarios in the product concept. | Run the token comparison and the SOL assessment. Verify that each explains its assumptions, evidence, and material risks. |
| MVP-08 | The token comparison uses the candidates supplied by the user. If the user supplies no candidates, agents select a shortlist from the Solana ecosystem and identify the strongest candidate among the tokens reviewed when the evidence supports a result. | Run a comparison with an explicit list and verify that the answer compares those candidates. Repeat with no list and verify that the answer identifies the Solana candidates reviewed, explains the criteria, and supports its conclusion with evidence. |

The exact Solana metrics, deployment scale, and quantitative response-time targets remain open. The [architecture overview](architecture.md) tracks the technical decisions that affect these requirements.
