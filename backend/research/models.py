from django.db import models


class ChartReport(models.Model):
    """Public market evidence only. No account data or chat messages."""
    symbol = models.CharField(max_length=12)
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
            models.UniqueConstraint(fields=["symbol", "minutes", "language", "observed_ms"],
                                    name="one_chart_observation"),
        ]


class Attempt(models.Model):
    class State(models.TextChoices):
        QUEUED = "queued"
        RUNNING = "running"
        PREPARED = "prepared"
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
            models.UniqueConstraint(fields=["question"], condition=models.Q(status__in=["queued", "running"]),
                                    name="one_active_attempt"),
        ]
