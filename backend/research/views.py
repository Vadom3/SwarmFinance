from django.db import transaction
from django.db.models import F
from django.shortcuts import get_object_or_404
from django.utils import timezone
from django.views.decorators.cache import never_cache
from rest_framework import serializers
from rest_framework.decorators import api_view
from rest_framework.response import Response

from .access import require_access
from .models import Attempt, SolanaAsset
from .selection import resolve


class AttemptSummary(serializers.ModelSerializer):
    exchanges = serializers.SerializerMethodField()
    options = serializers.SerializerMethodField()

    def get_exchanges(self, obj):
        return (obj.question.asset_selection or {}).get("exchanges", [])

    def get_options(self, obj):
        if obj.status != Attempt.State.WAITING_INPUT:
            return []
        choices = obj.question.asset_selection["choices"]
        return list(SolanaAsset.objects.filter(active=True, pk__in=choices).values("name", "symbol", "coin_id", "mint"))

    class Meta:
        model = Attempt
        fields = ("id", "question_id", "number", "search_mode", "status", "result", "error_code", "created",
                  "started", "finished", "exchanges", "options")
        read_only_fields = fields


@never_cache
@api_view(["GET", "POST"])
def status(request, pk):
    owned = Attempt.objects.filter(pk=pk, question__chat__owner=request.user)
    if request.method == "GET":
        return Response(AttemptSummary(get_object_or_404(owned.select_related("question"))).data)
    return control(owned, request)


class Command(serializers.Serializer):
    action = serializers.ChoiceField(choices=("stop", "retry", "clarify"))
    text = serializers.CharField(required=False, max_length=500)


@transaction.atomic
def control(owned, request):
    command = Command(data=request.data)
    command.is_valid(raise_exception=True)
    action = command.validated_data["action"]
    # Acquire SQLite's writer lock before checking the latest attempt across tabs.
    if not owned.update(number=F("number")):
        return Response(status=404)
    job = owned.select_related("question__chat").get()
    question = job.question
    state = Attempt.State
    conflict = Response({"detail": "attempt_changed"}, status=409)
    if question.attempts.filter(number__gt=job.number).exists():
        return conflict
    if action == "stop":
        if job.status not in (state.QUEUED, state.RUNNING, state.WAITING_INPUT):
            return conflict
        job.status = state.STOPPED
        job.finished = timezone.now()
        job.save(update_fields=["status", "finished"])
    elif action == "retry":
        require_access(request.user)
        if job.status not in (state.STOPPED, state.ANSWERED, state.FAILED, state.PREPARED):
            return conflict
        job = Attempt.objects.create(question=question, number=job.number + 1, search_mode=job.search_mode)
    else:
        require_access(request.user)
        if job.status != state.WAITING_INPUT:
            return conflict
        text = command.validated_data.get("text", "")
        selection = question.asset_selection
        ids = resolve(text).get("ids", [])
        if len(ids) != 1 or (selection["choices"] and ids[0] not in selection["choices"]):
            return Response({"detail": "choose_one_asset"}, status=400)
        corrections = {**selection.get("corrections", {}), selection["term"].casefold(): ids[0]}
        exchange = {"prompt": job.result["answer"], "reply": text}
        question.asset_selection = {
            **resolve(question.text, corrections), "corrections": corrections,
            "exchanges": [*selection.get("exchanges", []), exchange],
        }
        question.save(update_fields=["asset_selection"])
        job.status, job.result, job.started = state.QUEUED, None, None
        job.save(update_fields=["status", "result", "started"])
    question.chat.save(update_fields=["updated"])
    return Response(AttemptSummary(job).data)
