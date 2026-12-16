"""Offline release rehearsal. Run in a fresh process with the project virtualenv."""
import os
from pathlib import Path
import re
import secrets
import shutil
import sqlite3
import subprocess
import sys
import tempfile
from zipfile import ZipFile


def verify(release, state):
    os.environ["SWARM_STATE"] = str(state)
    for name in list(os.environ):
        if name.startswith(("DJANGO_", "COINGECKO_", "OPENAI_")) or name == "X_BEARER_TOKEN":
            del os.environ[name]
    state.mkdir()
    host = "demo.example.org"
    (state / ".env").write_text(
        f"DJANGO_ALLOWED_HOSTS={host}\nDJANGO_SECRET_KEY={secrets.token_hex(48)}\n"
        "RESEARCH_ACCESS=members\nRESEARCH_DAILY_CENTS=0\n", encoding="utf-8")
    sys.path.insert(0, str(release))
    from deploy.host import application
    from django.conf import settings
    from django.db import connections
    from django.test import Client
    from django.contrib.auth import get_user_model

    def manage(*args):
        subprocess.run([sys.executable, release / "deploy/host.py", *args], cwd=release, check=True)

    assert application and not settings.DEBUG
    assert Path(settings.DATABASES["default"]["NAME"]) == state / "db.sqlite3"
    manage("check", "--deploy")
    from django.core.checks import run_checks
    assert not [issue for issue in run_checks(include_deployment_checks=True)
                if issue.id not in {"security.W005", "security.W021"}]
    manage("migrate", "--noinput", "--verbosity", "0")
    manage("collectstatic", "--noinput", "--verbosity", "0")
    assert (settings.STATIC_ROOT / "admin/css/base.css").is_file()
    client = Client(HTTP_HOST=host, enforce_csrf_checks=True)
    assert client.get("/").url == f"https://{host}/"
    home = client.get("/", secure=True)
    assert home.status_code == 200 and home.headers["Strict-Transport-Security"]
    html = b"".join(home.streaming_content).decode()
    home.close()
    paths = re.findall(r'"/(assets/[^"]+)"', html)
    assert paths and all((settings.FRONTEND_DIST / path).is_file() for path in paths)
    assert client.get("/.env", secure=True).status_code == 404
    assert client.get("/api/chats/", secure=True).status_code == 403
    response = client.get("/api/auth/session/", secure=True)
    assert response.cookies["csrftoken"]["secure"]
    data = {"username": "release_check", "password": secrets.token_hex(20)}
    created = client.post("/api/auth/register/", data, secure=True, content_type="application/json",
                          HTTP_ORIGIN=f"https://{host}", HTTP_X_CSRFTOKEN=response.json()["csrfToken"])
    assert created.status_code == 201 and created.cookies["sessionid"]["secure"]
    assert client.get("/api/monitoring/", secure=True).json()["ai_limit"] == 0
    assert not get_user_model().objects.get().is_staff
    assert Client(HTTP_HOST=host).get("/api/chats/", secure=True).status_code == 403
    question = client.post("/api/chats/", {"text": "hello"}, secure=True,
                           content_type="application/json", HTTP_ORIGIN=f"https://{host}",
                           HTTP_X_CSRFTOKEN=client.cookies["csrftoken"].value)
    assert question.status_code == 201
    manage("research_worker", "--once")
    from research.models import Attempt, ResearchSpend
    assert Attempt.objects.get().error_code == "budget" and not ResearchSpend.objects.exists()
    manage("monitor_prices", "--once")
    manage("backup")
    connections.close_all()
    restored = state / "restored.sqlite3"
    shutil.copyfile(next(state.glob("backup-*.sqlite3")), restored)
    db = sqlite3.connect(restored)
    try:
        assert db.execute("PRAGMA integrity_check").fetchone() == ("ok",)
        assert db.execute("SELECT username FROM auth_user").fetchall() == [("release_check",)]
    finally:
        db.close()
    print("Release rehearsal passed. No external API requests.")


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("Run verification without Python optimization")
    with tempfile.TemporaryDirectory() as folder:
        root = Path(folder).resolve()
        with ZipFile(Path(__file__).resolve().parents[1] / "dist/swarmfinance.zip") as archive:
            assert not any(".env" in p or ".sqlite" in p or p.endswith(".log") for p in archive.namelist())
            archive.extractall(root / "release")
        verify(root / "release", root / "state")
