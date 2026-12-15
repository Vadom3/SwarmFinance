import json
from unittest.mock import patch

from django.contrib.auth import get_user_model
from django.core.cache import cache
from rest_framework.test import APITestCase

from .discovery import category, comparison, shortlist
from .models import SolanaAsset
from .providers import ProviderConfig
from .selection import resolve
from .worker import run_once


def sample(asset, volume, volatility):
    return {"coin_id": asset.pk, "symbol": asset.symbol, "start_ms": 1, "end_ms": 3600001,
            "volume_24h": volume, "realized_volatility_pct": volatility, "market_cap": 80,
            "change_pct": 5, "last": 2, "minutes": 60, "pool": None}


class DiscoveryTests(APITestCase):
    def setUp(self):
        cache.clear()
        self.addCleanup(cache.clear)
        self.client.force_login(get_user_model().objects.create_user("reader"))
        self.config = ProviderConfig("pro", "test", "test", "gpt-4o-mini")
        self.enterContext(patch("research.providers.ProviderConfig.load", return_value=self.config))
        self.http = self.enterContext(patch("research.transport._send"))
        self.bonk = SolanaAsset.objects.get(pk="bonk")
        self.wif = SolanaAsset.objects.get(pk="dogwifcoin")
        self.jup = SolanaAsset.objects.create(coin_id="jupiter", symbol="JUP", name="Jupiter")
        self.assets = [self.bonk, self.wif]
        self.charts = [sample(self.bonk, 200, 1), sample(self.wif, 100, 2)]

    def test_network_is_not_a_candidate(self):
        for prompt in ("Find five Solana meme coins", "Знайди перспективні мемкоїни на Solana",
                       "Znajdź najlepsze memecoiny na Solana"):
            self.assertEqual(category(prompt, resolve(prompt)["ids"]), "solana-meme-coins")
        self.assertEqual(resolve("Compare SOL and BONK on Solana")["ids"], ["solana", "bonk"])
        self.assertEqual(resolve("Порівняй BONK та WIF")["ids"], ["bonk", "dogwifcoin"])

    def test_release_walkthroughs_in_profile_languages(self):
        sol = SolanaAsset.objects.get(pk="solana")
        for language, research, compare, discover, answer in [
            ("en", "What changed for SOL?", "Compare BONK and WIF", "Find Solana tokens", "Saved evidence"),
            ("uk", "Що змінилося для SOL?", "Порівняй BONK і WIF", "Знайди токени Solana", "Збережені дані"),
            ("pl", "Co zmieniło się dla SOL?", "Porównaj BONK i WIF", "Znajdź tokeny Solana", "Zapisane dane"),
        ]:
            with self.subTest(language=language):
                self.client.patch("/api/profile/", {"language": language}, format="json")
                self.assertEqual(self.client.get("/api/profile/").json()["language"], language)
                self.http.reset_mock()
                self.http.return_value = {"status": "completed", "output": [
                    {"type": "message", "content": [{"type": "output_text", "text": answer}]}]}
                with patch("research.replies.observations", return_value=[sample(sol, 100, 1)]):
                    result = self.ask(research)
                    self.assertEqual(result["charts"][0]["coin_id"], "solana")
                    self.assertEqual(result["answer"], answer)
                with patch("research.replies.observations", return_value=self.charts), patch(
                        "research.replies.shortlist", return_value=(self.assets, None)) as screen:
                    for prompt in [compare, discover]:
                        table = self.ask(prompt)["comparison"]
                        self.assertEqual({row["coin_id"] for row in table["rows"]}, {"bonk", "dogwifcoin"})
                    screen.assert_called_once()
                self.assertEqual(self.http.call_count, 9)
                for call in self.http.call_args_list:
                    self.assertIn(f"using {language} if unclear", json.loads(call.args[3])["instructions"])
        self.assertEqual(resolve("Compare BONK vs ZZZZZ")["choices"], [])
        self.assertIsNone(category("Compare BONK and WIF tokens", ["bonk", "dogwifcoin"]))

    def test_explicit_and_unlisted_assets_do_not_call_screen(self):
        with patch("research.replies.observations", return_value=self.charts) as observed:
            self.http.return_value = {"status": "completed", "output": [
                {"type": "message", "content": [{"type": "output_text", "text": "Missing JUP"}]}]}
            result = self.ask("Compare BONK, WIF and JUP over 1 hour")
        self.assertEqual(self.http.call_count, 3)
        self.assertEqual([a.pk for a in observed.call_args.args[1]], ["bonk", "dogwifcoin", "jupiter"])
        self.assertEqual(result["comparison"]["reason"], "missing")
        self.assertIsNone(result["comparison"]["leader"])
        self.assertIsNone(result["comparison"]["rows"][2]["last"])

    def ask(self, text):
        chat = self.client.post("/api/chats/", {"text": text, "search_mode": "off"}, format="json").json()
        run_once()
        saved = self.client.get(f"/api/chats/{chat['id']}/").json()["messages"][0]["attempt"]
        self.assertEqual(saved["status"], "answered")
        return saved["result"]

    def test_discovery_joins_catalog_and_shares_screen_between_agents(self):
        def send(host, path, headers, body):
            if host != "api.openai.com":
                self.assertIn("category=solana-ecosystem", path)
                return [{"id": "other-chain", "total_volume": 999}, {"id": "jupiter", "total_volume": 99},
                        {"id": "bonk", "total_volume": 1}, {"id": "dogwifcoin", "total_volume": 2}]
            self.assertIn("jupiter", body)
            self.assertNotIn("other-chain", body)
            return {"status": "completed", "output": [
                {"type": "message", "content": [{"type": "output_text", "text": "Findings"}]}]}

        self.http.side_effect = send
        with patch("research.replies.observations", return_value=[sample(self.jup, 99, 2), self.charts[1]]):
            result = self.ask("Find top 2 Solana tokens by volume over 1 hour")
        table = result["comparison"]
        # Observed chart volumes supersede the earlier category snapshot.
        self.assertEqual((table["leader"], table["screened"], table["eligible"]), ("dogwifcoin", 4, 3))
        self.assertEqual(table["criteria"], ["volume_24h"])
        self.assertEqual([row["symbol"] for row in table["rows"]], ["WIF", "JUP"])
        self.assertNotIn("comparison", result["reports"]["market"])
        shortlist(self.config, "solana-ecosystem", "Find tokens")
        self.assertEqual(self.http.call_count, 4)

    def test_unavailable_screen_never_substitutes_listings(self):
        self.http.return_value = [{"id": "outside", "total_volume": 1}]
        chat = self.client.post("/api/chats/", {"text": "Find promising Solana tokens"}, format="json").json()
        run_once()
        saved = self.client.get(f"/api/chats/{chat['id']}/").json()["messages"][0]["attempt"]
        self.assertEqual(saved["error_code"], "no_candidates")
        self.http.assert_called_once()

    def test_ties_gaps_and_misaligned_dates(self):
        def rank(text):
            return comparison(text, self.assets, self.charts, 60)
        self.assertEqual(rank("Compare")["leader"], "bonk")
        self.assertEqual(rank("Порівняй за ліквідністю")["reason"], "missing")
        self.assertEqual(rank("Porównaj według zmienności")["criteria"], ["volatility"])
        self.charts[0]["realized_volatility_pct"] = 3
        self.assertEqual(rank("Compare")["reason"], "tie")
        self.charts[1]["end_ms"] += 300001
        self.assertEqual(rank("Compare by volume")["reason"], "timing")
        self.assertIsNone(rank("Compare by volume")["leader"])
