import json
from datetime import timedelta
from unittest.mock import patch

from django.contrib.auth import get_user_model
from django.utils import timezone
from rest_framework.test import APITestCase

from workspace.models import Profile
from .charts import run_chart
from .detection import ingest
from .evidence import observations
from .investigations import enqueue
from .models import ChartReport, MonitoringPolicy, MovementEvent, SolanaAsset, UsageEvent
from .providers import ProviderConfig
from .transport import ProviderError


def search(text, urls=()):
    return {"status": "completed", "model": "gpt-4o-mini", "output": [
        {"type": "web_search_call", "status": "completed"},
        {"type": "message", "content": [{"type": "output_text", "text": text,
         "annotations": [{"type": "url_citation", "url": url} for url in urls]}]},
    ]}


class InvestigationTests(APITestCase):
    def setUp(self):
        self.policy = MonitoringPolicy.objects.filter(pk=1)
        self.policy.update(enabled=True, daily_event_limit=2)
        self.asset = SolanaAsset.objects.get(pk="solana")
        self.end = timezone.now().replace(second=0, microsecond=0)
        self.ms = int(self.end.timestamp() * 1000)
        self.path = "/api/charts/SOL/15/"
        self.client.force_login(get_user_model().objects.create_user("reader"))
        self.enterContext(patch("research.providers.ProviderConfig.load",
                                return_value=ProviderConfig("pro", "fake", "fake", "gpt-4o-mini")))
        self.http = self.enterContext(patch("research.transport._send", return_value=search("NONE")))
        self.enterContext(patch("research.charts.window", return_value=(
            [], {"start_ms": self.ms - 900000, "end_ms": self.ms, "change_pct": 1, "open": 100, "last": 101})))

    def trigger(self, coin="solana"):
        asset = SolanaAsset.objects.get(pk=coin)
        for minute in range(16):
            stamp = self.ms // 1000 - (15 - minute) * 60
            ingest(asset, {"last_updated_at": stamp, "usd": 100 if minute < 15 else 104}, stamp, 3)
        return MovementEvent.objects.get(asset=asset)

    def test_second_event_waits_and_manual_request_remains_independent(self):
        event = self.trigger()
        enqueue(event)
        self.assertEqual(ChartReport.objects.count(), 1)

        def busy(*args):
            self.trigger("bonk")
            self.assertIsNone(run_chart())
            chart = self.client.post(self.path).json()
            self.assertEqual(chart["report"]["status"], "queued")
            self.assertEqual({r["status"] for r in chart["history"]}, {"running", "queued"})
            self.assertTrue(all("evidence" not in r for r in chart["history"]))
            return search("NONE")

        self.http.side_effect = busy
        self.assertEqual(run_chart(), event.chartreport.pk)
        self.http.side_effect = None
        self.assertEqual(run_chart(), ChartReport.objects.get(asset_id="bonk").pk)
        self.assertEqual(run_chart(), ChartReport.objects.get(automatic=False).pk)
        self.assertIsNone(run_chart())
        self.assertEqual(ChartReport.objects.filter(status="answered").count(), 3)
        self.assertEqual(UsageEvent.objects.filter(kind="openai", area="monitoring", owner=None).count(), 2)
        self.assertEqual(UsageEvent.objects.filter(kind="openai", area="charts").count(), 1)

    def test_shared_localized_evidence_and_citations(self):
        event = self.trigger()
        stamp = (event.end - timedelta(minutes=5)).strftime("%Y-%m-%dT%H:%MZ")
        urls = ["https://x.com/solana/status/123"] + [f"https://example.org/{i}" for i in range(4)]
        self.http.return_value = search(stamp + " | Update | Оновлення | Aktualizacja", urls + urls)
        run_chart()
        body = json.loads(self.http.call_args.args[3])
        self.assertEqual(body["max_tool_calls"], 1)
        self.assertEqual(json.loads(body["input"])["change_pct"], 4)
        first = self.client.get(self.path).json()["history"][0]
        self.assertEqual(first["findings"][0]["text"], "Update")
        self.assertEqual(len(first["findings"][0]["sources"]), 5)
        self.assertEqual(first["findings"][0]["sources"][0]["kind"], "x")
        other = get_user_model().objects.create_user("other")
        Profile.objects.update_or_create(user=other, defaults={"language": "uk"})
        self.client.force_login(other)
        second = self.client.get(self.path).json()["history"][0]
        self.assertEqual(second["id"], first["id"])
        self.assertEqual(second["findings"][0]["text"], "Оновлення")
        self.assertNotIn("requested_by", second)
        self.assertEqual(observations(f"[report:{first['id']}]", [self.asset])[0]["change_pct"], 4)
        self.assertEqual(observations(f"[report:{first['id']}]", [SolanaAsset.objects.get(pk="bonk")]), [])
        self.http.assert_called_once()

    def test_unreliable_dates_and_failed_search_never_publish(self):
        self.trigger()
        self.trigger("bonk")
        self.trigger("dogwifcoin")
        self.policy.update(daily_event_limit=3)
        for offset in (1, -1500):
            stamp = (self.end + timedelta(minutes=offset)).strftime("%Y-%m-%dT%H:%MZ")
            self.http.return_value = search(stamp + " | A | B | C", ["https://example.org/news"])
            run_chart()
        self.http.return_value = {"status": "completed", "output": []}
        run_chart()
        self.assertEqual(ChartReport.objects.filter(status="failed").count(), 3)
        self.assertNotIn("findings", self.client.get(self.path).json()["history"][0])
        self.assertIsNone(run_chart())

    def test_daily_stop_counts_failed_attempts_and_manual_still_works(self):
        self.trigger()
        self.trigger("bonk")
        self.policy.update(daily_event_limit=0)
        self.assertIsNone(run_chart())
        self.http.assert_not_called()
        self.policy.update(daily_event_limit=1)
        self.http.side_effect = ProviderError("quota")
        run_chart()
        self.assertIsNone(run_chart())
        self.http.assert_called_once()
        self.http.side_effect = None
        self.client.post(self.path)
        self.assertEqual(run_chart(), ChartReport.objects.get(automatic=False).pk)
        ChartReport.objects.filter(status="failed").update(started=self.end - timedelta(days=1))
        self.assertEqual(run_chart(), ChartReport.objects.get(asset_id="bonk").pk)

    def test_zero_limit_unlisting_and_disabled_policy(self):
        self.policy.update(daily_event_limit=0)
        self.trigger()
        self.policy.update(enabled=False, daily_event_limit=2)
        self.trigger("bonk")
        self.assertFalse(ChartReport.objects.exists())
        self.policy.update(enabled=True)
        self.trigger("dogwifcoin")
        SolanaAsset.objects.filter(pk="dogwifcoin").update(listed=False)
        self.assertIsNone(run_chart())
        self.http.assert_not_called()
