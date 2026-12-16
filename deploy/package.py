"""Bundle the runtime and Vite assets without databases, credentials or development files."""
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED

root = Path(__file__).resolve().parents[1]
dist = root / "frontend/dist"
if not (dist / "index.html").is_file() or not list((dist / "assets").glob("*.js")):
    raise SystemExit("Build frontend first")
files = [root / "backend/manage.py", root / "backend/requirements.txt", root / "deploy/host.py",
         root / "deploy/check_worker.py", root / "docs/deployment.md", root / "docs/release-checks.md",
         dist / "index.html", dist / "demo.html", dist / "assets/swarmfinance-demo.mp4",
         dist / "assets/swarmfinance-en.vtt"]
for app in ("accounts", "config", "research", "workspace"):
    for path in (root / "backend" / app).rglob("*"):
        if path.suffix in {".py", ".html"} and not path.name.startswith("test"):
            files.append(path)
files.extend(p for p in (dist / "assets").iterdir() if p.suffix in {".js", ".css", ".png", ".svg", ".woff2"})
target = root / "dist/swarmfinance.zip"
target.parent.mkdir(exist_ok=True)
with ZipFile(target, "w", compression=ZIP_DEFLATED) as archive:
    for path in sorted(files):
        if not path.is_file() or path.is_symlink() or not path.resolve().is_relative_to(root):
            raise SystemExit(f"Unexpected release file {path}")
        archive.write(path, path.relative_to(root))
print(target)
