import json
from time import time
from types import SimpleNamespace
from unittest.mock import patch

from django.contrib.auth import get_user_model
from django.test import TestCase

from workspace.models import Chat, Message
from .models import Attempt
from .replies import ProviderError, answer, sol_snapshot
from .search import resolve_mode
from .worker import run_once


class ReplyTests(TestCase):
    def setUp(self):
        self.config = SimpleNamespace(model="gpt-4o-mini", openai_key="fake-openai", gecko_key="fake-gecko", plan="pro")
        self.enterContext(patch("research.replies.ProviderConfig.load", return_value=self.config))
        self.http = self.enterContext(patch("research.replies.request_json"))
        self.enterContext(patch("research.charts.pool_snapshot", return_value=None))
        self.chat = Chat.objects.create(owner=get_user_model().objects.create_user("test"), title="mine")
        self.reply = {"status": "completed", "output": [
            {"type": "message", "content": [{"type": "output_text", "text": "Hello"}]},
        ]}

    def test_sends_only_answered_context_in_this_chat(self):
        other = Chat.objects.create(owner=self.chat.owner, title="other")
        for chat, text, state in ((other, "private", "answered"), (self.chat, "legacy", "prepared"),
                                  (self.chat, "earlier", "answered")):
            msg = Message.objects.create(chat=chat, text=text)
            Attempt.objects.create(question=msg, status=state, result={"answer": "previous"})
        question = Message.objects.create(chat=self.chat, text="Hello", target="researcher")
        self.http.return_value = self.reply
        self.assertEqual(answer(question)["answer"], "Hello")
        body = json.loads(self.http.call_args.args[3])
        self.assertEqual([m["content"] for m in body["input"]], ["earlier", "previous", "Hello"])
        self.assertFalse(body["store"])
        self.assertNotIn("tools", body)
        self.assertIn("Researcher", body["instructions"])
        self.assertEqual(body["model"], "gpt-4o-mini")

    def test_sol_snapshot_and_missing_evidence(self):
        self.http.side_effect = [{"solana": {"usd": 42, "last_updated_at": int(time())}}, self.reply,
                                 {"solana": {"usd": 44, "last_updated_at": 1}}, ProviderError("provider")]
        question = Message.objects.create(chat=self.chat, text="SOL price?")
        response = answer(question)
        self.assertEqual(response["snapshot"]["usd"], 42)
        self.assertEqual(response["snapshot"]["source"], "CoinGecko")
        self.assertIsNone(sol_snapshot(self.config))
        self.assertIsNone(sol_snapshot(self.config))

    def test_follow_up_uses_latest_retry_once_and_previous_assets(self):
        from .replies import load_context
        prior = Message.objects.create(chat=self.chat, text="Compare BONK and SOL",
                                       asset_selection={"ids": ["bonk", "solana"]})
        for i in [1, 2]:
            Attempt.objects.create(question=prior, number=i, status="answered", result={"answer": str(i)})
        question = Message.objects.create(chat=self.chat, text="Only liquidity for the last hour")
        with patch("research.replies.observations", return_value=[]):
            context = load_context(question)
        self.assertEqual([a["coin_id"] for a in context.assets], ["bonk", "solana"])
        self.assertEqual([m["content"] for m in context.messages], [prior.text, "2", question.text])

    def test_provider_failure_has_no_automatic_retry(self):
        self.http.side_effect = ProviderError("quota")
        job = Attempt.objects.create(question=Message.objects.create(chat=self.chat, text="Hi"))
        run_once()
        job.refresh_from_db()
        self.assertEqual(job.status, "failed")
        self.assertEqual(job.error_code, "quota")
        self.assertIsNone(run_once())
        self.http.assert_called_once()

    @patch("research.charts.day")
    def test_marker_verification_shared_across_team(self, day):
        day.return_value = ([(1735689600000 + i * 300000, p) for i, p in enumerate([10, 11, 12, 9])],
                            {"market_caps": 500, "total_volumes": 60})
        question = Message.objects.create(chat=self.chat, text=(
            "Поясни рух ціни $SOL (15 хв · +999% · 2025-01-01T00:00:00.000Z → 2025-01-01T00:05:00.000Z)?"
        ))
        job = Attempt.objects.create(question=question, search_mode=resolve_mode(question.text))

        def respond(host, path, headers, raw):
            body = json.loads(raw)
            if "tools" not in body:
                return self.reply
            return {"status": "completed", "output": [
                {"type": "web_search_call", "status": "completed"},
                {"type": "message", "content": [{"text": "Event", "annotations": [
                    {"type": "url_citation", "url": "https://example.org/event", "title": "Source"},
                ]}]},
            ]}

        self.http.side_effect = respond
        run_once()
        job.refresh_from_db()
        self.assertEqual(job.status, "answered")
        self.assertEqual(job.result["sources"][0]["url"], "https://example.org/event")
        chart = job.result["charts"][0]
        self.assertAlmostEqual(chart["marked_step"]["change_pct"], 10)
        self.assertEqual(chart["marked_step"]["outcome"], "reversed")
        self.assertEqual(chart["largest_step"]["outcome"], "pending")
        self.assertAlmostEqual(chart["largest_step"]["change_pct"], -25)
        self.assertAlmostEqual(chart["change_pct"], -10)
        self.assertEqual(day.call_args.args[0].pk, "solana")
        day.assert_called_once()
        self.assertEqual(self.http.call_count, 3)
        for call in self.http.call_args_list:
            body = json.loads(call.args[3])
            self.assertIn("marked_step", body["instructions"])
            self.assertEqual("tools" in body, "SwarmFinance Researcher" in body["instructions"])

    @patch("research.charts.day")
    def test_bonk_wif_and_unverified_marker(self, day):
        day.return_value = ([(1735689600000 + i * 300000, 10 + i) for i in range(289)],
                            {"market_caps": None, "total_volumes": None})
        question = Message.objects.create(chat=self.chat, target="researcher", text=(
            "Compare WIF and $BONK (1 day · 50% · 2024-12-01T00:00:00.000Z → 2024-12-01T00:05:00.000Z)"
        ))
        self.http.return_value = self.reply
        result = answer(question, "off")
        self.assertEqual([item["symbol"] for item in result["charts"]], ["BONK", "WIF"])
        self.assertIsNone(result["charts"][0]["marked_step"])
        self.assertNotIn("tools", json.loads(self.http.call_args.args[3]))
