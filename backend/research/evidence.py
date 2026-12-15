"""Reconstruct the chart context from public observations, never from a typed return."""
import re
from datetime import datetime, timezone

from .charts import MINUTE, follow_through, window
from .catalog import source
from .models import ChartReport
from .transport import ProviderError

STAMP = r"(\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z)"
MARKER = re.compile(r"\$([^\s(]+)\s*\(([^·\n]+)·[^·\n]+·\s*" + STAMP + r"\s*→\s*" + STAMP, re.I)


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


def observations(text, assets):
    results = []
    saved = re.search(r"\[report:([0-9]{1,18})\]", text)
    markers = {match[1].upper(): match for match in MARKER.finditer(text)}
    for asset in assets:
        if saved:
            report = ChartReport.objects.filter(pk=int(saved[1]), asset=asset, status__in=["answered", "partial"],
                                                asset__listed=True).first()
            if report:
                data = report.evidence
                results.append({**data, "coin_id": asset.pk, "symbol": report.symbol, "minutes": report.minutes,
                                "source": source(asset), "report_id": report.pk,
                                "start_utc": utc(data["start_ms"]), "end_utc": utc(data["end_ms"]),
                                "untrusted_findings": report.findings, "saved_summary": report.answer})
            continue
        marker = markers.get(f"{asset.symbol}[{asset.pk}]".upper()) or markers.get(asset.symbol)
        period = minutes(marker[2] if marker else text)
        try:
            points, summary = window(asset, period)
        except ProviderError:
            continue
        move = summary["move"]
        selected = marked_move(points, marker) if marker else None
        results.append({
            **{key: value for key, value in summary.items() if key != "move"},
            "source": source(asset),
            "start_utc": utc(summary["start_ms"]), "end_utc": utc(summary["end_ms"]),
            "largest_step": {**move, "start_utc": utc(move["from_ms"]), "end_utc": utc(move["to_ms"])},
            **({"marked_step": selected} if marker else {}),
        })
    return results
