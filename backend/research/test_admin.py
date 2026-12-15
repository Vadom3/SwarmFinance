from unittest.mock import patch

from django.contrib.auth import get_user_model
from django.contrib.auth.models import Permission
from django.test import TestCase
from django.urls import reverse

from workspace.models import Chat, Message
from .models import Attempt, ChartReport, SolanaAsset


class ResearchAdminTests(TestCase):
    def setUp(self):
        self.owner = get_user_model().objects.create_user("operator", is_staff=True)
        self.owner.user_permissions.set(Permission.objects.filter(
            content_type__app_label="research",
            codename__in=["change_solanaasset", "add_chartreport", "view_chartreport", "view_attempt"]))
        self.client.force_login(self.owner)
        self.assets = reverse("admin:research_solanaasset_changelist")
        self.action = {"action": "analyze_asset", "_selected_action": ["solana"]}

    @patch("research.charts.cached_peers", return_value=[])
    @patch("research.charts.window", return_value=([], {"end_ms": 123}))
    def test_paid_action_requires_provider_access_and_one_listing(self, window, peers):
        with self.settings(RESEARCH_OWNER_ID=0):
            self.assertNotContains(self.client.get(self.assets), "analyze_asset")
            self.client.post(self.assets, self.action)
        self.client.post(self.assets, {**self.action, "_selected_action": ["solana", "bonk"]})
        SolanaAsset.objects.filter(pk="solana").update(listed=False)
        self.client.post(self.assets, self.action)
        window.assert_not_called()
        SolanaAsset.objects.filter(pk="solana").update(listed=True)
        for _ in range(2):
            self.client.post(self.assets, self.action)
        report = ChartReport.objects.get()
        self.assertEqual((report.status, report.minutes, report.requested_by), ("queued", 15, self.owner))
        report.status = "failed"
        report.evidence = {"error_code": "market_unavailable"}
        report.save()
        self.assertContains(self.client.get(reverse("admin:research_chartreport_changelist")), "market_unavailable")
        self.owner.user_permissions.remove(Permission.objects.get(codename="add_chartreport"))
        self.assertNotContains(self.client.get(self.assets), "analyze_asset")

    def test_task_metadata_excludes_private_content(self):
        reader = get_user_model().objects.create_user("reader")
        question = Message.objects.create(chat=Chat.objects.create(owner=reader, title="Private title"),
                                          text="Private message")
        attempt = Attempt.objects.create(question=question, status="failed", error_code="worker_timeout",
                                         result={"answer": "Private result"})
        url = reverse("admin:research_attempt_changelist")
        response = self.client.get(url)
        self.assertContains(response, "worker_timeout")
        self.assertNotContains(response, "Private")
        self.assertEqual(self.client.get(reverse("admin:research_attempt_change", args=[attempt.pk])).status_code, 403)
        self.client.force_login(reader)
        for path in [url, self.assets, reverse("admin:research_chartreport_changelist"),
                     reverse("admin:research_usageevent_changelist")]:
            self.assertEqual(self.client.get(path).status_code, 302)
