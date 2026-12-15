import json
from unittest.mock import patch

from django.contrib.auth import get_user_model
from rest_framework.test import APITestCase

from .search import cited_text, resolve_mode
from .worker import run_once


def citation(url, start=0, end=0):
    return {"type": "url_citation", "title": "Source", "url": url, "start_index": start, "end_index": end}


class SearchTests(APITestCase):
    def setUp(self):
        self.client.force_login(get_user_model().objects.create_user("reader"))

    def test_auto_and_explicit_modes(self):
        for text in ("@Researcher Latest news", "Що сталося з SOL?", "Знайди останні новини", "Najnowsze wiadomości",
                     "Проаналізуй SOL", "Чи варто купувати Solana?", "Analyze SOL", "Porównaj SOL",
                     "Які дані перевірити, щоб пояснити рух ціни $SOL (1 день)?",
                     "Поясни рух ціни WIF", "Чому BONK падає?", "Explain the price move for SOL",
                     "Co sprawdzić, aby wyjaśnić zmianę ceny $BONK?"):
            self.assertEqual(resolve_mode(text), "web")
        for text in ("Hi", "Яка ціна SOL зараз?", "No web search", "не шукай новини", "Cena SOL"):
            self.assertEqual(resolve_mode(text), "off")
        self.assertEqual(resolve_mode("Posts on X"), "x")
        self.assertEqual(resolve_mode("Latest news", "off"), "off")
        self.assertEqual(resolve_mode("Поясни рух ціни SOL без пошуку"), "off")
        self.assertEqual(resolve_mode("Docs", "web"), "web")
        self.assertEqual(self.client.post("/api/chats/", {"text": "Hi", "search_mode": "bad"}, format="json").status_code, 400)

    def test_inline_anchors_and_duplicate_sources(self):
        url = "https://solana.com/docs"
        prefix = "🇺🇦 Текст "
        markup = f"([Solana]({url}))"
        annotation = citation(url, len(prefix), len(prefix + markup))
        text, sources, anchors = cited_text([{"text": prefix + markup, "annotations": [annotation]}] * 2, "web")
        self.assertEqual(text, prefix + "\n" + prefix)
        self.assertEqual(len(sources), 1)
        self.assertEqual([a["at"] for a in anchors], [len(prefix), len(text)])
        self.assertEqual([a["source"] for a in anchors], [0, 0])

    def test_only_direct_x_posts_and_safe_links(self):
        for url in ("javascript:alert(1)", "https://a@b", "data:text/html,test"):
            self.assertFalse(cited_text([{"text": "hello", "annotations": [citation(url)]}], "web")[1])
        urls = ["https://x.com/solana", "https://x.com.fake.test/solana/status/1", "https://x.com/solana/status/12"]
        _, sources, _ = cited_text([{"text": "hello", "annotations": list(map(citation, urls))}], "x")
        self.assertEqual([source["url"] for source in sources], urls[-1:])

    @patch("research.replies.request_json")
    @patch("research.replies.ProviderConfig.load")
    def test_search_end_to_end_and_missing_sources(self, config, http):
        config.return_value.model = "gpt-4o-mini"
        config.return_value.openai_key = "test"
        config.return_value.x_token = ""
        annotations = [citation("https://example.org/article", 5, 5)]
        http.return_value = {"status": "completed", "output": [
            {"type": "web_search_call", "status": "completed"},
            {"type": "message", "content": [{"text": "Hello", "annotations": annotations}]},
        ]}
        chat = self.client.post("/api/chats/", {"text": "News?", "target": "researcher"}, format="json").json()
        self.assertEqual(chat["messages"][0]["attempt"]["search_mode"], "web")
        run_once()
        body = json.loads(http.call_args.args[3])
        self.assertEqual(body["tools"][0]["type"], "web_search")
        self.assertEqual(body["tool_choice"], "required")
        path = f"/api/chats/{chat['id']}/"
        self.assertEqual(self.client.get(path).json()["messages"][0]["attempt"]["result"]["sources"][0]["url"],
                         "https://example.org/article")
        response = self.client.post(path + "messages/", {
            "text": "Show posts", "search_mode": "x", "target": "researcher",
        }, format="json")
        attempt = response.json()["message"]["attempt"]
        run_once()
        state = self.client.get(f"/api/research/{attempt['id']}/").json()
        self.assertEqual(state["error_code"], "no_sources")
        self.assertIsNone(state["result"])
        self.assertEqual(http.call_count, 2)
