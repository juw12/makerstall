"""Builds the files of a release into dist/: python scripts/make_release.py

    Makerstall-Windows-Setup.cmd   the script in desktop/, with Windows line ends
    Makerstall-macOS.zip           desktop/mac/Makerstall.app, with the launcher marked as a program
    SHA256SUMS.txt                 one line per file

Standard library only. Both are small launchers that open the live site in its own window, so a new build of
the site reaches them without a new download.
"""
import hashlib
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DIST = ROOT / "dist"
APP = ROOT / "desktop" / "mac" / "Makerstall.app"
FIXED_TIME = (2026, 12, 4, 0, 0, 0)  # the same input gives the same zip


def windows():
    source = (ROOT / "desktop" / "Makerstall-Windows-Setup.cmd").read_bytes()
    target = DIST / "Makerstall-Windows-Setup.cmd"
    target.write_bytes(source.replace(b"\r\n", b"\n").replace(b"\n", b"\r\n"))
    return target


def mac():
    target = DIST / "Makerstall-macOS.zip"
    with zipfile.ZipFile(target, "w", zipfile.ZIP_DEFLATED) as archive:
        for path in sorted(APP.rglob("*")):
            if path.is_dir():
                continue
            name = "Makerstall.app/" + path.relative_to(APP).as_posix()
            entry = zipfile.ZipInfo(name, FIXED_TIME)
            entry.create_system = 3  # Unix, so the permission bits below are kept by macOS
            entry.compress_type = zipfile.ZIP_DEFLATED
            program = path.parent.name == "MacOS"
            entry.external_attr = (0o100755 if program else 0o100644) << 16
            data = path.read_bytes()
            archive.writestr(entry, data.replace(b"\r\n", b"\n") if program or path.suffix == ".plist" else data)
    return target


def main():
    DIST.mkdir(exist_ok=True)
    files = [windows(), mac()]
    sums = "".join("%s  %s\n" % (hashlib.sha256(path.read_bytes()).hexdigest(), path.name) for path in files)
    (DIST / "SHA256SUMS.txt").write_text(sums, encoding="utf-8", newline="\n")
    for path in files:
        print(path.name, path.stat().st_size)
    print(sums, end="")


if __name__ == "__main__":
    main()
