# Makerstall

**Every maker gets a stall.** Type a GitHub name and see everything that person has built on one page: what it
does, what it costs, where it is listed, and how to get it or ask about it.

Live: **https://juw12.github.io/makerstall/** · example stall: https://juw12.github.io/makerstall/?u=juw12

![Makerstall: a striped awning, the line "Every maker gets a stall" and the picture of a real stall](icons/social.png)

## The app

A side menu stays beside every screen: **Start** (the lookup), **Makers** (who is listed), **Wanted** (the request
board) and **For makers** (five steps). On a phone it opens from the **Menu** button. Each screen has its own
address (`?v=makers`, `?v=wanted`, `?v=guide`, a stall is `?u=<github-name>`), so Back and a shared link work.
The menu also keeps **My stall** (one button on a stall puts it there) and the five stalls you **opened lately**;
both live in your browser only.

## For buyers

- Open a stall with `?u=<github-name>`, or type the name in the box. No account, nothing to install.
- Each project shows its price, a **Get it** or **Open** button, the code, and **Ask the maker** (opens an issue
  on that project, only where the maker allows issues).
- A price such as **$5 or free** means pay what you want: **Open** works without paying, and **Pay the maker**
  goes to the maker's own pay link. Makerstall is not part of that payment.
- **Look inside** opens the project's page in [Cairn](https://juw12.github.io/cairn/): its pictures, README,
  releases and latest changes, so you can see what it is made of before you pay or install. **Ranking in Cairn**
  on a stall shows the maker's projects ranked by how finished and how promising each one is.
- Find a project by word, show only free or priced ones, order by stars or by newest work.
- Looking for a tool nobody has listed? **Post a request** on the wanted board. Makers read it.

## For makers

1. **Your stall already exists.** Open `https://juw12.github.io/makerstall/?u=your-github-name`. It lists your
   public repos by stars, with the support links from your GitHub funding file.
2. **Add prices and listings** with one file (next section).
3. **Share the card.** Every stall draws its numbers as a picture you can download and post.
4. **Put the badge in your README.** *Copy the badge* on your stall gives you this line (with your name):

   ```markdown
   [![My stall on Makerstall](https://juw12.github.io/makerstall/badge.svg)](https://juw12.github.io/makerstall/?u=your-github-name)
   ```

   ![My stall on Makerstall](badge.svg)
5. **List yourself** on the Makers screen: press *List yourself*. The directory shows the GitHub name that opened
   the request, so nobody can list somebody else. A listed maker also gets a link of the form
   `https://juw12.github.io/makerstall/s/your-github-name/`: posted in a chat or on a social site it shows the
   stall's picture, then opens the stall. A workflow makes that page a few minutes after you join and writes the
   links on your request. It looks again every day and makes the page anew when your numbers changed, so the
   date on the picture is the day those numbers were read. Close your request and the page is removed.

## Your own prices and listings

Put a file named `makerstall.json` in your profile repo (`your-name/your-name`, default branch). Everything in
it is optional. Projects are keyed by repo name.

```json
{
  "makerstall": 1,
  "maker": {
    "name": "Ada Example",
    "tagline": "Small tools for people who print things",
    "contact": "https://example.com/contact"
  },
  "support": [
    { "name": "Ko-fi", "url": "https://ko-fi.com/ada" }
  ],
  "projects": {
    "label-press": {
      "name": "Label Press",
      "tagline": "Print shelf labels from a spreadsheet",
      "price": "USD 9",
      "buy": "https://ada.gumroad.com/l/label-press",
      "url": "https://ada.github.io/label-press/",
      "listings": [
        { "site": "Product Hunt", "status": "launched", "date": "2026-11-02", "url": "https://www.producthunt.com/posts/label-press" }
      ]
    }
  }
}
```

Rules the page applies to this file, and to everything else it reads:

- Links must start with `https://`. Anything else is dropped.
- Text is cut to a fixed length and shown as plain text only.
- A listing with no `url` is marked "no link yet", so a reader knows it cannot be checked. A project with no
  `price` shows "Price not set". Nothing is filled in for you.
- `price` is your own words. `free` (or `$0`) is shown as Free. A price that contains "or free", "pay what you
  want" or "name your price" (for example `"$5 or free"`) is pay what you want: the project counts as free to
  use and as priced, **Open** stays the main button, and `buy` becomes **Pay the maker**. A one-time GitHub
  Sponsors link works well there: `https://github.com/sponsors/your-name/sponsorships?frequency=one-time&amount=5`.
  Any other text is a fixed price, and `buy` becomes **Get it**.
- Dates are `YYYY-MM-DD`.

**One file, two apps.** [Cairn](https://github.com/juw12/cairn), a second brain that ranks your repos, reads the
same `makerstall.json`: its Projects page shows each project's price and listings next to its scores, counts
them in a Market block and links to your stall. Change a price in the file and both apps show it. A price
never changes a score in Cairn.

## The look

Paper, ink and one striped awning; each price hangs on a tag. The rules (colours with measured contrast, the two
typefaces, layout, wording, and what is not allowed) are in [design.md](design.md). The typefaces are Caprasimo
and Karla, served from [`fonts/`](fonts/) under the SIL Open Font License.

## What it does not do

- **No payments.** Makerstall never handles money. "Get it", "Pay the maker" and "Support" open the maker's own
  links.
- **No accounts, no server.** The page reads GitHub's public data in your browser. The directory and the wanted
  board are GitHub issues of this repo, so posting to them needs a GitHub account.
- **No follows, comments or messages.** Those need a server and are not built.
- **GitHub allows 60 lookups an hour per network** without signing in. One stall costs 3 to 5. When the limit is
  reached the page says when to retry and shows the last copy it saw (kept for one hour, and offline).
- A stall shows what the maker offers first (a price or a listing), then the rest by stars. Private numbers
  (views, income) are not on a stall.

## The four versions

| Version | How to get it |
|---|---|
| **iPhone** | Open the site in Safari, Share, **Add to Home Screen**. It then opens full screen, and works again offline with the last data. |
| **Windows** | [Makerstall-Windows-Setup.cmd](https://github.com/juw12/makerstall/releases/latest/download/Makerstall-Windows-Setup.cmd): puts Makerstall in the Start menu and opens it in its own window. Remove it with `Makerstall-Windows-Setup.cmd /uninstall`. |
| **Mac** | [Makerstall-macOS.zip](https://github.com/juw12/makerstall/releases/latest/download/Makerstall-macOS.zip): unzip, then open `Makerstall.app`. |
| **Android** | [Makerstall.apk](https://github.com/juw12/makerstall/releases/latest/download/Makerstall.apk): open it on the phone and allow your browser to install apps. It opens the live site full screen and needs Chrome or another browser on the phone. It is not in the Play Store. Or skip the download: open the site in Chrome, menu, **Install app**. |

The Windows and Mac downloads are small launchers, not installers of a program: they open the live site in a
window of its own (Edge or Chrome in app mode), download nothing, and so always show the newest build. Windows
may ask before running a downloaded script (*More info*, *Run anyway*). The Mac app is not signed, so macOS
refuses it the first time. On macOS 15 and newer, open *System Settings > Privacy & Security* and press
**Open Anyway**; on older versions, right-click the app and choose **Open**.

A workflow opens both launchers on real machines each time they change and keeps a screenshot: the Mac one on
macOS 26 (Apple silicon, Chrome), the Windows one on Windows Server 2025 (Edge). The Windows one was also run by
hand on Windows 11.

The version history is inside the app (footer, *version history*) and in [CHANGELOG.md](CHANGELOG.md).

## Run and test

```
python -m http.server 8765      # then open http://127.0.0.1:8765/
node --test tests/core.test.js # 27 tests, including hostile text and links in a maker's file
python scripts/make_changelog.py --check
python scripts/make_release.py   # the Windows and Mac files, into dist/
python scripts/make_share.py juw12   # a listed maker's link-preview page in s/ (needs playwright and pillow)
```

Three workflows in `.github/workflows/` do the rest without anyone pressing anything: `share-pages.yml` (the
link-preview pages and the note to a new maker), `android.yml` (builds the APK for every new build, opens it on
an emulator, attaches it to the release) and `desktop.yml` (opens the Mac and Windows launchers on real machines).

No build step and no dependencies. `core.js` holds the logic (no page access, so node can test it), `app.js`
draws the page, `card.js` draws the picture, `sw.js` keeps the offline copy.

`makers/juw12.json` is written by a script on the author's PC from his launch records; it passes the same
checks as anybody's file. `makers/index.json` names the makers whose file is kept here, so another app (Cairn)
can check before it asks for one; a test keeps it equal to the folder. His prices are suggestions ("$3 or free", "$5 or free", "$9 or free"): every
project is free to use, and the pay link is a one-time GitHub Sponsors payment.

Security: [SECURITY.md](SECURITY.md). Licence: [MIT](LICENSE).
