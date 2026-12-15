"""Run through deploy/host.py shell to verify an existing worker without provider calls."""
import time
from uuid import uuid4

from django.contrib.auth import get_user_model
from django.db import transaction

from research.models import Attempt
from workspace.models import Chat, Message


def check_worker():
    tag = "worker-check-" + uuid4().hex
    with transaction.atomic():
        user = get_user_model().objects.create_user(username=tag, is_active=False)
        chat = Chat.objects.create(owner=user, title=tag)
        message = Message.objects.create(chat=chat, text=tag, asset_selection={"term": tag, "choices": []})
        job = Attempt.objects.create(question=message)
    try:
        for _ in range(45):
            time.sleep(1)
            job.refresh_from_db()
            if job.status == Attempt.State.WAITING_INPUT and tag in job.result.get("answer", ""):
                print("Worker answered the clarification without provider calls.")
                return
            if job.status == Attempt.State.FAILED:
                break
        raise RuntimeError(f"Worker check incomplete ({job.status})")
    finally:
        user.delete()


if __name__ == "__main__":
    check_worker()
