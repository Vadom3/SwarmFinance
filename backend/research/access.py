"""Restrict provider-backed work on the hosted demo to one existing account."""
from django.conf import settings
from rest_framework.exceptions import PermissionDenied


def allowed(user):
    owner = getattr(settings, "RESEARCH_OWNER_ID", None)
    return owner is None or bool(owner and user and user.is_active and user.pk == owner)


def require_access(user):
    if not allowed(user):
        raise PermissionDenied("Provider access is restricted on this demo.")
