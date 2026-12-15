import os
from io import StringIO
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import patch

from django.core.management import call_command
from django.core.management.base import CommandError
from django.test import SimpleTestCase

from .providers import ProviderConfig


class ProviderChecks(SimpleTestCase):
    def setUp(self):
        env = patch.dict(os.environ, {
            "COINGECKO_PLAN": "pro", "COINGECKO_API_KEY": "test-gecko",
            "OPENAI_API_KEY": "test-openai", "OPENAI_MODEL": "test-model",
            "X_BEARER_TOKEN": "test-twitter",
        })
        env.start()
        self.addCleanup(env.stop)
        self.directory = TemporaryDirectory()
        self.addCleanup(self.directory.cleanup)
        base = Path(self.directory.name)
        self.enterContext(self.settings(BASE_DIR=base / "backend"))
        (base / ".env").write_text("COINGECKO_PLAN=demo\nOPENAI_MODEL=local\n", encoding="utf-8")
        self.connection = self.enterContext(patch("research.providers.HTTPSConnection"))
        self.output = StringIO()

    def check(self, live=False):
        call_command("check_providers", live=live, stdout=self.output)
        return self.output.getvalue()

    def test_environment_overrides_file_and_default_is_offline(self):
        del os.environ["OPENAI_MODEL"]
        self.assertEqual(ProviderConfig.load().model, "local")
        self.assertIn("CoinGecko pro", self.check())
        self.connection.assert_not_called()
        for key in ("test-gecko", "test-openai", "test-twitter"):
            self.assertNotIn(key, repr(ProviderConfig.load()) + self.output.getvalue())

    def test_invalid_settings_block_live_calls(self):
        for key, value in (("COINGECKO_PLAN", "other"), ("OPENAI_API_KEY", ""),
                           ("COINGECKO_API_KEY", "a\nb"), ("OPENAI_MODEL", "../models")):
            with self.subTest(key=key), patch.dict(os.environ, {key: value}):
                with self.assertRaisesRegex(CommandError, key):
                    self.check(live=True)
        self.connection.assert_not_called()

    def test_read_only_requests_and_key_isolation(self):
        for plan, host in (("pro", "pro-api.coingecko.com"), ("demo", "api.coingecko.com")):
            with self.subTest(plan=plan), patch.dict(os.environ, {"COINGECKO_PLAN": plan}):
                self.connection.reset_mock()
                conn = self.connection.return_value
                response = conn.getresponse.return_value
                response.status = 200
                response.read.side_effect = [
                    b'{"solana":{"usd":1}}', b'{"data":[{"id":"pool"}]}', b'{"data":[{"id":"test-model"}]}',
                ]
                self.check(live=True)
                self.assertEqual([c.args[0] for c in self.connection.call_args_list],
                                 [host, host, "api.openai.com"])
                calls = conn.request.call_args_list
                self.assertEqual([c.args[0] for c in calls], ["GET"] * 3)
                for call in calls[:2]:
                    self.assertEqual(call.kwargs["headers"], {f"x-cg-{plan}-api-key": "test-gecko"})
                self.assertEqual(calls[2].kwargs["headers"], {"Authorization": "Bearer test-openai"})
                self.assertEqual(calls[2].args[1], "/v1/models")

    def test_failures_do_not_leak_secrets_or_follow_redirects(self):
        conn = self.connection.return_value
        conn.request.side_effect = [TimeoutError("test-gecko"), None, None]
        conn.getresponse.return_value.status = 302
        with self.assertRaises(CommandError):
            self.check(live=True)
        self.assertEqual(conn.request.call_count, 3)
        self.assertIn("HTTP 302", self.output.getvalue())
        self.assertNotIn("test-gecko", self.output.getvalue())

    def test_missing_model_is_not_reported_as_available(self):
        response = self.connection.return_value.getresponse.return_value
        response.status = 200
        response.read.side_effect = [
            b'{"solana":{"usd":1}}', b'{"data":[{"id":"pool"}]}', b'{"data":[{"id":"different-model"}]}',
        ]
        with self.assertRaises(CommandError):
            self.check(live=True)
        self.assertIn("OpenAI model listed: Unexpected response", self.output.getvalue())

    def test_invalid_and_empty_payloads(self):
        response = self.connection.return_value.getresponse.return_value
        response.status = 200
        response.read.side_effect = [b'{}', b'{"data":[]}', b'not-json']
        with self.assertRaises(CommandError):
            self.check(live=True)
        self.assertIn("Invalid response", self.output.getvalue())
