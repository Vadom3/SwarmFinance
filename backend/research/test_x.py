import json
from datetime import datetime, timedelta, timezone
from unittest.mock import patch
from urllib.parse import parse_qs, urlsplit

from django.contrib.auth import get_user_model
from rest_framework.test import APITestCase

from .transport import ProviderError
from .worker import run_once
from .x_search import recent_posts, render_findings, search_params


class XTests(APITestCase):
    def setUp(self):
        self.now = datetime.now(timezone.utc)
        self.client.force_login(get_user_model().objects.create_user("test-reader"))

    def test_public_query_terms_only(self):
        params = search_params("@Nova знайди дописи @Solana про $SOL за 24 години",
                               "researcher", {"researcher": "Nova"}, self.now)
        self.assertEqual(params["query"], 'from:solana "SOL" -is:retweet')
        self.assertEqual(params["start_time"], (self.now - timedelta(days=1)).strftime("%Y-%m-%dT%H:%M:%SZ"))
        self.assertEqual(search_params("from:solana", "market", {}, self.now)["query"], "from:solana -is:retweet")
        for text in ("@Researcher search", "mail a@example.com", "$BONK 9 days"):
            with self.assertRaisesRegex(ProviderError, "x_query"):
                search_params(text, "researcher", {}, self.now)

    @patch("research.x_search.request_json")
    @patch("research.replies.request_json")
    @patch("research.replies.ProviderConfig.load")
    def test_author_link_and_history(self, config, ai, x):
        config.return_value.x_token = "test-x"
        config.return_value.openai_key = "test-openai"
        config.return_value.model = "gpt-4o-mini"
        stamp = self.now.isoformat()
        post = {"id": "123", "author_id": "42", "created_at": stamp, "text": "Test post"}
        x.return_value = {"data": [post, post], "includes": {"users": [{"id": "42", "username": "sample"}]}}
        ai.return_value = {"status": "completed", "output": [{"type": "message", "content": [
            {"text": json.dumps({"findings": [{"summary": "Example", "post": 0}]})},
        ]}]}
        chat = self.client.post("/api/chats/", {
            "text": "Recent tweets by @sample", "target": "researcher",
        }, format="json").json()
        run_once()
        host, path, headers = x.call_args.args
        self.assertEqual(host, "api.x.com")
        self.assertEqual(headers, {"Authorization": "Bearer test-x"})
        self.assertEqual(parse_qs(urlsplit(path).query)["query"], ["from:sample -is:retweet"])
        body = ai.call_args.args[3]
        self.assertNotIn("test-x", body)
        self.assertNotIn("tools", json.loads(body))
        self.assertEqual(body.count("Test post"), 1)
        result = self.client.get(f"/api/chats/{chat['id']}/").json()["messages"][0]["attempt"]["result"]
        self.assertEqual(result["search_provider"], "x_api")
        self.assertEqual(result["sources"], [{"title": "@sample", "url": "https://x.com/sample/status/123",
                                              "published_at": stamp}])
        self.assertEqual(result["citations"], [{"at": 7, "source": 0}])

    @patch("research.transport.HTTPSConnection")
    def test_access_and_billing_errors(self, http):
        for status, code in ((401, "x_auth"), (402, "x_credits"), (429, "x_rate"), (500, "x_failed")):
            http.return_value.getresponse.return_value.status = status
            with self.assertRaisesRegex(ProviderError, code):
                recent_posts("key", "@sample", "coordinator", {})

    @patch("research.x_search.request_json", return_value={"meta": {"result_count": 0}})
    def test_empty_and_untrusted_references(self, http):
        with self.assertRaisesRegex(ProviderError, "x_empty"):
            recent_posts("key", "$SOL", "coordinator", {})
        with self.assertRaisesRegex(ProviderError, "x_failed"):
            render_findings('{"findings":[{"post":-1,"summary":"Bad"}]}', [{}])
