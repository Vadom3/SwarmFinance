from django.shortcuts import get_object_or_404
from django.views.decorators.cache import never_cache
from rest_framework import serializers
from rest_framework.decorators import api_view
from rest_framework.response import Response

from .models import Attempt


class AttemptSummary(serializers.ModelSerializer):
    class Meta:
        model = Attempt
        fields = ("id", "question_id", "number", "search_mode", "status", "result", "error_code", "created", "started", "finished")
        read_only_fields = fields


@never_cache
@api_view(["GET"])
def status(request, pk):
    attempt = get_object_or_404(Attempt, pk=pk, question__chat__owner=request.user)
    return Response(AttemptSummary(attempt).data)
