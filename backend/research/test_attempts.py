from datetime import timedelta
from io import StringIO
from threading import Barrier
from unittest.mock import patch

from django.contrib.auth import get_user_model
from django.core.management import call_command
from django.db import IntegrityError, connection, transaction
from django.utils import timezone
from rest_framework.test import APITransactionTestCase

from .models import Attempt
from .transport import ProviderError
from .worker import claim_next, run_once


class AttemptTests(APITransactionTestCase):
    def setUp(self):
        self.reply = self.enterContext(patch("research.worker.answer", return_value={
            "answer": "Test reply", "model": "test", "snapshot": None,
        }))
        self.enterContext(patch("research.worker.load_context", return_value=object()))
        self.agent = self.enterContext(patch("research.worker.reply", return_value={"answer": "Test reply"}))
        self.owner = get_user_model().objects.create_user("owner")
        self.client.force_login(self.owner)
        response = self.client.post("/api/chats/", {"text": "Why SOL?"}, format="json")
        self.chat = response.json()
        self.path = f"/api/chats/{self.chat['id']}/"
        self.question = self.chat["messages"][0]
        self.attempt = self.question["attempt"]
        self.status_url = f"/api/research/{self.attempt['id']}/"

    def test_owner_only_and_cascade(self):
        self.assertEqual(self.attempt["status"], "queued")
        self.assertEqual(self.attempt["question_id"], self.question["id"])
        self.assertEqual(self.client.get(self.status_url).json(), self.attempt)
        self.client.logout()
        self.assertEqual(self.client.get(self.status_url).status_code, 403)
        self.client.force_login(get_user_model().objects.create_user("another"))
        self.assertEqual(self.client.get(self.status_url).status_code, 404)
        self.client.force_login(self.owner)
        self.assertEqual(self.client.delete(self.path).status_code, 204)
        self.assertFalse(Attempt.objects.exists())

    def test_command_processes_one_at_a_time_and_persists_results(self):
        response = self.client.post(self.path + "messages/", {
            "text": "News", "target": "researcher", "attempt": {"status": "prepared"},
        }, format="json")
        self.assertEqual(response.json()["message"]["attempt"]["status"], "queued")
        call_command("research_worker", once=True, stdout=StringIO())
        first = self.client.get(self.status_url).json()
        self.assertEqual(first["status"], "answered")
        self.assertEqual(first["result"]["agents"], ["market", "researcher"])
        self.assertTrue(first["result"]["synthesis"])
        self.assertEqual(first["result"]["answer"], "Test reply")
        self.assertTrue(first["started"] and first["finished"])
        self.assertEqual(Attempt.objects.filter(status="queued").count(), 1)
        run_once()
        self.assertIsNone(run_once())
        messages = self.client.get(self.path).json()["messages"]
        self.assertEqual(messages[0]["attempt"], first)
        self.assertEqual(messages[1]["attempt"]["result"]["agents"], ["researcher"])
        self.assertFalse(messages[1]["attempt"]["result"]["synthesis"])
        self.reply.assert_called_once()
        self.assertEqual(self.agent.call_count, 3)

    def test_parallel_research_then_synthesis(self):
        barrier = Barrier(2, timeout=3)
        Attempt.objects.update(search_mode="web")

        def respond(context, role, mode="off", **options):
            if role == "coordinator":
                saved = self.client.get(self.status_url).json()["result"]
                self.assertEqual(saved["stage"], "synthesizing")
                self.assertEqual(saved["reports"], options["reports"])
                self.assertEqual(saved["reports"]["market"]["answer"], "market off")
                self.assertEqual(saved["reports"]["researcher"]["answer"], "researcher web")
            else:
                barrier.wait()
            return {"answer": role + " " + mode}

        self.agent.side_effect = respond
        run_once()
        result = self.client.get(self.status_url).json()["result"]
        self.assertEqual(result["stage"], "complete")
        self.assertEqual(result["answer"], "coordinator off")

    def test_partial_evidence_and_failed_synthesis(self):
        def respond(context, role, *args, **kwargs):
            if role == "researcher":
                raise ProviderError("no_sources")
            return {"answer": role}

        self.agent.side_effect = respond
        run_once()
        result = self.client.get(self.status_url).json()["result"]
        self.assertEqual(result["reports"]["researcher"], {"error_code": "no_sources"})
        self.assertEqual(result["answer"], "coordinator")
        self.client.post(self.path + "messages/", {"text": "Again"}, format="json")
        self.agent.side_effect = [{"answer": "a"}, {"answer": "b"}, ProviderError("quota")]
        run_once()
        last = Attempt.objects.latest("pk")
        self.assertEqual(last.status, "failed")
        self.assertEqual(len(last.result["reports"]), 2)

    def test_no_double_claim_and_stale_worker_recovery(self):
        job = claim_next()
        self.assertEqual(self.client.get(self.status_url).json()["status"], "running")
        self.assertIsNone(claim_next())
        with self.assertRaises(IntegrityError), transaction.atomic():
            Attempt.objects.create(question=job.question, number=2)
        Attempt.objects.update(started=timezone.now() - timedelta(minutes=6))
        self.assertIsNone(run_once())
        self.assertEqual(self.client.get(self.status_url).json()["error_code"], "worker_timeout")

    def test_failure_is_sanitized(self):
        with patch("research.worker.prepare_plan", side_effect=ValueError("private information")):
            run_once()
        body = self.client.get(self.status_url).json()
        self.assertEqual(body["status"], "failed")
        self.assertNotIn("private information", str(body))
        self.assertIsNone(body["result"])

    def test_deleted_question_cannot_be_restored_by_late_result(self):
        def delete_during_planning(question):
            self.assertFalse(connection.in_atomic_block)
            question.chat.delete()
            return {"agents": [], "synthesis": False}

        with patch("research.worker.prepare_plan", side_effect=delete_during_planning):
            run_once()
        self.assertFalse(Attempt.objects.exists())

    def test_queue_failure_rolls_back_message(self):
        with patch("workspace.views.Attempt.objects.create", side_effect=RuntimeError):
            with self.assertRaises(RuntimeError):
                self.client.post(self.path + "messages/", {"text": "Atomic"}, format="json")
        self.assertEqual(len(self.client.get(self.path).json()["messages"]), 1)
