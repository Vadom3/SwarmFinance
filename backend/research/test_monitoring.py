from unittest.mock import patch

from django.contrib.auth import get_user_model
from rest_framework.test import APITestCase

from .models import MonitoringPolicy


class MonitoringTests(APITestCase):
    path = "/api/monitoring/"

    def setUp(self):
        self.viewer = get_user_model().objects.create_user("viewer")
        self.other = get_user_model().objects.create_user("other")
        self.policy = MonitoringPolicy.objects.filter(pk=1)

    def test_paused_service_and_validation(self):
        self.policy.update(detection_enabled=False)
        self.assertEqual(self.client.get(self.path).status_code, 403)
        self.client.force_login(self.viewer)
        for invalid in [{"active": "false"}, {"active": True, "user_id": self.other.pk}, {}, {"active": 1}]:
            self.assertEqual(self.client.patch(self.path, invalid, format="json").status_code, 400)
        saved = self.client.patch(self.path, {"active": True}, format="json").json()
        self.assertTrue(saved["active"])
        self.assertFalse(saved["available"])
        self.assertFalse(self.policy.get().detection_enabled)

    @patch("research.charts.window", return_value=([], {"start_ms": 1, "end_ms": 2}))
    def test_personal_switch(self, window):
        self.policy.update(detection_enabled=True)
        for user in (self.viewer, self.other):
            self.client.force_login(user)
            self.assertFalse(self.client.get(self.path).json()["active"])
            for _ in range(2):
                self.assertTrue(self.client.patch(self.path, {"active": True}, format="json").json()["active"])
        self.client.patch(self.path, {"active": False}, format="json")
        for user, active in ((self.other, False), (self.viewer, True)):
            self.client.force_login(user)
            self.assertEqual(self.client.get(self.path).json()["active"], active)
            state = self.client.get("/api/charts/SOL/15/").json()["monitoring"]["state"]
            self.assertEqual(state, "waiting" if active else "off")
        self.assertTrue(self.policy.get().detection_enabled)
        self.assertFalse(self.policy.get().enabled)
