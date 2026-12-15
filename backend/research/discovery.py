"""Screen a bounded CoinGecko universe, then compare observed market windows."""
import math
import re
from urllib.parse import urlencode

from django.core.cache import cache
from django.utils import timezone

from .catalog import identity, source
from .models import SolanaAsset
from .providers import COINGECKO
from .transport import ProviderError, request_json
from .usage import record

INTENT = re.compile(
    r"\b(compare|comparison|versus|vs|rank|shortlist|discover|find|best|top|promising|"
    r"порівн\w*|знайди|підбери|топ|найкращ\w*|перспективн\w*|найперспективн\w*|"
    r"porówn\w*|znajdź|najlepsz\w*|obiecując\w*)\b", re.I)
KINDS = re.compile(r"token|coin|crypto|asset|mem[e-]|токен|коїн|крипт|монет|мем|krypt|monet", re.I)
MEME = re.compile(r"meme|мем", re.I)
CRITERIA = {
    "volume_24h": r"volume|обсяг|wolumen",
    "market_cap": r"market cap|капіталізаці|kapitalizac",
    "liquidity": r"liquid|ліквід|płynno",
    "volatility": r"volatil|волатиль|ризик|risk|zmienno|ryzyk",
    "change_pct": r"momentum|gainer|growth|зростан|приріст|wzrost",
}


def category(text, ids):
    if ids or not INTENT.search(text) or not KINDS.search(text):
        return None
    return "solana-meme-coins" if MEME.search(text) else "solana-ecosystem"


def shortlist(config, group, text):
    key = "discovery:volume:" + group
    rows = cache.get(key)
    if rows is None:
        if config.plan not in COINGECKO or not config.gecko_key:
            raise ProviderError("auth")
        host, header = COINGECKO[config.plan]
        query = urlencode(dict(vs_currency="usd", category=group, order="volume_desc", per_page=100, page=1))
        rows = request_json(host, "/api/v3/coins/markets?" + query, {header: config.gecko_key})
        if not isinstance(rows, list):
            raise ProviderError("provider")
        stamp = timezone.now().isoformat(timespec="seconds")
        cache.set(key, (rows, stamp), 60)
    else:
        rows, stamp = rows
        record("cache")
    volumes = {}
    for row in rows:
        if not isinstance(row, dict) or not isinstance(row.get("id"), str):
            continue
        volume = row.get("total_volume")
        if type(volume) in (float, int) and 0 < volume < 1e30:
            volumes[row["id"]] = volume
    matches = SolanaAsset.objects.filter(active=True).in_bulk(volumes)
    ordered = sorted(matches, key=lambda pk: (-volumes[pk], pk))
    counts = {"two": 2, "three": 3, "four": 4, "два": 2, "три": 3, "чотири": 4, "dwa": 2, "trzy": 3, "cztery": 4}
    size = re.search(r"\b([2-5]|" + "|".join(counts) + r")\b(?!\s*(?:h|min|год|хв))", text.lower())
    count = int(counts.get(size[1], size[1])) if size else 5
    return [matches[pk] for pk in ordered[:count]], {
        "category": group, "screened": len(rows), "eligible": len(ordered),
        "screened_at": stamp,
    }


def comparison(text, assets, charts, minutes, scope=None):
    """Equal-weight competition ranks. Missing criteria invalidate the ranking."""
    by_id = {item["coin_id"]: item for item in charts}
    criteria = [key for key, pattern in CRITERIA.items() if re.search(pattern, text, re.I)]
    criteria = criteria or ["volume_24h", "market_cap", "volatility"]
    lower = []
    for key in criteria:
        match = re.search(CRITERIA[key], text, re.I)
        prefix = text[:match.start()].split()[-1:] if match else []
        adjective = prefix[0].lower() if prefix else ""
        if re.match(r"low|small|minim|низь|мал|найниж|мінім|nisk|najniż", adjective):
            lower.append(key)
        elif key == "volatility" and not re.match(r"high|maxim|висок|макс|wysok|najwyż", adjective):
            lower.append(key)
    rows = []
    for asset in assets:
        chart = by_id.get(asset.pk, {})
        pool = chart.get("pool") or {}
        rows.append({
            **identity(asset), "source": source(asset),
            **{k: chart.get(k) for k in ("start_ms", "end_ms", "last", "change_pct", "volume_24h",
                                          "market_cap", "max_drawdown_pct")},
            "volatility": chart.get("realized_volatility_pct"),
            "liquidity": pool.get("liquidity_usd"), "pool_url": pool.get("url"),
            "pool_time": pool.get("retrieved_at"), "rank": None,
        })
    result = {"rows": rows, "minutes": minutes, "criteria": criteria, "lower": lower, "leader": None,
              "reason": "missing", **(scope or {})}
    if len(rows) < 2 or any(row["end_ms"] is None or row["start_ms"] is None or
                            any(row[k] is None or not math.isfinite(row[k]) for k in criteria) for row in rows):
        return result
    for field in ("start_ms", "end_ms"):
        dates = [row[field] for row in rows]
        if max(dates) - min(dates) > 300_000:
            return {**result, "reason": "timing"}
    scores = [sum((other[k] < row[k] if k in lower else other[k] > row[k])
                  for k in criteria for other in rows) for row in rows]
    for row, score in zip(rows, scores):
        row["rank"] = 1 + sum(s < score for s in scores)
    rows.sort(key=lambda row: row["rank"])
    if rows[1]["rank"] == 1:
        return {**result, "reason": "tie"}
    return {**result, "reason": "ranked", "leader": rows[0]["coin_id"]}
