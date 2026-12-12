# Documentation Guide

This guide is for contributors who write and maintain the project's documentation. The [repository README](../README.md) is the entry point and lists the current documents.

## Definition of done

Every change includes a documentation review and a written update. Complete both alongside the change.

1. Check what the change affects. Consider product behavior, requirements, architecture, decisions, interfaces, setup, operations, examples, and verification steps.
2. Update the authoritative document for each affected topic in the same change. Replace outdated text and remove obsolete instructions. Add a document when the information serves a distinct reader need and has no suitable home.
3. If the change affects no lasting information for readers, record what changed and why in the pull request description or commit message. This keeps routine implementation details in the change history.
4. Before completing the change, review affected links and examples. Run changed commands against the supported environment when one exists.

## Writing rules

1. Write project documentation in English using UTF-8 Markdown. Use a single title and descriptive headings. Use relative links between repository files.
2. Give each document a clear audience and purpose. Keep the product vision in the concept, testable behavior in the requirements, system responsibilities in the architecture overview, and decision rationale in architecture decision records (ADRs). Link to the authoritative document when another document needs the same information.
3. Give requirements stable IDs and an observable acceptance check. Link implementation work and tests to those IDs as they become available. Add a new ID when a change introduces a genuinely new requirement.
4. Mark proposals and unresolved questions explicitly. Record significant approved technical choices in numbered ADRs with their status, context, decision, and consequences. When a later decision replaces one, link the records and mark the earlier one superseded.
5. Keep documents as short as their purpose allows. Lead with the information the reader needs, use descriptive headings, and include examples when they help someone complete a task. Link to existing explanations to avoid duplication. Use sample values for credentials and private data.
6. Cite authoritative sources with descriptive links. For examples involving market or on-chain data, include the source and observation time and indicate when the values are illustrative.

## Git and GitHub workflow

1. Use [Vadom3/Long-Tail-AI](https://github.com/Vadom3/Long-Tail-AI) as the project repository. Before the first commit in a checkout, verify that `origin` points to this repository and check its default branch and branch rules.
2. Set the repository-local Git user name to `Vadom3`. Use a verified commit email associated with that account or its exact GitHub-provided `noreply` address. Check the effective author and committer identity before committing. Push using an authenticated GitHub session for `Vadom3` with write access. See [GitHub's commit email guide](https://docs.github.com/en/account-and-profile/how-tos/email-preferences/setting-your-commit-email-address).
3. Keep each commit focused. Review the staged diff, include the related documentation updates in the same commit, and write a short English subject that describes the change. Keep credentials, private data, and local generated files out of commits.
4. Push to the intended branch after reviewing the diff and running the relevant checks. Follow the repository's branch rules and use a pull request when required. If a normal push is rejected, inspect the branch and remote history before retrying.

## Documentation to add as the product develops

| Deliverable | When to add it |
| --- | --- |
| Local development setup and environment-variable reference | When the application can run locally and configuration is known |
| HTTP API contract in OpenAPI | When the frontend and backend agree on the HTTP interface |
| Live chat event reference | When the team specifies transport, event payloads, ordering, and reconnect behavior |
| Data integrations reference | When the team selects CoinGecko endpoints, Solana data sources, and the metrics used in the demo |
| Demo and verification guide | When a runnable build can be checked against the MVP scenarios |
| Deployment and recovery runbook | When a deployment environment exists |
| User documentation | When users can perform the workflows described |

## Standards and references

| Reference | Project application |
| --- | --- |
| [ISO/IEC/IEEE 29148:2018](https://committee.iso.org/standard/72089.html) | Requirements structure, verification, and traceability |
| [ISO/IEC/IEEE 42010:2022](https://www.iso.org/standard/74393.html) | Architecture description organized around stakeholders, concerns, and views |
| [ISO/IEC/IEEE 26514:2022](https://www.iso.org/standard/77451.html) | Planning and maintaining information for software users |
| [arc42 architecture decisions](https://docs.arc42.org/section-9/) | Practical guidance for recording architecture decisions |
| [Diátaxis](https://diataxis.fr/) | Organizing user documentation into tutorials, how-to guides, reference, and explanation as those needs arise |
| [OpenAPI Specification](https://spec.openapis.org/oas/latest.html) | Machine-readable description of the HTTP API once its contract is defined |

This initial set applies selected practices from these references. Formal conformance would require a separate assessment against the applicable requirements.
