"""Shared USD feed. Only provider observations can advance a detection window."""
from datetime import datetime, timedelta, timezone
from decimal import Decimal
from urllib.parse import urlencode

from django.db import transaction
from django.db.models import Q
from django.utils.timezone import now

from .models import DetectionState, MonitoringPolicy, MovementEvent, PriceSubscription, SolanaAsset
from .investigations import enqueue
from .providers import COINGECKO, ProviderConfig
from .transport import ProviderError, request_json
from .usage import measure

POLL = 60
WINDOW = 15 * 60
TOLERANCE = 60
MAX_GAP = 150


def measured_window(points):
    """Use the same nearest observation and tolerance for detection and display."""
    stamp, price = points[-1]
    target = stamp - WINDOW
    index = min(range(len(points)), key=lambda i: abs(points[i][0] - target))
    start, opening = points[index]
    if abs(start - target) > TOLERANCE:
        return None
    initial = Decimal(str(opening))
    change = (Decimal(str(price)) - initial) * 100 / initial
    return index, change


def monitoring_status(asset):
    """Expose the actual feed coverage independently of the displayed chart range."""
    policy = MonitoringPolicy.objects.filter(detection_enabled=True).first()
    if not policy:
        return {"state": "off"}
    samples = DetectionState.objects.filter(asset=asset).values_list("samples", flat=True).first()
    result = {"state": "waiting", "threshold_pct": float(policy.threshold_pct),
              "window_seconds": WINDOW, "covered_seconds": 0}
    if not samples or not 0 <= now().timestamp() - samples[-1][0] <= MAX_GAP:
        return result
    covered = min(WINDOW, samples[-1][0] - samples[0][0])
    result.update(state="collecting", covered_seconds=covered)
    window = measured_window(samples) if covered == WINDOW else None
    if window is None:
        return result
    index, change = window
    prices = [p for _, p in samples[index:]]
    result.update(state="watching", reading={
        "start_ms": samples[index][0] * 1000, "end_ms": samples[-1][0] * 1000,
        "open": prices[0], "last": prices[-1], "low": min(prices), "high": max(prices),
        "change_pct": float(change), "reached": abs(change) >= policy.threshold_pct,
    })
    return result


def ingest(asset, quote, received, threshold):
    if not isinstance(quote, dict):
        return False
    stamp, price = quote.get("last_updated_at"), quote.get("usd")
    if (type(stamp) is not int or not received - MAX_GAP <= stamp <= received
            or type(price) not in (int, float) or not 1e-100 <= price < 1e30):
        return False
    state, _ = DetectionState.objects.select_for_update().get_or_create(asset=asset)
    points = state.samples
    if points and stamp <= points[-1][0]:
        return False
    if points and stamp - points[-1][0] > MAX_GAP:
        points = []
        state.direction = ""
    target = stamp - WINDOW
    warmed_up = points and points[0][0] <= target
    points = [p for p in points if p[0] >= target - MAX_GAP]
    points.append([stamp, price])
    state.samples = points
    created = False
    window = measured_window(points) if warmed_up else None
    if window is not None:
        index, change = window
        start, opening = points[index]
        direction = ("rise" if change > 0 else "fall") if abs(change) >= threshold else ""
        cooling = (direction == state.last_direction and state.last_trigger is not None
                   and stamp - state.last_trigger < WINDOW)
        if direction and direction != state.direction and not cooling:
            event, created = MovementEvent.objects.get_or_create(
                asset=asset, end=datetime.fromtimestamp(stamp, timezone.utc),
                defaults=dict(start=datetime.fromtimestamp(start, timezone.utc),
                              direction=direction, change_pct=float(change), threshold_pct=float(threshold),
                              open_usd=opening, close_usd=price, samples=points[index:]),
            )
            if created:
                enqueue(event)
            state.last_trigger, state.last_direction = stamp, direction
        state.direction = direction
    state.save()
    return created


def poll():
    clock = now()
    due = MonitoringPolicy.objects.filter(detection_enabled=True).filter(
        Q(next_poll__isnull=True) | Q(next_poll__lte=clock))
    # One atomic claim shared by concurrent processes, including after restarts.
    lease = clock + timedelta(seconds=POLL)
    if not due.exists() or not PriceSubscription.has_viewers() or not due.update(next_poll=lease):
        return 0
    active = SolanaAsset.objects.filter(active=True, listed=True)
    ids = list(active.values_list("pk", flat=True))
    if not ids:
        return 0
    config = ProviderConfig.load()
    if config.plan not in COINGECKO or not config.gecko_key:
        raise ProviderError("auth")
    host, header = COINGECKO[config.plan]
    owner = MonitoringPolicy.objects.filter(detection_enabled=True, next_poll=lease)
    count = 0
    for offset in range(0, len(ids), 50):
        group = ids[offset:offset + 50]
        if not owner.exists() or not PriceSubscription.has_viewers():
            break
        query = urlencode({"ids": ",".join(group), "vs_currencies": "usd",
                           "include_last_updated_at": "true", "precision": "full"})
        with measure(None, "monitoring"):
            quotes = request_json(host, "/api/v3/simple/price?" + query, {header: config.gecko_key})
        received = int(now().timestamp())
        with transaction.atomic():
            # Acquire the SQLite writer lock before reading state, and recheck the lease.
            if not owner.update(next_poll=lease) or not PriceSubscription.has_viewers():
                break
            policy = owner.get()
            for asset in active.filter(pk__in=group):
                count += ingest(asset, quotes.get(asset.pk), received, policy.threshold_pct)
    return count
