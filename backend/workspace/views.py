from django.contrib.auth import update_session_auth_hash
from django.contrib.auth.forms import PasswordChangeForm
from django.db import transaction
from django.shortcuts import get_object_or_404
from django.views.decorators.cache import never_cache
from rest_framework import serializers
from rest_framework.decorators import api_view
from rest_framework.response import Response

from research.models import Attempt, ChartReport
from research.search import MODES, resolve_mode
from research.selection import resolve
from research.views import AttemptSummary

from .models import Chat, Message, Profile

ROLES = ("coordinator", "researcher", "market", "movement")


class Preferences(serializers.ModelSerializer):
    avatar = serializers.IntegerField(min_value=0, max_value=4)
    names = serializers.DictField(child=serializers.CharField(max_length=30))

    class Meta:
        model = Profile
        fields = ("language", "avatar", "names", "wallet_address")

    def validate_wallet_address(self, value):
        if not value:
            return ""
        alphabet = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz"
        number = 0
        for char in value:
            digit = alphabet.find(char)
            if digit < 0:
                raise serializers.ValidationError("Invalid Base58 address.")
            number = number * 58 + digit
        leading_zeros = len(value) - len(value.lstrip("1"))
        if leading_zeros + (number.bit_length() + 7) // 8 != 32:
            raise serializers.ValidationError("Expected a 32-byte Solana address.")
        return value

    def update(self, instance, validated_data):
        # A concurrent avatar or language update must preserve the wallet.
        for field, value in validated_data.items():
            setattr(instance, field, value)
        instance.save(update_fields=list(validated_data))
        return instance

    def validate_names(self, value):
        if set(value).difference(ROLES):
            raise serializers.ValidationError("Unknown agent.")
        return value


class Question(serializers.ModelSerializer):
    attempt = serializers.SerializerMethodField()
    search_mode = serializers.ChoiceField(choices=MODES, default="auto", write_only=True)
    target = serializers.ChoiceField(choices=ROLES, default="coordinator")
    text = serializers.CharField(max_length=4000)

    def get_attempt(self, message):
        latest = next(iter(message.attempts.all()), None)
        return AttemptSummary(latest).data if latest else None

    def create(self, validated_data):
        from research.access import require_access
        require_access(validated_data["chat"].owner)
        mode = resolve_mode(validated_data["text"], validated_data.pop("search_mode"))
        report = validated_data["chat"].report
        if report:
            mode = "off"
            validated_data["target"] = "movement"
            selection = {"ids": [report.asset_id]}
        else:
            selection = resolve(validated_data["text"])
        message = super().create({**validated_data, "asset_selection": selection})
        Attempt.objects.create(question=message, search_mode=mode)
        return message

    class Meta:
        model = Message
        fields = ("id", "text", "target", "created", "attempt", "search_mode")


class Summary(serializers.ModelSerializer):
    report_id = serializers.IntegerField(read_only=True)

    class Meta:
        model = Chat
        fields = ("id", "title", "pinned", "updated", "report_id")
        read_only_fields = ("title", "updated")


@never_cache
@api_view(["GET", "PATCH"])
def profile(request):
    record, _ = Profile.objects.get_or_create(user=request.user)
    if request.method == "PATCH":
        changes = Preferences(record, data=request.data, partial=True)
        changes.is_valid(raise_exception=True)
        changes.save()
    return Response(Preferences(record).data)


@never_cache
@api_view(["POST"])
def password(request):
    fields = ("old_password", "new_password1", "new_password2")
    if not isinstance(request.data, dict) or any(
        not isinstance(request.data.get(key), str) or len(request.data[key]) > 1024
        for key in fields
    ):
        return Response({"fields": fields}, status=400)
    form = PasswordChangeForm(request.user, request.data)
    if not form.is_valid():
        return Response({"fields": list(form.errors)}, status=400)
    update_session_auth_hash(request, form.save())
    return Response(status=204)


def detail(record):
    messages = record.messages.prefetch_related("attempts")
    return {**Summary(record).data, "messages": Question(messages, many=True).data}


@never_cache
@api_view(["GET", "POST"])
def chats(request):
    if request.method == "GET":
        return Response(Summary(Chat.objects.filter(owner=request.user), many=True).data)
    question = Question(data=request.data)
    question.is_valid(raise_exception=True)
    with transaction.atomic():
        report = None
        title = question.validated_data["text"]
        if "report_id" in request.data:
            pk = serializers.IntegerField(min_value=1, max_value=2**63 - 1).run_validation(request.data["report_id"])
            report = get_object_or_404(ChartReport, pk=pk, status__in=["answered", "partial"],
                                       asset__active=True, asset__listed=True)
            title = f"{report.symbol} · #{report.pk} · {title}"
        record = Chat.objects.create(owner=request.user, report=report, title=title[:60])
        question.save(chat=record)
    return Response(detail(record), status=201)


@never_cache
@api_view(["GET", "PATCH", "DELETE"])
def chat(request, pk):
    record = get_object_or_404(Chat, pk=pk, owner=request.user)
    if request.method == "DELETE":
        record.delete()
        return Response(status=204)
    if request.method == "PATCH":
        if not isinstance(request.data, dict) or not isinstance(request.data.get("pinned"), bool):
            return Response({"pinned": "Expected a boolean."}, status=400)
        record.pinned = request.data["pinned"]
        record.save(update_fields=["pinned"])
        return Response(Summary(record).data)
    return Response(detail(record))


@never_cache
@api_view(["POST"])
@transaction.atomic
def append_message(request, pk):
    record = get_object_or_404(Chat, pk=pk, owner=request.user)
    if "report_id" in request.data:
        return Response({"detail": "immutable_report"}, status=400)
    question = Question(data=request.data)
    question.is_valid(raise_exception=True)
    question.save(chat=record)
    record.save(update_fields=["updated"])
    return Response({"chat": Summary(record).data, "message": question.data}, status=201)
