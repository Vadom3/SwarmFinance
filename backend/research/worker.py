import re
from concurrent.futures import ThreadPoolExecutor, as_completed
from contextvars import copy_context
from datetime import timedelta

from django.utils import timezone

from .access import allowed
from .models import Attempt
from .replies import answer, load_context, reply
from .transport import ProviderError
from .usage import measure, record, reserve
from .selection import clarification


def prepare_plan(question):
    greeting = re.fullmatch(r"(?:hi|hello|hey|thanks|thank you|привіт|дякую|вітаю|cześć|dziękuję)[.!? ]*",
                            question.text.strip(), re.I)
    if question.target == "coordinator" and not greeting:
        return {"agents": ["market", "researcher"], "synthesis": True, "reports": {}}
    return {"agents": [question.target], "synthesis": False}


def run_team(job, result, active):
    reports = result["reports"]
    result["stage"] = "researching"
    if not active.update(result=result):
        return
    context = load_context(job.question)
    if not active.exists():
        return
    with ThreadPoolExecutor(max_workers=2) as pool:
        tasks = {
            pool.submit(copy_context().run, reply, context, role,
                        job.search_mode if role == "researcher" else "off", team=True): role
            for role in result["agents"]
        }
        for task in as_completed(tasks):
            role = tasks[task]
            try:
                reports[role] = task.result()
            except ProviderError as error:
                reports[role] = {"error_code": str(error)}
            except Exception:
                reports[role] = {"error_code": "provider"}
            if not active.update(result=result):
                return
    if all("error_code" in report for report in reports.values()):
        raise ProviderError(reports["researcher"]["error_code"])
    result["stage"] = "synthesizing"
    if active.update(result=result):
        result.update(reply(context, "coordinator", reports=reports))
        result["stage"] = "complete"


def claim_next():
    queue = Attempt.objects.filter(status=Attempt.State.QUEUED)
    pk = queue.order_by("pk").values_list("pk", flat=True).first()
    if pk is None:
        return None
    claimed = queue.filter(pk=pk).update(status=Attempt.State.RUNNING, started=timezone.now())
    if not claimed:
        return None
    return Attempt.objects.select_related("question__chat").filter(pk=pk).first()


def run_once():
    active = Attempt.objects.filter(status=Attempt.State.RUNNING)
    now = timezone.now()
    # Do not silently repeat a job after worker loss.
    active.filter(started__lt=now - timedelta(minutes=5)).update(
        status=Attempt.State.FAILED, error_code="worker_timeout", finished=now,
    )
    job = claim_next()
    if job is None:
        return None
    with measure(job.question.chat.owner_id, "chat", job.pk):
        return process_job(job, active)


def process_job(job, active):
    try:
        selection = job.question.asset_selection
        if selection and "choices" in selection:
            profile = getattr(job.question.chat.owner, "profile", None)
            result = {"agents": [job.question.target], "synthesis": False,
                      "answer": clarification(selection, getattr(profile, "language", "en"))}
            active.filter(pk=job.pk).update(status=Attempt.State.WAITING_INPUT, result=result)
            return job.pk
        if not allowed(job.question.chat.owner):
            raise ProviderError("access")
        result = prepare_plan(job.question)
        if not active.filter(pk=job.pk).exists():
            return job.pk
        if not reserve(team=result["synthesis"], search=job.search_mode != "off"):
            raise ProviderError("budget")
        if result["synthesis"]:
            run_team(job, result, active.filter(pk=job.pk))
        else:
            result.update(answer(job.question, job.search_mode, still_running=active.filter(pk=job.pk).exists))
    except ProviderError as error:
        active.filter(pk=job.pk).update(status=Attempt.State.FAILED, error_code=str(error),
                                        finished=timezone.now())
    except Exception:
        # Never persist raw exceptions that might contain credentials or prompts.
        active.filter(pk=job.pk).update(status=Attempt.State.FAILED, error_code="planning_failed",
                                        finished=timezone.now())
    else:
        if active.filter(pk=job.pk).update(status=Attempt.State.ANSWERED, result=result, finished=timezone.now()):
            record("completed")
    return job.pk
