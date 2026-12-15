"""PythonAnywhere entry points. Run from a release extracted into its own folder."""
import os
from pathlib import Path
import signal
import sqlite3
import subprocess
import sys
import time
from datetime import datetime, timezone

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "backend"))
os.environ["DJANGO_SETTINGS_MODULE"] = "config.production"


def backup():
    from django.conf import settings

    source = Path(settings.DATABASES["default"]["NAME"])
    if not source.is_file():
        raise SystemExit("No database to back up")
    dest = source.with_name(datetime.now(timezone.utc).strftime("backup-%Y%m%dT%H%M%S%fZ.sqlite3"))
    dest.touch(mode=0o600, exist_ok=False)
    with sqlite3.connect(source) as db, sqlite3.connect(dest) as snapshot:
        db.backup(snapshot)
        if snapshot.execute("PRAGMA integrity_check").fetchall() != [("ok",)]:
            raise SystemExit("Backup failed verification")
    print("Verified", dest)


def services():
    """Run both loops in one task. Exit on either failure so the host restarts both."""
    children = []

    def stop(*_):
        raise SystemExit(0)

    signal.signal(signal.SIGTERM, stop)
    try:
        for command in ("research_worker", "monitor_prices"):
            children.append(subprocess.Popen([sys.executable, "-u", __file__, command]))
        while all(child.poll() is None for child in children):
            time.sleep(2)
        raise SystemExit("A service exited. Restarting the task is required.")
    finally:
        for child in children:
            if child.poll() is None:
                child.terminate()
        for child in children:
            try:
                child.wait(timeout=10)
            except subprocess.TimeoutExpired:
                child.kill()
                child.wait()


if __name__ == "__main__":
    if sys.argv[1:] == ["services"]:
        services()
    elif sys.argv[1:] == ["backup"]:
        backup()
    else:
        from django.core.management import execute_from_command_line
        execute_from_command_line(sys.argv)
else:
    from config.wsgi import application
