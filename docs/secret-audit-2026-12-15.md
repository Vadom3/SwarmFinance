# Secret audit for public release

On 2026-12-15, the audit found **no confirmed credentials** in the 17 commits reachable from [SwarmFinance at `4c3b578`](https://github.com/Vadom3/SwarmFinance/commit/4c3b578101b78460fa933771e7c2fc312c0dc953). GitHub advertised only `main` at `4c3b578` before and after the scan. The full local history matched that tip and passed `git fsck --full --no-dangling`.

## Findings and action

Both Gitleaks alerts in the Git diff scan came from the password and confirmation fields in `backend/workspace/tests.py` at line 52 of `da6436c`. The same test moved to line 72 in `c59d78a`. It changes a temporary Django test user's password. Scanning both complete file versions counted the same pair twice.

The local test now generates a fresh password for both fields. All five workspace tests passed. No scanner exceptions, credential rotation or history rewrite were needed for this fixture. Historical scans will still flag the original line.

## Coverage

- [Gitleaks 8.30.1](https://github.com/gitleaks/gitleaks/releases/tag/v8.30.1) scanned all diffs. A second pass covered commit metadata, messages, paths and complete text files, including deleted versions. The 2,232 file entries represented 363 unique Git blobs. Five PNGs received a thumbnail review.
- Local comparison found no copies of the nonempty OpenAI and CoinGecko credentials from the ignored `.env` in Git or the working files. The X token was empty. Only `.env.example` appeared in history, with blank credential fields.
- Additional checks covered private key headers, token formats, credential URLs, long literals and numeric key arrays. The working copy was checked separately, including untracked files outside Git ignore rules.
- This snapshot excludes unreachable or unadvertised commits, forks, GitHub logs, release assets and deployed systems. Pattern matching and visual inspection can miss obfuscated or unfamiliar secrets.

## Commit inventory

| Commit | Files | Confirmed leaks |
| --- | ---: | ---: |
| `e74145230ad393b6dabd3cdf5f788342141fa51c` | 10 | 0 |
| `da6436c85ae3a1267ceebbe8625f26d74f5dcf11` | 100 | 0 |
| `a2a8cca8ef2f687d92fbfcd51a05ff01a64dc707` | 115 | 0 |
| `6ae94b231f2e3efd3b09cfdb732bbf73513bb70b` | 118 | 0 |
| `42ed93663d9dd35249838cb9ea68b97e3be96e92` | 122 | 0 |
| `eb585298e89fd7c245463500cc743ff151f67aba` | 127 | 0 |
| `c0638e5adb184fb4e6a250b32f65facce2d74090` | 135 | 0 |
| `33e15d2823db84963141facbafc66199a8ec2ada` | 135 | 0 |
| `f9bf642d649c153ad615c1645142b8fe0dfb5271` | 138 | 0 |
| `baeca5bdae8977a58647b784f18b1852d1d360a8` | 141 | 0 |
| `167216f86eb1462eb70491597a65c1546e2c63c4` | 145 | 0 |
| `4ccf67655ee78d3b93fbd69d86d778ae4ed610fc` | 148 | 0 |
| `df6de3e80a16281a079d4786c65210f02bd57e92` | 153 | 0 |
| `b0de27a3090f3f2c1552cd71c55072363e7d813e` | 160 | 0 |
| `c59d78a12a6d69e10bf689ee926ae980f5a62eaf` | 161 | 0 |
| `46934f93c6aa211713c9f410a5c86efa7c270ce7` | 161 | 0 |
| `4c3b578101b78460fa933771e7c2fc312c0dc953` | 163 | 0 |

## Repeat before publication

Compare `git ls-remote --symref origin` with local refs and fetch any missing history. In a full checkout, run the following command and review each alert against its source.

```sh
gitleaks git --log-opts="--all --full-history -m" --redact=100 --max-decode-depth=3 .
```

Record only the commit, location, credential type and disposition. If a real secret appears, pause publication and follow [GitHub's sensitive data removal guide](https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/removing-sensitive-data-from-a-repository).
