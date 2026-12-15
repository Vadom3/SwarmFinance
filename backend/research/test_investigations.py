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
from .interpretation import interpret, movement_facts
from .models import ChartReport, MonitoringPolicy, MovementEvent, PriceSubscription, SolanaAsset, UsageEvent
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
        reader = get_user_model().objects.create_user("reader")
        PriceSubscription.objects.create(user=reader)
        self.client.force_login(reader)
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

    def test_manual_search_uses_step_cutoff_and_reuses_cited_report(self):
        self.policy.update(enabled=False, daily_event_limit=0)
        self.client.post(self.path)
        report = ChartReport.objects.get()
        report.evidence["move"] = {"from_ms": self.ms - 600000, "to_ms": self.ms - 300000}
        report.save()
        stamp = (self.end - timedelta(minutes=8)).strftime("%Y-%m-%dT%H:%MZ")
        self.http.return_value = search(stamp + " | Listing could increase demand", ["https://example.org/news"])
        run_chart()
        body = json.loads(self.http.call_args.args[3])
        self.assertEqual(body["max_tool_calls"], 1)
        self.assertEqual(body["tool_choice"], "required")
        self.assertEqual((self.end - timedelta(minutes=5)).isoformat(), json.loads(body["input"])["end_utc"])
        chart = self.client.post(self.path).json()
        self.assertEqual(chart["report"]["findings"], chart["history"][0]["findings"])
        self.assertIn("demand", chart["report"]["findings"][0]["text"])
        self.assertIsNone(run_chart())
        self.http.assert_called_once()

    def test_manual_rejects_news_after_step_even_within_chart(self):
        self.client.post(self.path)
        report = ChartReport.objects.get()
        report.evidence["move"] = {"from_ms": self.ms - 600000, "to_ms": self.ms - 300000}
        report.save()
        stamp = (self.end - timedelta(minutes=2)).strftime("%Y-%m-%dT%H:%MZ")
        self.http.return_value = search(stamp + " | Too late", ["https://example.org/news"])
        run_chart()
        saved = self.client.get(self.path).json()["report"]
        self.assertEqual(saved["status"], "partial")
        self.assertEqual(saved["findings"], [])

    def test_uncited_price_recap_is_never_used_as_a_cause_or_rebilled(self):
        self.client.post(self.path)
        self.http.return_value = search("## Stock market information\nUnsupported price recap -90%")
        run_chart()
        chart = self.client.post(self.path).json()
        self.assertEqual(chart["report"]["status"], "partial")
        self.assertEqual(chart["report"]["findings"], [])
        self.assertIn("+1.000%", chart["report"]["answer"])
        self.assertNotIn("-90%", chart["report"]["answer"])
        self.assertEqual(chart["history"][0]["status"], "partial")
        self.assertIsNone(run_chart())
        self.http.assert_called_once()

    def test_analysis_survives_no_news_and_compounds_returns(self):
        self.client.post(self.path)
        report = ChartReport.objects.get()
        report.evidence.update(symbol="SOL", change_pct=-1, last=99,
                               move={"from_ms": self.ms-600000, "to_ms": self.ms-300000,
                                     "change_pct": -10, "after_change_pct": 12, "outcome": "reversed"})
        report.save()
        self.http.return_value = search("NONE\nREAD | The reversal weakens the case for a persistent sell-off.")
        run_chart()
        query = json.loads(json.loads(self.http.call_args.args[3])["input"])["measurements"]
        self.assertAlmostEqual(query["net_since_start_pct"], .8)
        self.assertAlmostEqual(query["before_pct"], (0.99/1.008-1)*100)
        result = self.client.get(self.path).json()["report"]
        self.assertIn("+0.800%", result["analysis"][0])
        self.assertIn("earlier trading", result["analysis"][1])
        self.assertIn("reversal", result["evidence"]["analyst_note"])
        self.assertFalse(result["findings"])
        self.http.assert_called_once()

    def test_markdown_and_explicit_utc_offset(self):
        self.client.post(self.path)
        stamp = (self.end - timedelta(minutes=1)).isoformat()
        self.http.return_value = search("- **" + stamp + "** | Announcement", ["https://example.org/new"])
        run_chart()
        self.assertEqual(self.client.get(self.path).json()["report"]["findings"][0]["text"], "Announcement")

    def test_partial_recovery_and_continuation_use_observed_endpoints(self):
        data = {"symbol": "SOL", "end_ms": 900000, "change_pct": -5.5,
                "move": {"from_ms": 0, "to_ms": 300000, "change_pct": -10,
                         "after_change_pct": 5, "outcome": "partial"}}
        self.assertIn("-5.500%", interpret(data, [], "en")[0])
        data["move"].update(after_change_pct=-5, outcome="continued")
        data["change_pct"] = -14.5
        self.assertIn("-14.500%", interpret(data, [], "en")[0])
        data["pool"] = {"buys": 0, "sells": 0}
        self.assertNotIn("sell_share_pct", movement_facts(data, []))

    def test_dated_news_with_dash_and_verified_link(self):
        self.client.post(self.path)
        stamp = (self.end - timedelta(minutes=2)).strftime("%Y-%m-%d %H:%M UTC")
        self.http.return_value = search(stamp + " — Update", ["https://example.org/update"])
        run_chart()
        self.assertEqual(self.client.get(self.path).json()["report"]["findings"][0]["text"], "Update")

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

    def test_private_event_conversation_keeps_saved_window_and_isolated_history(self):
        from .worker import run_once
        self.trigger()
        run_chart()
        report = ChartReport.objects.get()
        original = self.client.get(self.path).json()["history"]
        data = {"text": "Private question", "report_id": report.pk, "search_mode": "web"}
        first = self.client.post("/api/chats/", data, format="json").json()
        url = f"/api/chats/{first['id']}/"
        self.assertEqual(first["messages"][0]["target"], "movement")
        self.assertEqual(first["messages"][0]["attempt"]["search_mode"], "off")
        self.http.return_value = {"status": "completed", "output": [
            {"type": "message", "content": [{"type": "output_text", "text": "Private explanation"}]}]}
        self.http.reset_mock()
        run_once()
        self.assertEqual(self.client.post(url + "messages/", data, format="json").status_code, 400)
        self.client.post(url + "messages/", {"text": "And why? [report:999]"}, format="json")
        run_once()
        messages = self.client.get(url).json()["messages"]
        self.assertEqual(len(messages), 2)
        for message in messages:
            self.assertEqual(message["attempt"]["status"], "answered")
            chart = message["attempt"]["result"]["charts"][0]
            self.assertEqual((chart["report_id"], chart["coin_id"], chart["end_ms"]),
                             (report.pk, "solana", report.observed_ms))
        self.assertEqual(self.http.call_count, 2)
        second = self.client.post("/api/chats/", data, format="json").json()
        self.assertNotEqual(first["id"], second["id"])
        self.assertEqual(len(second["messages"]), 1)
        self.assertEqual(self.client.delete(url).status_code, 204)
        self.assertEqual(self.client.get(self.path).json()["history"], original)
        self.client.force_login(get_user_model().objects.create_user("other"))
        self.assertEqual(self.client.get("/api/chats/").json(), [])
        self.assertEqual(self.client.get(f"/api/chats/{second['id']}/").status_code, 404)
        self.assertEqual(self.client.get(self.path).json()["history"], original)

    def test_event_chat_requires_a_published_listed_report(self):
        self.client.post(self.path)
        report = ChartReport.objects.get()
        data = {"text": "Why?", "report_id": report.pk}
        self.assertEqual(self.client.post("/api/chats/", data, format="json").status_code, 404)
        run_chart()
        SolanaAsset.objects.filter(pk=self.asset.pk).update(listed=False)
        self.assertEqual(self.client.post("/api/chats/", data, format="json").status_code, 404)
        self.assertEqual(self.client.get("/api/chats/").json(), [])

    def test_shared_localized_evidence_and_citations(self):
        event = self.trigger()
        stamp = (event.end - timedelta(minutes=5)).strftime("%Y-%m-%dT%H:%MZ")
        urls = ["https://x.com/solana/status/123"] + [f"https://example.org/{i}" for i in range(4)]
        self.http.return_value = search(stamp + " | Update | Оновлення | Aktualizacja", urls + urls)
        run_chart()
        body = json.loads(self.http.call_args.args[3])
        self.assertEqual(body["max_tool_calls"], 1)
        self.assertEqual(json.loads(body["input"])["direction"], "rise")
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
        self.client.patch("/api/profile/", {"language": "pl"}, format="json")
        polish = self.client.get(self.path).json()["history"][0]
        self.assertEqual(polish["findings"][0]["text"], "Aktualizacja")
        self.assertEqual(polish["findings"][0]["sources"], first["findings"][0]["sources"])
        self.assertEqual(polish["observed_ms"], first["observed_ms"])
        self.assertEqual(observations(f"[report:{first['id']}]", [self.asset])[0]["change_pct"], 4)
        self.assertEqual(observations(f"[report:{first['id']}]", [SolanaAsset.objects.get(pk="bonk")]), [])
        self.http.assert_called_once()

    def test_automatic_price_recap_preserves_evidence_and_single_shared_charge(self):
        event = self.trigger("bonk")
        result = search("Live BONK recap -90%", ["https://example.org/quote"])
        result["usage"] = {"input_tokens": 9006, "output_tokens": 601}
        self.http.return_value = result
        run_chart()
        enqueue(event)
        self.assertIsNone(run_chart())
        self.http.assert_called_once()
        usage = UsageEvent.objects.get(kind="openai", area="monitoring", owner=None)
        self.assertEqual((usage.searches, usage.input_tokens, usage.output_tokens), (1, 9006, 601))
        self.assertEqual(usage.cost_nano_usd, 12911500)
        self.assertFalse(UsageEvent.objects.filter(kind="completed").exists())
        for subscribed in (True, False):
            if not subscribed:
                PriceSubscription.objects.all().delete()
            saved = self.client.get("/api/charts/BONK/15/").json()["history"][0]
            self.assertEqual(saved["status"], "partial")
            self.assertEqual(saved["findings"], [])
            self.assertIn("+4.000%", saved["answer"])
            self.assertNotIn("-90%", saved["answer"])
            self.assertEqual(saved["evidence"]["flat_steps"], 14)
            self.assertIn("Unchanged quotes: 14", saved["analysis"][1])
        self.http.assert_called_once()

    def test_unreliable_dates_keep_prices_and_failed_search_stays_failed(self):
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
        self.assertEqual(ChartReport.objects.filter(status="partial", findings=[]).count(), 2)
        self.assertEqual(ChartReport.objects.get(status="failed").asset_id, "dogwifcoin")
        self.assertEqual(self.client.get(self.path).json()["history"][0]["findings"], [])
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
