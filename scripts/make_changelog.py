"""Writes CHANGELOG.md from versions.json (the one list of versions). `--check` fails when the file is behind."""
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


def build():
    lines = ["# Changelog", "", "Made from `versions.json` by `scripts/make_changelog.py`. Do not edit by hand.", ""]
    for release in json.loads((ROOT / "versions.json").read_text(encoding="utf-8"))["releases"]:
        lines += [f"## Build {release['build']} ({release['date']}): {release['title']}", ""]
        lines += [f"- {change}" for change in release["changes"]] + [""]
    return "\n".join(lines)


if __name__ == "__main__":
    target = ROOT / "CHANGELOG.md"
    if "--check" in sys.argv:
        current = target.read_text(encoding="utf-8") if target.exists() else ""
        sys.exit(0 if current == build() else "CHANGELOG.md is behind versions.json: run python scripts/make_changelog.py")
    with open(target, "w", encoding="utf-8", newline="\n") as handle:
        handle.write(build())
