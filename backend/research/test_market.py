import math
from unittest.mock import patch

from django.contrib.auth import get_user_model
from django.core.cache import cache
from django.utils import timezone
from rest_framework.test import APITestCase

from .charts import MINUTE
from .market import QUOTES, WSOL, pool_snapshot, risk, select_pool, verified_percentages
from .models import ChartReport, SolanaAsset
from .providers import ProviderConfig
from .transport import ProviderError

USDC = next(mint for mint, ticker in QUOTES.items() if ticker == "USDC")


def fixture(base=WSOL, quote=USDC, reserve="1200.75"):
    address = "P" * 44
    return {
        "id": "solana_" + address,
        "attributes": {
            "address": address, "reserve_in_usd": reserve,
            "transactions": {"m15": {"buys": 0, "sells": 3}, "h1": {"buys": 7, "sells": 8},
                             "h24": {"buys": 92, "sells": 103}},
            "volume_usd": {"m15": "4.5", "h1": "65", "h24": "1900"},
        },
        "relationships": {
            "base_token": {"data": {"id": "solana_" + base}},
            "quote_token": {"data": {"id": "solana_" + quote}},
            "dex": {"data": {"id": "orca"}},
        },
    }


class MarketTests(APITestCase):
    def setUp(self):
        cache.clear()
        self.addCleanup(cache.clear)
        self.client.force_login(get_user_model().objects.create_user("reader"))
        self.sol = SolanaAsset.objects.get(pk="solana")
        self.enterContext(patch("research.providers.ProviderConfig.load",
                                return_value=ProviderConfig("pro", "test", "test", "test")))
        self.http = self.enterContext(patch("research.market.request_json"))
        self.http.return_value = {"data": [fixture()]}
        self.end = int(timezone.now().timestamp() * 1000)
        self.prices = self.enterContext(patch("research.charts.request_json"))
        self.prices.return_value = {"prices": [[self.end - i * 5 * MINUTE, 1 + i] for i in range(289)]}

    def test_selects_first_eligible_verified_pair(self):
        bad_id = fixture()
        bad_id["id"] = "solana_other"
        rows = [None, {}, bad_id, fixture(USDC, WSOL), fixture(WSOL, "B" * 44),
                fixture(reserve="nan"), fixture(reserve="-1"), fixture(reserve="0")]
        self.assertIsNone(select_pool(rows, WSOL))
        self.http.return_value = {"data": rows + [fixture(), fixture(reserve="9999")]}
        pool = pool_snapshot(self.sol, 15)
        self.assertEqual(pool["quote"], "USDC")
        self.assertEqual(pool["base"], "WSOL")
        self.assertEqual(pool["liquidity_usd"], 1200.75)
        self.assertIn(WSOL, self.http.call_args.args[1])
        self.assertTrue(pool["url"].endswith(pool["address"]))

    def test_ranges_use_one_token_request_and_persist_exact_snapshot(self):
        daily = []
        for minutes, buys, sells, volume in [(15, 0, 3, 4.5), (60, 7, 8, 65), (1440, 92, 103, 1900)]:
            summary = self.client.post(f"/api/charts/SOL/{minutes}/").json()["summary"]
            daily.append(summary["change_24h_pct"])
            pool = summary["pool"]
            self.assertEqual((pool["minutes"], pool["buys"], pool["sells"], pool["volume_usd"]),
                             (minutes, buys, sells, volume))
            self.assertEqual(ChartReport.objects.get(minutes=minutes).evidence["pool"], pool)
        self.assertEqual(len(set(daily)), 1)
        self.http.assert_called_once()
        self.prices.assert_called_once()

    def test_missing_counts_and_bad_volume_stay_unknown(self):
        row = fixture()
        row["attributes"]["transactions"]["m15"] = {"buys": False, "sells": -1}
        row["attributes"]["volume_usd"]["m15"] = "Infinity"
        self.http.return_value = {"data": [row]}
        pool = pool_snapshot(self.sol, 15)
        self.assertIsNone(pool["volume_usd"])
        self.assertIsNone(pool["buys"])
        self.assertIsNone(pool["sells"])

    def test_pool_rate_limit_keeps_chart_available_without_extra_calls(self):
        self.http.side_effect = ProviderError("quota")
        for symbol in ("SOL", "BONK"):
            response = self.client.get(f"/api/charts/{symbol}/60/")
            self.assertEqual(response.status_code, 200)
            self.assertIsNone(response.json()["summary"]["pool"])
            self.assertEqual(response.json()["summary"]["samples"], 13)
        self.http.assert_called_once()

    def test_drawdown_uses_running_peak_and_volatility_uses_log_returns(self):
        result = risk([10, 20, 15, 30])
        self.assertEqual(result["max_drawdown_pct"], -25)
        self.assertAlmostEqual(result["realized_volatility_pct"],
                               math.sqrt(2 * math.log(2) ** 2 + math.log(.75) ** 2) * 100)
        self.assertIsNone(risk([5, 6])["realized_volatility_pct"])
        self.assertEqual(risk([3, 3, 3])["realized_volatility_pct"], 0)

    def test_rescaled_drawdown_is_replaced_with_measured_percentages(self):
        chart = dict(risk([100, 99, 98.876]), symbol="JUP", minutes=60, change_pct=-1.124)
        actual = verified_percentages("Просадка −112,40 %", [chart], "uk")
        self.assertIn("просадка -1.124%", actual)
        self.assertNotIn("112,40", actual)
        self.assertEqual(verified_percentages("Loss 1.12%", [chart], "en"), "Loss 1.12%")
