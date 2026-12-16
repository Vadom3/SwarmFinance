# SwarmFinance release checks

## PythonAnywhere smoke test · 2026-12-15

The [member release](deployment.md#hosted-research-access) applied `research.0012_research_spend` after a verified SQLite backup. Two temporary, non-staff accounts tested chat, chart requests, private history and budget settlement with simulated provider responses. The transaction rolled back. The public homepage returned 200, the main `index-Dxbs7K2O.js` and wallet bundles matched local hashes, and anonymous chat access returned 403. Paid automation stayed off.

The existing Always-on task reached Running and processed a queued clarification without contacting a provider. A paid generation with the new limits has not been tested.

Offline checks cover the 25-run rolling window, outstanding reservations, missing costs, account deletion and the cumulative stop. Mobile tests verify limit messages in Chat and Charts in all three languages. The release rehearsal registers an account and verifies that a zero budget stops the worker before a paid call.

Stage 10.1 (`b0de27a`) passed the hosted smoke test. After an on-host SQLite backup and code snapshot, both migrations applied and all 76 release files matched the archive. The Always-on worker answered a queued clarification without provider calls. Personal monitoring and paid automatic investigations were off.

The signed-in site displayed SOL, BONK and WIF charts, chat history, the event panel, usage and the MetaMask button. Paid generation, web search and physical wallet pairing remain unverified. Local browser tests block external wallet connections.

The wallet update (`c59d78a`) passed on 2026-12-15. The SQLite backup passed integrity checks, migration `workspace.0004_profile_wallet_address` applied and all 77 files matched the release archive. A temporary profile saved, retrieved and removed a test address within a rolled-back transaction. After web reload, Profile displayed the new persistence notice and MetaMask button. Physical pairing is still pending.

The follow-up frontend build `index-Cj-VOlVm.js` went live on 2026-12-15. The public homepage returned HTTP 200 after reload. The main and MetaMask bundles matched local hashes. The temporary profile check passed again. A signed-in profile with a saved offline address showed removal without a Connect button or QR instructions. Approval on a physical phone remains unverified.

Storage reached 97% of the 1 GB quota. Check available space before the next backup or deployment.

## Local verification

After applying migrations, restart any Django process started with `--noreload`. A stale profile API can return HTTP 200 while ignoring `wallet_address`, or HTTP 500 when creating a profile. Through the Vite proxy, verify that a temporary account can save a test address, retrieve it after signing in again and remove it.

For QR retries, run `npm.cmd run test:ui` with Node 24 and the offline Edge tests below. They simulate delayed approval and expired login separately. For a physical check, sign in, scan with MetaMask Mobile on another phone, approve and verify the address after reload. Remove it and repeat. If browser cookies were cleared, sign in again before scanning a new QR. Never include a QR or pairing URL in test reports.

The wallet persistence fix requires `workspace.0004_profile_wallet_address` before serving the new build. Existing users connect once to populate the previously empty field. Django tests cover sign-in, isolation, validation and removal. Offline Edge tests cover reload with no wallet, restoration from an authorized provider and removal across reloads in all three languages. Repeat with a real phone after deployment.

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
