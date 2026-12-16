"""Eligibility for server-funded research across the API and worker."""
from django.conf import settings
from rest_framework.exceptions import PermissionDenied


def owner_restriction():
    """None allows all active accounts. A missing production owner defaults to zero."""
    if getattr(settings, "RESEARCH_ACCESS", None) == "members":
        return None
    return getattr(settings, "RESEARCH_OWNER_ID", None)


def allowed(user):
    if not user or not user.is_authenticated or not user.is_active or not user.pk:
        return False
    owner = owner_restriction()
    return owner is None or user.pk == owner


def require_access(user):
    if not allowed(user):
        raise PermissionDenied("Provider access is restricted on this demo.")
