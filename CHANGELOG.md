# Changelog

Made from `versions.json` by `scripts/make_changelog.py`. Do not edit by hand.

## Build 7 (2026-12-06): A side menu, and a screen for each thing

- A side menu that stays on wide screens: Start, Makers, Wanted, For makers. The screen that is open is marked, and Makers and Wanted show how many entries they hold
- On a phone the same menu opens from a Menu button at the top and closes with Close, Escape or a press beside it
- Makers, Wanted and For makers are screens of their own with an address each (?v=makers, ?v=wanted, ?v=guide), so Back and a shared link work. The start screen keeps the lookup and links to the three
- For makers is five steps, with a box that opens your own stall
- My stall: one button on a stall keeps it in the menu. Opened lately: the last five stalls you opened. Both are kept in this browser only
- The version history button in the footer is 44 px tall, so a finger can hit it (it was 23 px)

## Build 6 (2026-12-04): Look inside a project, and the same prices in Cairn

- Look inside, on every project: opens its page in Cairn with its pictures, README, releases and latest changes, so a buyer can see what it is made of before paying or installing
- Ranking in Cairn, on every stall: the maker's projects ranked by how finished and how promising each one is. Both links open without an account
- Cairn's Projects page now shows the prices and listings of a stall. It reads the same makerstall.json, so a maker keeps one file and a price changed in it shows in both apps
- makers/index.json names the makers whose file is kept on this site, so another app can check before it asks for one

## Build 5 (2026-12-04): Your stall, on the start page

- A stall that is not in the makers' directory yet says so in one line, with a link that adds it: one press on GitHub
- An Android download: Makerstall.apk opens the site full screen

## Build 4 (2026-12-04): Pay what you want, a badge and link previews

- A price such as "$5 or free" or "Pay what you want" is understood: the project stays free to open, and "Pay the maker" goes to the maker's own pay link
- Those projects are counted both as free to use and as having a price, on the buttons and on the picture
- Copy the badge: one line for your README that shows a small Makerstall sign and links to your stall
- Copy the link gives listed makers a link that shows the stall's picture when it is posted in a chat or on a social site
- The picture now says "free to use" where it said "free"

## Build 3 (2026-12-04): Market stall look

- A new look: paper, ink and a striped awning, with two typefaces of its own in place of the system font
- Each project's price is a tag at the end of its row, so it is the first thing you read
- A stall opens with whose stall it is; the picture to post stays in view beside the list
- All, free, live and listed are buttons that say how many projects each holds
- The start page has its own search box and shows the picture of a real stall
- The picture you download now matches the page, and a search that finds nothing says so
- GitHub stars are only mentioned for a project that has some

## Build 2 (2026-12-04): Products first

- A stall now shows what the maker offers (anything with a price or a listing) before plain repos
- A listing that has no link says "no link yet", so you know it cannot be checked
- Makers on the start page get a full-width row, so their line no longer wraps into a narrow column
- Downloads for Windows (Start menu entry, own window) and Mac (an app that opens Makerstall in its own window)

## Build 1 (2026-12-04): First stall

- A stall for any GitHub name: public projects by stars, with price, live page, code and a way to ask the maker
- The stall's numbers as a picture you can download and post
- Prices and marketplace listings from a makerstall.json in the maker's own profile repo
- Support links read from the maker's GitHub funding file
- Start page with the makers' directory and a wanted board for buyers
- Works again without a connection with the last data it saw; installable on a phone
