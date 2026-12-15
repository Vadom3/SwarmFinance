import json
from unittest.mock import patch

from django.contrib.auth import get_user_model
from django.core.cache import cache
from django.utils import timezone
from rest_framework.test import APITestCase

from workspace.models import Profile
from .charts import MINUTE, run_chart
from .models import ChartReport, SolanaAsset
from .providers import ProviderConfig
from .transport import ProviderError


class ChartTests(APITestCase):
    def setUp(self):
        cache.clear()
        self.addCleanup(cache.clear)
        self.user = get_user_model().objects.create_user("reader")
        self.client.force_login(self.user)
        self.path = "/api/charts/BONK/15/"
        self.enterContext(patch("research.charts.ProviderConfig.load",
                                return_value=ProviderConfig("pro", "fake", "fake", "test")))
        self.http = self.enterContext(patch("research.charts.request_json"))
        self.enterContext(patch("research.charts.pool_snapshot", return_value=None))
        self.end = int(timezone.now().timestamp() * 1000)
        self.data = {"prices": [[self.end - i * 5 * MINUTE, (100 + i) / 1e7] for i in range(289)],
                     "total_volumes": [[self.end, 31]]}
        self.http.return_value = self.data

    def test_auth_and_allowlist(self):
        self.assertEqual(self.client.get("/api/charts/BTC/15/").status_code, 404)
        self.assertEqual(self.client.post("/api/charts/SOL/30/").status_code, 404)
        self.client.logout()
        self.assertEqual(self.client.get(self.path).status_code, 403)
        self.assertEqual(self.client.post(self.path).status_code, 403)
        self.http.assert_not_called()

    def test_three_cached_series_and_exact_windows(self):
        for symbol, coin in [("SOL", "solana"), ("BONK", "bonk"), ("WIF", "dogwifcoin")]:
            for minutes in (15, 60, 1440):
                data = self.client.get(f"/api/charts/{symbol}/{minutes}/").json()
                self.assertEqual(len(data["points"]), minutes // 5 + 1)
                self.assertIn("/coins/" + coin + "/market_chart?", self.http.call_args.args[1])
                self.assertEqual(data["summary"]["last"], .00001)
                self.assertAlmostEqual(data["summary"]["move"]["change_pct"], -100 / 101)
                self.assertEqual(data["summary"]["volume_24h"], 31)
                self.assertAlmostEqual(data["summary"]["change_24h_pct"], -28800 / 388)
                self.assertIsNone(data["summary"]["market_cap"])
                self.assertIsNone(data["report"])
        self.assertEqual(self.http.call_count, 3)
        self.assertFalse(ChartReport.objects.exists())

    def test_unavailable_stale_or_invalid_data(self):
        for rows in ([], [[self.end, -1]], [[self.end, float("nan")]],
                     self.data["prices"][4:], [self.data["prices"][0], self.data["prices"][3]]):
            cache.clear()
            self.http.return_value = {"prices": rows}
            self.assertEqual(self.client.post(self.path).status_code, 503)
        self.assertFalse(ChartReport.objects.exists())

    def test_shared_analysis_is_idempotent_and_localized(self):
        Profile.objects.update_or_create(user=self.user, defaults={"language": "uk"})
        for _ in range(2):
            self.assertEqual(self.client.post(self.path).json()["report"]["status"], "queued")
        report = ChartReport.objects.get()
        self.http.return_value = {"status": "completed", "output": [
            {"type": "web_search_call", "status": "completed"},
            {"type": "message", "content": [{"type": "output_text", "text": "NONE\nMARKET Рух ціни"}]}]}
        self.assertEqual(run_chart(), report.pk)
        body = json.loads(self.http.call_args.args[3])
        self.assertIn("Ukrainian", body["instructions"])
        query = json.loads(body["input"])
        self.assertEqual(query["symbol"], "BONK")
        self.assertNotIn("pool", query)
        self.assertNotIn("last", query)
        latest = self.client.post(self.path).json()["report"]
        self.assertIn("Період · BONK", latest["answer"])
        self.assertTrue(latest["searched"])
        self.assertEqual(latest["findings"], [])
        self.assertIsNone(run_chart())
        self.user.profile.language = "en"
        self.user.profile.save()
        self.assertIsNone(self.client.get(self.path).json()["report"])

    def test_failed_report_only_retries_on_request(self):
        self.client.post(self.path)
        self.http.side_effect = ProviderError("quota")
        run_chart()
        self.assertEqual(self.client.get(self.path).json()["report"]["status"], "failed")
        self.assertIsNone(run_chart())
        self.assertEqual(self.client.post(self.path).json()["report"]["status"], "queued")

    def test_partial_report_matches_only_exact_listed_peers_once(self):
        self.client.post(self.path)
        bonk = ChartReport.objects.get()
        bonk.evidence["news_unverified"] = True
        bonk.evidence["news_cutoff_ms"] = bonk.evidence["move"]["to_ms"]
        bonk.status = "partial"
        bonk.save()
        for i, coin in enumerate(["solana", "solana", "dogwifcoin"]):
            step = dict(bonk.evidence["move"], change_pct=-1.36)
            if coin == "dogwifcoin":
                step["from_ms"] -= 1
            ChartReport.objects.create(asset_id=coin, symbol=coin, language="en", minutes=60,
                                       observed_ms=self.end + i, status="answered", evidence={"move": step})
        chart = self.client.get(self.path).json()
        peers = chart["report"]["peers"]
        self.assertEqual(chart["history"][0]["peers"], peers)
        self.assertEqual([(r["symbol"], r["change_pct"]) for r in peers], [("SOL", -1.36)])
        SolanaAsset.objects.filter(pk="solana").update(listed=False)
        self.assertEqual(self.client.get(self.path).json()["report"]["peers"], [])
        self.http.assert_called_once()

    def test_cached_chart_can_supply_both_prices_without_a_peer_report(self):
        self.client.get("/api/charts/SOL/15/")
        self.client.post(self.path)
        report = ChartReport.objects.get()
        self.assertEqual(report.evidence["peers"][0]["symbol"], "SOL")
        self.assertAlmostEqual(report.evidence["peers"][0]["change_pct"], -100 / 101)
        self.assertEqual(self.http.call_count, 2)
