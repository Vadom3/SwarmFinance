from django.contrib.auth import get_user_model
from rest_framework.test import APIClient, APITestCase

from .models import Chat, Message


class WorkspaceTests(APITestCase):
    def setUp(self):
        self.owner = get_user_model().objects.create_user("owner", password="old-Pass-921")
        self.other = get_user_model().objects.create_user("other")
        self.client.force_login(self.owner)

    def test_isolation(self):
        chat = self.client.post("/api/chats/", {"text": "Private"}, format="json").json()
        path = f"/api/chats/{chat['id']}/"
        self.client.patch("/api/profile/", {"language": "uk", "names": {"market": "Max"}}, format="json")
        self.client.force_login(self.other)
        self.assertEqual(self.client.get("/api/chats/").json(), [])
        self.assertEqual(self.client.get("/api/profile/").json(), {"language": "en", "avatar": 0, "names": {}})
        self.assertEqual(self.client.get(path).status_code, 404)
        self.assertEqual(self.client.patch(path, {"pinned": True}, format="json").status_code, 404)
        self.assertEqual(self.client.post(path + "messages/", {"text": "X"}, format="json").status_code, 404)
        self.assertEqual(self.client.delete(path).status_code, 404)
        self.assertEqual(Message.objects.count(), 1)
        self.assertFalse(Chat.objects.get().pinned)

    def test_history(self):
        for text in ("   ", "a" * 4001):
            self.assertEqual(self.client.post("/api/chats/", {"text": text}, format="json").status_code, 400)
        self.assertFalse(Chat.objects.exists())
        a = self.client.post("/api/chats/", {"text": "x" * 65}, format="json").json()
        self.assertEqual(a["title"], "x" * 60)
        path = f"/api/chats/{a['id']}/"
        b = self.client.post("/api/chats/", {"text": "Second"}, format="json").json()
        self.client.patch(path, {"pinned": True}, format="json")
        self.assertEqual(self.client.get("/api/chats/").json()[0]["id"], b["id"])
        self.client.post(path + "messages/", {"text": "Next", "target": "market"}, format="json")
        self.assertTrue(self.client.get("/api/chats/").json()[0]["pinned"])
        self.assertEqual([m["target"] for m in self.client.get(path).json()["messages"]], ["coordinator", "market"])
        self.assertEqual(self.client.delete(path).status_code, 204)
        self.assertEqual(Message.objects.count(), 1)

    def test_preferences_and_csrf(self):
        client = APIClient(enforce_csrf_checks=True)
        self.assertEqual(client.get("/api/chats/").status_code, 403)
        client.force_login(self.owner)
        self.assertEqual(client.patch("/api/profile/", {"avatar": 2}, format="json").status_code, 403)
        for patch in ({"language": "xx"}, {"avatar": 5}, {"names": {"unknown": "Test"}}):
            self.assertEqual(self.client.patch("/api/profile/", patch, format="json").status_code, 400)

    def test_password_change(self):
        values = {"old_password": "wrong", "new_password1": "Strong-49281", "new_password2": "Strong-49281"}
        path = "/api/profile/password/"
        self.assertEqual(self.client.post(path, values, format="json").status_code, 400)
        values["old_password"] = "old-Pass-921"
        self.assertEqual(self.client.post(path, values, format="json").status_code, 204)
        self.assertEqual(self.client.get("/api/profile/").status_code, 200)
        self.owner.refresh_from_db()
        self.assertFalse(self.owner.check_password(values["old_password"]))
        self.assertTrue(self.owner.check_password(values["new_password1"]))
