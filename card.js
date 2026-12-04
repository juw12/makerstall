// Draws a stall's numbers as one picture (1200 px wide), the kind you can post. Canvas only: no data goes into HTML.
// The look comes from the page's own CSS variables (readTheme), so the picture and the page cannot drift apart.

const WIDTH = 1200, MARGIN = 64;
const FALLBACK = {
  back: "#f6efe2", panel: "#fffaf0", text: "#1f1a14", muted: "#6b5f50", accent: "#c4311d", line: "#1f1a14",
  bars: ["#c4311d", "#1f6b4a", "#e0a100"], display: "Georgia, serif", body: "Arial, sans-serif",
  displayWeight: 400, band: "awning", tiles: "tag", upper: false,
};

export async function readTheme() {
  const css = getComputedStyle(document.documentElement);
  const value = (name, fallback) => css.getPropertyValue(name).trim().replace(/^"(.*)"$/, "$1") || fallback;
  const theme = {
    back: value("--card-back", FALLBACK.back), panel: value("--card-panel", FALLBACK.panel), text: value("--card-text", FALLBACK.text),
    muted: value("--card-muted", FALLBACK.muted), accent: value("--card-accent", FALLBACK.accent), line: value("--card-line", FALLBACK.line),
    bars: [value("--card-bar-1", FALLBACK.bars[0]), value("--card-bar-2", FALLBACK.bars[1]), value("--card-bar-3", FALLBACK.bars[2])],
    display: value("--display", FALLBACK.display), body: value("--body", FALLBACK.body),
    displayWeight: Number(value("--display-weight", "")) || FALLBACK.displayWeight,
    band: value("--card-band", FALLBACK.band), tiles: value("--card-tiles", FALLBACK.tiles), upper: value("--card-upper", "") === "yes",
  };
  // A canvas falls back to another face without a word when the font file is not in yet, so wait for it.
  if (document.fonts && document.fonts.load) {
    try {
      await Promise.all([document.fonts.load(`${theme.displayWeight} 60px ${theme.display}`), document.fonts.load(`400 30px ${theme.body}`), document.fonts.load(`700 30px ${theme.body}`)]);
    } catch { /* the fallback face is drawn instead */ }
  }
  return theme;
}

function box(context, x, y, width, height, radius, colour) {
  context.fillStyle = colour;
  context.beginPath();
  context.roundRect(x, y, width, height, radius);
  context.fill();
}

function write(context, words, x, y, size, colour, { face, weight = 400, align = "left", max = 0 } = {}) {
  context.font = `${weight} ${size}px ${face}`;
  context.fillStyle = colour;
  context.textAlign = align;
  context.textBaseline = "alphabetic";
  let shown = String(words);
  if (max) while (shown.length > 1 && context.measureText(shown).width > max) shown = shown.slice(0, -2).trimEnd() + "…";
  context.fillText(shown, x, y);
  return context.measureText(shown).width;
}

// The strip across the top. "awning": stripes with a scalloped edge, like the cloth over a market stall.
function band(context, theme) {
  if (theme.band === "awning") {
    const stripe = 60, depth = 84;
    for (let x = 0, index = 0; x < WIDTH; x += stripe, index++) {
      context.fillStyle = index % 2 ? theme.panel : theme.accent;
      context.beginPath();
      context.rect(x, 0, stripe, depth);
      context.arc(x + stripe / 2, depth, stripe / 2, 0, Math.PI);
      context.fill();
    }
    context.fillStyle = theme.line;
    context.fillRect(0, 0, WIDTH, 6);
    return depth + stripe / 2;
  }
  if (theme.band === "rule") {
    context.fillStyle = theme.line;
    context.fillRect(MARGIN, 44, WIDTH - 2 * MARGIN, 8);
    context.fillRect(MARGIN, 60, WIDTH - 2 * MARGIN, 2);
    return 62;
  }
  if (theme.band === "tear") {
    context.fillStyle = theme.line;
    for (let x = MARGIN; x < WIDTH - MARGIN; x += 22) context.fillRect(x, 46, 12, 3);
    return 50;
  }
  box(context, 0, 0, WIDTH, 16, 0, theme.accent);
  return 16;
}

function tile(context, theme, x, y, width, height, figure, label) {
  const number = Number(figure).toLocaleString("en-US");
  if (theme.tiles === "tag") {
    // A swing tag: clipped top corners and a punched hole.
    const cut = 26;
    context.beginPath();
    context.moveTo(x + cut, y); context.lineTo(x + width - cut, y); context.lineTo(x + width, y + cut);
    context.lineTo(x + width, y + height); context.lineTo(x, y + height); context.lineTo(x, y + cut); context.closePath();
    context.fillStyle = theme.panel; context.fill();
    context.lineWidth = 4; context.strokeStyle = theme.line; context.stroke();
    context.beginPath(); context.arc(x + width / 2, y + 26, 9, 0, Math.PI * 2); context.fillStyle = theme.back; context.fill(); context.stroke();
    write(context, number, x + width / 2, y + 122, 74, theme.text, { face: theme.display, weight: theme.displayWeight, align: "center" });
    write(context, label, x + width / 2, y + 166, 26, theme.muted, { face: theme.body, align: "center", max: width - 24 });
    return;
  }
  if (theme.tiles === "panel") box(context, x, y, width, height, 6, theme.panel);
  else { context.fillStyle = theme.line; context.fillRect(x, y + 8, 3, height - 16); }
  write(context, number, x + 26, y + 104, 80, theme.text, { face: theme.display, weight: theme.displayWeight });
  write(context, theme.upper ? label.toUpperCase() : label, x + 26, y + 154, 26, theme.muted, { face: theme.body, max: width - 40 });
}

function bars(stall, theme) {
  if (stall.totals.sites.length) {
    const listed = stall.projects.filter((project) => project.listings.length).length || 1;
    return { title: "Listed on", rows: stall.totals.sites.slice(0, 4).map((entry, index) => ({
      name: entry.site, note: `${entry.count} of ${listed} products`, share: entry.count / listed, colour: theme.bars[index % theme.bars.length] })) };
  }
  const top = stall.projects.filter((project) => project.stars > 0).slice(0, 4);
  const most = top.length ? top[0].stars : 1;
  return { title: "Most starred", rows: top.map((project, index) => ({
    name: project.name, note: `${project.stars.toLocaleString("en-US")} star${project.stars === 1 ? "" : "s"}`, share: project.stars / most, colour: theme.bars[index % theme.bars.length] })) };
}

export function drawCard(canvas, stall, dateText, theme = FALLBACK) {
  const chart = bars(stall, theme);
  const tileHeight = 190;
  const bandProbe = { awning: 114, rule: 62, tear: 50 }[theme.band] || 16;
  const top = bandProbe + 96;
  const tilesTop = top + 96;
  const chartTop = tilesTop + tileHeight + 86;
  const chartHeight = chart.rows.length ? 40 + chart.rows.length * 96 : 0;
  const height = chartTop + chartHeight + 130;
  canvas.width = WIDTH;
  canvas.height = height;
  const context = canvas.getContext("2d");
  box(context, 0, 0, WIDTH, height, 0, theme.back);
  band(context, theme);

  const title = `${stall.maker.name}'s stall`;
  write(context, theme.upper ? title.toUpperCase() : title, MARGIN, top, 68, theme.text, { face: theme.display, weight: theme.displayWeight, max: WIDTH - 2 * MARGIN });
  write(context, `@${stall.maker.login} · ${dateText}`, MARGIN, top + 48, 28, theme.muted, { face: theme.body, max: WIDTH - 2 * MARGIN });

  const totals = stall.totals;
  const values = [[totals.projects, "projects"], [totals.free, "free to use"], [totals.paid, "with a price"], [totals.live, "with a live page"]];
  const gap = 22, width = (WIDTH - 2 * MARGIN - gap * (values.length - 1)) / values.length;
  values.forEach(([figure, label], index) => tile(context, theme, MARGIN + index * (width + gap), tilesTop, width, tileHeight, figure, label));
  const plural = (count, word) => `${Number(count).toLocaleString("en-US")} ${word}${Number(count) === 1 ? "" : "s"}`;
  write(context, [plural(totals.stars, "GitHub star"), plural(totals.forks, "fork"), plural(stall.maker.followers, "follower")].join(" · "), MARGIN, tilesTop + tileHeight + 46, 26, theme.muted, { face: theme.body });

  let y = chartTop;
  if (chart.rows.length) {
    write(context, theme.upper ? chart.title.toUpperCase() : chart.title, MARGIN, y + 22, 30, theme.accent, { face: theme.body, weight: 700 });
    y += 40;
    for (const row of chart.rows) {
      write(context, row.name, MARGIN, y + 46, 34, theme.text, { face: theme.body, weight: 700, max: 600 });
      write(context, row.note, WIDTH - MARGIN, y + 46, 28, theme.muted, { face: theme.body, align: "right" });
      context.fillStyle = theme.line; context.globalAlpha = .16;
      context.fillRect(MARGIN, y + 62, WIDTH - 2 * MARGIN, 18); context.globalAlpha = 1;
      context.fillStyle = row.colour;
      context.fillRect(MARGIN, y + 62, Math.max(18, (WIDTH - 2 * MARGIN) * Math.min(1, row.share)), 18);
      y += 96;
    }
  }
  context.fillStyle = theme.line;
  context.fillRect(MARGIN, height - 100, WIDTH - 2 * MARGIN, 3);
  write(context, "Makerstall", MARGIN, height - 48, 36, theme.text, { face: theme.display, weight: theme.displayWeight });
  write(context, `juw12.github.io/makerstall/?u=${stall.maker.login}`, WIDTH - MARGIN, height - 50, 26, theme.muted, { face: theme.body, align: "right", max: 760 });
  return canvas;
}
