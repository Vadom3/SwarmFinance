"""Reconstruct the chart context from public observations, never from a typed return."""
import re
from datetime import datetime, timezone

from .charts import COINS, MINUTE, follow_through, window
from .transport import ProviderError

ASSETS = {
    "SOL": re.compile(r"\b(?:sol|solana|солан[аиіуеою]?)\b", re.I),
    "BONK": re.compile(r"\b(?:bonk|бонк)\b", re.I),
    "WIF": re.compile(r"\b(?:wif|dogwifhat|віф)\b", re.I),
}
STAMP = r"(\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z)"
MARKER = re.compile(r"\$(SOL|BONK|WIF)\s*\(([^·\n]+)·[^·\n]+·\s*" + STAMP + r"\s*→\s*" + STAMP, re.I)


def minutes(text):
    if re.search(r"\b15\s*(?:min\w*|хв\w*|m)\b", text, re.I):
        return 15
    if re.search(r"\b(?:1\s*(?:hour|год\w*|godz\w*|h)|60\s*(?:min\w*|хв\w*)|за годину|last hour)\b", text, re.I):
        return 60
    return 1440


def utc(ms):
    return datetime.fromtimestamp(ms / 1000, timezone.utc).isoformat(timespec="seconds")


def marked_move(points, marker):
    try:
        start, end = [round(datetime.fromisoformat(x.replace("Z", "+00:00")).timestamp() * 1000)
                      for x in marker.group(3, 4)]
    except (ValueError, OverflowError, OSError):
        return None
    samples = dict(points)
    if start not in samples or end not in samples or not 0 < end - start <= 12 * MINUTE:
        return None
    return {"start_utc": utc(start), "end_utc": utc(end), "open": samples[start], "last": samples[end],
            "change_pct": (samples[end] / samples[start] - 1) * 100,
            "after_change_pct": (points[-1][1] / samples[end] - 1) * 100,
            "outcome": follow_through(samples[start], samples[end], points[-1][1], end < points[-1][0])}


def observations(text):
    results = []
    markers = {match[1].upper(): match for match in MARKER.finditer(text)}
    for symbol, pattern in ASSETS.items():
        if not pattern.search(text):
            continue
        marker = markers.get(symbol)
        period = minutes(marker[2] if marker else text)
        try:
            points, summary = window(symbol, period)
        except ProviderError:
            continue
        move = summary["move"]
        selected = marked_move(points, marker) if marker else None
        results.append({
            **{key: value for key, value in summary.items() if key != "move"},
            "source": "https://www.coingecko.com/en/coins/" + COINS[symbol],
            "start_utc": utc(summary["start_ms"]), "end_utc": utc(summary["end_ms"]),
            "largest_step": {**move, "start_utc": utc(move["from_ms"]), "end_utc": utc(move["to_ms"])},
            **({"marked_step": selected} if marker else {}),
        })
    return results
