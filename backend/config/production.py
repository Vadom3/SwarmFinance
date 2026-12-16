"""Shared settings for the hosted WSGI app and background processes."""
import os
from pathlib import Path

from django.core.exceptions import ImproperlyConfigured
from dotenv import load_dotenv

state = Path(os.environ.get("SWARM_STATE", Path.home() / ".swarmfinance")).resolve()
load_dotenv(state / ".env", interpolate=False)
if os.getenv("DJANGO_DEBUG") == "1":
    raise ImproperlyConfigured("Disable DJANGO_DEBUG for deployment.")
host = os.getenv("DJANGO_ALLOWED_HOSTS", "")
if not host or "*" in host or any(not item.strip() for item in host.split(",")):
    raise ImproperlyConfigured("Configure exact DJANGO_ALLOWED_HOSTS.")
if len(os.getenv("DJANGO_SECRET_KEY", "")) < 50:
    raise ImproperlyConfigured("Generate a persistent DJANGO_SECRET_KEY of at least 50 characters.")
os.environ["SQLITE_FILENAME"] = str(state / "db.sqlite3")

from .settings import *  # noqa: E402,F403

ALLOWED_HOSTS = [item.strip() for item in host.split(",")]
DATABASES["default"]["OPTIONS"] = {"timeout": 15}
RESEARCH_OWNER_ID = int(os.getenv("RESEARCH_OWNER_ID") or "0")
RESEARCH_ACCESS = os.getenv("RESEARCH_ACCESS", "owner")
if RESEARCH_ACCESS not in {"owner", "members"}:
    raise ImproperlyConfigured("RESEARCH_ACCESS must be owner or members.")
