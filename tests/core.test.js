import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { BUILD, askLink, buildStall, clean, filterProjects, limitMessage, listingText, normalizeMarket, parseFunding, priceOf, readBoard, safeUrl, validName } from "../core.js";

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
