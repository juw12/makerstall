"""Prints the note a new maker gets on their "List my stall" issue: python scripts/welcome.py <github-name>

The "Share pages" workflow posts it. The name is checked against GitHub's own rule for names before it is used.
"""
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SITE = "https://juw12.github.io/makerstall/"
NAME = re.compile(r"^[a-z\d](?:[a-z\d]|-(?=[a-z\d])){0,38}$", re.I)


def note(login):
    stall = "%s?u=%s" % (SITE, login)
    lines = ["Welcome, @%s. Your stall is in the directory on the start page (it can take up to an hour to show):" % login, stall, ""]
    if (ROOT / "s" / login.lower() / "index.html").exists():
        lines += ["A link to post. In a chat or on a social site it shows your stall's picture, then opens the stall. "
                  "It works a few minutes from now:", "%ss/%s/" % (SITE, login.lower()), ""]
    lines += [
        "A badge for your README:",
        "```md",
        "[![My stall on Makerstall](%sbadge.svg)](%s)" % (SITE, stall),
        "```",
        "",
        "Prices, pay links and listings come from a `makerstall.json` file in your profile repository: "
        "https://github.com/juw12/makerstall#your-own-prices-and-listings",
        "",
        "Close this issue to leave the directory. This note was posted by a workflow.",
    ]
    return "\n".join(lines) + "\n"


if __name__ == "__main__":
    if len(sys.argv) != 2 or not NAME.match(sys.argv[1]):
        raise SystemExit(__doc__)
    sys.stdout.write(note(sys.argv[1]))
