"""Makes the page a listed maker posts: s/<name>/index.html and s/<name>/card.png, and the list s/index.json.

    python scripts/make_share.py juw12 [more names]     # needs playwright (chromium) and pillow; HTTPS_PROXY is honoured

A chat or a social site that shows link previews reads the page's title, text and picture, then the page sends the
visitor on to the stall (?u=<name>). The picture is the stall's own card, drawn by the app in a real browser from
GitHub's live data and cut to 1200 x 630, the size link previews use. Nothing is typed in by hand.
"""
from __future__ import annotations

import base64
import functools
import html
import http.server
import io
import json
import os
import re
import sys
import threading
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SITE = "https://juw12.github.io/makerstall/"
NAME = re.compile(r"^[a-z\d](?:[a-z\d]|-(?=[a-z\d])){0,38}$", re.I)
WIDTH, HEIGHT, TOP, FOOT = 1200, 630, 552, 78  # the card's top (awning, name, four tags, star line) and its foot (rule, name, link)

PAGE = """<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{title}</title>
<meta name="description" content="{text}">
<meta http-equiv="Content-Security-Policy" content="default-src 'self'; base-uri 'none'; form-action 'none'">
<meta http-equiv="refresh" content="0; url=../../?u={name}">
<link rel="canonical" href="{site}?u={name}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Makerstall">
<meta property="og:title" content="{title}">
<meta property="og:description" content="{text}">
<meta property="og:url" content="{site}s/{folder}/">
<meta property="og:image" content="{site}s/{folder}/card.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="{alt}">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="../../icons/icon-192.png">
<link rel="stylesheet" href="../../styles.css?v={build}">
</head>
<body>
<main>
<section id="message"><h1>{title}</h1><p>{text}</p><a href="../../?u={name}">Open the stall</a></section>
</main>
</body>
</html>
"""

READ = """async (name) => {
  const core = await import("./core.js");
  const kept = JSON.parse(localStorage.getItem("makerstall:" + name.toLowerCase()));
  const stall = core.buildStall(kept.data.user, kept.data.repos, kept.data.market, kept.data.funding);
  return { maker: stall.maker, totals: stall.totals, picture: document.getElementById("card").toDataURL("image/png") };
}"""


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def words(maker, totals):
    count = lambda number, word: "%d %s%s" % (number, word, "" if number == 1 else "s")
    parts = [count(totals["projects"], "project")]
    if totals["free"]:
        parts.append("%d free to use" % totals["free"])
    if totals["paid"]:
        parts.append("%d with a price" % totals["paid"])
    if totals["live"]:
        parts.append("%d with a live page" % totals["live"])
    text = ", ".join(parts) + "."
    if totals["sites"]:
        text += " Listed on " + ", ".join(site["site"] for site in totals["sites"][:3]) + "."
    return "%s's stall on Makerstall" % maker["name"], text


def make(page, base, name):
    from PIL import Image

    page.goto("%s?u=%s" % (base, name))
    page.wait_for_selector("#stall:not([hidden])", timeout=60000)
    page.wait_for_function("document.getElementById('card').width === 1200", timeout=20000)
    found = page.evaluate(READ, name)
    card = Image.open(io.BytesIO(base64.b64decode(found["picture"].split(",", 1)[1]))).convert("RGB")
    if card.width != WIDTH or card.height < TOP + FOOT:
        raise SystemExit("%s: the card is %dx%d, expected %d wide and at least %d high" % (name, card.width, card.height, WIDTH, TOP + FOOT))
    picture = Image.new("RGB", (WIDTH, HEIGHT), card.getpixel((4, card.height - 4)))
    picture.paste(card.crop((0, 0, WIDTH, TOP)), (0, 0))
    picture.paste(card.crop((0, card.height - 102, WIDTH, card.height - 102 + FOOT)), (0, TOP))
    login = found["maker"]["login"]
    folder = ROOT / "s" / login.lower()
    folder.mkdir(parents=True, exist_ok=True)
    picture.save(folder / "card.png", optimize=True)
    title, text = words(found["maker"], found["totals"])
    build = re.search(r"export const BUILD = (\d+);", (ROOT / "core.js").read_text(encoding="utf-8")).group(1)
    safe = lambda value: html.escape(str(value), quote=True)
    with open(folder / "index.html", "w", encoding="utf-8", newline="\n") as handle:
        handle.write(PAGE.format(title=safe(title), text=safe(text), name=safe(login), folder=safe(login.lower()), site=SITE, build=build,
                                 alt=safe("The numbers of %s's stall: %s" % (found["maker"]["name"], text))))
    return login.lower(), title, text


def main(names):
    from playwright.sync_api import sync_playwright

    if not names or any(not NAME.match(name) for name in names):
        raise SystemExit(__doc__)
    server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=str(ROOT)))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    base = "http://127.0.0.1:%d/" % server.server_address[1]
    proxy = os.environ.get("HTTPS_PROXY") or os.environ.get("https_proxy")
    listed = set()
    index = ROOT / "s" / "index.json"
    if index.exists():
        listed.update(json.loads(index.read_text(encoding="utf-8")))
    with sync_playwright() as tools:
        browser = tools.chromium.launch(proxy={"server": proxy, "bypass": "127.0.0.1"} if proxy else None)
        page = browser.new_page(viewport={"width": 1280, "height": 900})
        for name in names:
            folder, title, text = make(page, base, name)
            listed.add(folder)
            print("%s: %s %s" % (folder, title, text))
        browser.close()
    server.shutdown()
    with open(index, "w", encoding="utf-8", newline="\n") as handle:
        handle.write(json.dumps(sorted(listed)) + "\n")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
