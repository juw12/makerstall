# Makerstall design

One page of rules for how Makerstall looks and sounds. Change the page and this file together.

## What it should feel like

A stall on a street market: goods laid out in rows, a price tag on each, the trader's name on the sign.
It is an app, so the way around it is always in sight; the goods themselves are still a list, not a dashboard. A stranger who sees one screenshot with the logo cut off should still know it is Makerstall.

## Where the look comes from

| Reference | What is taken from it |
|---|---|
| Greengrocer's hand-lettered price cards | The price is the loudest thing in a row |
| Striped market awning | One stripe band, used once per surface (top of the page, top of the card) |
| Kraft swing tag with a punched hole | The shape of a price: clipped corners, a hole, hung slightly crooked |
| Bandcamp artist page | Goods in one list, the maker beside them, price next to the action |
| itch.io creator page | A dense list beats a wall of tiles when there are 78 things |

## Colour

| Name | Hex | Used for |
|---|---|---|
| Paper | `#f6efe2` | page background, card background |
| Panel | `#fffaf0` | inputs, the cream awning stripe, card tags |
| Ink | `#1f1a14` | text, rules, primary buttons |
| Muted ink | `#62574a` | notes, listings, counts |
| Soft line | `#d9cdb8` | rules between rows |
| Awning red | `#b92c1a` | the awning, the "Stall of" kicker, hover; the only accent |
| Tag green | `#1b6444` | "Free" tags only |
| Tag mustard | `#f2c230` | priced tags only |
| Focus blue | `#1d4ed8` | keyboard focus ring only |

Measured contrast (WCAG, 4.5 needed for text): ink on paper 15.1, muted on paper 6.16, muted on panel 6.77,
red on paper 5.34, white on tag green 7.11, ink on mustard 10.31, white on red 6.11, focus ring on paper 5.86.

Green and mustard never appear outside a price tag or a card bar. No gradients except the awning stripes.

## Type

- **Caprasimo** 400: headings, the wordmark, prices, the numbers on the card. Never for body text.
- **Karla** 400 and 700: everything else.
- Both are served from `fonts/` (the page's content policy allows no other font host). Licences are in that folder.
- Sizes: body 17 px; h1 up to 3.8rem; project names 1.45rem; notes .94rem. Line height 1.5 for text, about 1.05 for headings.

## Layout

- The frame, 1120 px and wider: the awning across the whole top, under it a side menu 16rem wide that stays in
  view, then one ink rule and the page. The page has a bar with the lookup, the screen, and a footer.
- The frame, narrower: the same menu is a drawer over the page, opened by the Menu button in the bar and closed
  by Close, Escape or a press beside it. Nothing slides: it is there or it is not.
- The menu: four screens with a small line drawing each, then My stall and Opened lately when there are any,
  the version history at the bottom. The open screen is ink with paper text; hover is an ink outline. No red.
- A screen starts with its name in Caprasimo, one muted line, and at most one filled button on the right, over
  a 2 px rule. Start keeps the big line and the lookup instead.
- Stall, wide: the maker across the top left (photo, "Stall of", name), goods as ruled rows under it, the
  picture to post in a narrow right column that stays in view.
- Stall, phone: one column in this order: maker, links, filters, goods, picture.
- A project is a row, not a box: name and price tag on one line, one sentence, where it is listed, facts, actions.
- One filled button per row (Get it, or Open when there is nothing to buy). Everything else is an underlined link.
- Corners 3 px. Rules 2 px ink for structure, 1 px soft for rows. No shadows. No motion.
- Tap targets 44 px high; links inside a sentence are exempt.

## The signature

The awning across the top and the swing-tag price. Use each once per surface. Do not add a second ornament.

## The card

`card.js` reads the same CSS variables as the page (`--card-*`, `--display`, `--body`), so the picture cannot
drift from the page. Change a colour in `styles.css` and the card follows.

## Voice

Plain sentences a reader can check. Say what a thing does, what it costs, where it is listed.
"No link yet" and "Price not set" are shown as they are; nothing is filled in to look better.

Words not to use: seamless, supercharge, unlock, next-level, powerful, effortless, revolutionary, game-changing,
all-in-one, AI-powered (unless the project itself is about AI and says how).

## Not allowed

- Purple or blue gradients, glow, glass panels, gradient text
- A grid of identical rounded tiles as the main layout
- Everything centred
- Hard offset "brutalist" shadows
- Emoji as bullets or icons
- Testimonials, logos or numbers that are not real
- The system font alone, or a third typeface
- A second accent colour

Gate before a look change ships: the slop check finds 0 blockers and at most 2 warnings, no sideways scroll at
390 and 1280 px, and the contrast list above is measured again for any colour that changed.
