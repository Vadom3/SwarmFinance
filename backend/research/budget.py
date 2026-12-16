"""Reserve before starting a funded job. Only the worker thread writes to SQLite."""
import json
from datetime import timedelta
from threading import Lock

from django.conf import settings
from django.db import transaction
from django.db.models import Count, Q, Sum

from .models import ResearchSpend

CENT = 10_000_000
SEARCH = 11_200_000
OUTPUT_LIMIT = 1200
CALL = 128_000 * 150 + OUTPUT_LIMIT * 600
MODELS = {"gpt-4o-mini", "gpt-4o-mini-2024-07-18"}


def enabled():
    return getattr(settings, "RESEARCH_ACCESS", None) == "members"


class Budget:
    def __init__(self, owner_id):
        self.owner_id = owner_id
        self.row = None
        self.lock = Lock()
        self.sent = 0

    @transaction.atomic
    def reserve(self, team, search):
        self.calls = 3 if team else 1
        self.searches = int(search)
        # Insert first to serialize competing writers before checking totals.
        row = ResearchSpend.objects.create(owner_id=self.owner_id,
            amount_nano_usd=self.calls * CALL + self.searches * SEARCH)
        recent = Q(started__gt=row.started - timedelta(hours=24))
        totals = ResearchSpend.objects.aggregate(
            total=Sum("amount_nano_usd"), daily=Sum("amount_nano_usd", filter=recent),
            runs=Count("id", filter=recent & Q(owner_id=self.owner_id)))
        if (totals["total"] > settings.RESEARCH_TOTAL_CENTS * CENT
                or totals["daily"] > settings.RESEARCH_DAILY_CENTS * CENT
                or totals["runs"] > settings.RESEARCH_MEMBER_RUNS):
            transaction.set_rollback(True)
            return False
        self.row = row
        return True

    def prepare(self, body):
        data = json.loads(body)
        tools = data.get("tools", [])
        if data["model"] not in MODELS or any(t["type"] != "web_search" for t in tools):
            return None
        with self.lock:
            if not self.row or not self.calls or (tools and not self.searches):
                return None
            self.calls -= 1
            self.sent += 1
            if tools:
                self.searches -= 1
                data["max_tool_calls"] = 1
        data["max_output_tokens"] = OUTPUT_LIMIT
        data["service_tier"] = "default"
        return json.dumps(data)

    def settle(self, events):
        if not self.row:
            return
        costs = [e.cost_nano_usd for e in events if e.kind == "openai"]
        # An interrupted or unpriced call keeps the full reservation.
        if len(costs) != self.sent or None in costs:
            return
        if not costs:
            self.row.delete()
        else:
            self.row.amount_nano_usd = sum(costs)
            self.row.save(update_fields=["amount_nano_usd"])
