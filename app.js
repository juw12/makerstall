// Makerstall page. Data is shown with textContent only (see el()): nothing from GitHub or a maker's file is ever HTML.
import { BUILD, HOME_REPO, MARKET_FILE, SHOWS, askLink, badgeMarkdown, buildStall, cairnLink, filterProjects, limitMessage, listingText, parseFunding, onTheFloor, pinnedName, readBoard, readRecent, rememberStall, safeUrl, shareLink, validName, viewOf } from "./core.js?v=7";
import { drawCard, readTheme } from "./card.js?v=7";

const API = "https://api.github.com";
const RAW = "https://raw.githubusercontent.com";
const HOUR = 3600000;
const $ = (id) => document.getElementById(id);

function el(tag, props = {}, children = []) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (key === "text") node.textContent = value;
    else if (key === "class") node.className = value;
    else if (key === "href") { const url = value.startsWith("?") ? value : safeUrl(value); if (url) node.setAttribute("href", url); }
    else node.setAttribute(key, value);
  }
  if (tag === "a" && !String(props.href || "").startsWith("?")) { node.target = "_blank"; node.rel = "noopener noreferrer"; }
  for (const child of children) if (child) node.append(child);
  return node;
}

const store = {
  get(key) { try { return JSON.parse(localStorage.getItem(key)); } catch { return null; } },
  set(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* storage full or off: the page still works */ } },
};

class Failure extends Error {
  constructor(status, reset) { super("lookup failed"); this.status = status; this.reset = reset; }
}

async function github(path) {
  let response;
  try { response = await fetch(API + path, { headers: { Accept: "application/vnd.github+json" } }); } catch { throw new Failure(0, 0); }
  if (!response.ok) throw new Failure(response.status, Number(response.headers.get("x-ratelimit-reset")) || 0);
  return response.json();
}

async function optional(url, kind) {
  try {
    const response = await fetch(url);
    if (!response.ok) return null;
    return kind === "json" ? await response.json() : await response.text();
  } catch { return null; }
}

// Fresh data when GitHub answers; the last saved copy when it does not (offline, or the hourly limit is used up).
async function saved(key, load) {
  const kept = store.get(key);
  if (kept && Date.now() - kept.at < HOUR) return { ...kept, stale: false };
  try {
    const fresh = { at: Date.now(), data: await load() };
    store.set(key, fresh);
    return { ...fresh, stale: false };
  } catch (failure) {
    if (kept) return { ...kept, stale: true };
    throw failure;
  }
}

async function loadStall(login) {
  const user = await github(`/users/${login}`);
  if (user.type && user.type !== "User" && user.type !== "Organization") throw new Failure(404, 0);
  const repos = [];
  for (let page = 1; page <= 3; page++) {
    const part = await github(`/users/${login}/repos?per_page=100&sort=pushed&type=owner&page=${page}`);
    repos.push(...part);
    if (part.length < 100) break;
  }
  const name = user.login;
  const [own, hosted, fundingA, fundingB] = await Promise.all([
    optional(`${RAW}/${name}/${name}/HEAD/${MARKET_FILE}`, "json"),
    optional(`makers/${name.toLowerCase()}.json`, "json"),
    optional(`${RAW}/${name}/.github/HEAD/.github/FUNDING.yml`, "text"),
    optional(`${RAW}/${name}/${name}/HEAD/.github/FUNDING.yml`, "text"),
  ]);
  return { user, repos, market: own || hosted, funding: parseFunding(fundingA || fundingB || "") };
}

const dateText = (time) => new Date(time).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric" });

const SECTIONS = ["home", "makers-view", "wanted-view", "guide-view", "stall", "message"];

function show(id) {
  for (const section of SECTIONS) $(section).hidden = section !== id;
}

// The directory and the wanted board: one lookup an hour, shared by every screen and by the numbers in the menu.
let boardAsked = null;
const loadBoard = () => (boardAsked ||= readBoardOnce());

async function readBoardOnce() {
  const pinned = (await optional("makers.json", "json")) || [];
  let issues = [];
  let note = "";
  try { issues = (await saved("makerstall:board", () => github(`/repos/${HOME_REPO}/issues?state=open&per_page=100`))).data; } catch (failure) {
    note = limitMessage(failure.status === 404 ? 0 : failure.status, failure.reset);
  }
  return { board: readBoard(issues, pinned), note };
}

const many = (count, one, more = one + "s") => `${count.toLocaleString("en-US")} ${count === 1 ? one : more}`;

// The side menu. The screen that is open is marked; My stall and the stalls opened lately come from this browser's storage.
function stallLink(entry, current) {
  const link = el("a", { href: `?u=${entry.login}` }, [
    el("img", { src: `https://github.com/${entry.login}.png?size=64`, alt: "", width: "26", height: "26" }),
    el("span", { class: "label", text: entry.name }),
  ]);
  if (current && entry.login.toLowerCase() === current.toLowerCase()) link.setAttribute("aria-current", "page");
  return el("li", {}, [link]);
}

function renderMenu(place) {
  for (const link of $("nav").querySelectorAll("a")) {
    if (link.dataset.view === place.view) link.setAttribute("aria-current", "page"); else link.removeAttribute("aria-current");
  }
  const mine = pinnedName(store.get("makerstall:me"));
  const recent = readRecent(store.get("makerstall:recent")).filter((entry) => entry.login.toLowerCase() !== mine.toLowerCase());
  $("mine").replaceChildren(...(mine ? [stallLink({ login: mine, name: mine }, place.login)] : []));
  $("mine-group").hidden = !mine;
  $("recent").replaceChildren(...recent.map((entry) => stallLink(entry, place.login)));
  $("recent-group").hidden = !recent.length;
}

async function menuNumbers() {
  const { board } = await loadBoard();
  $("nav-makers").textContent = board.makers.length ? board.makers.length.toLocaleString("en-US") : "";
  $("nav-wanted").textContent = board.wanted.length ? board.wanted.length.toLocaleString("en-US") : "";
  return board;
}

// On a phone the menu is a drawer over the page. While it is open the page behind it cannot be reached.
const wide = matchMedia("(min-width: 1120px)");

function setMenu(open, refocus = true) {
  document.body.classList.toggle("menu-open", open);
  $("menu-open").setAttribute("aria-expanded", String(open));
  $("scrim").hidden = !open;
  $("page").inert = open;
  if (open) $("menu-close").focus();
  else if (refocus) $("menu-open").focus();
}

function fail(title, words) {
  $("message-title").textContent = title;
  $("message-text").textContent = words;
  show("message");
}

function projectItem(login, project) {
  const facts = el("div", { class: "chips" }, [
    project.stars > 0 && el("span", { class: "chip", text: `${project.stars.toLocaleString("en-US")} GitHub star${project.stars === 1 ? "" : "s"}` }),
    project.language && el("span", { class: "chip", text: project.language }),
    project.archived && el("span", { class: "chip", text: "No longer updated" }),
  ]);
  const listings = project.listings.length ? el("ul", { class: "listings" }, project.listings.map((entry) =>
    el("li", {}, [entry.url ? el("a", { href: entry.url, text: listingText(entry) }) : el("span", { text: listingText(entry) })]))) : null;
  const ask = askLink(login, project);
  // Before paying or installing, a buyer can see what the project is made of: Cairn shows its pictures, README,
  // releases and latest changes on one page.
  const inside = cairnLink(login, project.repo);
  // "$5 or free": opening it is the main thing and paying is the buyer's choice, so the pay link is the quiet button.
  const choice = project.price.kind === "choice";
  const sold = project.buy && !choice;
  const actions = el("div", { class: "actions" }, [
    sold && el("a", { class: "button", href: project.buy, text: project.price.kind === "paid" ? `Get it · ${project.price.label}` : "Get it" }),
    project.page && el("a", { class: sold ? "button plain" : "button", href: project.page, text: "Open" }),
    project.buy && choice && el("a", { class: "button plain", href: project.buy, text: "Pay the maker" }),
    inside && el("a", { class: "button plain", href: inside, text: "Look inside", title: "Its pictures, README, releases and latest changes, in Cairn" }),
    project.code && el("a", { class: "button plain", href: project.code, text: "Code" }),
    ask && el("a", { class: "button plain", href: ask, text: "Ask the maker" }),
  ]);
  return el("li", { class: "project" }, [
    el("div", { class: "project-top" }, [el("h3", { text: project.name }), el("span", { class: `price ${project.price.kind}`, text: project.price.label })]),
    project.tagline && el("p", { class: "tagline", text: project.tagline }),
    listings, facts.childNodes.length ? facts : null, actions,
  ]);
}

let shown = "all";

function renderProjects(login, stall) {
  const kept = filterProjects(stall.projects, { query: $("find").value, show: shown, sort: $("sort").value });
  $("projects").replaceChildren(...(kept.length ? kept.map((project) => projectItem(login, project)) : [el("li", { class: "none", text: "Nothing on this stall matches that." })]));
  $("count").textContent = `${kept.length} of ${stall.projects.length}`;
}

async function openStall(login) {
  document.title = `${login} on Makerstall`;
  fail("Opening the stall…", "");
  let result;
  try { result = await saved(`makerstall:${login.toLowerCase()}`, () => loadStall(login)); } catch (failure) {
    return fail("That stall cannot be opened", limitMessage(failure.status, failure.reset));
  }
  const stall = buildStall(result.data.user, result.data.repos, result.data.market, result.data.funding);
  const maker = stall.maker;
  $("avatar").src = maker.avatar || "icons/icon-192.png";
  $("maker-name").textContent = maker.name;
  $("maker-line").textContent = [`@${maker.login}`, maker.tagline].filter(Boolean).join(" · ");
  $("maker-actions").replaceChildren(
    ...[maker.contact && el("a", { class: "button", href: maker.contact, text: "Contact" }),
      maker.url && el("a", { class: "button plain", href: maker.url, text: "Follow on GitHub" }),
      cairnLink(maker.login) && el("a", { class: "button plain", href: cairnLink(maker.login), text: "Ranking in Cairn", title: "These projects ranked by how finished and how promising each one is, in Cairn" }),
      ...stall.support.map((entry) => el("a", { class: "button plain", href: entry.url, text: `Support: ${entry.name}` }))].filter(Boolean));
  const when = dateText(result.at);
  $("stall-note").textContent = [
    result.stale ? `GitHub did not answer, so this is the copy saved on ${when}.` : "",
    stall.hasMarket ? "" : "This maker has not added prices or listings yet. Stars and links come straight from GitHub.",
  ].filter(Boolean).join(" ");
  drawCard($("card"), stall, when, await readTheme());
  shown = "all";
  // Each way of looking at the stall is a button that says how many projects it holds; empty ones are left out.
  $("shows").replaceChildren(...Object.entries(SHOWS).map(([value, label]) => {
    const size = filterProjects(stall.projects, { show: value }).length;
    if (!size && value !== "all") return null;
    const button = el("button", { type: "button", class: "show", "data-show": value, "aria-pressed": String(value === shown) }, [el("b", { text: size.toLocaleString("en-US") }), el("span", { text: label })]);
    button.onclick = () => {
      shown = value;
      for (const other of $("shows").children) other.setAttribute("aria-pressed", String(other === button));
      renderProjects(maker.login, stall);
    };
    return button;
  }).filter(Boolean));
  for (const id of ["find", "sort"]) $(id).oninput = () => renderProjects(maker.login, stall);
  $("save-card").onclick = () => $("card").toBlob((blob) => {
    const link = el("a", { download: `makerstall-${maker.login}.png` });
    link.href = URL.createObjectURL(blob);
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  });
  const copy = async (words, done) => {
    try { await navigator.clipboard.writeText(words); $("copied").textContent = done; } catch { $("copied").textContent = words; }
  };
  const shared = (await optional("s/index.json", "json")) || [];
  $("copy-link").onclick = () => copy(shareLink(location.href, maker.login, shared), "Link copied.");
  $("copy-badge").onclick = () => copy(badgeMarkdown(location.href, maker.login), "Badge copied. Paste it into your README.");
  renderProjects(maker.login, stall);
  show("stall");
  store.set("makerstall:recent", rememberStall(store.get("makerstall:recent"), maker.login, maker.name));
  offerPin(maker.login);
  offerPlace(maker.login);
}

// One plain button under the maker's links pins this stall to the menu as "My stall", or takes it off again.
function offerPin(login) {
  const pinned = pinnedName(store.get("makerstall:me")).toLowerCase() === login.toLowerCase();
  const button = el("button", { type: "button", class: "plain", id: "pin", text: pinned ? "Take off my menu" : "Keep in my menu as My stall" });
  button.onclick = () => {
    store.set("makerstall:me", pinned ? "" : login);
    offerPin(login);
  };
  const old = $("pin");
  if (old) old.replaceWith(button); else $("maker-actions").append(button);
  renderMenu({ view: "stall", login });
}

// A maker who opens their own stall and is not in the directory yet gets one line that says how to join.
async function offerPlace(login) {
  $("claim").hidden = true;
  const { board, note } = await loadBoard();
  if (note) return;
  $("claim").hidden = onTheFloor(board, login);
}

async function openHome() {
  document.title = "Makerstall: every maker gets a stall";
  show("home");
  const { board } = await loadBoard();
  if (board.makers.length) $("door-makers").textContent = `${many(board.makers.length, "maker")} listed. See who is here.`;
  $("door-wanted").textContent = board.wanted.length ? `${many(board.wanted.length, "open request")}. See what people are looking for.` : "Nothing is wanted right now. Be the first to ask.";
}

async function openMakers() {
  document.title = "Makers on the floor · Makerstall";
  show("makers-view");
  $("makers-count").textContent = "Reading the list…";
  const { board, note } = await loadBoard();
  $("makers").replaceChildren(...board.makers.map((maker) => el("li", {}, [
    el("a", { href: `?u=${maker.login}` }, [el("img", { src: `https://github.com/${maker.login}.png?size=96`, alt: "", width: "44", height: "44", loading: "lazy" }),
      el("span", {}, [el("b", { text: maker.login }), maker.note && el("small", { text: maker.note })])]),
  ])));
  $("makers-count").textContent = `${many(board.makers.length, "maker")} listed.`;
  $("makers-note").textContent = note;
}

async function openWanted() {
  document.title = "Wanted · Makerstall";
  show("wanted-view");
  $("wanted-note").textContent = "Reading the board…";
  const { board, note } = await loadBoard();
  $("wanted").replaceChildren(...board.wanted.map((entry) => el("li", {}, [
    el("a", { href: entry.url, text: entry.title }),
    el("small", { text: [entry.by && `@${entry.by}`, entry.day, `${entry.replies} repl${entry.replies === 1 ? "y" : "ies"}`].filter(Boolean).join(" · ") }),
  ])));
  $("wanted-note").textContent = board.wanted.length ? "" : note || "Nothing is wanted right now. Be the first to ask.";
}

function openGuide() {
  document.title = "For makers · Makerstall";
  show("guide-view");
}

async function openVersions() {
  const data = await optional("versions.json", "json");
  const releases = (data && data.releases) || [];
  $("versions-list").replaceChildren(...releases.map((release, index) => {
    const running = Number(release.build) === BUILD;
    const summary = el("summary", { text: `Build ${release.build} · ${release.date} · ${release.title}${running ? " · running now" : ""} · ${release.changes.length} change${release.changes.length === 1 ? "" : "s"}` });
    const details = el("details", {}, [summary, el("ul", {}, release.changes.map((change) => el("li", { text: change })))]);
    details.open = index === 0;
    return details;
  }));
  if (!releases.length) $("versions-list").textContent = "The list could not be loaded.";
  $("versions").showModal();
}

function start() {
  const join = `https://github.com/${HOME_REPO}/issues/new?template=join.yml`;
  $("versions-open").textContent = `build ${BUILD}, version history`;
  $("versions-side").textContent = `Build ${BUILD} · version history`;
  for (const id of ["source", "source-side"]) $(id).href = `https://github.com/${HOME_REPO}`;
  $("format").href = `https://github.com/${HOME_REPO}#your-own-prices-and-listings`;
  for (const id of ["join", "join-guide", "claim-link"]) $(id).href = join;
  $("post").href = `https://github.com/${HOME_REPO}/issues/new?template=wanted.yml`;
  for (const button of document.querySelectorAll(".versions-open")) button.onclick = openVersions;
  for (const form of document.querySelectorAll("form.lookup")) form.onsubmit = (event) => {
    event.preventDefault();
    const name = form.elements.u.value.trim().replace(/^@/, "").replace(/^https:\/\/github\.com\//i, "").replace(/\/.*$/, "");
    if (validName(name)) location.search = `?u=${name}`;
    else fail("That is not a GitHub name", "A GitHub name has letters, digits and single dashes, 39 characters at most.");
  };

  $("menu-open").onclick = () => setMenu(true);
  $("menu-close").onclick = () => setMenu(false);
  $("scrim").onclick = () => setMenu(false);
  document.addEventListener("keydown", (event) => { if (event.key === "Escape" && document.body.classList.contains("menu-open")) setMenu(false); });
  wide.addEventListener("change", () => { if (document.body.classList.contains("menu-open")) setMenu(false, false); });

  const place = viewOf(location.search);
  renderMenu(place);
  menuNumbers();
  if (place.view === "stall") { $("who").value = place.login; openStall(place.login); }
  else if (place.view === "badname") fail("That is not a GitHub name", "A GitHub name has letters, digits and single dashes, 39 characters at most.");
  else if (place.view === "makers") openMakers();
  else if (place.view === "wanted") openWanted();
  else if (place.view === "guide") openGuide();
  else openHome();
  if ("serviceWorker" in navigator && location.protocol === "https:") navigator.serviceWorker.register("sw.js").catch(() => {});
}

start();
