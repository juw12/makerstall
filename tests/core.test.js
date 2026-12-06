import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { BUILD, CAIRN_SITE, askLink, badgeMarkdown, buildStall, cairnLink, clean, filterProjects, limitMessage, listingText, normalizeMarket, onTheFloor, parseFunding, pinnedName, priceOf, readBoard, readRecent, rememberStall, safeUrl, shareLink, validName, viewLink, viewOf, VIEWS } from "../core.js";

const read = (name) => readFileSync(new URL("../" + name, import.meta.url), "utf8");
const repo = (name, extra = {}) => ({ name, description: `About ${name}`, stargazers_count: 0, forks_count: 0, language: "Python", pushed_at: "2026-11-01T00:00:00Z",
  html_url: `https://github.com/ann/${name}`, homepage: "", has_issues: true, fork: false, archived: false, private: false, ...extra });
const USER = { login: "ann", name: "Ann Lee", bio: "Small tools", avatar_url: "https://avatars.githubusercontent.com/u/1?v=4", html_url: "https://github.com/ann", followers: 7, type: "User" };

test("GitHub names: only real ones pass", () => {
  for (const good of ["juw12", "a", "ann-lee", "A1-b2", "x".repeat(39)]) assert.ok(validName(good), good);
  for (const bad of ["", "-ann", "ann-", "an--n", "ann lee", "ann/../x", "x".repeat(40), "<script>", "ann?u=1", null, 12]) assert.ok(!validName(bad), String(bad));
});

test("links: only https leaves core.js", () => {
  assert.equal(safeUrl("https://example.org/a?b=1"), "https://example.org/a?b=1");
  for (const bad of ["javascript:alert(1)", "JaVaScRiPt:alert(1)", " javascript:alert(1)", "data:text/html,<script>alert(1)</script>", "http://example.org", "//example.org",
    "vbscript:x", "file:///c:/x", "https://user:pass@example.org", "https://localhost/x", "not a link", "", null, {}, "https://example.org/" + "a".repeat(600)]) {
    assert.equal(safeUrl(bad), "", String(bad));
  }
});

test("a hostile maker file cannot put a script, a bad link or a huge text on the page", () => {
  const market = normalizeMarket({
    maker: { name: "<img src=x onerror=alert(1)>", tagline: "x".repeat(5000), contact: "javascript:alert(1)" },
    support: [{ name: "Pay", url: "javascript:alert(1)" }, { name: "\u202eevil", url: "https://example.org/pay" }, "junk", null],
    projects: {
      Tool: { name: "<script>alert(1)</script>", price: "$5", buy: "data:text/html,x", url: "http://plain.example.org",
        listings: [{ site: "Product Hunt", status: "live", date: "2026-13-45", url: "javascript:void(0)" }, { status: "no site" }, 5] },
      "../../etc": { name: "path" }, __proto__: { name: "proto" },
    },
    extra: "dropped",
  });
  assert.equal(market.maker.contact, "");
  assert.ok(market.maker.tagline.length <= 160);
  assert.deepEqual(market.support, [{ name: "evil", url: "https://example.org/pay" }]);
  assert.deepEqual(Object.keys(market.projects), ["tool"]);
  const tool = market.projects.tool;
  assert.equal(tool.buy, "");
  assert.equal(tool.url, "");
  assert.deepEqual(tool.listings, [{ site: "Product Hunt", status: "live", date: "", url: "" }]);
  assert.equal(tool.name, "<script>alert(1)</script>", "kept as text: the page shows it with textContent, never as HTML");
  for (const junk of [null, 5, "text", [], { projects: [] }, { projects: "x" }]) assert.deepEqual(normalizeMarket(junk).projects, {});
  assert.equal({}.name, undefined, "no prototype pollution");
});

test("the page never writes data as HTML", () => {
  for (const file of ["app.js", "card.js", "core.js"]) {
    const source = read(file);
    assert.doesNotMatch(source, /innerHTML|outerHTML|insertAdjacentHTML|document\.write|\beval\(|new Function/, file);
  }
  const page = read("index.html");
  assert.match(page, /Content-Security-Policy/);
  assert.doesNotMatch(page, /<script(?![^>]*\bsrc=)[^>]*>|\son[a-z]+=|style=/i, "no inline script, handler or style");
});

test("a stall: totals are sums, forks of other people's work are left out, the maker's file wins over GitHub's text", () => {
  const repos = [repo("alpha", { stargazers_count: 3, forks_count: 1, homepage: "https://alpha.example.org" }), repo("beta", { stargazers_count: 10 }),
    repo("gamma", { archived: true }), repo("copy", { fork: true, stargazers_count: 99 }), repo("hidden", { private: true })];
  const market = { maker: { tagline: "Tools for shops" }, projects: {
    Alpha: { name: "Alpha Pro", price: "$12 once", buy: "https://pay.example.org/alpha", listings: [{ site: "Product Hunt", status: "live", date: "2026-11-20", url: "https://www.producthunt.com/posts/alpha" }] },
    beta: { price: "free", listings: [{ site: "Product Hunt", status: "scheduled", date: "2026-12-09" }, { site: "TinyLaunch", status: "booked" }] },
    ghost: { name: "not a repo" },
  } };
  const stall = buildStall(USER, repos, market, [{ name: "Ko-fi", url: "https://ko-fi.com/ann" }]);
  assert.deepEqual(stall.projects.map((project) => project.repo), ["beta", "alpha", "gamma"]);
  assert.deepEqual({ ...stall.totals, sites: undefined }, { projects: 3, stars: 13, forks: 1, free: 1, paid: 1, live: 1, listed: 2, sites: undefined });
  assert.deepEqual(stall.totals.sites, [{ site: "Product Hunt", count: 2 }, { site: "TinyLaunch", count: 1 }]);
  const alpha = stall.projects[1];
  assert.equal(alpha.name, "Alpha Pro");
  assert.deepEqual(alpha.price, { kind: "paid", label: "$12 once" });
  assert.equal(alpha.buy, "https://pay.example.org/alpha");
  assert.equal(stall.maker.tagline, "Tools for shops");
  assert.equal(stall.maker.name, "Ann Lee");
  assert.deepEqual(stall.support, [{ name: "Ko-fi", url: "https://ko-fi.com/ann" }]);
  assert.equal(stall.projects[2].price.label, "Price not set");
  assert.equal(listingText(alpha.listings[0]), "Product Hunt · live · 20 Nov 2026");
  assert.equal(listingText({ site: "TinyLaunch", status: "scheduled", date: "", url: "" }), "TinyLaunch · scheduled · no link yet");
});

test("what the maker offers comes before plain repos, however many stars those have", () => {
  const repos = [repo("famous", { stargazers_count: 900 }), repo("shop-item"), repo("listed-item", { stargazers_count: 1 })];
  const market = { projects: { "shop-item": { price: "USD 5" }, "listed-item": { listings: [{ site: "Product Hunt", status: "live" }] } } };
  assert.deepEqual(buildStall(USER, repos, market, []).projects.map((project) => project.repo), ["listed-item", "shop-item", "famous"]);
  assert.deepEqual(buildStall(USER, repos, null, []).projects.map((project) => project.repo), ["famous", "listed-item", "shop-item"]);
});

test("a maker with no file still gets a full stall", () => {
  const stall = buildStall(USER, [repo("one", { stargazers_count: 2 })], null, []);
  assert.equal(stall.hasMarket, false);
  assert.equal(stall.projects.length, 1);
  assert.equal(stall.totals.paid + stall.totals.free, 0);
  assert.deepEqual(buildStall(null, null, null).projects, []);
});

test("prices keep the maker's words", () => {
  assert.equal(priceOf("free").kind, "free");
  assert.equal(priceOf("$0").kind, "free");
  assert.deepEqual(priceOf("Rp 25.000 / month"), { kind: "paid", label: "Rp 25.000 / month" });
  assert.equal(priceOf("").kind, "unset");
  for (const words of ["$5 or free", "USD 9 or Free", "Pay what you want", "pay what you like, from $2", "Name your price"]) assert.deepEqual(priceOf(words), { kind: "choice", label: words });
  for (const words of ["$5", "Free trial, then $9", "Freemium", "$5 for freelancers"]) assert.equal(priceOf(words).kind, "paid", words);
});

test("a price the buyer may skip: free to use and priced at once, and paying never replaces opening", () => {
  const repos = [repo("tool", { homepage: "https://tool.example.org" }), repo("sold", { homepage: "https://sold.example.org" }), repo("gift")];
  const stall = buildStall(USER, repos, { projects: {
    tool: { price: "$5 or free", buy: "https://github.com/sponsors/ann/sponsorships?frequency=one-time&amount=5" },
    sold: { price: "$12", buy: "https://pay.example.org/sold" }, gift: { price: "free" } } });
  assert.equal(stall.totals.free, 2, "the free one and the pay-what-you-want one");
  assert.equal(stall.totals.paid, 2, "the sold one and the pay-what-you-want one");
  assert.deepEqual(filterProjects(stall.projects, { show: "free" }).map((p) => p.repo).sort(), ["gift", "tool"]);
  assert.deepEqual(filterProjects(stall.projects, { show: "priced" }).map((p) => p.repo).sort(), ["sold", "tool"]);
  const page = read("app.js");
  assert.match(page, /const sold = project\.buy && !choice;/);
  assert.match(page, /class: sold \? "button plain" : "button", href: project\.page, text: "Open"/, "Open stays the main button unless the project is sold");
  assert.match(page, /project\.buy && choice && el\("a", \{ class: "button plain", href: project\.buy, text: "Pay the maker" \}\)/);
});

test("the badge and the link to post", () => {
  const base = "https://juw12.github.io/makerstall/?u=Ann&x=1#top";
  assert.equal(badgeMarkdown(base, "Ann"), "[![My stall on Makerstall](https://juw12.github.io/makerstall/badge.svg)](https://juw12.github.io/makerstall/?u=Ann)");
  assert.equal(badgeMarkdown(base, "ann)](https://evil.example"), "", "only a real GitHub name gets into the Markdown");
  assert.equal(shareLink(base, "Ann", ["ann"]), "https://juw12.github.io/makerstall/s/ann/");
  assert.equal(shareLink(base, "Ann", []), "https://juw12.github.io/makerstall/?u=Ann");
  assert.equal(shareLink(base, "Ann", "ann"), "https://juw12.github.io/makerstall/?u=Ann", "a broken list is no list");
  assert.equal(shareLink(base, "../x", ["../x"]), "");
  const badge = read("badge.svg");
  assert.ok(badge.length < 4000 && badge.includes("<title>My stall on Makerstall</title>"));
  assert.doesNotMatch(badge, /<script|\son[a-z]+=|href=|<image|<foreignObject|url\(/i, "a plain picture: no script, link or outside file");
  const shared = JSON.parse(read("s/index.json"));
  assert.ok(shared.includes("juw12"));
  for (const name of shared) {
    assert.ok(validName(name) && name === name.toLowerCase(), name);
    const page = read(`s/${name}/index.html`);
    assert.ok(page.includes(`<meta property="og:image" content="https://juw12.github.io/makerstall/s/${name}/card.png">`), name);
    assert.match(page, new RegExp(`<meta http-equiv="refresh" content="0; url=\\.\\./\\.\\./\\?u=${name}">`, "i"), name);
    assert.doesNotMatch(page, /<script|\son[a-z]+=|style=/i, name);
    const picture = readFileSync(new URL(`../s/${name}/card.png`, import.meta.url));
    assert.equal(picture.readUInt32BE(16), 1200, "link previews want 1200 x 630");
    assert.equal(picture.readUInt32BE(20), 630);
  }
  for (const file of ["s/index.json", "badge.svg"]) assert.ok(read("sw.js").includes(`"${file}"`), `${file} in the offline list`);
});

test("filters", () => {
  const stall = buildStall(USER, [repo("alpha", { homepage: "https://a.example.org", pushed_at: "2026-12-01T00:00:00Z" }), repo("beta", { stargazers_count: 4 })],
    { projects: { alpha: { price: "$3" }, beta: { price: "free" } } });
  assert.deepEqual(filterProjects(stall.projects, { show: "priced" }).map((p) => p.repo), ["alpha"]);
  assert.deepEqual(filterProjects(stall.projects, { show: "free" }).map((p) => p.repo), ["beta"]);
  assert.deepEqual(filterProjects(stall.projects, { show: "live" }).map((p) => p.repo), ["alpha"]);
  assert.deepEqual(filterProjects(stall.projects, { query: "BET" }).map((p) => p.repo), ["beta"]);
  assert.deepEqual(filterProjects(stall.projects, { sort: "newest" }).map((p) => p.repo), ["alpha", "beta"]);
  assert.deepEqual(filterProjects(stall.projects, {}).map((p) => p.repo), ["beta", "alpha"]);
});

test("funding file: the forms GitHub allows", () => {
  const text = 'github: [ann, "bob"]\nko_fi: ann # my page\ncustom:\n  - https://trakteer.id/ann\n  - "paypal.me/ann"\n  - javascript:alert(1)\npatreon: bad name!\nunknown: x\n';
  assert.deepEqual(parseFunding(text), [
    { name: "GitHub Sponsors", url: "https://github.com/sponsors/ann" }, { name: "GitHub Sponsors", url: "https://github.com/sponsors/bob" },
    { name: "Ko-fi", url: "https://ko-fi.com/ann" }, { name: "Trakteer", url: "https://trakteer.id/ann" }, { name: "PayPal", url: "https://paypal.me/ann" },
  ]);
  assert.deepEqual(parseFunding(""), []);
  assert.deepEqual(parseFunding(null), []);
});

test("asking the maker opens an issue on the project, and only where issues are on", () => {
  const stall = buildStall(USER, [repo("my tool"), repo("closed", { has_issues: false }), repo("old", { archived: true })], null);
  const links = Object.fromEntries(stall.projects.map((project) => [project.repo, askLink("ann", project)]));
  assert.ok(links["my tool"].startsWith("https://github.com/ann/my%20tool/issues/new?title=Question%20about%20my%20tool"));
  assert.equal(safeUrl(links["my tool"]), links["my tool"]);
  assert.equal(links.closed, "");
  assert.equal(links.old, "");
  assert.equal(askLink("bad name", stall.projects[0]), "");
});

test("directory: a maker is listed under the name that opened the issue; the wanted board is text and https links", () => {
  const issues = [
    { title: "Join the directory", user: { login: "bob" }, labels: [{ name: "maker" }], html_url: "https://github.com/juw12/makerstall/issues/2" },
    { title: "Join: list torvalds please", user: { login: "bob" }, labels: [{ name: "maker" }] },
    { title: "Wanted: <b>a timer</b> for classes", user: { login: "cy" }, labels: ["wanted"], html_url: "https://github.com/juw12/makerstall/issues/3", created_at: "2026-12-04T01:00:00Z", comments: 2 },
    { title: "Wanted: bad link", user: { login: "cy" }, labels: [{ name: "wanted" }], html_url: "javascript:alert(1)" },
    { title: "a pull request", user: { login: "dee" }, labels: [{ name: "maker" }], pull_request: {} },
    { title: "no label", user: { login: "eve" }, labels: [] }, null,
  ];
  const board = readBoard(issues, [{ login: "juw12", note: "Built Makerstall" }, { login: "not valid!" }]);
  assert.deepEqual(board.makers, [{ login: "juw12", note: "Built Makerstall" }, { login: "bob", note: "" }]);
  assert.deepEqual(board.wanted, [{ title: "<b>a timer</b> for classes", url: "https://github.com/juw12/makerstall/issues/3", by: "cy", day: "2026-12-04", replies: 2 }]);
  assert.deepEqual(readBoard(null, null), { makers: [], wanted: [] });
});

test("failures say what happened and when to retry", () => {
  assert.match(limitMessage(404), /no user/);
  assert.match(limitMessage(403, 1000 + 25 * 60, 1000 * 1000), /in 25 minutes/);
  assert.match(limitMessage(429, 0), /later/);
  assert.match(limitMessage(0), /connection/);
});

test("text cleaning removes control and direction characters", () => {
  assert.equal(clean("a\u0000b\u202ec\n\n d"), "a b c d");
  assert.equal(clean("x".repeat(300), 10).length, 10);
  assert.equal(clean({}), "");
});

test("version history: the newest entry is the running build, and the offline copy is named after it", () => {
  const releases = JSON.parse(read("versions.json")).releases;
  assert.equal(releases[0].build, BUILD);
  assert.match(read("sw.js"), new RegExp(`const CACHE = "makerstall-b${BUILD}"`));
  for (const file of ["styles.css", "app.js", "core.js", "card.js"]) assert.match(read("sw.js"), new RegExp(`"${file.replace(".", "\\.")}\\?v=${BUILD}"`), file);
  assert.match(read("index.html"), new RegExp(`app\\.js\\?v=${BUILD}"`));
  assert.match(read("app.js"), /versions\.json/);
});

test("the hosted market file passes the same checks as anybody's", () => {
  const raw = JSON.parse(read("makers/juw12.json"));
  const market = normalizeMarket(raw);
  assert.equal(Object.keys(market.projects).length, Object.keys(raw.projects).length);
  for (const [name, project] of Object.entries(raw.projects)) {
    const kept = market.projects[name.toLowerCase()];
    assert.equal(kept.listings.length, project.listings.length, name);
    if (project.url) assert.equal(kept.url, new URL(project.url).href, name);
    for (const [index, entry] of project.listings.entries()) if (entry.date) assert.equal(kept.listings[index].date, entry.date, name);
  }
  assert.equal(market.support.length, raw.support.length);
});

test("the list of hosted files names every file in makers/, and nothing else", () => {
  // Cairn's Projects page reads makers/index.json first, so it never asks for a file that is not there.
  const listed = JSON.parse(read("makers/index.json")).makers;
  const files = readdirSync(new URL("../makers/", import.meta.url)).filter((name) => name.endsWith(".json") && name !== "index.json").map((name) => name.slice(0, -5));
  assert.deepEqual([...listed].sort(), files.sort());
  for (const name of listed) assert.ok(validName(name) && name === name.toLowerCase(), name);
});

test("links to Cairn: a maker's ranking and one project's page, for real names only", () => {
  assert.equal(CAIRN_SITE, "https://juw12.github.io/cairn/");
  assert.equal(cairnLink("ann"), "https://juw12.github.io/cairn/#/projects/ann");
  assert.equal(cairnLink("ann", "tool"), "https://juw12.github.io/cairn/#/projects/ann/tool");
  assert.equal(cairnLink("ann", "ann.github.io"), "https://juw12.github.io/cairn/#/projects/ann/ann.github.io");
  for (const bad of ["", "-ann", "ann/x", "<script>", null]) assert.equal(cairnLink(bad, "tool"), "", String(bad));
  for (const bad of ["a/b", "a b", "..", ".", "a?b", "a#b", "<b>", "x".repeat(101), null, 7]) assert.equal(cairnLink("ann", bad), "", String(bad));
  // Every project on a stall gets one: the name is the repo's, never the display name from the maker's file.
  const stall = buildStall(USER, [repo("tool")], { projects: { tool: { name: "The <b>Tool</b>", price: "$5" } } });
  assert.equal(cairnLink(stall.maker.login, stall.projects[0].repo), "https://juw12.github.io/cairn/#/projects/ann/tool");
});

test("the look: fonts come from this site only, each one exists and is kept for offline use", () => {
  const styles = read("styles.css");
  const files = [...styles.matchAll(/url\("([^"]+)"\)/g)].map((match) => match[1]);
  assert.ok(files.length >= 2, "two typefaces");
  for (const file of files) {
    assert.match(file, /^fonts\/[\w-]+\.woff2$/, file);
    assert.ok(readFileSync(new URL("../" + file, import.meta.url)).length > 1000, file);
    assert.ok(read("sw.js").includes(`"${file}"`), `${file} in the offline list`);
  }
  assert.doesNotMatch(styles + read("index.html"), /fonts\.googleapis|fonts\.gstatic|@import/);
  for (const name of ["--card-back", "--card-text", "--card-accent", "--display", "--body"]) assert.ok(styles.includes(name + ":"), name);
});

test("a maker who is not in the directory can be told so", () => {
  const board = readBoard([{ user: { login: "Ann" }, labels: [{ name: "maker" }] }], [{ login: "juw12", note: "" }]);
  assert.equal(onTheFloor(board, "ann"), true);
  assert.equal(onTheFloor(board, "JUW12"), true);
  assert.equal(onTheFloor(board, "bob"), false);
  assert.equal(onTheFloor(null, "bob"), false);
  assert.equal(onTheFloor(board, ""), false);
  const page = read("index.html");
  assert.match(page, /id="claim" hidden/);
  assert.match(read("app.js"), /claim-link/);
});

test("screens: an address names one screen, and anything odd is the start", () => {
  assert.deepEqual(viewOf(""), { view: "home", login: "" });
  assert.deepEqual(viewOf("?v=makers"), { view: "makers", login: "" });
  assert.deepEqual(viewOf("?v=wanted"), { view: "wanted", login: "" });
  assert.deepEqual(viewOf("?v=guide"), { view: "guide", login: "" });
  for (const odd of ["?v=", "?v=admin", "?v=__proto__", "?v=constructor", "?v=home", "?x=1", null, undefined, 7]) assert.equal(viewOf(odd).view, "home", String(odd));
  assert.deepEqual(viewOf("?u=ann"), { view: "stall", login: "ann" });
  assert.deepEqual(viewOf("?u=ann&v=makers"), { view: "stall", login: "ann" }, "a stall wins over a screen");
  for (const bad of ["?u=", "?u=-ann", "?u=a/b", "?u=<script>"]) assert.deepEqual(viewOf(bad), { view: "badname", login: "" }, bad);
});

test("screens: every menu entry has a link, and the page has a section and a menu line for each", () => {
  assert.deepEqual(Object.keys(VIEWS), ["home", "makers", "wanted", "guide"]);
  assert.equal(viewLink("home"), "./");
  assert.equal(viewLink("makers"), "?v=makers");
  assert.equal(viewLink("nowhere"), "./");
  const page = read("index.html");
  for (const view of Object.keys(VIEWS)) {
    assert.ok(page.includes(`href="${viewLink(view)}" data-view="${view}"`), `menu line for ${view}`);
    assert.ok(page.includes(`<section id="${view === "home" ? "home" : view + "-view"}" hidden>`), `section for ${view}`);
    assert.equal(viewOf(viewLink(view).replace("./", "")).view, view);
  }
  assert.equal([...page.matchAll(/<h1[\s>]/g)].length, 6, "one h1 in each of the six sections");
  assert.match(page, /<body class="app">/);
  assert.match(page, /id="menu-open" aria-controls="side" aria-expanded="false"/);
});

test("the menu's memory: newest first, one line per maker, real names only, never more than asked", () => {
  let list = [];
  for (const name of ["ann", "bob", "cat", "dan", "eve", "fay"]) list = rememberStall(list, name, name.toUpperCase());
  assert.deepEqual(list.map((entry) => entry.login), ["fay", "eve", "dan", "cat", "bob"]);
  list = rememberStall(list, "CAT", "Cat Again");
  assert.deepEqual(list.map((entry) => entry.login), ["CAT", "fay", "eve", "dan", "bob"]);
  assert.equal(list[0].name, "Cat Again");
  assert.deepEqual(rememberStall(list, "not a name"), list, "a bad name changes nothing");
  assert.equal(rememberStall([], "ann")[0].name, "ann", "no display name: the GitHub name is shown");
  assert.equal(rememberStall([], "ann", "x".repeat(300))[0].name.length, 60);
});

test("the menu's memory: whatever is in storage, only clean lines come back", () => {
  for (const junk of [null, undefined, "text", 7, {}, [null, 1, "x", {}, { login: 5 }, { login: "<b>" }, { login: "a/b" }]]) assert.deepEqual(readRecent(junk), [], JSON.stringify(junk));
  const kept = readRecent([{ login: "ann", name: "Ann\u202eLee\u0000" }, { login: "ANN" }, { login: "bob", name: 12 }, { login: "javascript:alert(1)" }]);
  assert.deepEqual(kept, [{ login: "ann", name: "Ann Lee" }, { login: "bob", name: "12" }]);
  assert.equal(pinnedName("ann"), "ann");
  for (const junk of [null, "", 5, {}, "a b", "<img>"]) assert.equal(pinnedName(junk), "", JSON.stringify(junk));
});

test("the app frame is only on the app's own page: the share pages keep the plain page", () => {
  const styles = read("styles.css");
  for (const rule of styles.match(/@media \(min-width: 1120px\) \{[\s\S]*?\n\}/)[0].split("\n").slice(1, -1)) {
    if (/display: grid|position: sticky|border-left/.test(rule)) assert.match(rule, /^\s*body\.app/, rule.trim().slice(0, 60));
  }
  assert.doesNotMatch(read("s/juw12/index.html"), /class="app"/);
});
