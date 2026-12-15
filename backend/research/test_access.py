from django.contrib.auth import get_user_model
from django.test import TestCase
from rest_framework.test import APIClient

from research.models import Attempt, ChartReport, PriceSubscription, SolanaAsset
from research.worker import run_once
from research.charts import claim_chart
from workspace.models import Chat, Message


class AccessTests(TestCase):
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
