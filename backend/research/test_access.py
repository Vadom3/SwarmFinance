from unittest.mock import patch

from django.contrib.auth import get_user_model
from django.contrib.auth.models import AnonymousUser
from django.test import TestCase, override_settings
from rest_framework.test import APIClient

from research.access import allowed
from research.models import Attempt, ChartReport, PriceSubscription, SolanaAsset, UsageEvent
from research.worker import run_once
from research.charts import claim_chart
from workspace.models import Chat, Message


class AccessTests(TestCase):
    @override_settings(RESEARCH_ACCESS="members", RESEARCH_OWNER_ID=0)
    def test_signed_in_members_share_research_but_not_private_data(self):
        client = APIClient()
        self.assertFalse(allowed(AnonymousUser()))
        self.assertFalse(allowed(None))
        self.assertEqual(client.post("/api/chats/", {"text": "hello"}, format="json").status_code, 403)
        self.assertEqual(client.get("/api/charts/SOL/15/").status_code, 403)
        first = get_user_model().objects.create_user("first")
        second = get_user_model().objects.create_user("second")
        client.force_authenticate(first)
        with patch("research.worker.answer", return_value={"answer": "Hi"}) as answer:
            response = client.post("/api/chats/", {"text": "hello"}, format="json")
            self.assertEqual(response.status_code, 201)
            job = run_once()
            answer.assert_called_once()
        self.assertEqual(Attempt.objects.get(pk=job).status, Attempt.State.ANSWERED)
        self.assertTrue(UsageEvent.objects.filter(owner=first, kind="completed").exists())
        self.assertEqual(client.patch("/api/monitoring/", {"active": True}, format="json").status_code, 200)
        self.assertTrue(PriceSubscription.has_viewers())
        client.force_authenticate(second)
        self.assertEqual(client.get("/api/chats/").json(), [])
        self.assertEqual(client.get(f"/api/research/{job}/").status_code, 404)
        self.assertFalse(client.get("/api/monitoring/").json()["active"])
        self.assertFalse(UsageEvent.objects.filter(owner=second).exists())
        with patch("research.charts.window", return_value=([], {"start_ms": 1, "end_ms": 2})), \
                patch("research.charts.cached_peers", return_value=[]):
            self.assertEqual(client.get("/api/charts/SOL/15/").status_code, 200)
            self.assertEqual(client.post("/api/charts/SOL/15/").status_code, 200)
        self.assertEqual(claim_chart().requested_by, second)
        first.is_active = False
        first.save(update_fields=["is_active"])
        self.assertFalse(allowed(first))
        self.assertFalse(PriceSubscription.has_viewers())

    @override_settings(RESEARCH_ACCESS="members")
    def test_worker_rechecks_active_account_after_queueing(self):
        member = get_user_model().objects.create_user("member")
        client = APIClient()
        client.force_authenticate(member)
        self.assertEqual(client.post("/api/chats/", {"text": "hello"}, format="json").status_code, 201)
        member.is_active = False
        member.save(update_fields=["is_active"])
        with patch("research.worker.answer") as answer:
            run_once()
            answer.assert_not_called()
        self.assertEqual(Attempt.objects.get().error_code, "access")

    def test_paid_routes_and_existing_jobs(self):
        owner = get_user_model().objects.create_user("owner")
        other = get_user_model().objects.create_user("other")
        client = APIClient()
        client.force_authenticate(other)
        chat = Chat.objects.create(owner=other, title="Test")
        msg = Message.objects.create(chat=chat, text="hello")
        job = Attempt.objects.create(question=msg)
        report = ChartReport.objects.create(requested_by=other, asset=SolanaAsset.objects.filter(listed=True).first(),
                                            symbol="SOL", minutes=15, language="en", observed_ms=1, evidence={})
        with self.settings(RESEARCH_OWNER_ID=owner.pk):
            for url in ("/api/chats/", f"/api/chats/{chat.pk}/messages/"):
                self.assertEqual(client.post(url, {"text": "hello"}, format="json").status_code, 403)
            self.assertEqual(client.get("/api/charts/SOL/15/").status_code, 403)
            self.assertEqual(client.post("/api/charts/by-id/solana/15/").status_code, 403)
            self.assertEqual(client.patch("/api/monitoring/", {"active": True}, format="json").status_code, 403)
            PriceSubscription.objects.create(user=other)
            self.assertFalse(PriceSubscription.has_viewers())
            run_once()
            job.refresh_from_db()
            self.assertEqual(job.error_code, "access")
            self.assertIsNone(claim_chart())
            report.refresh_from_db()
            self.assertEqual(report.status, "failed")
            client.force_authenticate(owner)
            self.assertEqual(client.post("/api/chats/", {"text": "hello"}, format="json").status_code, 201)
            self.assertEqual(client.patch("/api/monitoring/", {"active": True}, format="json").status_code, 200)
            self.assertTrue(PriceSubscription.has_viewers())
        with self.settings(RESEARCH_OWNER_ID=0):
            self.assertFalse(PriceSubscription.has_viewers())
            self.assertEqual(client.get("/api/charts/SOL/15/").status_code, 403)
