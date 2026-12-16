from decimal import Decimal

from django.conf import settings
from django.core.validators import MinValueValidator
from django.db import models
from django.utils import timezone

from .access import owner_restriction


class ResearchSpend(models.Model):
    """One reservation per funded run, retained across user and chat deletion."""
    owner = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, on_delete=models.SET_NULL)
    started = models.DateTimeField(default=timezone.now, db_index=True)
    amount_nano_usd = models.PositiveBigIntegerField()


class UsageEvent(models.Model):
    """Append-only measurements. No message content, request headers or URLs."""
    owner = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, on_delete=models.SET_NULL)
    area = models.CharField(max_length=12, choices=[("chat", "Chat"), ("charts", "Charts"),
                                                   ("monitoring", "Monitoring")])
    job = models.PositiveBigIntegerField(null=True)
    created = models.DateTimeField(default=timezone.now, db_index=True)
    kind = models.CharField(max_length=16, choices=[
        ("openai", "OpenAI"), ("gecko", "CoinGecko"), ("x", "X"), ("cache", "Cache hit"),
        ("completed", "Completed research"),
    ])
    model = models.CharField(max_length=100, blank=True)
    input_tokens = models.PositiveIntegerField(default=0)
    cached_tokens = models.PositiveIntegerField(default=0)
    output_tokens = models.PositiveIntegerField(default=0)
    searches = models.PositiveIntegerField(default=0)
    failed = models.BooleanField(default=False)
    cost_nano_usd = models.PositiveBigIntegerField(null=True)

    class Meta:
        indexes = [models.Index(fields=["owner", "created"])]


class MonitoringPolicy(models.Model):
    daily_event_limit = models.PositiveIntegerField(default=0, help_text=(
        "Maximum automatic event investigations started per UTC day. Zero disables them. Includes failures."))
    enabled = models.BooleanField(default=False, help_text="Allow scheduled chart reports to use AI.")
    detection_enabled = models.BooleanField(default=False, help_text="Poll CoinGecko without AI every minute.")
    threshold_pct = models.DecimalField(max_digits=6, decimal_places=2, default=3,
                                        validators=[MinValueValidator(Decimal("0.01"))],
                                        help_text="Absolute 15-minute change in percent.")
    next_poll = models.DateTimeField(null=True, editable=False)

    class Meta:
        constraints = [models.CheckConstraint(condition=models.Q(pk=1), name="single_monitoring_policy")]

    def __str__(self):
        return "Automatic chart research"


class PriceSubscription(models.Model):
    """One opt-in per account, independent of the platform's automation policy."""
    user = models.OneToOneField(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, primary_key=True)

    @classmethod
    def has_viewers(cls):
        viewers = cls.objects.filter(user__is_active=True)
        owner = owner_restriction()
        if owner is not None:
            return bool(owner) and viewers.filter(user_id=owner).exists()
        return viewers.exists()


class SolanaAsset(models.Model):
    coin_id = models.CharField(max_length=180, primary_key=True)
    symbol = models.CharField(max_length=100, db_index=True)
    name = models.CharField(max_length=255)
    mint = models.CharField(max_length=44, blank=True, db_index=True)
    active = models.BooleanField(default=True)
    listed = models.BooleanField(default=False)
    position = models.PositiveIntegerField(default=100)

    class Meta:
        ordering = ["position", "symbol", "coin_id"]

    def __str__(self):
        return f"{self.name} ({self.symbol})"


class DetectionState(models.Model):
    asset = models.OneToOneField(SolanaAsset, primary_key=True, on_delete=models.CASCADE)
    samples = models.JSONField(default=list)
    direction = models.CharField(max_length=4, blank=True)
    last_trigger = models.PositiveBigIntegerField(null=True)
    last_direction = models.CharField(max_length=4, blank=True)


class MovementEvent(models.Model):
    asset = models.ForeignKey(SolanaAsset, on_delete=models.PROTECT)
    direction = models.CharField(max_length=4, choices=[("rise", "Rise"), ("fall", "Fall")])
    start = models.DateTimeField()
    end = models.DateTimeField(db_index=True)
    open_usd = models.FloatField()
    close_usd = models.FloatField()
    change_pct = models.FloatField()
    threshold_pct = models.FloatField()
    samples = models.JSONField()
    created = models.DateTimeField(auto_now_add=True)

    class Meta:
        constraints = [models.UniqueConstraint(fields=["asset", "end"], name="one_movement_per_sample")]


class ChartReport(models.Model):
    """Shared market evidence. Only the worker sees the requesting account ID."""
    requested_by = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, on_delete=models.SET_NULL)
    automatic = models.BooleanField(default=False)
    event = models.OneToOneField(MovementEvent, null=True, on_delete=models.PROTECT)
    findings = models.JSONField(default=list)
    asset = models.ForeignKey(SolanaAsset, on_delete=models.PROTECT)
    symbol = models.CharField(max_length=100)
    minutes = models.PositiveIntegerField()
    language = models.CharField(max_length=2)
    observed_ms = models.BigIntegerField()
    evidence = models.JSONField()
    status = models.CharField(max_length=12, default="queued", db_index=True)
    answer = models.TextField(blank=True)
    created = models.DateTimeField(auto_now_add=True)
    started = models.DateTimeField(null=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=["asset", "minutes", "language", "observed_ms"],
                                    condition=models.Q(event__isnull=True),
                                    name="one_chart_observation"),
            models.UniqueConstraint(fields=["status"], condition=models.Q(status="running"),
                                    name="one_running_chart"),
        ]


class Attempt(models.Model):
    class State(models.TextChoices):
        QUEUED = "queued"
        RUNNING = "running"
        PREPARED = "prepared"
        WAITING_INPUT = "waiting_input"
        STOPPED = "stopped"
        ANSWERED = "answered"
        FAILED = "failed"

    question = models.ForeignKey("workspace.Message", related_name="attempts", on_delete=models.CASCADE)
    number = models.PositiveIntegerField(default=1)
    search_mode = models.CharField(max_length=8, default="off")
    status = models.CharField(max_length=16, choices=State, default=State.QUEUED)
    result = models.JSONField(null=True)
    error_code = models.CharField(max_length=32, blank=True)
    created = models.DateTimeField(auto_now_add=True)
    started = models.DateTimeField(null=True)
    finished = models.DateTimeField(null=True)

    class Meta:
        ordering = ["-number"]
        indexes = [models.Index(fields=["status", "id"])]
        constraints = [
            models.UniqueConstraint(fields=["question", "number"], name="unique_question_attempt"),
            models.UniqueConstraint(fields=["question"], condition=models.Q(status__in=["queued", "running", "waiting_input"]),
                                    name="one_active_attempt"),
        ]
