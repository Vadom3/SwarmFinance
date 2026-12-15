# SwarmFinance release checks

The Stage 10.1 candidate has local test coverage. Hosted acceptance remains open. Browser fixtures simulate providers. The MetaMask tests run the SDK with external connections blocked. These checks cannot establish real wallet compatibility, data freshness or AI answer quality.

## Local verification

Run from the repository root in PowerShell with the project virtual environment installed.

```powershell
Set-Location backend
$env:DJANGO_DEBUG = '1'
..\.venv\Scripts\python.exe manage.py makemigrations --check --dry-run
..\.venv\Scripts\python.exe manage.py test
Set-Location ../frontend
npm.cmd run build
npm.cmd run test:ui
.\node_modules\.bin\playwright.cmd test -c playwright.offline.config.ts
Set-Location ..
.\.venv\Scripts\python.exe deploy/package.py
.\.venv\Scripts\python.exe deploy/verify.py
```

The full workspace walkthrough also uses the Django test database, simulated provider responses and Edge. The local verification used Django's test client as the browser transport. The offline suite uses the compiled React build and intercepted responses.

## Acceptance coverage

Each row maps to MVP IDs. The last column lists checks still needed on the hosted candidate.

| IDs | Local evidence | Hosted check |
| --- | --- | --- |
| 01–04, 25, 30 | Attempt and reply tests cover parallel work, clarification, follow-ups and synthesis. | Observe live named agents and card transitions in a single conversation. |
| 05–08, 15 | Market, discovery, search and reply tests cover SOL, explicit and screened lists, citations and missing data. | Compare live SOL observations, pool metrics and dated sources. Review the rationale for BONK versus WIF and an unnamed shortlist. |
| 09–12, 31–34 | Catalog, charts, detection, monitoring and investigation tests cover listings, windows, queue reuse, measured moves and source groups. | Check the live 15-minute window against all three display ranges. Observe a real event and a manual report. Unattended paid investigations remain off. |
| 13, 35–37 | Event panel and investigation tests cover five grouped links, resizing, fresh threads, localized findings and isolation. | Inspect two separate markers, reopen private history and check a second account under the existing access rules. |
| 14, 20, 24, 26, 28, 29 | Workspace tests cover navigation, cards, help, aliases and token mentions. | Inspect touch controls, virtual keyboard and focus on a physical phone and desktop. |
| 16, 17, 21, 27 | Account, workspace and chat controls tests cover authentication, persistence, search, pins, deletion, copy, stop and retry. | Confirm session expiry, clipboard permission and cancellation with a running worker. |
| 18 | Wallet fixtures cover rejection, invalid addresses, cancelled and late connections, account changes and disconnect at 360 and 1280 pixels. The MetaMask SDK renders a QR on desktop and supplies a mobile retry link. Both paths reopen after cancellation. | On desktop without an extension, scan the QR using MetaMask Mobile. Repeat on a phone via the app link and in an extension-enabled browser. Compare the Solana address, cancel, reconnect and disconnect. Confirm Chat remains accessible. |
| 19, 22 | Admin and usage tests cover permissions, errors, deduplication, user isolation, missing rates and personal totals. | Check an authorized operator and ordinary account. Reconcile one approved paid run with provider usage. |
| 23 | English, Ukrainian and Polish tests cover localized settings, wallet UI, report text, source identity and model request language. | Repeat research, comparison and event conversations in each language and inspect the actual generated replies. |

Record the deployed revision, browser and wallet versions, test time, results and any approved costs before declaring hosted acceptance.
