"""Stage a private PythonAnywhere demo from an uploaded release in a dedicated directory."""
import hashlib
import os
from pathlib import Path
import secrets
import shutil
import subprocess
import sys
import tempfile
from zipfile import ZipFile

BASE = Path(__file__).resolve().parent
ARCHIVE = BASE / "swarmfinance.zip"
STATE = Path.home() / ".swarmfinance"


def run(*args, **kwargs):
    subprocess.run(args, cwd=BASE, check=True, **kwargs)


def stage(digest, domain):
    if hashlib.sha256(ARCHIVE.read_bytes()).hexdigest() != digest.lower():
        raise SystemExit("Release checksum mismatch")
    if not domain or not all(c.isalnum() or c in ".-" for c in domain):
        raise SystemExit("Invalid hostname")
    os.umask(0o077)
    os.environ.update(PYTHONDONTWRITEBYTECODE="1", SWARM_STATE=str(STATE))
    release = BASE / ("release-" + digest[:10].lower())
    if not release.exists():
        release.mkdir()
        with ZipFile(ARCHIVE) as package:
            package.extractall(release)
        (release / ".extracted").touch()
    if not (release / ".extracted").is_file():
        raise SystemExit("Incomplete or unexpected existing release")
    py = shutil.which("python3.10")
    if not py:
        raise SystemExit("Python 3.10 unavailable")
    env = release / ".venv"
    exe = env / "bin/python"
    if not exe.exists():
        run(py, "-m", "venv", "--without-pip", env)
    if not (release / ".installed").exists():
        target = env / "lib/python3.10/site-packages"
        if target.is_symlink() or target.resolve() != target or release.parent != BASE:
            raise SystemExit("Unexpected package directory")
        with tempfile.TemporaryDirectory(dir="/tmp") as temp:
            run(py, "-m", "pip", "download", "--no-cache-dir", "--only-binary=:all:",
                "--dest", temp, "-r", release / "backend/requirements.txt")
            wheels = list(Path(temp).glob("*.whl"))
            if not wheels or any(not w.name.endswith("-none-any.whl") for w in wheels):
                raise SystemExit("Expected pure Python wheels")
            # Only replace packages inside this release's unfinished private environment.
            if target.is_dir():
                shutil.rmtree(target)
            target.mkdir()
            for wheel in wheels:
                with ZipFile(wheel) as package:
                    for name in package.namelist():
                        parts = name.split("/")
                        if "locale" in parts and parts[parts.index("locale") + 1] not in {
                            "en", "en_US", "uk", "pl", "__init__.py"
                        }:
                            continue
                        if not name.endswith(".po"):
                            package.extract(name, target)
            run(exe, "-c", "import django,rest_framework,dotenv,asgiref,sqlparse; print(django.get_version())")
        (release / ".installed").touch()
    STATE.mkdir(mode=0o700, exist_ok=True)
    config = STATE / ".env"
    if not config.exists():
        with config.open("x") as f:
            f.write("DJANGO_SECRET_KEY=" + secrets.token_hex(48) + "\nDJANGO_ALLOWED_HOSTS=" + domain +
                    "\nCOINGECKO_PLAN=pro\nCOINGECKO_API_KEY=\nOPENAI_API_KEY=\nOPENAI_MODEL=gpt-4o-mini\n")
    entry = release / "deploy/host.py"
    run(exe, entry, "check", "--deploy")
    if (STATE / "db.sqlite3").exists():
        run(exe, entry, "backup")
    run(exe, entry, "migrate", "--noinput", "--verbosity", "0")
    run(exe, entry, "collectstatic", "--noinput", "--verbosity", "0")
    run(exe, entry, "shell", "-c",
        "from django.test import Client; from django.conf import settings; "
        "c=Client(HTTP_HOST=settings.ALLOWED_HOSTS[0]); "
        "assert c.get('/', secure=True).status_code==200; "
        "assert c.get('/api/auth/session/', secure=True).status_code==200")
    print("Staged", release, "Web app and tasks unchanged.")


if __name__ == "__main__":
    stage(*sys.argv[1:])
