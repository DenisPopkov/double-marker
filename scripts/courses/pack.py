"""Stream local course files into one portable ZIP, verify every entry, then publish the file locally."""
import argparse
import hashlib
import json
from pathlib import Path
import re
import shutil
import zipfile


def checksum(path):
    result = hashlib.sha256()
    with path.open("rb") as source:
        for part in iter(lambda: source.read(1024 * 1024), b""):
            result.update(part)
    return result.hexdigest()


def validate(name, file):
    if not re.fullmatch(r"[a-zA-Z0-9._/-]+", name) or name.startswith("/") or ".." in name:
        raise ValueError(name)
    if file.is_symlink() or not file.is_file() or not file.resolve().is_relative_to(Path.cwd()):
        raise ValueError(file)
    if not str(file).startswith(("private/", "public/", "node_modules/", ".work/courses/", "server/press/instruments/", "docs/academy/")):
        raise ValueError(file)
    if Path(name).suffix.lower() not in {".css", ".js", ".txt", ".md", ".woff2", ".svg", ".pdf", ".wav", ".mp4", ".mp3", ".zip", ".avif", ".jpg", ".webp", ".html"}:
        raise ValueError(name)


def folder(base, files):
    base.mkdir(parents=True, exist_ok=True)
    for name, f in files.items():
        target = base / name
        target.parent.mkdir(parents=True, exist_ok=True)
        # WebKit restricts SVGs reached through file:// symlinks. Match the real ZIP for these small files.
        inline = f.suffix.lower() == ".svg"
        if target.is_symlink():
            if not inline and target.resolve() == f.resolve():
                continue
            target.unlink()
        if target.exists():
            if inline and target.is_file() and target.read_bytes() == f.read_bytes():
                continue
            raise FileExistsError(target)
        if inline:
            shutil.copyfile(f, target)
        else:
            target.symlink_to(f.resolve())


def pack(target, files):
    with zipfile.ZipFile(target, "w", allowZip64=False) as out:
        for name, source in sorted(files.items()):
            info = zipfile.ZipInfo(name, (2026, 12, 29, 0, 0, 0))
            info.create_system = 3
            info.external_attr = 0o100644 << 16
            info.compress_type = (zipfile.ZIP_DEFLATED if source.suffix.lower() in
                                  {".pdf", ".wav", ".js", ".html", ".css", ".txt", ".md", ".svg"} else zipfile.ZIP_STORED)
            info.file_size = source.stat().st_size
            with out.open(info, "w") as dest, source.open("rb") as f:
                shutil.copyfileobj(f, dest, 1024 * 1024)
    with zipfile.ZipFile(target) as archive:
        if sorted(archive.namelist()) != sorted(files):
            raise ValueError("Состав архива не совпал")
        for item in archive.infolist():
            with files[item.filename].open("rb") as f, archive.open(item) as read:
                for block in iter(lambda: read.read(1024 * 1024), b""):
                    if block != f.read(len(block)):
                        raise ValueError(item.filename)
                if f.read(1):
                    raise ValueError(item.filename)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("manifest", type=Path)
    parser.add_argument("--preview", action="store_true")
    args = parser.parse_args()
    data = json.loads(args.manifest.read_text(encoding="utf-8"))
    slug = data["summary"]["id"]
    if not re.fullmatch(r"[a-z]+-set", slug):
        raise ValueError(slug)
    files = {k: Path(v) for k, v in data["files"].items()}
    for name, f in files.items():
        validate(name, f)
    if args.preview:
        folder(Path(".work/courses/preview") / slug, files)
        return
    parent = Path("private/courses")
    parent.mkdir(exist_ok=True, parents=True)
    target = parent / f"DoubleMarker-Course-{slug}.zip"
    partial = target.with_suffix(".part")
    try:
        pack(partial, files)
        if partial.stat().st_size >= 2_000_000_000:
            raise ValueError("Архив превышает 2 ГБ")
        summary = {**data["summary"], "file": target.name, "size": partial.stat().st_size,
                   "unpacked": sum(f.stat().st_size for f in files.values()), "files": len(files),
                   "sha256": checksum(partial)}
        partial.replace(target)
        (parent / (slug + ".json")).write_text(json.dumps(summary, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        print(f"{target.name} · {summary['size']} байт · все файлы сверены", flush=True)
    finally:
        partial.unlink(missing_ok=True)


if __name__ == "__main__":
    main()
