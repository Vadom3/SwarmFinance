from django.conf import settings
from django.db import models


class Profile(models.Model):
    user = models.OneToOneField(settings.AUTH_USER_MODEL, on_delete=models.CASCADE)
    language = models.CharField(max_length=2, default="en", choices=[("en", "English"), ("uk", "Українська"), ("pl", "Polski")])
    avatar = models.PositiveSmallIntegerField(default=0)
    names = models.JSONField(default=dict)
    wallet_address = models.CharField(max_length=44, blank=True, default="")


class Chat(models.Model):
    report = models.ForeignKey("research.ChartReport", null=True, on_delete=models.PROTECT, related_name="+")
    owner = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE)
    title = models.CharField(max_length=60)
    pinned = models.BooleanField(default=False)
    updated = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-updated", "-id"]
        indexes = [models.Index(fields=["owner", "-updated"])]


class Message(models.Model):
    asset_selection = models.JSONField(null=True)
    chat = models.ForeignKey(Chat, related_name="messages", on_delete=models.CASCADE)
    text = models.TextField()
    target = models.CharField(max_length=16, default="coordinator")
    created = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["id"]
