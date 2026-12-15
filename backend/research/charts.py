"""CoinGecko USD chart windows and shared, on-demand movement reports."""
import json
import math
from datetime import timedelta

from django.core.cache import cache
from django.utils import timezone
from django.views.decorators.cache import never_cache
from rest_framework.decorators import api_view
from rest_framework.response import Response

from .models import ChartReport
from .providers import COINGECKO, ProviderConfig
from .search import cited_text
from .transport import ProviderError, request_json

COINS = {"SOL": "solana", "BONK": "bonk", "WIF": "dogwifcoin"}
MINUTE = 60_000


def series(rows, now, positive=False):
    if not isinstance(rows, list):
        return {}
    return {row[0]: row[1] for row in rows
            if isinstance(row, list) and len(row) == 2 and type(row[0]) is int
            and now - 1455 * MINUTE <= row[0] <= now
            and type(row[1]) in (int, float) and 0 <= row[1] < 1e30
            and (not positive or row[1] > 0)}


def day(symbol):
    key = "market-day:" + symbol
    data = cache.get(key)
    if data is None:
        config = ProviderConfig.load()
        if config.plan not in COINGECKO or not config.gecko_key:
            raise ProviderError("auth")
        host, header = COINGECKO[config.plan]
        path = f"/api/v3/coins/{COINS[symbol]}/market_chart?vs_currency=usd&days=1"
        data = request_json(host, path, {header: config.gecko_key})
        cache.set(key, data, 60)
    now = int(timezone.now().timestamp() * 1000)
    prices = sorted(series(data.get("prices"), now, positive=True).items())
    if len(prices) < 2 or now - prices[-1][0] > 15 * MINUTE:
        raise ProviderError("stale")
    end = prices[-1][0]
    metrics = {}
    for field in ("market_caps", "total_volumes"):
        samples = series(data.get(field), now)
        recent = [t for t in samples if end - 6 * MINUTE <= t <= end]
        metrics[field] = samples[max(recent)] if recent else None
    return prices, metrics


def follow_through(before, after, last, has_later):
    """Classify subsequent movement using prices, not the sum of percentage returns."""
    if not has_later:
        return "pending"
    if before == after or last == after:
        return "unchanged"
    if (last - after) * (after - before) > 0:
        return "continued"
    return "reversed" if (last - before) * (after - before) <= 0 else "partial"


def window(symbol, minutes):
    prices, metrics = day(symbol)
    end, last = prices[-1]
    points = [(t, p) for t, p in prices if t >= end - minutes * MINUTE]
    if len(points) < 2 or end - points[0][0] < (minutes - 6) * MINUTE:
        raise ProviderError("incomplete")
    changes = []
    for (a, before), (b, after) in zip(points, points[1:]):
        if b - a > 12 * MINUTE:
            raise ProviderError("gap")
        delta = (after / before - 1) * 100
        if not math.isfinite(delta):
            raise ProviderError("invalid")
        changes.append((a, b, delta))
    start, stop, change = max(changes, key=lambda move: abs(move[2]))
    samples = dict(points)
    values = [price for _, price in points]
    day_start, day_open = prices[0]
    full_day = abs(end - day_start - 1440 * MINUTE) <= 10 * MINUTE
    summary = {
        "symbol": symbol, "minutes": minutes, "start_ms": points[0][0], "end_ms": end,
        "open": values[0], "last": last, "low": min(values), "high": max(values),
        "change_pct": (last / values[0] - 1) * 100, "market_cap": metrics["market_caps"],
        "volume_24h": metrics["total_volumes"],
        "change_24h_pct": (last / day_open - 1) * 100 if full_day else None,
        "move": {"from_ms": start, "to_ms": stop, "change_pct": change,
                 "after_change_pct": (last / samples[stop] - 1) * 100,
                 "outcome": follow_through(samples[start], samples[stop], last, stop < end)},
    }
    return points, summary


@never_cache
@api_view(["GET", "POST"])
def chart(request, symbol, minutes):
    if symbol not in COINS or minutes not in (15, 60, 1440):
        return Response(status=404)
    try:
        points, summary = window(symbol, minutes)
    except ProviderError:
        return Response({"detail": "chart_unavailable"}, status=503)
    language = getattr(getattr(request.user, "profile", None), "language", "en")
    reports = ChartReport.objects.filter(symbol=symbol, minutes=minutes, language=language)
    if request.method == "POST":
        report, created = ChartReport.objects.get_or_create(
            symbol=symbol, minutes=minutes, language=language, observed_ms=summary["end_ms"],
            defaults={"evidence": summary},
        )
        if not created:
            reports.filter(pk=report.pk, status="failed").update(status="queued", started=None)
    latest = reports.order_by("-observed_ms").values("status", "answer", "observed_ms").first()
    return Response({"points": points, "summary": summary, "report": latest,
                     "source": "https://www.coingecko.com/en/coins/" + COINS[symbol]})


def analyze(report):
    config = ProviderConfig.load()
    if not config.openai_key:
        raise ProviderError("auth")
    language = {"en": "English", "uk": "Ukrainian", "pl": "Polish"}[report.language]
    prompt = (
        "You are the SwarmFinance Price Movement Analyst. Write up to 90 words of plain text in "
        + language + ". Use only the supplied CoinGecko USD observations. Times are Unix milliseconds. "
        "Lead with measured start and end prices and percentage change. Compare the largest step with the "
        "net change. Use after_change_pct (from step end to last price) to assess continuation or reversal. "
        "If the step ends at the last observation there is no follow-up evidence. The period is nominal. "
        "volume_24h is a rolling daily volume, not volume within the window. Preserve small price precision. "
        "Do not invent facts, news, causes, predictions or personal advice. State that prices alone cannot "
        "establish a cause. Give findings only. Never assign research tasks or suggest a checklist."
    )
    payload = request_json(
        "api.openai.com", "/v1/responses",
        {"Authorization": "Bearer " + config.openai_key, "Content-Type": "application/json"},
        json.dumps({"model": config.model, "instructions": prompt, "store": False,
                    "input": json.dumps(report.evidence)}),
    )
    parts = [part for item in payload.get("output", []) if item.get("type") == "message"
             for part in item.get("content", []) if part.get("type") == "output_text"]
    answer, _, _ = cited_text(parts, "off")
    if payload.get("status") != "completed" or not answer.strip():
        raise ProviderError("provider")
    return answer


def run_chart():
    active = ChartReport.objects.filter(status="running")
    now = timezone.now()
    active.filter(started__lt=now - timedelta(minutes=5)).update(status="failed")
    queue = ChartReport.objects.filter(status="queued")
    report = queue.order_by("pk").first()
    if report is None or not queue.filter(pk=report.pk).update(status="running", started=now):
        return None
    claimed = active.filter(pk=report.pk, started=now)
    try:
        answer = analyze(report)
    except (ProviderError, KeyError, TypeError, AttributeError, ValueError):
        claimed.update(status="failed")
    else:
        claimed.update(status="answered", answer=answer)
    return report.pk
