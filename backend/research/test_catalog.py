from unittest.mock import patch

from django.contrib.auth import get_user_model
from django.core.cache import cache
from django.utils import timezone
from rest_framework.test import APITestCase

from workspace.models import Message
from .catalog import sync_catalog
from .charts import run_chart
from .models import ChartReport, SolanaAsset
from .providers import ProviderConfig
from .selection import resolve
from .transport import ProviderError
from .worker import run_once

JUP = "jupiter-exchange-solana"
MINT = "JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN"


class CatalogTests(APITestCase):
    def setUp(self):
        cache.clear()
        self.addCleanup(cache.clear)
        self.owner = get_user_model().objects.create_user("reader")
        self.other = get_user_model().objects.create_user("other")
        self.client.force_login(self.owner)
        self.enterContext(patch("research.providers.ProviderConfig.load",
                                return_value=ProviderConfig("pro", "fake", "fake", "test")))
        self.http = self.enterContext(patch("research.transport._send"))
        self.enterContext(patch("research.charts.pool_snapshot", return_value=None))
        self.rows = [{"id": a.pk, "symbol": a.symbol, "name": a.name,
                      "platforms": {"solana": a.mint}} for a in SolanaAsset.objects.all()]
        self.rows.extend([
            {"id": JUP, "symbol": "jup", "name": "Jupiter", "platforms": {"solana": MINT}},
            {"id": "other-chain", "symbol": "xyz", "name": "Example", "platforms": {"ethereum": "0xabc"}},
        ])
        self.http.return_value = self.rows
        self.assertEqual(sync_catalog(), 4)
        self.http.reset_mock()

    def listed(self):
        return [item["coin_id"] for item in self.client.get("/api/assets/").json()]

    def test_search_and_sync_preserve_curated_list(self):
        self.assertNotIn(JUP, self.listed())
        for term in ("Jupiter", "jup", "$JUP", MINT):
            self.assertEqual(self.client.get("/api/assets/", {"q": term}).json()[0]["coin_id"], JUP)
            self.assertEqual(resolve("Analyze " + term), {"ids": [JUP]})
        self.assertEqual(self.client.get("/api/assets/", {"q": MINT.lower()}).json(), [])
        self.assertFalse(SolanaAsset.objects.filter(pk="other-chain").exists())
        self.assertEqual(resolve("$XYZ")["choices"], [])
        self.assertEqual(resolve("Analyze SOL"), {"ids": ["solana"]})
        self.assertFalse(SolanaAsset.objects.get(pk="solana").mint)
        SolanaAsset.objects.filter(pk=JUP).update(listed=True, position=5)
        sync_catalog()
        self.assertIn(JUP, self.listed())
        self.http.return_value = []
        with self.assertRaises(ProviderError):
            sync_catalog()
        self.assertIn(JUP, self.listed())
        self.client.logout()
        self.assertEqual(self.client.get("/api/assets/").status_code, 403)

    def test_staff_listings_shared_and_unlisted_reports_excluded(self):
        admin_url = "/admin/research/solanaasset/"
        self.assertEqual(self.client.get(admin_url).status_code, 302)
        admin = get_user_model().objects.create_user("staff", is_superuser=True, is_staff=True)
        for action in ("list_assets", "unlist_assets"):
            self.client.force_login(admin)
            self.assertEqual(self.client.post(admin_url, {"action": action, "_selected_action": JUP}).status_code, 302)
            for user in (self.owner, self.other):
                self.client.force_login(user)
                self.assertEqual(JUP in self.listed(), action == "list_assets")
            if action == "list_assets":
                end = int(timezone.now().timestamp() * 1000)
                self.http.return_value = {"prices": [[end - 300000 * i, 5 + i] for i in range(4)]}
                response = self.client.post(f"/api/charts/by-id/{JUP}/15/")
                self.assertEqual(response.json()["summary"]["mint"], MINT)
        self.assertEqual(self.client.get(f"/api/charts/by-id/{JUP}/15/").status_code, 404)
        self.assertIsNone(run_chart())
        self.assertEqual(ChartReport.objects.get().asset_id, JUP)
        self.assertEqual(resolve("Jupiter"), {"ids": [JUP]})

    def test_duplicate_symbol_never_mixes_reports(self):
        alias = SolanaAsset.objects.create(coin_id="second-jup", name="Another Jupiter", symbol="JUP",
                                          mint="A" * 44, listed=True)
        self.assertEqual(resolve("@Researcher $JUP"), {"ids": [alias.pk]})
        self.assertEqual(resolve("$JUP[" + JUP + "]"), {"ids": [JUP]})
        SolanaAsset.objects.filter(pk=JUP).update(listed=True)
        self.assertEqual(self.client.get("/api/charts/JUP/15/").status_code, 409)
        self.client.post("/api/chats/", {"text": "Analyze $JUP"}, format="json")
        run_once()
        result = Message.objects.get().attempts.get().result
        self.assertIn(MINT, result["answer"])
        self.assertIn(alias.mint, result["answer"])
        self.http.assert_not_called()
        end = int(timezone.now().timestamp() * 1000)
        self.http.return_value = {"prices": [[end - 300000 * i, 5 + i] for i in range(4)]}
        for coin_id in (alias.pk, JUP):
            self.assertEqual(self.client.post(f"/api/charts/by-id/{coin_id}/15/").status_code, 200)
        self.assertEqual(ChartReport.objects.count(), 2)
        self.assertEqual(self.http.call_count, 2)

    def test_stable_target_and_unlisted_research(self):
        self.client.post("/api/chats/", {"text": "@Researcher $JUP", "target": "researcher"}, format="json")
        SolanaAsset.objects.create(coin_id="alternate", name="Also JUP", symbol="JUP", mint="B" * 44, listed=True)
        end = int(timezone.now().timestamp() * 1000)
        self.http.side_effect = [
            {"prices": [[end - 300000 * i, 100 + i] for i in range(289)]},
            {"status": "completed", "output": [{"type": "message", "content": [{"text": "Answer"}]}]},
        ]
        run_once()
        result = Message.objects.get().attempts.get().result
        self.assertEqual(result["charts"][0]["coin_id"], JUP)
        self.assertEqual(result["charts"][0]["mint"], MINT)
        self.assertEqual(result["agents"], ["researcher"])
