"""Compare exact timestamp pairs without making provider requests."""
import math

from django.core.cache import cache

from .catalog import source
from .interpretation import interpret
from .models import ChartReport, SolanaAsset


def interval(data):
    step = data.get("move") or {}
    return (step.get("from_ms", data.get("start_ms")), step.get("to_ms", data.get("end_ms")))


def peer_row(asset, change):
    return {"coin_id": asset.pk, "symbol": asset.symbol, "source": source(asset), "change_pct": change}


def cached_peers(asset, data):
    """Freeze available chart observations when requesting a new manual report."""
    start, end = interval(data)
    if not start or not end or start >= end:
        return []
    peers = []
    for other in SolanaAsset.objects.filter(active=True, listed=True).exclude(pk=asset.pk):
        chart = cache.get("market-day-id:" + other.pk) or {}
        prices = {p[0]: p[1] for p in chart.get("prices") or []
                  if isinstance(p, list) and len(p) == 2 and type(p[0]) is int
                  and p[0] in (start, end) and type(p[1]) in (int, float) and 0 < p[1] < 1e30}
        if start in prices and end in prices:
            change = (prices[end] / prices[start] - 1) * 100
            if math.isfinite(change):
                peers.append(peer_row(other, change))
    return peers


def add_comparisons(asset, reports, language="en"):
    """Join saved public price data once for the current report and history."""
    windows = {interval(r["evidence"]) for r in reports if r and r.get("evidence")}
    windows = {(a, b) for a, b in windows if a and b and a < b}
    if not windows:
        return
    peers = {coin.pk: coin for coin in SolanaAsset.objects.filter(active=True, listed=True).exclude(pk=asset.pk)}
    matches = {key: {} for key in windows}
    ends = [end for _, end in windows]
    # The largest adjacent step may precede the end of a daily chart by up to one day.
    saved = ChartReport.objects.filter(
        asset_id__in=peers, status__in=["answered", "partial"],
        observed_ms__range=(min(ends), max(ends) + 86_400_000),
    ).order_by("-observed_ms", "-pk").values_list("asset_id", "evidence")
    for coin_id, data in saved:
        key = interval(data)
        if key not in matches or coin_id in matches[key]:
            continue
        change = (data.get("move") or data).get("change_pct")
        if type(change) in (float, int) and math.isfinite(change):
            matches[key][coin_id] = peer_row(peers[coin_id], change)
    for report in reports:
        if not report or not report.get("evidence"):
            continue
        data = report["evidence"]
        rows = matches.get(interval(data), {}).copy()
        for row in data.pop("peers", []):
            if row["coin_id"] in peers:
                rows[row["coin_id"]] = row
        report["peers"] = list(rows.values())
        report["analysis"] = interpret(data, report["peers"], language)
