# SwarmFinance demo deployment

The public [video page](https://kingofpterodactyls.pythonanywhere.com/demo/) requires no sign-in. PythonAnywhere serves the player, poster and English WebVTT track. To conserve disk space, the release archive excludes the MP4. The player streams it from a pinned public GitHub commit. Keep the repository public or move the video before changing visibility. When replacing the video, publish the MP4 first, then update both URLs in `frontend/public/demo.html`. Verify playback, captions and seeking after deployment.

Use a dedicated PythonAnywhere web app. The hackathon demo lets signed-in users try the agents with server credentials. Keep automatic investigations disabled with a zero daily limit. Never copy a local database or put secrets in the release.

## Hosted research access

Set `RESEARCH_ACCESS=members` in the private `~/.swarmfinance/.env` to enable Chat, Charts and price subscriptions for every active account. Guests cannot use provider routes. Chats, profiles, usage and subscriptions stay private. All members can reuse completed chart reports. Keep both API keys on the server.

Member mode applies the following defaults, including to the owner.

| Private setting | Default | Scope |
| --- | ---: | --- |
| `RESEARCH_MEMBER_RUNS` | 25 | Funded runs per account in a rolling 24 hours, across Chat and Charts |
| `RESEARCH_DAILY_CENTS` | 75 | Estimated OpenAI cost across all accounts in a rolling 24 hours |
| `RESEARCH_TOTAL_CENTS` | 525 | Cumulative allocation from the first member-mode run. No weekly reset |

The worker reserves the maximum estimated cost before each job. A run can be declined while a small balance remains. Check the [budget rules](architecture.md#usage-accounting) and provider billing before increasing the cumulative allocation. Other apps using the key and CoinGecko credits are outside this estimate. Set either cents limit to zero to pause funded jobs.

The default hosted mode is `RESEARCH_ACCESS=owner`. It allows only the active user identified by `RESEARCH_OWNER_ID` and skips member limits. Zero or an absent ID blocks provider access in this mode. Verify the ID after database restores. Local development keeps its original access settings. Drain jobs, restart the existing task and reload the website after configuration changes.

## Build and rehearse

Back up SQLite and apply all migrations including `research.0012_research_spend` and `workspace.0003_event_conversations` before restarting the web app and worker together. The no-cost worker check must reach `waiting_input`. Use the [release checklist](release-checks.md) for device and account verification. Preserve existing staff permissions.

Run `npm.cmd run build` inside `frontend`. From the repository root run `.\.venv\Scripts\python.exe deploy/package.py` and `.\.venv\Scripts\python.exe deploy/verify.py`. The archive contains the Django runtime, Vite build, hosted entry point and this guide. Verification uses disposable settings and no provider calls.

## Isolated staging with limited disk space

Check the Web tab for an available app slot first. An uploaded directory alone does not provide a public URL. If the account is full, keep the current site live until the owner chooses a deployment target.

For an existing Python 3.10 host, place the verified ZIP and the standalone [staging script](../deploy/stage.py) in a dedicated directory. Run `python3.10 stage.py SHA256 HOSTNAME` there with the actual archive digest and intended hostname. This is an alternative to steps 1–3 below. It creates a release directory keyed by the digest, a virtual environment without pip, the production settings file if absent, and the SQLite schema. It skips package caches and bytecode compilation. It also checks the homepage and session endpoint internally. Wait for the final **Staged** message and verify remaining disk quota.

The compact installer downloads pure Python wheels into temporary storage and extracts them directly into the release environment. It retains English, Ukrainian and Polish translations and skips translation source files. Use the standard installation below if dependencies require native extensions or additional locales.

Staging never switches a live domain or starts persistent tasks. Use the actual release directory instead of the example current symlink below. Configure provider keys privately in `~/.swarmfinance/.env` and check provider access before enabling research. Keep bytecode writes disabled for both WSGI and background jobs if capacity is tight. Confirm the deployment target and back up any previous site configuration first.

## First install

1. Check the [Python versions](https://help.pythonanywhere.com/pages/PythonVersions) on the account. Select Python 3.13 for the web app and virtual environment when available. Upload `dist/swarmfinance.zip` to the home directory. In Bash choose a new release name each time.

```bash
set -e
umask 077
release="$HOME/swarmfinance/releases/demo-1"
mkdir -p "$HOME/swarmfinance/releases" "$HOME/.swarmfinance"
mkdir "$release"
unzip -q "$HOME/swarmfinance.zip" -d "$release"
cd "$release"
python3.13 -m venv .venv
.venv/bin/python -m pip install -r backend/requirements.txt
```

2. On first install only, create `~/.swarmfinance/.env` privately with mode 600. Generate a stable key directly into the new file. Append the exact host without scheme or slashes, and provider values using the private file editor. Leave `DJANGO_DEBUG` unset.

```bash
.venv/bin/python - <<'PY'
from pathlib import Path
import secrets
with (Path.home()/".swarmfinance/.env").open("x") as f:
    f.write("DJANGO_SECRET_KEY=" + secrets.token_hex(48) + "\n")
PY
```

```dotenv
DJANGO_ALLOWED_HOSTS=YOUR_DOMAIN
COINGECKO_PLAN=pro
COINGECKO_API_KEY=
OPENAI_API_KEY=
OPENAI_MODEL=gpt-4o-mini
```

3. Run checks, migration and static collection. The live check uses two CoinGecko reads and one OpenAI model lookup. Catalog sync reads CoinGecko. Verify credentials and account budget before live checks.

```bash
.venv/bin/python deploy/host.py check --deploy
.venv/bin/python deploy/host.py migrate --noinput
.venv/bin/python deploy/host.py collectstatic --noinput
.venv/bin/python deploy/host.py check_providers --live
.venv/bin/python deploy/host.py sync_solana
ln -s "$release" "$HOME/swarmfinance/current"
```

4. Review deployment warnings. The demo uses one-hour HSTS on the exact host. W005 and W021 are expected because subdomain enforcement and preload are intentionally excluded. Resolve other findings before publishing. Use [manual Django configuration](https://help.pythonanywhere.com/pages/DeployExistingDjangoProject/) with virtualenv `/home/USER/swarmfinance/current/.venv`. Save a copy of the previous WSGI file. For this site use the following WSGI entry point.

```python
import sys
from pathlib import Path
sys.path.insert(0, str(Path.home() / "swarmfinance/current"))
from deploy.host import application
```

5. Configure [static mappings](https://help.pythonanywhere.com/pages/StaticFiles/) from `/assets/` to `/home/USER/swarmfinance/current/frontend/dist/assets` and `/static/` to `/home/USER/swarmfinance/current/backend/staticfiles`. Never map the project root. Enable [Force HTTPS](https://help.pythonanywhere.com/pages/ForcingHTTPS), verify the account restriction and reload.
6. Start one [always-on task](https://help.pythonanywhere.com/pages/AlwaysOnTasks/) using the command below. It runs both research and price polling. Do not start a second copy. No active subscribers means no scheduled price reads.

```bash
/home/USER/swarmfinance/current/.venv/bin/python -u /home/USER/swarmfinance/current/deploy/host.py services
```

## Verification and recovery

- Check the Always-on task state and log. To verify the chat queue independently of provider credentials, run `.venv/bin/python deploy/host.py shell -c "import runpy; runpy.run_path('deploy/check_worker.py', run_name='__main__')"` from the release root. The [check](../deploy/check_worker.py) queues a token clarification for a temporary inactive user, waits up to 45 seconds and removes its own test data on exit. It makes no provider calls. If it times out, inspect the existing task before retrying.
- After changing the private provider settings, reload the web app and restart the same Always-on task. Verify provider access separately. Price collection requires a subscriber. A running task alone does not enable paid investigations.

- Verify an HTTP redirect, a valid HTTPS certificate, the homepage, built assets and `/api/auth/session/`. Test two separate accounts. Check that private chats and subscriptions stay separate. Review web error, server and task logs. Never copy credentials into logs.
- Follow the [demo walkthroughs](work-plan.md#presentation-walkthroughs) on a phone and desktop. Confirm the price window reaches 15 minutes. Keep live paid calls within the agreed budget. Record time, search count, provider charges and any missing evidence separately.
- Before an upgrade, stop the task and pause site writes. From the current release run `.venv/bin/python deploy/host.py backup`. Save the reported verified SQLite snapshot privately off-host. Record the current release path. Back up the WSGI file and private settings separately.
- Prepare the next release in a new directory. Repeat the checks, migration and static collection. Switch the existing current symlink with `ln -sfnT "$release" "$HOME/swarmfinance/current"` only after confirming it is the intended release link. Reload the site and restart the task.
- To roll back, stop writes and workers. Save the failed database and any sidecars. Restore a verified matching snapshot to `~/.swarmfinance/db.sqlite3` without stale sidecars. Repoint the symlink to the previous release, reload and verify sign-in, assets and history before resuming the task. Reconcile any paid work since the snapshot before resuming queued jobs. Never blindly replay a provider call.
