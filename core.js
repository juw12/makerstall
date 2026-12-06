// Makerstall core: everything that turns raw data into a stall. No DOM here, so node can test it.
// Every text that comes from GitHub or from a maker's file is untrusted: it is cut to length here and only ever
// shown as text by app.js. Every link must pass safeUrl().

export const BUILD = 7;
export const HOME_REPO = "juw12/makerstall";
export const MARKET_FILE = "makerstall.json";

const NAME = /^[a-z\d](?:[a-z\d]|-(?=[a-z\d])){0,38}$/i;
export const validName = (name) => typeof name === "string" && NAME.test(name);

// The screens of the app, in menu order. A stall is `?u=name`; the others are `?v=makers`, `?v=wanted` and
// `?v=guide`; anything else is the start. An address is the whole state, so Back and a shared link work.
export const VIEWS = { home: "Start", makers: "Makers", wanted: "Wanted", guide: "For makers" };
export const viewLink = (view) => (view !== "home" && Object.hasOwn(VIEWS, view) ? `?v=${view}` : "./");
export function viewOf(search) {
  const params = new URLSearchParams(typeof search === "string" ? search : "");
  const asked = params.get("u");
  if (asked !== null) return validName(asked) ? { view: "stall", login: asked } : { view: "badname", login: "" };
  const view = params.get("v");
  return { view: typeof view === "string" && view !== "home" && Object.hasOwn(VIEWS, view) ? view : "home", login: "" };
}

// Cairn (github.com/juw12/cairn) ranks the same repos by how finished and how promising each is, and shows what
// is inside one: pictures, README, releases, latest changes. A stall links there; Cairn's Projects page reads the
// same makerstall.json and links back. With no repo: the maker's ranking.
export const CAIRN_SITE = "https://juw12.github.io/cairn/";
export function cairnLink(login, repo = "") {
  if (!validName(login)) return "";
  if (repo === "") return `${CAIRN_SITE}#/projects/${login}`;
  return typeof repo === "string" && /^[\w.-]{1,100}$/.test(repo) && !/^\.+$/.test(repo) ? `${CAIRN_SITE}#/projects/${login}/${repo}` : "";
}

export function clean(value, max = 200) {
  if (typeof value !== "string" && typeof value !== "number") return "";
  const text = String(value).replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, " ").replace(/\s+/g, " ").trim();
  return text.length > max ? text.slice(0, max - 1).trimEnd() + "…" : text;
}

// Only https links leave this file. "javascript:", "data:", plain http and anything that is not a link become "".
export function safeUrl(value) {
  if (typeof value !== "string" || value.length > 500) return "";
  try {
    const url = new URL(value.trim());
    return url.protocol === "https:" && url.hostname.includes(".") && !url.username && !url.password ? url.href : "";
  } catch {
    return "";
  }
}

const FUNDING = {
  github: ["GitHub Sponsors", (id) => `https://github.com/sponsors/${id}`],
  ko_fi: ["Ko-fi", (id) => `https://ko-fi.com/${id}`],
  patreon: ["Patreon", (id) => `https://www.patreon.com/${id}`],
  open_collective: ["Open Collective", (id) => `https://opencollective.com/${id}`],
  buy_me_a_coffee: ["Buy Me a Coffee", (id) => `https://buymeacoffee.com/${id}`],
  liberapay: ["Liberapay", (id) => `https://liberapay.com/${id}`],
  polar: ["Polar", (id) => `https://polar.sh/${id}`],
};

function hostLabel(url) {
  const host = new URL(url).hostname.replace(/^www\./, "");
  const known = { "trakteer.id": "Trakteer", "paypal.me": "PayPal", "gumroad.com": "Gumroad", "ko-fi.com": "Ko-fi", "saweria.co": "Saweria" };
  return known[host] || host;
}

// Reads the small part of YAML that .github/FUNDING.yml uses: "key: value", "key: [a, b]" and "key:" + "- item" lines.
export function parseFunding(text) {
  const found = [];
  let key = "";
  const add = (name, raw) => {
    const value = clean(String(raw).replace(/#.*$/, "").replace(/^["']|["']$/g, ""), 300).replace(/^["']|["']$/g, "");
    if (!value) return;
    if (name === "custom") {
      const url = safeUrl(/^https?:/i.test(value) ? value : "https://" + value);
      if (url) found.push({ name: hostLabel(url), url });
    } else if (FUNDING[name] && /^[\w.-]{1,60}$/.test(value)) {
      found.push({ name: FUNDING[name][0], url: FUNDING[name][1](value) });
    }
  };
  for (const line of String(text || "").split(/\r?\n/).slice(0, 80)) {
    const pair = line.match(/^([a-z_]+)\s*:\s*(.*)$/);
    const item = line.match(/^\s*-\s*(.+)$/);
    if (pair) {
      key = pair[1];
      const rest = pair[2].trim();
      if (rest.startsWith("[")) rest.replace(/^\[|\].*$/g, "").split(",").forEach((part) => add(key, part.trim()));
      else if (rest) add(key, rest);
    } else if (item && key) {
      add(key, item[1].trim());
    }
  }
  const seen = new Set();
  return found.filter((entry) => !seen.has(entry.url) && seen.add(entry.url)).slice(0, 8);
}

const day = (value) => (typeof value === "string" && /^\d{4}-\d\d-\d\d$/.test(value) && !Number.isNaN(Date.parse(value)) ? value : "");

function listing(raw) {
  if (!raw || typeof raw !== "object") return null;
  const site = clean(raw.site, 40);
  if (!site) return null;
  return { site, status: clean(raw.status, 60), date: day(raw.date), url: safeUrl(raw.url) };
}

// A maker's makerstall.json, made safe: unknown keys dropped, texts cut, links checked, lists capped.
export function normalizeMarket(raw) {
  const market = { maker: { name: "", tagline: "", contact: "" }, support: [], projects: {}, updated: "" };
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return market;
  const maker = raw.maker && typeof raw.maker === "object" ? raw.maker : {};
  market.maker = { name: clean(maker.name, 60), tagline: clean(maker.tagline, 160), contact: safeUrl(maker.contact) };
  market.updated = day(raw.updated);
  for (const entry of Array.isArray(raw.support) ? raw.support.slice(0, 8) : []) {
    const url = safeUrl(entry && entry.url);
    if (url) market.support.push({ name: clean(entry.name, 40) || hostLabel(url), url });
  }
  const projects = raw.projects && typeof raw.projects === "object" && !Array.isArray(raw.projects) ? raw.projects : {};
  for (const [repo, value] of Object.entries(projects).slice(0, 300)) {
    if (!/^[\w.-]{1,100}$/.test(repo) || !value || typeof value !== "object") continue;
    market.projects[repo.toLowerCase()] = {
      name: clean(value.name, 60), tagline: clean(value.tagline, 200), price: clean(value.price, 40),
      buy: safeUrl(value.buy), url: safeUrl(value.url),
      listings: (Array.isArray(value.listings) ? value.listings.slice(0, 8) : []).map(listing).filter(Boolean),
    };
  }
  return market;
}

// "free", "Free", "$0" -> free; "$5 or free", "pay what you want" -> choice (free to use, paying is up to the buyer);
// any other text -> paid; nothing -> not set. The maker's own words are kept as the label.
const CHOICE = /\bor free\b|\bpay what you (want|like|can)\b|\bname your (own )?price\b/i;
export function priceOf(text) {
  const label = clean(text, 40);
  if (!label) return { kind: "unset", label: "Price not set" };
  if (/^(free|gratis|\$?0(\.0+)?|open source)$/i.test(label)) return { kind: "free", label: "Free" };
  return { kind: CHOICE.test(label) ? "choice" : "paid", label };
}
// A "choice" project is on both shelves: it costs nothing to use, and it shows a price.
export const isFree = (project) => project.price.kind === "free" || project.price.kind === "choice";
export const hasPrice = (project) => project.price.kind === "paid" || project.price.kind === "choice";

export const rank = (project) => project.stars * 1000 + project.forks * 100 + (Date.parse(project.pushed) || 0) / 1e11;

export function buildStall(user, repos, marketRaw, funding = []) {
  const market = normalizeMarket(marketRaw);
  const login = clean(user && user.login, 40);
  const support = [...market.support];
  for (const entry of funding) if (safeUrl(entry.url) && !support.some((known) => known.url === entry.url)) support.push(entry);
  const projects = (Array.isArray(repos) ? repos : []).filter((repo) => repo && !repo.fork && !repo.private && typeof repo.name === "string").map((repo) => {
    const extra = market.projects[repo.name.toLowerCase()] || {};
    return {
      repo: clean(repo.name, 100), name: extra.name || clean(repo.name, 100), tagline: extra.tagline || clean(repo.description, 200),
      stars: Number(repo.stargazers_count) || 0, forks: Number(repo.forks_count) || 0, language: clean(repo.language, 30),
      pushed: clean(repo.pushed_at, 30), archived: Boolean(repo.archived),
      code: safeUrl(repo.html_url), page: extra.url || safeUrl(repo.homepage), buy: extra.buy || "",
      price: priceOf(extra.price), listings: extra.listings || [], issues: Boolean(repo.has_issues) && !repo.archived,
    };
  });
  // What the maker put on the counter (a price or a listing) comes before plain repos; stars decide inside each group.
  const offered = (project) => (project.price.kind !== "unset" || project.listings.length > 0 ? 1 : 0);
  projects.sort((a, b) => offered(b) - offered(a) || rank(b) - rank(a) || a.name.localeCompare(b.name));
  const sites = {};
  for (const project of projects) for (const entry of project.listings) sites[entry.site] = (sites[entry.site] || 0) + 1;
  const count = (test) => projects.filter(test).length;
  return {
    maker: {
      login, name: market.maker.name || clean(user && user.name, 60) || login, tagline: market.maker.tagline || clean(user && user.bio, 160),
      avatar: safeUrl(user && user.avatar_url), url: safeUrl(user && user.html_url), followers: Number(user && user.followers) || 0,
      contact: market.maker.contact,
    },
    support: support.slice(0, 8), projects, hasMarket: Object.keys(market.projects).length > 0, updated: market.updated,
    totals: {
      projects: projects.length, stars: projects.reduce((sum, project) => sum + project.stars, 0),
      forks: projects.reduce((sum, project) => sum + project.forks, 0),
      free: count(isFree), paid: count(hasPrice),
      live: count((project) => project.page), listed: count((project) => project.listings.length),
      sites: Object.entries(sites).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 4).map(([site, projectsListed]) => ({ site, count: projectsListed })),
    },
  };
}

export const SHOWS = { all: "All projects", priced: "Has a price", free: "Free to use", live: "Has a live page", listed: "Listed on a marketplace" };

export function filterProjects(projects, { query = "", show = "all", sort = "popular" } = {}) {
  const words = clean(query, 80).toLowerCase().split(" ").filter(Boolean);
  const tests = { all: () => true, priced: hasPrice, free: isFree, live: (p) => Boolean(p.page), listed: (p) => p.listings.length > 0 };
  const kept = projects.filter(tests[show] || tests.all).filter((project) => {
    const hay = `${project.name} ${project.repo} ${project.tagline} ${project.language}`.toLowerCase();
    return words.every((word) => hay.includes(word));
  });
  if (sort === "newest") kept.sort((a, b) => (Date.parse(b.pushed) || 0) - (Date.parse(a.pushed) || 0));
  return kept;
}

export function listingText(entry) {
  const when = entry.date ? new Date(entry.date + "T00:00:00Z").toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }) : "";
  // A claim with no link cannot be checked by the reader, so the row says so.
  return [entry.site, entry.status, when, entry.url ? "" : "no link yet"].filter(Boolean).join(" · ");
}

// A buyer's question goes to the project's own issue tracker: public, free, and the maker already gets the mail.
export function askLink(login, project) {
  if (!validName(login) || !project.issues) return "";
  const title = `Question about ${project.name}`;
  const body = "Hello, I found this project on Makerstall and have a question:\n\n";
  return `https://github.com/${login}/${encodeURIComponent(project.repo)}/issues/new?title=${encodeURIComponent(title)}&body=${encodeURIComponent(body)}`;
}

// One line of Markdown for a maker's README: a small picture that links to the stall.
export function badgeMarkdown(base, login) {
  return validName(login) ? `[![My stall on Makerstall](${new URL("badge.svg", base).href})](${new URL(`?u=${login}`, base).href})` : "";
}

// The link to post. Makers in s/index.json have a page of their own there, so a chat or a social site shows the stall's picture.
export function shareLink(base, login, shared = []) {
  if (!validName(login)) return "";
  const name = login.toLowerCase();
  const listed = Array.isArray(shared) && shared.some((entry) => typeof entry === "string" && entry.toLowerCase() === name);
  return new URL(listed ? `s/${name}/` : `?u=${login}`, base).href;
}

// The directory and the wanted board are the open issues of the Makerstall repo. A maker is listed under the
// name that opened the issue, so nobody can list somebody else.
export function readBoard(issues, pinned = []) {
  const makers = [];
  const wanted = [];
  const seen = new Set();
  const addMaker = (login, note) => {
    if (!validName(login) || seen.has(login.toLowerCase())) return;
    seen.add(login.toLowerCase());
    makers.push({ login, note: clean(note, 120) });
  };
  for (const entry of Array.isArray(pinned) ? pinned : []) addMaker(entry && entry.login, entry && entry.note);
  for (const issue of Array.isArray(issues) ? issues : []) {
    if (!issue || issue.pull_request || !issue.user) continue;
    const labels = (issue.labels || []).map((label) => (typeof label === "string" ? label : label && label.name));
    if (labels.includes("maker")) addMaker(issue.user.login, "");
    else if (labels.includes("wanted")) {
      wanted.push({ title: clean(issue.title, 140).replace(/^wanted:\s*/i, ""), url: safeUrl(issue.html_url), by: validName(issue.user.login) ? issue.user.login : "",
        day: day(String(issue.created_at || "").slice(0, 10)), replies: Number(issue.comments) || 0 });
    }
  }
  return { makers: makers.slice(0, 200), wanted: wanted.filter((entry) => entry.title && entry.url).slice(0, 50) };
}

// Is this maker in the directory on the Makers screen? `board` is what readBoard() returned.
export function onTheFloor(board, login) {
  const name = String(login || "").toLowerCase();
  return Boolean(name) && ((board && board.makers) || []).some((maker) => String(maker.login).toLowerCase() === name);
}

// The menu keeps the stalls opened lately in the browser's own storage. What comes back from storage is untrusted
// like any other data: only real GitHub names stay, one line per maker whatever the capitals, newest first.
export function readRecent(raw, max = 5) {
  const kept = [];
  const seen = new Set();
  for (const entry of Array.isArray(raw) ? raw : []) {
    const login = entry && entry.login;
    if (!validName(login) || seen.has(login.toLowerCase())) continue;
    seen.add(login.toLowerCase());
    kept.push({ login, name: clean(entry.name, 60) || login });
    if (kept.length >= max) break;
  }
  return kept;
}

export function rememberStall(raw, login, name = "", max = 5) {
  if (!validName(login)) return readRecent(raw, max);
  return readRecent([{ login, name }, ...(Array.isArray(raw) ? raw : [])], max);
}

// The maker's own stall, pinned to the menu. A stored value that is not a GitHub name counts as none.
export const pinnedName = (raw) => (validName(raw) ? raw : "");

export function limitMessage(status, resetSeconds, now = Date.now()) {
  if (status === 404) return "GitHub has no user with that name.";
  if (status === 403 || status === 429) {
    const minutes = resetSeconds ? Math.max(1, Math.ceil((resetSeconds * 1000 - now) / 60000)) : 0;
    return `GitHub allows 60 lookups an hour from one network and they are used up. Try again${minutes ? ` in ${minutes} minute${minutes === 1 ? "" : "s"}` : " later"}.`;
  }
  return "GitHub did not answer. Check the connection and try again.";
}
