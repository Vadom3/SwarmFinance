import json
from datetime import timedelta
from unittest.mock import patch

from django.contrib.auth import get_user_model
from django.core.cache import cache
from django.test import override_settings
from django.utils import timezone
from rest_framework.test import APITestCase

from .charts import MINUTE, run_chart
from .budget import CALL, CENT, SEARCH
from .models import Attempt, ChartReport, MonitoringPolicy, PriceSubscription, ResearchSpend, UsageEvent
from .providers import ProviderConfig
from .transport import ProviderError, request_json
from .usage import measure, reserve
from .worker import run_once


def response(search=False):
    output = [{"type": "message", "content": [{"type": "output_text", "text": "Result",
              "annotations": [{"type": "url_citation", "url": "https://example.org/a"}] if search else []}]}]
    if search:
        output.append({"type": "web_search_call", "status": "completed"})
    return {"status": "completed", "model": "gpt-4o-mini-2024-07-18", "output": output,
            "usage": {"input_tokens": 1000, "input_tokens_details": {"cached_tokens": 200},
                      "output_tokens": 100}}


class MeteredCase(APITestCase):
    path = "/api/profile/usage/"

    def setUp(self):
        cache.clear()
        self.addCleanup(cache.clear)
        self.owner = get_user_model().objects.create_user("reader")
        self.other = get_user_model().objects.create_user("second")
        self.client.force_login(self.owner)
        self.enterContext(patch("research.providers.ProviderConfig.load",
                                return_value=ProviderConfig("pro", "fake", "fake", "gpt-4o-mini")))
        self.http = self.enterContext(patch("research.transport._send", side_effect=self.send))

    def send(self, host, path, headers, body):
        if host == "api.openai.com":
            payload = json.loads(body)
            result = response("tools" in payload)
            if "max_tool_calls" in payload:
                result["output"][0]["content"] = [{"type": "output_text", "text": "NONE\nMARKET Result"}]
            return result
        end = int(timezone.now().timestamp() * 1000)
        return {"prices": [[end - 5 * i * MINUTE, 100 + i] for i in range(289)]}

    def stats(self, area):
        return self.client.get(self.path).json()["areas"][area]


@override_settings(RESEARCH_ACCESS="members", RESEARCH_MEMBER_RUNS=1,
                   RESEARCH_DAILY_CENTS=75, RESEARCH_TOTAL_CENTS=525)
class BudgetTests(MeteredCase):
    @override_settings(RESEARCH_MEMBER_RUNS=25)
    def test_member_window_rolls_without_resetting_total(self):
        charges = ResearchSpend.objects
        charges.bulk_create([ResearchSpend(owner=self.owner, amount_nano_usd=195000) for _ in range(25)])
        with measure(self.owner.pk, "chat"):
            self.assertFalse(reserve())
        first = charges.order_by("pk").first()
        charges.filter(pk=first.pk).update(started=timezone.now() - timedelta(hours=24, seconds=1))
        with measure(self.owner.pk, "chat"):
            self.assertTrue(reserve())
            self.assertEqual(charges.count(), 26)
        self.assertEqual(charges.count(), 25)
        self.http.assert_not_called()

    def test_team_and_chart_share_one_limit_but_other_members_can_run(self):
        self.client.post("/api/chats/", {"text": "Analyze SOL"}, format="json")
        run_once()
        self.assertEqual(Attempt.objects.get().status, "answered")
        calls = [json.loads(c.args[3]) for c in self.http.call_args_list if c.args[0] == "api.openai.com"]
        self.assertEqual([p["max_output_tokens"] for p in calls], [1200] * 3)
        self.assertEqual([p.get("max_tool_calls") for p in calls if "tools" in p], [1])
        self.assertEqual(ResearchSpend.objects.get().amount_nano_usd, 3 * 195000 + SEARCH)
        path = "/api/charts/BONK/15/"
        self.client.post(path)
        self.http.reset_mock()
        run_chart()
        self.http.assert_not_called()
        self.assertEqual(self.client.get(path).json()["report"]["error_code"], "budget")
        self.client.force_login(self.other)
        self.client.post(path)
        run_chart()
        self.assertEqual(ResearchSpend.objects.get(owner=self.other).amount_nano_usd, 195000 + SEARCH)
        self.client.post(path)
        self.assertIsNone(run_chart())
        self.assertEqual(ResearchSpend.objects.count(), 2)

    def test_expiry_and_total_survive_account_deletion(self):
        ResearchSpend.objects.create(owner=self.other, amount_nano_usd=74 * CENT)
        self.other.delete()
        self.client.post("/api/chats/", {"text": "hello"}, format="json")
        run_once()
        self.assertEqual(Attempt.objects.get().error_code, "budget")
        self.http.assert_not_called()
        self.assertEqual(ResearchSpend.objects.count(), 1)
        ResearchSpend.objects.update(started=timezone.now() - timedelta(hours=25))
        with measure(self.owner.pk, "chat"):
            self.assertTrue(reserve())
        ResearchSpend.objects.update(amount_nano_usd=524 * CENT)
        with measure(self.owner.pk, "chat"):
            self.assertFalse(reserve())

    def test_uncertain_cost_and_inflight_reservations(self):
        self.http.side_effect = ProviderError("provider")
        body = json.dumps({"model": "gpt-4o-mini", "tools": [{"type": "web_search"}]})
        def send():
            return request_json("api.openai.com", "/v1/responses", {}, body)
        with self.assertRaisesRegex(ProviderError, "budget"):
            send()
        with measure(self.owner.pk, "charts"):
            self.assertTrue(reserve())
            with self.settings(RESEARCH_DAILY_CENTS=6), measure(self.other.pk, "chat"):
                self.assertFalse(reserve())
            with self.assertRaisesRegex(ProviderError, "provider"):
                send()
            with self.assertRaisesRegex(ProviderError, "budget"):
                send()
        self.http.assert_called_once()
        self.assertEqual(ResearchSpend.objects.get().amount_nano_usd, CALL + SEARCH)


class UsageTests(MeteredCase):
    def test_team_metering_and_private_history(self):
        chat = self.client.post("/api/chats/", {"text": "Analyze SOL"}, format="json").json()
        run_once()
        stats = self.stats("chat")
        self.assertEqual((stats["completed"], stats["openai"], stats["gecko"], stats["searches"]), (1, 3, 2, 1))
        self.assertEqual((stats["inputs"], stats["cached"], stats["outputs"]), (3000, 600, 300))
        self.assertEqual(stats["nano_usd"], 3 * 195000 + 11200000)
        self.assertEqual(stats["unknown"], 2)
        self.assertEqual(self.stats("charts")["completed"], 0)
        self.client.delete(f"/api/chats/{chat['id']}/")
        self.assertEqual(self.stats("chat"), stats)
        self.client.force_login(self.other)
        self.assertEqual(self.stats("chat")["completed"], 0)
        self.assertEqual(self.client.get(self.path + "?owner=1").json()["series"], [])
        self.client.logout()
        self.assertEqual(self.client.get(self.path).status_code, 403)

    def test_chart_reuse_and_attribution(self):
        path = "/api/charts/BONK/15/"
        self.client.post(path)
        run_chart()
        stats = self.stats("charts")
        self.assertEqual((stats["completed"], stats["openai"], stats["gecko"]), (1, 1, 2))
        self.assertEqual(stats["searches"], 1)
        self.client.force_login(self.other)
        self.client.post(path)
        self.assertIsNone(run_chart())
        self.assertEqual(self.stats("charts")["nano_usd"], 0)
        self.assertEqual(self.stats("charts")["cache_hits"], 3)
        self.assertEqual(self.http.call_count, 3)

    def test_automation_off_then_staff_only(self):
        PriceSubscription.objects.create(user=self.owner)
        ChartReport.objects.create(asset_id="solana", symbol="SOL", minutes=15, language="en", observed_ms=1,
                                   evidence={}, automatic=True)
        MonitoringPolicy.objects.update_or_create(pk=1, defaults={"enabled": False})
        self.assertIsNone(run_chart())
        self.http.assert_not_called()
        MonitoringPolicy.objects.update(enabled=True, daily_event_limit=1)
        run_chart()
        self.assertEqual(self.stats("charts")["completed"], 0)
        self.assertEqual(UsageEvent.objects.filter(area="monitoring", owner=None).count(), 2)
        url = "/admin/research/usageevent/"
        self.assertEqual(self.client.get(url).status_code, 302)
        self.owner.is_staff = self.owner.is_superuser = True
        self.owner.save()
        self.assertContains(self.client.get(url), "$0.001950")
        self.assertContains(self.client.get("/admin/research/monitoringpolicy/"), "Automatic chart research")

    def test_failures_and_unpriced_models(self):
        self.http.side_effect = [ProviderError("quota"), {**response(), "model": "unpriced"}]
        for _ in range(2):
            self.client.post("/api/chats/", {"text": "Hello"}, format="json")
            run_once()
        stats = self.stats("chat")
        self.assertEqual((stats["openai"], stats["failures"], stats["completed"]), (2, 1, 1))
        self.assertEqual((stats["unknown"], stats["priced"], stats["inputs"]), (2, 0, 1000))

    def test_utc_ranges(self):
        for days in (0, 6, 29, 30):
            UsageEvent.objects.create(area="chat", kind="completed", owner=self.owner,
                                      created=timezone.now() - timedelta(days=days))
        for days, expected in ((1, 1), (7, 2), (30, 3)):
            data = self.client.get(self.path, {"days": days}).json()
            self.assertEqual(data["areas"]["chat"]["completed"], expected)
            self.assertEqual(len(data["series"]), expected)
        self.assertEqual(self.client.get(self.path, {"days": 0}).status_code, 400)
