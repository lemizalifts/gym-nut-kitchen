/* node tests/run.js   No Google and no real sheet: the files are served from disk and Google Sheets is a small copy in memory. */
const { chromium } = require("playwright"), fs = require("fs"), path = require("path");
const ROOT = path.resolve(__dirname, ".."), HOST = "http://kitchen.test/", ID = "s".repeat(44);
require("../food.js");
const TYPE = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".woff2": "font/woff2", ".webmanifest": "application/manifest+json" };
let bad = 0, made = 0; const check = (name, ok, extra) => { console.log((ok ? "PASS " : "FAIL ") + name + (ok || extra === undefined ? "" : "  " + JSON.stringify(extra))); if (!ok) bad++; };

const sheet = () => ({ tabs: [{ title: "Log", sheetId: 1, rows: [["mine"]] }], mode: "ok", calls: [] });
function google(s, req) {
  const url = decodeURIComponent(req.url()), body = req.postDataJSON(), json = (o, status = 200) => ({ status, contentType: "application/json", body: JSON.stringify(o) });
  s.calls.push(req.method() + " " + url.replace(/^.*spreadsheets/, ""));
  const tabOf = r => s.tabs.find(t => t.title === /^'(.*)'!/.exec(r)[1].replace(/''/g, "'"));
  if (s.mode === "busy") return json({ error: { message: "quota" } }, 429);
  if (s.mode === "portal") return { status: 200, contentType: "text/html", body: "<h1>Hotel Wi-Fi</h1>" };
  if (s.mode === "gone") return json({ error: { message: "Requested entity was not found." } }, 404);
  if (/spreadsheets$/.test(url)) return json({ spreadsheetId: "n".repeat(40) + ++made });
  if (s.mode === "slowread" && /batchGet/.test(url) && !/A1:[A-Z]1\b/.test(url)) return null;
  if (s.mode === "cut") return { status: 200, contentType: "application/json", body: "{\"she" };
  if (/fields=/.test(url)) return json({ sheets: s.tabs.map(t => ({ properties: { title: t.title, sheetId: t.sheetId } })) });
  if (/:batchUpdate/.test(url)) { if (s.race) { s.race = 0; google(s, req); } if (body.requests.some(r => r.addSheet && s.tabs.some(t => t.sheetId === r.addSheet.properties.sheetId))) return json({ error: { message: "already exists" } }, 400); for (const r of body.requests) { if (r.addSheet) s.tabs.push({ title: r.addSheet.properties.title, sheetId: r.addSheet.properties.sheetId, rows: [] });
    if (r.updateCells) s.tabs.find(t => t.sheetId === r.updateCells.start.sheetId).rows[0] = r.updateCells.rows[0].values.map(v => v.userEnteredValue.stringValue); } return json({ replies: [] }); }
  if (/:append/.test(url)) { const t = tabOf(/values\/(.*):append/.exec(url)[1]); if (s.busyTab === t.title) return json({ error: { message: "quota" } }, 429); if (body.values.flat().some(v => v !== null && typeof v === "object")) return json({ error: { message: "Invalid values" } }, 400); if (!/valueInputOption=RAW/.test(url)) throw new Error("not RAW"); t.rows.push(...body.values);
    return s.mode === "lost" ? null : json({}); }
  if (/batchGet/.test(url) && [...url.matchAll(/ranges=([^&]*)/g)].some(m => !tabOf(m[1]))) return json({ error: { message: "Unable to parse range" } }, 400);
  if (/batchGet/.test(url)) return json({ valueRanges: [...url.matchAll(/ranges=([^&]*)/g)].map(m => { const t = tabOf(m[1]); return t ? { values: /[A-Z]1$/.test(m[1]) ? t.rows.slice(0, 1) : t.rows } : null; }) });
  throw new Error("no answer for " + url);
}
async function phone(browser, s, opt = {}) {
  const ctx = await browser.newContext({ viewport: { width: opt.w || 390, height: 844 }, serviceWorkers: "block" }), page = await ctx.newPage(), errs = [];
  page.on("pageerror", e => errs.push(String(e))); page.on("console", m => { if (m.type() === "error" && !/Failed to load|net::/.test(m.text())) errs.push(m.text()); });
  await ctx.route("**/*", r => { const u = new URL(r.request().url());
    if (u.hostname === "sheets.googleapis.com") { if (s.mode === "off") return r.abort(); const a = google(s, r.request()); return a ? r.fulfill(a) : r.abort(); }
    const f = path.join(ROOT, u.pathname === "/" ? "index.html" : u.pathname); if (u.origin + "/" !== HOST || !fs.existsSync(f)) return r.fulfill({ status: 404, body: "" });
    r.fulfill({ status: 200, contentType: TYPE[path.extname(f)], body: fs.readFileSync(f) }); });
  const keys = Object.assign({ "gk.dob": opt.dob === undefined ? "1990-05-01" : opt.dob, "gk.guardian": true }, opt.signed === false ? {} : { "gk.auth": { token: "t", exp: 4102444800000 } }, opt.sheet === false ? {} : { "gk.sheet": ID }, opt.keys);
  await page.addInitScript(k => { if (sessionStorage.seeded) return; sessionStorage.seeded = 1; for (const x in k) if (k[x] !== null) localStorage.setItem(x, JSON.stringify(k[x])); }, keys);
  if (opt.now) await page.clock.install({ time: new Date(opt.now) });
  await page.goto(HOST + (opt.hash || ""));
  page.on("dialog", d => d.accept());
  const p = { page, ctx, errs, idle: async () => { await page.waitForTimeout(60); for (let calm = 0; calm < 3;) { calm = await page.evaluate(() => Store.working).catch(() => true) ? 0 : calm + 1; await page.waitForTimeout(40); } }, text: () => page.innerText("#view"), queue: () => page.evaluate(() => Store.queue().length) };
  await p.idle(); return p;
}
async function log(p, food, grams, meal = "Lunch") {
  await p.page.evaluate(() => { location.hash = "#food"; }); await p.page.waitForSelector("#q");
  await p.page.click(`[data-act=meal][data-meal=${meal}]`); await p.page.fill("#q", food); await p.page.waitForSelector("[data-act=pick]");
  await p.page.click("[data-act=pick]"); await p.page.fill("#amt", String(grams)); await p.page.click("#f .btn:not(.alt)"); await p.idle();
}
const rowsOf = (s, t = "Kitchen log") => s.tabs.find(x => x.title === t).rows.slice(1);

const TESTS = {
  async names() {
    (0, eval)(fs.readFileSync(ROOT + "/config.js", "utf8")); const m = JSON.parse(fs.readFileSync(ROOT + "/manifest.webmanifest")), h = fs.readFileSync(ROOT + "/index.html", "utf8"), K = globalThis.KITCHEN;
    check("name is the same in config, manifest and page", m.name === K.name && m.short_name === K.short && h.includes(`<title>${K.name}</title>`) && h.includes(`content="${K.short}"`));
    const sw = fs.readFileSync(ROOT + "/sw.js", "utf8"), shell = eval(/const SHELL = (\[[\s\S]*?\]);/.exec(sw)[1]);
    check("every offline file exists", shell.every(f => fs.existsSync(path.join(ROOT, f))));
    check("every script and style is kept offline", [...h.matchAll(/(?:src|href)="([^"#]+)"/g)].every(x => shell.includes(x[1])));
    check("sw.js has the build code of these files (node tools/stamp.js)", sw.includes(`"${require("../tools/stamp.js").build()}"`));
  },
  async maths() {
    const F = globalThis.Food;
    const cases = { "150": 150, "72,5": 72.5, "1,200": 1200, "2 000": 2000, "150 g": 150, "1.200,5": 1200.5, ".5": .5, "": null, "abc": null, "80-85": null, "-5": null, "1e9": null, "5 apples": null, "1.5 kg": 1500, "0,125": .125, "300 kcal": null, "0": 0 };
    for (const [t, v] of Object.entries(cases)) check(`numIn "${t}"`, F.numIn(t) === v, F.numIn(t));
    check("150 g of 165 kcal", F.forGrams({ kcal: 165, p: 31, c: 0, f: 3.6, fib: null }, 150).kcal === 248 && F.forGrams({ fib: null }, 150).fib === null);
    check("unknown values: none known, some known", F.total([{ fib: null }]).fib === null && F.total([{ fib: null }, { fib: 4 }]).fib === 4 && F.total([{ fib: null }, { fib: 4 }]).part.join() === "fib");
    check("search: other alphabets and odd words", F.search([{ name: "寿司" }], "寿司").length === 1 && F.search([{ name: "Борщ" }], "борщ").length === 1 && F.search([{ name: "x" }], "constructor").length === 0);
    check("age on the birthday and the day before", F.ageOn("2010-12-22", "2026-12-22") === 16 && F.ageOn("2010-12-23", "2026-12-22") === 15 && F.ageOn("2030-01-01", "2026-12-22") === null);
    check("days across a clock change and a leap day", F.addDays("2026-10-25", 1) === "2026-10-26" && F.addDays("2026-03-29", -1) === "2026-03-28" && F.addDays("2028-02-28", 1) === "2028-02-29");
    const L = JSON.parse(fs.readFileSync(ROOT + "/foods.json")).map(F.fromUsda);
    for (const [q, rx] of [["banana", /^Banana$/], ["chicken breast", /^Chicken breast, no skin/], ["chicken", /^Chicken (breast|thigh)/], ["courgette", /zucchini/i], ["aubergine", /^Eggplant/], ["eggs", /^Egg, /], ["porridge", /^Porridge oats/], ["oats", /^Porridge oats/], ["broccoli", /^Broccoli, /], ["brown rice", /^Brown rice/], ["prawns", /^Prawns/], ["shrimp", /shrimp/i], ["beef mince", /^Beef mince/], ["strawberries", /^Strawberries$/], ["yoghurt", /yoghurt/], ["yogurt", /yogh?urt/i], ["wholemeal bread", /^Wholemeal/], ["tomatoes", /^Tomato$/], ["semi skimmed milk", /^Semi-skimmed milk/], ["cheddar", /cheddar/i]]) { const r = F.search(L, q)[0]; check(`search "${q}"`, r && rx.test(r.name), r && r.name); }
    check("no food has impossible numbers", L.every(f => f.kcal <= 910 && f.p + f.c + f.f <= 102), L.filter(f => !(f.kcal <= 910 && f.p + f.c + f.f <= 102)).slice(0, 3).map(f => f.name));
  },
  async roundTrip(b) {
    const s = sheet(), a = await phone(b, s); await log(a, "chicken breast no skin roasted", 150); await log(a, "banana", 118, "Snacks");
    check("tabs are made and the person's own tab is untouched", s.tabs.map(t => t.title).join() === "Log,Kitchen log,Kitchen foods,Kitchen meals" && s.tabs[0].rows[0][0] === "mine");
    check("two rows reach the sheet, nothing waits", rowsOf(s).length === 2 && await a.queue() === 0, rowsOf(s));
    await a.page.evaluate(() => { location.hash = "#today"; }); await a.idle(); const t = await a.text();
    check("Today shows the total", /353\s*kcal eaten/i.test(t), t.slice(0, 200));
    await a.page.click("[data-act=entry]"); await a.page.fill("#amt", "200"); await a.page.click("#f .btn:not(.alt)"); await a.idle();
    s.tabs[1].rows = [s.tabs[1].rows[0], ...rowsOf(s).reverse()];   // the person sorts the tab
    const c = await phone(b, s); check("a second device shows the changed amount", /435\s*kcal eaten/i.test(await c.text()), (await c.text()).slice(0, 200));
    await c.page.click("[data-act=entry]"); await c.page.click("#rm"); await c.idle(); check("deleted", /105\s*kcal eaten/i.test(await c.text()));
    await c.page.click("#toast button"); await c.idle(); check("undo brings it back", /435\s*kcal eaten/i.test(await c.text()));
    check("no page errors", !a.errs.length && !c.errs.length, [a.errs, c.errs]);
  },
  async lostAnswer(b) {
    const s = sheet(), a = await phone(b, s); s.mode = "lost"; await log(a, "banana", 100); check("change waits after a lost answer", await a.queue() === 1);
    s.mode = "ok"; await a.page.evaluate(() => Store.sync(true)); await a.idle();
    check("sent twice, shown once", rowsOf(s).length >= 2 && await a.queue() === 0 && await a.page.evaluate(() => Store.list("log").length) === 1, rowsOf(s).length);
  },
  async noSignal(b) {
    for (const mode of ["off", "portal", "busy"]) { const s = sheet(); s.mode = mode; const a = await phone(b, s); await log(a, "banana", 100);
      check(mode + ": the food is kept and waits", await a.queue() === 1 && /waiting|busy/i.test(await a.page.innerText("#banner")));
      await a.page.reload(); await a.idle(); check(mode + ": still there after a reload", await a.queue() === 1);
      s.mode = "ok"; await a.page.evaluate(() => Store.sync(true)); await a.idle(); check(mode + ": saved later", rowsOf(s).length === 1 && await a.queue() === 0 && await a.page.innerText("#banner") === ""); }
  },
  async sheets(b) {
    let s = sheet(), a = await phone(b, s, { sheet: false }); await log(a, "banana", 100); check("works with no sheet", await a.queue() === 1);
    await a.page.evaluate(() => { location.hash = "#me"; }); await a.page.click("[data-act=newsheet]"); await a.idle(); check("a new sheet gets what was logged before", rowsOf(s).length === 1 && await a.queue() === 0);
    s = sheet(); a = await phone(b, s, { sheet: false, hash: "#me", keys: { "gl.settings": { sheetId: ID } } }); await a.page.click("[data-act=gymsheet]"); await a.idle(); check("the gym app's sheet can be used", s.tabs.length === 4);
    s = sheet(); s.mode = "gone"; a = await phone(b, s, { sheet: false, hash: "#me" }); await a.page.fill("#link", "https://docs.google.com/spreadsheets/d/" + ID + "/edit"); await a.page.click("[data-act=linksheet]"); await a.idle();
    check("a sheet that cannot be opened is not connected", await a.page.evaluate(() => !Store.get("sheet")) && /cannot open/.test(await a.page.innerText("#banner")));
    s = sheet(); a = await phone(b, s); await log(a, "banana", 100); s.tabs[1].title = "Bob's food"; const c = await phone(b, s); await log(c, "banana", 50);
    check("a renamed tab is still used", s.tabs.length === 4 && rowsOf(s, "Bob's food").length === 2);
    s.tabs[1].rows[0][5] = "changed"; const d = await phone(b, s); check("changed headings stop the read with a reason", /headings/.test(await d.page.innerText("#banner")));
  },
  async ownFood(b) {
    const s = sheet(), a = await phone(b, s, { hash: "#food" }); const x = '=1+1 <img src=x onerror="window.hit=1">';
    await a.page.click("[data-act=foodnew]"); await a.page.fill("#fn", x); await a.page.click("#f .btn"); check("missing numbers are asked for", /number/.test(await a.page.innerText("#fErr")));
    for (const [k, v] of [["kcal", "250"], ["p", "60"], ["c", "50"], ["f", "3"]]) await a.page.fill("#f_" + k, v); await a.page.click("#f .btn"); check("more than 100 g in 100 g is refused", /more than 100/.test(await a.page.innerText("#fErr")));
    await a.page.fill("#f_p", "10,5"); await a.page.click("#f .btn"); await a.page.waitForSelector("#amt"); await a.page.fill("#amt", "40"); await a.page.click("#f .btn"); await a.idle();
    check("own food is saved as plain text and logged", rowsOf(s, "Kitchen foods")[0][1] === x && rowsOf(s, "Kitchen foods")[0][3] === 10.5 && rowsOf(s)[0][5] === 100, rowsOf(s));
    await a.page.evaluate(() => { location.hash = "#today"; }); await a.idle(); check("a food name never runs as code", await a.page.evaluate(() => !window.hit) && (await a.text()).includes("<img"));
    await a.page.click("[data-act=savemeal]"); await a.page.fill("#mn", "Test meal"); await a.page.click("#f .btn"); await a.idle(); await a.page.evaluate(() => { location.hash = "#meals"; }); await a.page.click("[data-act=usemeal]"); await a.page.click("#f [data-m=Dinner]"); await a.page.click("#f .btn:not(.alt)"); await a.idle();
    check("a saved meal is added with one tap", rowsOf(s).length === 2 && rowsOf(s)[1][2] === "Dinner" && rowsOf(s, "Kitchen meals").length === 1); check("no page errors", !a.errs.length, a.errs);
  },
  async ages(b) {
    const s = sheet(), a = await phone(b, s, { dob: null, sheet: false, now: "2026-12-22T12:00:00" }), go = async (dob, g) => { await a.page.fill("#dob", dob); if (g) await a.page.check("#guard"); await a.page.click("#ageForm .btn"); await a.idle(); };
    await go("2014-06-01"); check("under 13 is stopped", /13 or over/.test(await a.page.innerText("#ageErr"))); await go("2010-06-01"); check("13 to 17 needs a guardian's yes", /guardian/.test(await a.page.innerText("#ageErr")));
    await go("2010-06-01", true); await log(a, "banana", 100); await a.page.evaluate(() => { location.hash = "#today"; }); await a.idle(); check("under 18 sees no calorie numbers at first", !/kcal/i.test(await a.text()) && /1 food logged/.test(await a.text()), await a.text());
  },
  async neighbours(b) {
    const s = sheet(), a = await phone(b, s, { hash: "#me", keys: { "gl.queue": [1], "gl.auth": { token: "gym" } } }); await a.page.click("[data-act=signout]"); await a.idle();
    check("sign out leaves the gym app's data alone", await a.page.evaluate(() => localStorage.getItem("gl.queue") === "[1]" && !!localStorage.getItem("gl.auth") && !localStorage.getItem("gk.sheet")));
    const deleted = [], self = { addEventListener: (n, f) => { self[n] = f; }, clients: { claim() {} }, location: { href: HOST } }, caches = { keys: async () => ["gymnut-v336", "kitchen-0", "kitchen-" + require("../tools/stamp.js").build()], delete: async k => deleted.push(k) }; new Function("self", "caches", fs.readFileSync(ROOT + "/sw.js", "utf8"))(self, caches);
    let w; self.activate({ waitUntil: p => { w = p; } }); await w; check("an update leaves the gym app's offline copy alone", deleted.join() === "kitchen-0", deleted);
  },
  async offlineCopy(b) {
    const http = require("http"); let extra = "", srv = http.createServer((q, r) => { const u = q.url.split("?")[0], f = path.join(ROOT, u === "/" ? "index.html" : u); if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { "content-type": TYPE[path.extname(f)] || "text/plain" }); r.end(Buffer.concat([fs.readFileSync(f), Buffer.from(u === "/app.js" ? extra : "")])); }); await new Promise(ok => srv.listen(0, ok)); const url = `http://localhost:${srv.address().port}/`;
    const ctx = await b.newContext(), p = await ctx.newPage(); await p.goto(url); await p.waitForFunction(async () => (await navigator.serviceWorker.getRegistration())?.active && (await caches.keys()).length, null, { timeout: 8000 }); const keys = await p.evaluate(() => caches.keys());
    await p.waitForTimeout(200); srv.closeAllConnections(); srv.close(); await p.goto(url + "#access_token=SECRET"); await p.waitForSelector("#dob"); check("opens with no server", true); check("the sign-in key is not kept in the offline copy", !(await p.evaluate(async k => (await (await caches.open(k)).keys()).map(r => r.url).join(), keys[0])).includes("SECRET"));
    extra = "// login page"; srv = http.createServer((q, r) => { const u = q.url.split("?")[0], f = path.join(ROOT, u === "/" ? "index.html" : u); r.writeHead(200, { "content-type": TYPE[path.extname(f)] || "text/plain" }); r.end(Buffer.concat([fs.existsSync(f) ? fs.readFileSync(f) : Buffer.alloc(0), Buffer.from(u === "/app.js" ? extra : "")])); }); await new Promise(ok => srv.listen(0, ok));
    const c2 = await b.newContext(), p2 = await c2.newPage(); await p2.goto(`http://localhost:${srv.address().port}/`); await p2.waitForTimeout(700); check("files that do not match the build are not installed", (await p2.evaluate(async () => { const k = await caches.keys(); return k.length ? (await (await caches.open(k[0])).keys()).length : 0; })) === 0); srv.closeAllConnections(); srv.close(); await ctx.close(); await c2.close();
  },
  async headings(b) {
    const s = sheet(), a = await phone(b, s); await log(a, "banana", 100); for (const r of s.tabs[1].rows) r.splice(2, 0, "mine"); await log(a, "banana", 50);
    check("nothing is written under wrong headings", rowsOf(s).length === 1 && await a.queue() === 1 && /headings/.test(await a.page.innerText("#banner"))); for (const r of s.tabs[1].rows) r.splice(2, 1);
    await a.page.evaluate(() => Store.sync()); await a.idle(); check("saved when the headings are back", rowsOf(s).length === 2 && await a.queue() === 0);
    s.tabs[1].title = "Food diary"; await log(a, "banana", 70); await a.page.evaluate(() => Store.sync()); await a.idle(); check("a tab renamed while the app is open is found again", rowsOf(s, "Food diary").length === 3 && await a.queue() === 0);
    rowsOf(s, "Food diary")[0][1] = 46377; rowsOf(s, "Food diary")[1][1] = "20/12/2026"; const c = await phone(b, s); check("a date typed in the sheet keeps its day", (await c.page.evaluate(() => Store.list("log").map(x => x.day).sort().slice(0, 2).join())) === "2026-12-20,2026-12-21", await c.page.evaluate(() => Store.list("log").map(x => x.day)));
  },
  async connect(b) {
    let s = sheet(); s.busyTab = "Kitchen foods"; const a = await phone(b, s, { sheet: false }); await log(a, "banana", 100); await a.page.evaluate(() => Store.put("foods", { name: "Mine", kcal: 1, p: 0, c: 0, f: 0 })); await a.page.evaluate(() => Store.newSheet()); await a.idle();
    check("Google busy in the middle of the first connection: the sheet stays connected", rowsOf(s).length === 1 && await a.queue() === 1 && await a.page.evaluate(() => !!Store.get("sheet"))); s.busyTab = ""; await a.page.evaluate(() => Store.sync()); await a.idle(); check("and the rest follows", rowsOf(s, "Kitchen foods").length === 1 && await a.queue() === 0);
    s.mode = "gone"; await log(a, "banana", 60); await a.page.evaluate(() => { location.hash = "#me"; }); await a.idle(); const t = await a.text(); Object.assign(s, sheet()); await a.page.click("[data-act=newsheet]").catch(() => {}); await a.idle();
    check("a deleted sheet: all meals go to the new one", /cannot open your sheet/.test(t) && await a.queue() === 0 && rowsOf(s).length === 2, [rowsOf(s).length, t.slice(0, 80), await a.queue()]);
  },
  async tabRace(b) { const s = sheet(); s.race = 1; const a = await phone(b, s); await log(a, "banana", 100); check("two devices make the tabs at the same moment: one set of tabs, the food is saved", s.tabs.length === 4 && rowsOf(s).length === 1, s.tabs.map(t => t.title)); },
  async slowRead(b) {
    for (const mode of ["slowread", "cut"]) { const s = sheet(), a = await phone(b, s); s.mode = mode; await a.page.evaluate(() => Store.sync(true)); await log(a, "banana", 100); if (mode === "slowread") check("a slow read does not hold back a save", rowsOf(s).length === 1); else { check("a cut-off answer keeps the food waiting", await a.queue() === 1 && /waiting/.test(await a.page.innerText("#banner"))); } }
  },
  async twoWindows(b) {
    const s = sheet(), a = await phone(b, s), p2 = await a.ctx.newPage(); await p2.goto(HOST); await p2.waitForTimeout(250); const add = p => p.evaluate(() => { for (let i = 0; i < 20; i++) Store.put("log", { day: Food.iso(new Date()), meal: "Lunch", name: "x" + i, g: 1, kcal: 1 }); });
    await Promise.all([add(a.page), add(p2)]); for (let i = 0; i < 60 && new Set(rowsOf(s).map(r => r[0])).size < 40; i++) await a.page.waitForTimeout(100); await a.idle(); check("two windows at the same moment: all 40 foods reach the sheet", new Set(rowsOf(s).map(r => r[0])).size === 40 && await a.queue() === 0, [new Set(rowsOf(s).map(r => r[0])).size, await a.queue(), await a.page.evaluate(() => [Store.state, Store.working]), await p2.evaluate(() => [Store.state, Store.working])]);
    await a.page.evaluate(() => { location.hash = "#me"; }); await a.page.click("[data-act=signout]"); await a.idle(); check("sign out clears the other window too", await p2.waitForFunction(() => window.Store && !Store.working && !Store.list("log").length, null, { timeout: 5000 }).then(() => true, () => false));
  },
  async fullStorage(b) {
    const s = sheet(), a = await phone(b, s); await a.page.evaluate(() => { const put = IDBObjectStore.prototype.put; window.fix = () => { IDBObjectStore.prototype.put = put; }; IDBObjectStore.prototype.put = () => { throw new DOMException("full", "QuotaExceededError"); }; });
    s.mode = "off"; await log(a, "banana", 100); check("full storage: the warning stays", /cannot keep/.test(await a.page.innerText("#banner"))); s.mode = "ok"; await a.page.evaluate(() => Store.sync()); await a.idle(); check("full storage: still sent to the sheet", rowsOf(s).length === 1 && await a.queue() === 0);
    s.mode = "off"; await log(a, "banana", 50); await a.page.evaluate(() => fix()); await log(a, "banana", 60); await a.page.reload(); await a.idle(); check("space is back: the foods that waited are kept on the device", await a.queue() === 2, await a.queue());
  },
  async badRows(b) {
    const s = sheet(), a = await phone(b, s); await log(a, "banana", 100); const steak = rowsOf(s)[0][0], evil = "<a id=evil href=https://evil.example>x</a>";
    const items = [null, 5, { name: "Oats", g: evil }, { name: evil, g: 10, kcal: evil, fib: { a: 1 }, id: steak, at: 1 }, { name: "Milk", g: 10, kcal: { toLocaleString: 1 }, id: steak }];
    s.tabs[3].rows.push(["m1", "Meal", JSON.stringify(items), "", 5], ["__proto__", evil, "[null]", "", 5], ["m2", evil, "{}", "", 5]); s.tabs[1].rows.push([], ["x"], ["__proto__", "2026-12-22", "Lunch", evil, evil, evil, evil, evil, evil, evil, evil, evil, "", 9], ["big", 1e300, "", "", 1, "", "", "", "", "", "", "", "", 9]);
    await a.page.reload(); await a.idle(); await a.page.evaluate(() => { location.hash = "#meals"; }); await a.idle(); await a.page.click("[data-act=usemeal][data-id=m1]"); check("text in a shared sheet stays text", await a.page.evaluate(() => !document.querySelector("#evil"))); await a.page.click("#f .btn:not(.alt)"); await a.idle();
    check("a saved meal never replaces a logged food, and the queue moves on", new Set(await a.page.evaluate(() => Store.list("log").map(x => x.id))).size === 3 && await a.queue() === 0, await a.queue()); for (const r of ["today", "food", "me"]) { await a.page.evaluate(h => { location.hash = h; }, r); await a.idle(); } check("no page errors", !a.errs.length && await a.page.evaluate(() => !document.querySelector("#evil")), a.errs);
  },
  async keyboard(b) {
    const s = sheet(), a = await phone(b, s), on = () => a.page.evaluate(() => { const e = document.activeElement; return e.id || e.dataset.act + (e.dataset.meal || e.dataset.n || ""); }); await a.page.evaluate(() => { location.hash = "#food"; }); await a.page.waitForSelector("#q"); await a.page.focus("[data-act=meal][data-meal=Dinner]"); await a.page.keyboard.press("Enter"); check("focus stays on a meal button", await on() === "mealDinner", await on());
    await a.page.fill("#q", "banana"); await a.page.focus("[data-act=pick]"); await a.page.keyboard.press("Enter"); check("the window has a name", await a.page.evaluate(() => document.getElementById(document.querySelector("dialog").getAttribute("aria-labelledby")).textContent) === "Banana"); await a.page.focus("#amt"); await a.page.keyboard.press("Enter"); await a.idle(); check("focus goes back to the food after Add", await on() === "pick", await on());
  },
  async twoYears(b) {
    const s = sheet(), a = await phone(b, s); await a.idle(); for (let i = 0; i < 15000; i++) s.tabs[1].rows.push(["r" + i, Food.addDays("2026-12-20", -Math.floor(i / 20)), "Lunch", "Chicken breast, no skin, roasted", 150, 248, 46.5, 0, 5.4, 0, "USDA", "usda:171477", "", 1e12 + i]);
    let t = Date.now(); await a.page.evaluate(() => Store.sync(true)); const read = Date.now() - t; await a.page.reload(); await a.page.waitForSelector(".tiles, .card"); t = Date.now(); await log(a, "banana", 100); const add = Date.now() - t;
    check(`15,000 rows: first read ${read} ms, one food ${add} ms`, read < 8000 && add < 2500 && await a.page.evaluate(() => Store.list("log").length) === 15001); check("the gym app's storage is not used up", await a.page.evaluate(() => JSON.stringify(localStorage).length) < 2000);
  },
  async midnight(b) {
    const s = sheet(), a = await phone(b, s, { now: "2026-12-22T23:50:00" }); await log(a, "banana", 100, "Snacks"); await a.page.evaluate(() => { location.hash = "#today"; }); await a.page.clock.setSystemTime(new Date("2026-12-23T07:30:00")); await a.page.evaluate(() => document.dispatchEvent(new Event("visibilitychange"))); await a.idle();
    check("an app left open overnight shows the new day", /No food logged/.test(await a.text()) && rowsOf(s)[0][1] === "2026-12-22");
  },
  async screens(b) {
    for (const w of [320, 390, 1280]) { const s = sheet(), a = await phone(b, s, { w, now: "2026-12-22T12:30:00" }); await log(a, "porridge oats", 60, "Breakfast"); await log(a, "banana", 118, "Breakfast"); await log(a, "chicken breast no skin roasted", 150); await log(a, "brown rice cooked", 180);
      for (const r of ["today", "food", "meals", "me"]) { await a.page.evaluate(h => { location.hash = h; }, r); await a.page.waitForTimeout(400); if (r === "food") await a.page.fill("#q", "chicken breast");
        const o = await a.page.evaluate(() => ({ wide: Math.max(document.documentElement.scrollWidth - innerWidth, ...[...document.querySelectorAll('.card *')].map(e => e.getBoundingClientRect().right - e.closest('.card').getBoundingClientRect().right)), small: [...document.querySelectorAll("button,input:not([type=checkbox]),nav a")].filter(e => e.offsetWidth && (e.offsetHeight < 43.5 || e.offsetWidth < 43.5)).map(e => e.outerHTML.slice(0, 60)) }));
        check(`${w}px ${r}: no sideways scroll, all targets 44 px`, o.wide <= 0 && !o.small.length, o); if (process.env.SHOTS) await a.page.screenshot({ path: `${process.env.SHOTS}/${w}-${r}.png` }); }
      if (process.env.SHOTS) { await a.page.evaluate(() => { location.hash = "#food"; }); await a.page.fill("#q", "egg whole raw"); await a.page.click("[data-act=pick]"); await a.page.waitForTimeout(150); await a.page.screenshot({ path: `${process.env.SHOTS}/${w}-amount.png` }); }
      check(w + "px no page errors", !a.errs.length, a.errs); }
  }
};
(async () => {
  const only = process.argv.slice(2), b = await chromium.launch();
  const run = ([n, f]) => f(b).catch(e => check(n + " stopped: " + e.message.split("\n")[0], false)), todo = Object.entries(TESTS).filter(([n]) => !only.length || only.includes(n));
  await Promise.all(todo.filter(([n]) => n !== "twoYears").map(run));
  for (const t of todo.filter(([n]) => n === "twoYears")) await run(t);   // measures time, so nothing else runs beside it
  await b.close(); console.log(bad ? bad + " failed" : "All passed"); process.exit(bad ? 1 : 0);
})();
