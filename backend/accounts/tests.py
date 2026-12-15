from django.test import Client, TestCase


class AccountTests(TestCase):
    def setUp(self):
        self.client = Client(enforce_csrf_checks=True)
        self.token = self.session()["csrfToken"]
        self.data = {"username": "demo_user", "password": "Maple-sky-8!river"}

    def session(self):
        return self.client.get("/api/auth/session/").json()

    def post(self, action):
        return self.client.post(
            f"/api/auth/{action}/", self.data, content_type="application/json",
            HTTP_X_CSRFTOKEN=self.token,
        )

    def test_account_lifecycle(self):
        response = self.post("register")
        self.assertEqual(response.status_code, 201)
        self.assertEqual(response.json()["username"], self.data["username"])
        self.assertEqual(self.session()["username"], self.data["username"])
        previous_session = self.client.cookies["sessionid"].value
        self.assertEqual(self.post("logout").status_code, 403)
        self.token = response.json()["csrfToken"]
        self.assertIsNone(self.post("logout").json()["username"])
        self.client.cookies["sessionid"] = previous_session
        self.assertIsNone(self.session()["username"])
        self.assertEqual(self.post("register").status_code, 400)
        self.assertEqual(self.post("login").json()["username"], self.data["username"])

    def test_anonymous_writes_require_csrf(self):
        for action in ("register", "login", "logout"):
            response = self.client.post(
                f"/api/auth/{action}/", self.data, content_type="application/json",
            )
            self.assertEqual(response.status_code, 403)

    def test_failed_authentication_preserves_anonymous_session(self):
        self.data["password"] = "123"
        self.assertEqual(self.post("register").status_code, 400)
        self.assertEqual(self.post("login").status_code, 400)
        self.assertIsNone(self.session()["username"])
