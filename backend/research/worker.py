import re
from concurrent.futures import ThreadPoolExecutor, as_completed
from datetime import timedelta

from django.utils import timezone

from .models import Attempt
from .replies import answer, load_context, reply
from .transport import ProviderError


def prepare_plan(question):
    greeting = re.fullmatch(r"(?:hi|hello|hey|thanks|thank you|привіт|дякую|вітаю|cześć|dziękuję)[.!? ]*",
                            question.text.strip(), re.I)
    if question.target == "coordinator" and not greeting:
        return {"agents": ["market", "researcher"], "synthesis": True, "reports": {}}
    return {"agents": [question.target], "synthesis": False}


def run_team(job, result, active):
    context = load_context(job.question)
    reports = result["reports"]
    result["stage"] = "researching"
    if not active.update(result=result):
        return
    with ThreadPoolExecutor(max_workers=2) as pool:
        tasks = {
            pool.submit(reply, context, role, job.search_mode if role == "researcher" else "off", team=True): role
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
    return Attempt.objects.select_related("question").filter(pk=pk).first()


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
    try:
        result = prepare_plan(job.question)
        if not active.filter(pk=job.pk).exists():
            return job.pk
        if result["synthesis"]:
            run_team(job, result, active.filter(pk=job.pk))
        else:
            result.update(answer(job.question, job.search_mode))
    except ProviderError as error:
        active.filter(pk=job.pk).update(status=Attempt.State.FAILED, error_code=str(error),
                                        finished=timezone.now())
    except Exception:
        # Never persist raw exceptions that might contain credentials or prompts.
        active.filter(pk=job.pk).update(status=Attempt.State.FAILED, error_code="planning_failed",
                                        finished=timezone.now())
    else:
        active.filter(pk=job.pk).update(status=Attempt.State.ANSWERED, result=result, finished=timezone.now())
    return job.pk
