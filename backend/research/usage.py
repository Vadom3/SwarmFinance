"""Measure each provider call once, including calls made by specialist threads."""
import json
from contextlib import contextmanager
from contextvars import ContextVar
from datetime import timedelta
from queue import SimpleQueue

from django.db.models import Count, Q, Sum
from django.db.models.functions import TruncDate, TruncHour
from django.utils import timezone
from django.views.decorators.cache import never_cache
from rest_framework.decorators import api_view
from rest_framework.response import Response

from . import budget
from .models import UsageEvent

_current = ContextVar("usage_events", default=None)
_funding = ContextVar("research_budget", default=None)


def reserve(*, team=False, search=True):
    return not budget.enabled() or _funding.get().reserve(team, search)


def funded_body(body):
    if not budget.enabled():
        return body
    funding = _funding.get()
    return funding.prepare(body) if funding else None


@contextmanager
def measure(owner_id, area, job=None):
    # Threads share a queue. Only the calling thread writes to SQLite.
    events = SimpleQueue()
    token = _current.set(events)
    funding = budget.Budget(owner_id) if budget.enabled() else None
    previous = _funding.set(funding)
    try:
        yield
    finally:
        _current.reset(token)
        _funding.reset(previous)
        batch = []
        while not events.empty():
            event = events.get()
            event.owner_id, event.area, event.job = owner_id, area, job
            batch.append(event)
        if batch:
            UsageEvent.objects.bulk_create(batch)
        if funding:
            funding.settle(batch)


def record(kind, **fields):
    events = _current.get()
    if events is not None:
        events.put(UsageEvent(kind=kind, **fields))


def provider_call(host, body, payload):
    if _current.get() is None:
        return
    if host != "api.openai.com":
        record("x" if host == "api.x.com" else "gecko", failed=payload is None)
        return
    result = payload or {}
    model = result.get("model") or json.loads(body)["model"]
    usage = result["usage"] if isinstance(result.get("usage"), dict) else {}
    details = usage.get("input_tokens_details")
    incoming, outgoing = usage.get("input_tokens"), usage.get("output_tokens")
    cached = details.get("cached_tokens", 0) if isinstance(details, dict) else 0
    searches = sum(1 for item in result.get("output") or []
                   if isinstance(item, dict) and item.get("type") == "web_search_call")
    cost = None
    if (all(type(v) is int and v >= 0 for v in (incoming, outgoing, cached)) and cached <= incoming):
        if (model in budget.MODELS
                and result.get("service_tier") in (None, "default", "standard")):
            # Standard rates in billionths of a dollar. Each web call adds an 8k content block.
            cost = (incoming - cached) * 150 + cached * 75 + outgoing * 600 + searches * budget.SEARCH
    else:
        incoming = outgoing = cached = 0
    record("openai", model=model, input_tokens=incoming, output_tokens=outgoing,
           cached_tokens=cached, searches=searches, cost_nano_usd=cost,
           failed=result.get("status") != "completed")


def totals():
    return dict(
        completed=Count("id", filter=Q(kind="completed")),
        gecko=Count("id", filter=Q(kind="gecko")),
        openai=Count("id", filter=Q(kind="openai")),
        x=Count("id", filter=Q(kind="x")),
        cache_hits=Count("id", filter=Q(kind="cache")),
        failures=Count("id", filter=Q(failed=True)),
        inputs=Sum("input_tokens", default=0), outputs=Sum("output_tokens", default=0),
        cached=Sum("cached_tokens", default=0), searches=Sum("searches", default=0),
        unknown=Count("id", filter=Q(kind__in=["gecko", "openai", "x"], cost_nano_usd=None)),
        priced=Count("cost_nano_usd"), nano_usd=Sum("cost_nano_usd", default=0),
    )


@never_cache
@api_view(["GET"])
def profile_usage(request):
    period = request.query_params.get("days", "7")
    if period not in ("1", "7", "30"):
        return Response(status=400)
    days = int(period)
    now = timezone.now()
    start = now.replace(hour=0, minute=0, second=0, microsecond=0) - timedelta(days=days - 1)
    events = UsageEvent.objects.filter(owner=request.user, area__in=["chat", "charts"],
                                       created__gte=start, created__lte=now)
    by_area = {area: events.filter(area=area).aggregate(**totals()) for area in ("chat", "charts")}
    bucket = TruncHour if days == 1 else TruncDate
    series = events.annotate(bucket=bucket("created")).values("bucket").annotate(
        nano_usd=Sum("cost_nano_usd", default=0), priced=Count("cost_nano_usd"),
        unknown=Count("id", filter=Q(kind__in=["gecko", "openai", "x"], cost_nano_usd=None)),
    ).order_by("bucket")
    return Response({"days": days, "start": start, "as_of": now, "areas": by_area, "series": list(series)})
