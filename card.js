// Draws a stall's numbers as one picture (1200 px wide), the kind you can post. Canvas only: no data goes into HTML.

const BACK = "#0f172a", PANEL = "#1e293b", TEXT = "#f1f5f9", MUTED = "#94a3b8";
const BLUE = "#38bdf8", GREEN = "#34d399", AMBER = "#fbbf24";
const FACE = '"Segoe UI", system-ui, -apple-system, "Helvetica Neue", Arial, sans-serif';
const WIDTH = 1200, MARGIN = 56;

function box(context, x, y, width, height, radius, colour) {
  context.fillStyle = colour;
  context.beginPath();
  context.roundRect(x, y, width, height, radius);
  context.fill();
}

function write(context, words, x, y, size, colour, { bold = false, align = "left", max = 0 } = {}) {
  context.font = `${bold ? 700 : 400} ${size}px ${FACE}`;
  context.fillStyle = colour;
  context.textAlign = align;
  context.textBaseline = "alphabetic";
  let shown = String(words);
  if (max) while (shown.length > 1 && context.measureText(shown).width > max) shown = shown.slice(0, -2).trimEnd() + "…";
  context.fillText(shown, x, y);
}

function bars(stall) {
  if (stall.totals.sites.length) {
    const listed = stall.projects.filter((project) => project.listings.length).length || 1;
    return { title: "LISTED ON", rows: stall.totals.sites.map((entry, index) => ({
      name: entry.site, note: `${entry.count} of ${listed} products`, share: entry.count / listed, colour: [BLUE, GREEN, AMBER, BLUE][index] })) };
  }
  const top = stall.projects.filter((project) => project.stars > 0).slice(0, 4);
  const most = top.length ? top[0].stars : 1;
  return { title: "MOST STARRED", rows: top.map((project, index) => ({
    name: project.name, note: `${project.stars.toLocaleString("en-US")} star${project.stars === 1 ? "" : "s"}`, share: project.stars / most, colour: [BLUE, GREEN, AMBER, BLUE][index] })) };
}

export function drawCard(canvas, stall, dateText) {
  const chart = bars(stall);
  const tilesBottom = 196 + 150 + 24 + 150;
  const chartHeight = chart.rows.length ? 52 + 34 + chart.rows.length * 104 : 0;
  const height = tilesBottom + chartHeight + 150;
  canvas.width = WIDTH;
  canvas.height = height;
  const context = canvas.getContext("2d");
  box(context, 0, 0, WIDTH, height, 0, BACK);
  box(context, 0, 0, WIDTH, 10, 0, BLUE);
  write(context, `${stall.maker.name}'s stall`, MARGIN, 108, 58, TEXT, { bold: true, max: WIDTH - 2 * MARGIN });
  write(context, `@${stall.maker.login} · Data of ${dateText}`, MARGIN, 156, 30, MUTED, { max: WIDTH - 2 * MARGIN });

  const tiles = (values, y) => {
    const gap = 20, width = (WIDTH - 2 * MARGIN - gap * (values.length - 1)) / values.length;
    values.forEach(([figure, label], index) => {
      const x = MARGIN + index * (width + gap);
      box(context, x, y, width, 150, 22, PANEL);
      write(context, Number(figure).toLocaleString("en-US"), x + 24, y + 78, 54, TEXT, { bold: true });
      write(context, label, x + 24, y + 124, 26, MUTED, { max: width - 40 });
    });
  };
  const totals = stall.totals;
  tiles([[totals.projects, "projects"], [totals.stars, "stars"], [totals.forks, "forks"], [stall.maker.followers, "followers"]], 196);
  tiles([[totals.live, "with a live page"], [totals.free, "marked free"], [totals.paid, "with a price"]], 196 + 150 + 24);

  let y = tilesBottom + 52;
  if (chart.rows.length) {
    write(context, chart.title, MARGIN, y + 24, 26, BLUE, { bold: true });
    y += 34;
    for (const row of chart.rows) {
      write(context, row.name, MARGIN, y + 58, 32, TEXT, { bold: true, max: 620 });
      write(context, row.note, WIDTH - MARGIN, y + 58, 28, MUTED, { align: "right" });
      box(context, MARGIN, y + 76, WIDTH - 2 * MARGIN, 26, 13, PANEL);
      box(context, MARGIN, y + 76, Math.max(26, (WIDTH - 2 * MARGIN) * Math.min(1, row.share)), 26, 13, row.colour);
      y += 104;
    }
  }
  write(context, "makerstall", MARGIN, height - 56, 30, TEXT, { bold: true });
  write(context, `juw12.github.io/makerstall/?u=${stall.maker.login}`, WIDTH - MARGIN, height - 56, 26, MUTED, { align: "right", max: 760 });
  return canvas;
}
