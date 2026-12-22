/* node tests/run.js   No Google and no real sheet: the files are served from disk and Google Sheets is a small copy in memory. */
const { chromium } = require("playwright"), fs = require("fs"), path = require("path");
const ROOT = path.resolve(__dirname, ".."), HOST = "http://localhost/", ID = "s".repeat(44);
require("../food.js"); require("../plan.js");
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
    if (u.hostname === "world.openfoodfacts.org") { const o = opt.off && opt.off(u); return !o ? r.abort() : r.fulfill(o.status ? o : { status: 200, contentType: "application/json", body: JSON.stringify(o) }); }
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

/* A camera picture of a barcode, as a video file Chromium plays in place of a camera. */
function barcodeVideo(code, file) {
  const L = ["0001101", "0011001", "0010011", "0111101", "0100011", "0110001", "0101111", "0111011", "0110111", "0001011"], inv = s => s.replace(/./g, c => 1 - c), P = ["LLLLLL", "LLGLGG", "LLGGLG", "LLGGGL", "LGLLGG", "LGGLLG", "LGGGLL", "LGLGLG", "LGLGGL", "LGGLGL"][code[0]];
  const bits = "101" + [...code.slice(1, 7)].map((d, i) => P[i] === "L" ? L[d] : [...inv(L[d])].reverse().join("")).join("") + "01010" + [...code.slice(7)].map(d => inv(L[d])).join("") + "101";
  const W = 640, H = 480, y = Buffer.alloc(W * H, 120), x0 = 130, m = 4;
  for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) { const cc = c - (r - 240) * .05, i = Math.floor((cc - x0) / m), paper = cc > x0 - 50 && cc < x0 + 95 * m + 50 && r > 130 && r < 350; if (paper) y[r * W + c] = (r > 150 && r < 330 && bits[i] === "1" ? 45 : 205) + (r * 31 + c * 17) % 23; }
  const frame = Buffer.concat([Buffer.from("FRAME\n"), y, Buffer.alloc(W * H / 2, 128)]); fs.writeFileSync(file, Buffer.concat([Buffer.from(`YUV4MPEG2 W${W} H${H} F10:1 Ip A1:1 C420\n`), ...Array(5).fill(frame)]));
}
const BEANS = { code: "5000157024671", product_name: "Beanz", brands: "Heinz,Kraft", serving_quantity: 200, serving_quantity_unit: "g", nutriments: { "energy-kcal_100g": 81, proteins_100g: 4.8, carbohydrates_100g: 12.6, fat_100g: .2, fiber_100g: 3.9 } };
const GYM = [[{"goal":"lose"},90,32,2620,196,73,295],[{"goal":"lose","sex":"f","cm":165,"days":3,"act":"desk"},70,45,1750,154,49,173],[{"goal":"gain","level":"new"},72,22,3150,115,105,436],[{"goal":"gain","level":"adv","days":6,"mins":90,"act":"hard"},85,28,4140,170,138,555],[{"goal":"stay","sex":"x","days":2},65,50,2090,117,70,248],[{"goal":"recomp","level":"new"},95,30,2720,178,76,331],[{"goal":"recomp","level":"adv"},120,40,3190,214,89,383],[{"goal":"recomp","level":"new","sex":"f","cm":168},60,25,2130,120,59,280],[{"goal":"lose","level":"adv"},95,65,2380,214,66,233],[{"goal":"lose","level":"new"},150,35,3530,178,98,484]];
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
    check("tabs are made and the person's own tab is untouched", s.tabs.map(t => t.title).join() === "Log,Kitchen log,Kitchen foods,Kitchen meals,Kitchen weights,Kitchen plan" && s.tabs[0].rows[0][0] === "mine");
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
    s = sheet(); a = await phone(b, s, { sheet: false, hash: "#me", keys: { "gl.settings": { sheetId: ID } } }); await a.page.click("[data-act=gymsheet]"); await a.idle(); check("the gym app's sheet can be used", s.tabs.length === 6);
    s = sheet(); s.mode = "gone"; a = await phone(b, s, { sheet: false, hash: "#me" }); await a.page.fill("#link", "https://docs.google.com/spreadsheets/d/" + ID + "/edit"); await a.page.click("[data-act=linksheet]"); await a.idle();
    check("a sheet that cannot be opened is not connected", await a.page.evaluate(() => !Store.get("sheet")) && /cannot open/.test(await a.page.innerText("#banner")));
    s = sheet(); a = await phone(b, s); await log(a, "banana", 100); s.tabs[1].title = "Bob's food"; const c = await phone(b, s); await log(c, "banana", 50);
    check("a renamed tab is still used", s.tabs.length === 6 && rowsOf(s, "Bob's food").length === 2);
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
  async tabRace(b) { const s = sheet(); s.race = 1; const a = await phone(b, s); await log(a, "banana", 100); check("two devices make the tabs at the same moment: one set of tabs, the food is saved", s.tabs.length === 6 && rowsOf(s).length === 1, s.tabs.map(t => t.title)); },
  async brandMaths() {
    global.document = {}; eval(fs.readFileSync(ROOT + "/brand.js", "utf8")); const B = globalThis.Brand; delete global.document;
    for (const [t, v] of Object.entries({ "5000157024671": "5000157024671", "5000157024672": "", "5000 1570 2467 1": "5000157024671", "036000291452": "0036000291452", "96385074": "96385074", "04252614": "0042100005264", "05000157024671": "5000157024671", "15000157024678": "15000157024678", "abc": "", "": "", "123": "" })) check(`barcode "${t}"`, B.codeOf(t) === v, B.codeOf(t));
    const f = B.fromOff(BEANS); check("a product is read", f.name === "Heinz Beanz" && f.kcal === 81 && f.fib === 3.9 && f.porG === 200 && B.odd(f) === "", f);
    const n = x => B.fromOff(Object.assign({}, BEANS, { nutriments: Object.assign({}, BEANS.nutriments, x) }));
    const w = x => B.fromOff(Object.assign({}, BEANS, x)); check("a company is not a brand, and a filler serving is not used", w({ brands: "H J Heinz Foods UK Ltd" }).name === "Beanz" && w({ brands: "COCA-COLA SERVICES SA/NV, Coke" }).name === "Coke Beanz" && w({ serving_quantity: 100 }).porG === undefined);
    check("calories from kJ", n({ "energy-kcal_100g": undefined, "energy-kj_100g": 339 }).kcal === 81); check("wrong numbers are noticed", B.odd(n({ "energy-kcal_100g": 738 })) === "odd" && B.odd(n({ fat_100g: undefined })) === "missing" && n({ fat_100g: "" }).f === null && n({ fat_100g: -3 }).f === null);
    check("half an emoji is never kept", B.fromOff(Object.assign({}, BEANS, { brands: "", product_name: "a".repeat(79) + "😀b" })).name.isWellFormed()); check("no name or no barcode: not used", B.fromOff({ code: "5000157024671" }) === null && B.fromOff({ product_name: "x", code: "1" }) === null);
  },
  async barcode() {
    const file = path.join(require("os").tmpdir(), `code-${process.pid}.y4m`); barcodeVideo("5000157024671", file);
    const b = await chromium.launch({ args: ["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream", "--use-file-for-fake-video-capture=" + file] });
    try { const s = sheet(); let asked = 0; const a = await phone(b, s, { hash: "#food", off: u => { asked++; return /5000157024671/.test(u.pathname) ? { status_: 1, product: BEANS } : { status: 404, contentType: "application/json", body: "{}" }; } });
      await a.page.click("[data-act=scan]"); await a.page.waitForSelector("#amt", { timeout: 15000 }); const t = await a.page.innerText("#dlg"); check("the camera reads a barcode and finds the product", /Heinz Beanz/.test(t) && /162/.test(t) && /Open Food Facts/.test(t), t); check("the camera is off after the read", await a.page.evaluate(() => !document.querySelector("video")));
      await a.page.click("#f .btn:not(.alt)"); await a.idle(); const row = rowsOf(s, "Kitchen foods")[0]; check("the product is kept with its source and barcode", row[9] === "Open Food Facts" && row[10] === "5000157024671" && rowsOf(s)[0][5] === 162 && rowsOf(s)[0][11] === row[0], [row, rowsOf(s)]);
      await a.page.click("[data-act=scan]"); await a.page.waitForSelector("#amt", { timeout: 15000 }); check("the second scan needs no internet", asked === 1, asked);
      await a.page.fill("#amt", "40"); await a.page.click("[data-m=Snacks]"); await a.page.click("#fix"); await a.page.fill("#f_kcal", "90"); await a.page.click("#f .btn:not(.alt)"); await a.page.waitForSelector("#amt"); check("changed numbers come back to the same amount and meal", await a.page.inputValue("#amt") === "40" && await a.page.getAttribute("#f [data-m=Snacks]", "aria-pressed") === "true"); await a.page.click("#f .btn:not(.alt)"); await a.idle(); check("and the food is logged", rowsOf(s).length === 2 && rowsOf(s)[1][5] === 36 && rowsOf(s)[1][2] === "Snacks", rowsOf(s));
      const on = () => a.page.evaluate(() => !!document.querySelector("dialog[open] video")); await a.page.evaluate(() => { window.BarcodeDetector = class { static async getSupportedFormats() { return ["ean_13"]; } async detect() { throw Error("unavailable"); } }; }); await a.page.click("[data-act=scan]"); await a.page.waitForSelector("#amt", { timeout: 15000 }); check("a phone reader that does not work is replaced", asked === 1); await a.page.click("[data-act=close]");
      await a.page.evaluate(() => { window.BarcodeDetector = class { static async getSupportedFormats() { return ["ean_13"]; } async detect() { return []; } }; }); await a.page.click("[data-act=scan]"); await a.page.waitForFunction(() => document.querySelector("video")?.srcObject); await a.page.evaluate(() => { window.track = document.querySelector("video").srcObject.getTracks()[0]; Object.defineProperty(document, "hidden", { value: true, configurable: true }); document.dispatchEvent(new Event("visibilitychange")); }); await a.page.waitForTimeout(100); check("the camera goes off when the app is hidden", !await on() && await a.page.evaluate(() => track.readyState) === "ended");
      await a.page.evaluate(() => { delete document.hidden; delete window.BarcodeDetector; }); await a.page.click("[data-act=scan]"); await a.page.click("[data-act=close]"); await a.page.waitForTimeout(900); check("a closed window does not open again", await a.page.evaluate(() => !document.querySelector("dialog").open)); check("no page errors", !a.errs.length, a.errs);
    } finally { await b.close(); fs.unlinkSync(file); }
  },
  async typedCode(b) {
    const s = sheet(); let mode = "none"; const a = await phone(b, s, { hash: "#food", off: () => mode === "off" ? null : mode === "odd" ? { product: Object.assign({}, BEANS, { product_name: "<b id=evil>x</b>", nutriments: { "energy-kcal_100g": 738, proteins_100g: 4.8, carbohydrates_100g: 12, fat_100g: .2 } }) } : { status: 404, contentType: "application/json", body: "{}" } }), type = async c => { await a.page.click("[data-act=scan]"); await a.page.fill("#code", c); await a.page.click("#f .btn"); await a.page.waitForTimeout(150); };
    await type("5000157024672"); check("a slip in the number is caught", /not a barcode/.test(await a.page.innerText("#fErr")) && /No camera/.test(await a.page.innerText("#camSay"))); await a.page.click("[data-act=close]");
    mode = "off"; await type("5000157024671"); check("no signal is said", /No signal/.test(await a.page.innerText("#dlg"))); await a.page.click("[data-act=close]");
    mode = "none"; await type("5000157024671"); await a.page.click("#own"); await a.page.fill("#fn", "Market beans"); for (const [k, v] of [["kcal", "80"], ["p", "5"], ["c", "12"], ["f", "1"]]) await a.page.fill("#f_" + k, v); await a.page.click("#f .btn"); await a.page.waitForSelector("#amt"); await a.page.click("[data-act=close]"); await a.idle();
    await type("5000157024671"); check("a missing product is known after one label", /Market beans/.test(await a.page.innerText("#dlgT")) && rowsOf(s, "Kitchen foods")[0][10] === "5000157024671"); await a.page.click("[data-act=close]");
    mode = "odd"; await type("96385074"); check("wrong numbers show a warning, and text stays text", /do not fit/.test(await a.page.innerText("#dlg")) && await a.page.evaluate(() => !document.querySelector("#evil"))); await a.page.click("#fix"); await a.page.fill("#f_kcal", "70"); await a.page.click("#f .btn"); await a.page.waitForSelector("#amt"); await a.page.click("#f .btn"); await a.idle();
    check("changed numbers are used and saved once", rowsOf(s, "Kitchen foods").length === 2 && rowsOf(s, "Kitchen foods")[1][2] === 70 && rowsOf(s).length === 1, rowsOf(s, "Kitchen foods")); check("no page errors", !a.errs.length, a.errs);
  },
  async brandSearch(b) {
    const s = sheet(); let asked = 0; const a = await phone(b, s, { hash: "#food", off: () => ++asked === 1 ? { status: 503, body: "busy" } : { products: [null, { code: "96385074", product_name: { toString: 1 } }, BEANS, BEANS, { code: "1" }] } }); await a.page.fill("#q", "heinz beanz"); await a.page.waitForTimeout(300); check("typing asks nobody", asked === 0);
    await a.page.click("[data-act=brands]"); await a.page.waitForSelector("[data-id='off:5000157024671']"); check("a busy service is asked again, and a product shows once", asked === 2 && await a.page.locator("[data-id^='off:']").count() === 1); await a.page.click("[data-id='off:5000157024671']"); await a.page.click("#f .btn"); await a.idle(); check("a branded food is logged", rowsOf(s)[0][3] === "Heinz Beanz" && rowsOf(s, "Kitchen foods").length === 1); check("a saved product does not show twice", await a.page.locator("[data-id^='off:']").count() === 0 && /already in your foods/.test(await a.page.innerText("#res")), await a.page.innerText("#res"));
    const o = await a.page.evaluate(() => document.documentElement.scrollWidth - innerWidth); check("no sideways scroll, no page errors", o <= 0 && !a.errs.length, [o, a.errs]); if (process.env.SHOTS) await a.page.screenshot({ path: process.env.SHOTS + "/brand.png" });
  },
  async brandRace(b) {
    const a = await phone(b, sheet(), { hash: "#food", off: u => /heinz/.test(u.search) ? { products: [BEANS] } : { products: [Object.assign({}, BEANS, { code: "96385074", product_name: "Oreo", brands: "" })] } });
    await a.page.evaluate(() => { const f = Brand.byName, real = f; window.gate = []; Brand.byName = async t => { const r = await real(t); if (t === "heinz") await new Promise(ok => gate.push(ok)); return r; }; });
    await a.page.fill("#q", "heinz"); await a.page.click("[data-act=brands]"); await a.page.waitForFunction(() => gate.length); await a.page.fill("#q", "oreo"); await a.page.click("[data-act=brands]"); await a.page.waitForSelector("[data-id='off:96385074']"); await a.page.evaluate(() => gate[0]()); await a.page.waitForTimeout(150); check("a slow old search does not block or replace a new one", await a.page.locator("[data-id='off:96385074']").count() === 1);
    await a.page.click("[data-act=scan]"); await a.page.evaluate(() => { location.hash = "#today"; }); await a.page.waitForTimeout(150); check("another screen closes the window", await a.page.evaluate(() => !document.querySelector("dialog").open)); check("no page errors", !a.errs.length, a.errs);
  },
  async plate(b) {
    const s = sheet(), a = await phone(b, s, { hash: "#today" }), p = a.page, shot = async n => { if (process.env.SHOTS) await p.screenshot({ path: `${process.env.SHOTS}/${n}.png` }); };
    for (let i = 0; i < 3; i++) await p.click("[data-act=water][data-n='1']"); await p.click("[data-act=water][data-n='-1']"); await a.idle(); let t = await p.innerText("#view"); check("water is counted, and is not food", /2 glasses/i.test(t) && /0\.5 litres/.test(t) && /No food logged/.test(t), t); check("each glass is a row, the taken one is marked", rowsOf(s).filter(r => r[2] === "Water").length === 4 && rowsOf(s).filter(r => r[12] === "yes").length === 1, rowsOf(s));
    await p.evaluate(() => { location.hash = "#food"; }); await p.click("[data-meal=Lunch]"); check("water is not a recent food", !/Water/.test(await p.innerText("#res")));
    await p.click("[data-act=hand]"); await p.click("[data-h=fist][data-n='0.5']"); await p.click("[data-h=thumb][data-n='-0.5']"); await p.click("[data-h=thumb][data-n='-0.5']"); await shot("hand"); t = await p.innerText("#dlg"); check("a hand guess is added up", /1½/.test(t) && /about 480/.test(t) && /39 g/.test(t), t); await p.click("#f .btn"); await a.idle();
    const h = rowsOf(s).filter(r => r[2] === "Lunch"); check("it is saved as two foods", h.length === 2 && h[0][4] === 120 && h[0][5] === 211 && h[1][4] === 225 && h.every(r => r[10] === "Hand guess"), h);
    await p.click("#toast button"); await a.idle(); check("one Undo takes both away", await p.evaluate(() => Store.list("log").filter(x => x.meal === "Lunch").length) === 0);
    await p.click("[data-act=hand]"); for (const k of ["palm", "fist", "thumb"]) for (let i = 0; i < 3; i++) await p.click(`[data-h=${k}][data-n='-0.5']`); await p.click("#f .btn"); check("an empty hand is not added", /at least half/.test(await p.innerText("#fErr"))); await p.click("[data-h=palm][data-n='0.5']"); await p.click("[data-h=palm][data-n='0.5']"); await p.click("#f .btn"); await a.idle();
    await p.evaluate(() => { location.hash = "#today"; }); await p.waitForSelector(".pill"); check("protein shows with no guide", /31 g protein/.test(await p.innerText(".pill")) && await p.locator(".pill.got").count() === 0);
    await p.evaluate(() => { location.hash = "#me"; }); await p.fill("#protein", "300"); await p.press("#protein", "Tab"); check("an odd guide is not taken", /5 to 100/.test(await p.innerText("#protErr"))); await p.fill("#protein", "30"); await p.press("#protein", "Tab"); await p.evaluate(() => { location.hash = "#today"; }); await p.waitForSelector(".pill.got"); check("a meal at the guide is green", true); await shot("plate");
    await p.click("[data-act=entry]"); check("a hand guess can be changed", await p.inputValue("#amt") === "120"); await p.fill("#amt", "60"); await p.click("#f .btn:not(.alt)"); await a.idle(); check("under the guide: no green, no warning", /16 g protein/.test(await p.innerText(".pill")) && await p.locator(".pill.got").count() === 0);
    await p.evaluate(() => { location.hash = "#me"; }); await p.click("#numbers"); check("with numbers off, the guide is gone", !await p.locator("#protein").isVisible()); await p.evaluate(() => { location.hash = "#today"; }); await p.waitForTimeout(100); check("and so is the protein", await p.locator(".pill").count() === 0 && /2 glasses/i.test(await p.innerText("#view")));
    for (let i = 0; i < 2; i++) { await p.focus("[data-act=water][data-n='-1']"); await p.keyboard.press("Enter"); } check("at zero glasses the keyboard keeps its place, and the count is said", await p.evaluate(() => document.activeElement.dataset.act === "water" && say.textContent === "0 glasses of water"));
    await p.evaluate(() => { Store.set("numbers", true); Store.put("log", { day: Food.iso(new Date()), meal: "Dinner", name: "x", g: 100, kcal: 200, p: 29.6, c: 0, f: 0, fib: 0 }); }); await p.waitForSelector(".pill.got"); check("30 on the screen reaches a guide of 30", true);
    await p.evaluate(() => { location.hash = "#food"; }); await p.click("[data-meal=Dinner]"); await p.click("[data-act=hand]"); await p.evaluate(() => { const D = Date, add = 864e5; window.was = Food.iso(new D()); window.Date = class extends D { constructor(...a) { if (a.length) super(...a); else super(D.now() + add); } static now() { return D.now() + add; } }; document.dispatchEvent(new Event("visibilitychange")); }); await p.click("#f .btn");
    check("a window open over midnight saves to the day it shows", await p.evaluate(() => Store.list("log").filter(x => x.src === "Hand guess" && x.meal === "Dinner" && x.day === was).length) === 3); await p.evaluate(() => { location.hash = "#today"; }); await p.click("[data-act=water][data-n='1']"); check("water after midnight is for the new day", await p.evaluate(() => Store.list("log").filter(x => x.meal === "Water" && x.day !== was).length) === 1);
    check("no sideways scroll, no page errors", await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth) && !a.errs.length, a.errs);
  },
  async recipes(b) {
    const s = sheet(), a = await phone(b, s, { hash: "#meals" }), p = a.page, shot = async n => { if (process.env.SHOTS) await p.screenshot({ path: `${process.env.SHOTS}/${n}.png` }); }, plain = x => p.innerText(x);
    const add = async (q, g) => { await p.fill("#iq", q); await p.waitForSelector("[data-hit]"); await p.click("[data-hit='0']"); await p.keyboard.type(String(g)); };
    await p.click("[data-act=newrecipe]"); await p.click("#f .btn:not(.alt)"); check("a recipe needs a name", /Type a name/.test(await plain("#fErr"))); await p.fill("#rn", "Chicken <b>rice</b>"); await p.click("#f .btn:not(.alt)"); check("and a food", /at least one food/.test(await plain("#fErr")));
    await add("chicken breast raw", 600); await add("white rice cooked", 800); await p.fill("#rt", "1. Cook the rice.\n2. Fry the chicken."); await p.keyboard.press("Escape"); await p.waitForTimeout(80); await p.reload(); await a.idle(); check("a closed window and a reload keep the recipe", /Finish my recipe/i.test(await plain("#view")));
    await p.click("[data-act=newrecipe]"); check("it comes back whole", await p.inputValue("#g0") === "600" && await p.inputValue("#g1") === "800" && /Fry/.test(await p.inputValue("#rt"))); await p.fill("#iq", "banana"); await p.press("#iq", "Enter"); check("Enter adds a food, and does not save", await p.locator("#ing li").count() === 3); await p.click("[data-x='2']");
    await p.fill("#rs", "2.5"); await p.click("#f .btn:not(.alt)"); check("portions are whole", /whole number/.test(await plain("#fErr"))); await p.fill("#rs", "4"); await p.fill("#g0", ""); await p.click("#f .btn:not(.alt)"); check("missing grams are asked for", /type the grams/.test(await plain("#fErr"))); await p.fill("#g0", "600"); await shot("rec1"); await p.click("#f .btn:not(.alt)"); await a.idle();
    const m = rowsOf(s, "Kitchen meals")[0], whole = JSON.parse(m[2]).reduce((x, i) => x + i.kcal, 0); check("the recipe is saved with portions and steps", m[1] === "Chicken <b>rice</b>" && m[3] === 4 && /Fry/.test(m[5]) && whole === 1760, m);
    let t = await plain("#dlg"); check("one portion is worked out", /440/.test(t) && /Fry/.test(t), t); await shot("rec2"); await p.click("[data-n='0.5']"); await p.click("#f [data-m=Lunch]"); await p.click("#f .btn:not(.alt)"); await a.idle(); let r = rowsOf(s)[0]; check("1½ portions are one line in the log", rowsOf(s).length === 1 && r[2] === "Lunch" && r[4] === 525 && r[5] === 660 && r[10] === "My recipe", r);
    await p.click("[data-act=recipe]"); await p.click("#ahead"); await p.click("#f [data-m=Dinner]"); for (let i = 0; i < 9; i++) await p.click("[data-n='1']"); check("a plan is no longer than the pot", await plain("#n") === "4"); await p.click("[data-n='-1']"); await p.fill("#from", "2020-01-01"); await p.click("#f .btn:not(.alt)"); check("a plan is not in the past", /from today/.test(await plain("#fErr"))); await p.fill("#from", await p.evaluate(() => Food.iso(new Date()))); await shot("rec3"); await p.click("#f .btn:not(.alt)"); await a.idle();
    check("three days are planned", rowsOf(s).filter(x => x[2] === "Planned Dinner").length === 3 && /Coming up/i.test(await plain("#view")) && /Tomorrow, Dinner/.test(await plain("#view")), await plain("#view")); await shot("rec4");
    await p.evaluate(() => { location.hash = "#today"; }); await p.waitForSelector(".plan"); t = await plain("#view"); check("a plan is not counted", /660 kcal eaten/i.test(t), t); await p.click("[data-act=ate]"); await a.idle(); t = await plain("#view"); check("I ate it counts it once", /1,100 kcal eaten/i.test(t) && await p.locator(".plan").count() === 0, t); await p.click("#toast button"); await a.idle(); check("and Undo makes it a plan again", await p.locator(".plan").count() === 1); await p.click("[data-act=unplan]"); await a.idle(); check("a plan can be removed", await p.locator(".plan").count() === 0); await shot("rec5");
    await p.evaluate(() => { location.hash = "#meals"; }); await p.click("[data-act=recipe]"); await p.click("#ed"); await p.waitForSelector("#g1"); await p.fill("#g1", "400"); await p.keyboard.press("Escape"); await p.waitForTimeout(80); await p.click("[data-act=recipe]"); await p.click("#ed"); await p.waitForSelector("#over"); check("a change that was not saved is kept", await p.inputValue("#g1") === "400"); await p.press("#g1", "Enter"); check("Enter in a weight does not save", await p.evaluate(() => document.activeElement.id) === "iq"); await p.click("#f .btn:not(.alt)"); await a.idle(); check("a changed recipe changes the next portion, not the past", /310/.test(await plain("#dlg")) && await p.evaluate(() => Store.list("log").find(x => x.meal === "Lunch").kcal) === 660, await plain("#dlg"));
    await p.evaluate(() => { location.hash = "#today"; }); await p.click("[data-act=day][data-n='1']").catch(() => {}); await p.evaluate(() => { const r = Store.list("meals").find(x => x.serves); Store.put("log", { day: Food.iso(new Date()), meal: "Planned Snacks", name: r.name, src: "My recipe", food: r.id, g: 350, kcal: 440, p: 1, c: 1, f: 1, fib: 1 }); }); await p.waitForSelector("[data-act=ate]"); await p.click("[data-act=ate]"); await a.idle(); check("a plan follows a changed recipe, and the focus stays near", await p.evaluate(() => Store.list("log").find(x => x.meal === "Snacks").kcal) === 310 && await p.evaluate(() => document.activeElement.dataset.meal) === "Snacks"); await p.click("#toast button"); await p.click("[data-act=unplan]"); await a.idle(); await p.evaluate(() => { location.hash = "#meals"; }); await p.click("[data-act=recipe]");
    await p.click("#ed"); await p.waitForSelector("#g1"); await p.fill("#g1", "800"); await p.fill("#rc", "1.2"); await p.click("#f .btn:not(.alt)"); check("kilograms are noticed", /1.2 kg is 1200/.test(await plain("#fErr"))); await p.fill("#rc", "1,000"); await p.click("#f .btn:not(.alt)"); await a.idle(); await p.fill("#pg", "1200"); await p.click("#f .btn:not(.alt)"); check("a plate is not heavier than the pot", /1 to 1,000/.test(await plain("#fErr"))); await p.fill("#pg", "300"); await p.fill("#pg", ""); check("an emptied weight is one portion again", await plain("#n") === "1" && /440/.test(await plain("#sum"))); await p.fill("#pg", "380"); check("an odd share reads well", await plain("#n") === "1.52"); await p.fill("#pg", "300"); await p.click("#f [data-m=Snacks]"); await shot("rec6"); await p.click("#f .btn:not(.alt)"); await a.idle(); r = rowsOf(s).at(-1); check("a pot is shared by cooked weight", r[4] === 300 && r[5] === 528, r); await p.click("[data-act=recipe]");
    await p.click("#rm"); await a.idle(); check("a deleted recipe leaves the days", !/portions/.test(await plain("#view")) && await p.evaluate(() => Store.list("log").filter(x => x.src === "My recipe").length) === 4);
    await p.evaluate(() => { const d = Food.addDays(Food.iso(new Date()), -3); Store.put("log", ["a", "b"].map(n => ({ day: d, meal: "Lunch", name: n, g: 10, kcal: 5, p: 1, c: 0, f: 0, fib: null }))); location.hash = "#today"; }); for (let i = 0; i < 2; i++) await p.click("[data-act=day][data-n='-1']"); await p.click("[data-act=copyday]"); await a.idle(); check("a day is copied with new rows", await p.evaluate(() => { const xs = Store.list("log").filter(x => x.name === "a"); return xs.length === 2 && new Set(xs.map(x => x.id)).size === 2; }) && await p.locator("[data-act=copyday]").count() === 0); await p.click("#toast button"); await a.idle(); check("and Undo takes it back", await p.evaluate(() => Store.list("log").filter(x => x.name === "a").length) === 1);
    check("names stay text, no sideways scroll, no page errors", await p.evaluate(() => !document.querySelector("#view b b") && document.documentElement.scrollWidth <= innerWidth) && !a.errs.length, a.errs);
    const F = require("../food.js"); void F; const x = globalThis.Food.share([{ g: 100, kcal: 100, p: 1, c: 1, f: 1, fib: null }, { g: 100, kcal: 50, p: 1, c: 1, f: 1, fib: 3 }], .5); check("a fibre figure that is partly unknown stays unknown", x.fib === null && x.kcal === 75 && x.g === 100, x);
  },
  async planMaths() {
    const P = globalThis.Plan, me = { goal: "lose", sex: "m", cm: 180, level: "int", days: 4, mins: 60, act: "some" };
    // [person, kg, age, kcal, protein, fat, carbs] made with nutriPlan() of gym-log 1.285.0: the two apps give the same numbers
    for (const [p, kg, age, ...want] of GYM) { const a = P.aim({ ...me, ...p }, kg, age, P.guess({ ...me, ...p }, kg, age).burn); check(`same plan as the gym app: ${JSON.stringify(p)} ${kg} kg, ${age}`, [a.kcal, a.prot, a.fat, a.carb].join() === want.join(), [a.kcal, a.prot, a.fat, a.carb]); }
    check("no deficit under BMI 18.5, or from 60 with no extra weight", P.aim(me, 58, 30, 2400).hold === "bmi" && P.aim(me, 75, 65, 2400).hold === "age60" && P.aim(me, 75, 65, 2400).kcal === 2400 && P.aim({ ...me, goal: "gain" }, 58, 30, 2400).hold === "");
    check("never under resting burn or 1,200 / 1,500 kcal", P.aim(me, 90, 40, 1300).kcal >= P.guess(me, 90, 40).rmr - 5 && P.aim({ ...me, sex: "f", cm: 150, days: 1 }, 45, 70, 900).kcal >= 1200);
    const T = "2026-12-22", D = globalThis.Food.addDays, W = (f, keep = () => 1) => Object.fromEntries([...Array(28).keys()].filter(keep).map(i => [D(T, -i), Math.round(f(i) * 10) / 10])), E = (k, keep = () => 1) => Object.fromEntries([...Array(28).keys()].filter(keep).map(i => [D(T, -i - 1), k]));
    const m = P.measure(W(i => 80 + i * .05), E(2200), T, 1800); check("0.05 kg a day lost on 2,200 kcal is a burn of about 2,585", m.ready && Math.abs(m.burn - 2585) <= 20 && Math.abs(m.week + .35) < .02, m);
    check("a typing error in one weight does not count", Math.abs(P.measure({ ...W(i => 80 + i * .05), [D(T, -3)]: 8.1, [D(T, -5)]: 180 }, E(2200), T, 1800).burn - 2585) <= 30);
    check("a day that is not complete does not count", P.measure(W(() => 80), { ...E(2500), [D(T, -4)]: 300 }, T, 1800).mean === 2500);
    check("too few days: no number", !P.measure(W(() => 80), E(2500, i => i < 22), T, 1800).ready && !P.measure(W(() => 80, i => i < 14), E(2500), T, 1800).ready && !P.measure({}, {}, T, 1800).ready && P.measure(W(() => 80, i => i % 7 < 3), E(2500, i => i < 23), T, 1800).ready);
    check("today's food does not count, the day is not over", !P.measure(W(() => 80), { ...E(2500, i => i < 22), [T]: 2500 }, T, 1800).ready);
    const N = (now, burn, pct) => P.next(me, now, 90, 32, { burn, pct }).kcal;
    check("one step is at most 200 kcal, up or down", N(2800, 2600, 0) === 2600 && N(1900, 3200, -1.5) === 2100, [N(2800, 2600, 0), N(1900, 3200, -1.5)]); check("no change while the weight moves as asked", N(2400, 2600, -.55) === 2400); check("a plan under the floor goes up at once", N(1200, 2600, -.6) >= 1900, N(1200, 2600, -.6));
    for (const [t, v] of Object.entries({ "82,5": 82.5, "82.4 kg": 82.4, "180 lb": 81.6, "12 st 7": 79.4, "12st": 76.2, "12 stone 7 lbs": 79.4, "824": null, "8": null, "": null, "abc": null })) check(`weight "${t}"`, P.weightIn(t) === v, P.weightIn(t));
    for (const [t, v] of Object.entries({ "178": 178, "1.78": 178, "1,78 m": 178, "5'10": 178, "5 ft 10 in": 178, "6'": 183, "5’11”": 180, "510": null, "": null })) check(`height "${t}"`, P.heightIn(t) === v, P.heightIn(t));
  },
  async plan(b) {
    const s = sheet(), a = await phone(b, s, { now: "2026-12-22T09:00:00", hash: "#me" }), pg = a.page, win = () => pg.innerText("#dlg"), last = () => rowsOf(s, "Kitchen plan").at(-1);
    await pg.click("[data-act=planedit]"); await pg.click("#f .btn"); check("asks for a goal first", /goal/i.test(await pg.innerText("#fErr")));
    await pg.selectOption("#pg", "lose"); await pg.fill("#ph", "180"); await pg.fill("#pw", "90"); await pg.selectOption("#ps", "m"); await pg.fill("#pd", "4"); await pg.fill("#pm", "60"); await pg.selectOption("#pl", "int"); await pg.selectOption("#pa", "some"); await pg.click("#f .btn");
    const P = globalThis.Plan, p = { goal: "lose", sex: "m", cm: 180, level: "int", days: 4, mins: 60, act: "some" }, first = P.aim(p, 90, 36, P.guess(p, 90, 36).burn).kcal, say = n => n.toLocaleString("en-GB");
    check("the first plan is a guess and says so", (await win()).includes(say(first)) && /first guess/.test(await win()), [first, await win()]);
    await pg.click("#use"); await a.idle(); check("plan and weight are in the sheet", last()[10] === first && rowsOf(s, "Kitchen weights")[0][2] === 90, [last(), rowsOf(s, "Kitchen weights")]);
    await pg.click("[data-act=checkin]"); check("check-in counts what it needs", /0 of 23/.test(await win()) && /1 of 12/.test(await win()), await win()); await pg.click("#dlg .btn");
    // four weeks later: eats 2,200 and the weight is steady at 90, so the true burn is 2,200
    await pg.clock.setSystemTime(new Date("2027-01-20T09:00:00"));
    await pg.evaluate(() => { const D = i => Food.addDays("2027-01-20", -i), r = [...Array(28).keys()]; Store.put("log", r.map(i => ({ day: D(i + 1), meal: "Lunch", name: "x", g: 100, kcal: 2200, p: 1, c: 1, f: 1, fib: 1 }))); Store.put("weights", r.map(i => ({ id: "w-" + D(i), day: D(i), kg: 90 + (i % 2 ? .2 : -.2) }))); location.hash = "#today"; });
    await a.idle(); check("Today says when a check-in is ready", /Open my check-in/i.test(await a.text()));
    await pg.click("[data-act=checkin]"); check("measured burn, and a step of 200 kcal at most", /2,(1[5-9]|2[0-5])0/.test(await win()) && (await win()).toLowerCase().includes("use " + say(first - 200)), await win());
    if (process.env.SHOTS) await pg.screenshot({ path: `${process.env.SHOTS}/checkin.png` });
    await pg.click("#use"); await a.idle(); check("the new number is saved", last()[10] === first - 200);
    await pg.click("#toast button"); await a.idle(); check("undo brings the old plan back", last()[10] === first && last()[1] === "2026-12-22", last());
    await pg.click("[data-act=checkin]"); await pg.click("#keep"); await a.idle(); check("keep is a choice too, and it is asked again in 14 days", last()[10] === first && last()[1] === "2027-01-20" && !/Open my check-in/i.test(await a.text()));
    await pg.evaluate(() => { location.hash = "#me"; }); await a.idle(); await pg.click("[data-act=checkin]"); check("a second change waits for 14 days", /less than 14 days ago/.test(await win()), await win()); await pg.click("#keep"); await a.idle();
    await pg.evaluate(() => { location.hash = "#today"; Store.put("log", { day: "2027-01-20", meal: "Lunch", name: "y", g: 100, kcal: 500, p: 1, c: 1, f: 1, fib: 1 }); }); await a.idle(); await pg.check("#part"); await a.idle();
    check("a day can be marked as not complete, with no change to its food", rowsOf(s).at(-1)[2] === "Not complete" && /500\s*kcal eaten/i.test(await a.text()) && !/Not complete/.test(await a.text()), rowsOf(s).at(-1)); await pg.uncheck("#part"); await a.idle(); check("and unmarked", rowsOf(s).at(-1)[12] === "yes", rowsOf(s).at(-1));
    const c = await phone(b, s, { now: "2027-01-20T10:00:00" }); check("a second device has the plan", /Your plan is about/.test(await c.text()));
    await pg.evaluate(() => { location.hash = "#me"; }); await a.idle(); await pg.click("[data-act=planstop]"); await a.idle(); check("a plan can be stopped", /Make my plan/i.test(await a.text())); await pg.click("#toast button"); await a.idle(); check("and brought back", /kcal a day/.test(await a.text()));
    await pg.uncheck("#numbers"); await a.idle(); check("numbers off: no plan on the screens", !/calorie plan/i.test(await a.text())); check("no page errors", !a.errs.length && !c.errs.length, [a.errs, c.errs]);
  },
  async planLimits(b) {
    const teen = await phone(b, sheet(), { dob: "2011-01-01", hash: "#me", keys: { "gk.numbers": true } }); check("under 18: no calorie plan", !/calorie plan/i.test(await teen.text()));
    const a = await phone(b, sheet(), { now: "2026-12-22T09:00:00", hash: "#me" });
    await a.page.evaluate(() => { Store.put("plans", { id: "plan", day: "2026-12-01", goal: "lose", sex: "f", cm: 170, level: "int", days: 3, mins: 60, act: "desk", kcal: 1700 }); Store.put("weights", { id: "w-2026-12-22", day: "2026-12-22", kg: 52 }); }); await a.idle();
    check("weight fell under a healthy one: the number goes, help is shown", !/1,700/.test(await a.text()) && /Beat/.test(await a.text()), await a.text()); await a.page.evaluate(() => { location.hash = "#today"; }); await a.idle(); check("also on Today", !/Your plan/.test(await a.text()));
    // the gym app's sheet: 46378 is 22 Dec 2026 as Google Sheets counts days
    const s = sheet(); s.tabs.push({ title: "Daily", sheetId: 5, rows: [["Daily tracker"], [], [], [], ["Date", "Day", "Week", "Block", "Phase", "Plan session", "Session done", "Short session (Y)", "BW morning kg"], ...[...Array(28).keys()].map(i => [46378 - i, "", "", "", "", "", "", "", i === 3 ? "oops" : 90])] }, { title: "Targets", sheetId: 6, rows: [["Nutrition"], ["Calorie target, now", 2500]] });
    const g = await phone(b, s, { now: "2026-12-22T09:00:00", hash: "#me", keys: { "gl.settings": { goals: ["fatloss"], gender: "male", height: "180", exp: "1to3", days: 4, mins: 60, activity: "some" } } }), win = () => g.page.innerText("#dlg"); await g.page.click("[data-act=planedit]");
    check("the gym app's answers and weight are filled in", (await Promise.all(["#pg", "#ph", "#pw", "#pl"].map(q => g.page.inputValue(q)))).join() === "lose,180,90,int"); await g.page.click("#f .btn");
    check("the first plan is the gym app's number", /2,500/.test(await win()) && /from your gym app/.test(await win()), await win()); await g.page.click("#use"); await g.idle();
    check("weights from the gym app count", await g.page.evaluate(() => Object.keys(Store.get("gymkg")).length) === 27 && !rowsOf(s, "Kitchen weights").length); check("the gym app's tabs are only read", !s.calls.some(x => /^POST/.test(x) && /Daily|Targets/.test(x))); check("no page errors", !g.errs.length && !a.errs.length, [g.errs, a.errs]);
    // the review's cases
    const r = await phone(b, sheet(), { now: "2026-12-22T09:00:00", hash: "#me" }), q = r.page, row = x => q.evaluate(x => { Store.put("plans", Object.assign({ id: "plan", day: "2026-12-01", goal: "lose", sex: "m", cm: 180, level: "int", days: 4, mins: 60, act: "some", kcal: 2600 }, x)); }, x);
    await q.click("[data-act=planedit]"); await q.selectOption("#pg", "lose"); await q.fill("#ph", "180"); await q.fill("#pw", "90"); await q.selectOption("#ps", "m"); await q.click("#f .btn"); check("empty sessions are asked for", /Sessions/.test(await q.innerText("#fErr"))); await q.fill("#pd", "4"); await q.click("#f .btn"); check("empty minutes are asked for", /Minutes/.test(await q.innerText("#fErr"))); await q.click("#dlg [data-act=close]");
    await row({}); await q.evaluate(() => { location.hash = "#today"; }); await r.idle(); check("no weight yet: no number on Today", !/Your plan/.test(await r.text()));
    await q.evaluate(() => Store.put("weights", { id: "w-2026-12-22", day: "2026-12-22", kg: 90 })); await q.evaluate(() => { location.hash = "#me"; });
    await row({ kcal: 1100 }); await r.idle(); check("a number typed in the sheet under the floor is not shown", !/1,100/.test(await r.text()) && /2,060/.test(await r.text()), await r.text());
    for (const x of [{ kcal: 1e300 }, { kcal: 500 }, { burn: 50000 }]) { await row(x); await r.idle(); check("an impossible plan is no plan: " + JSON.stringify(x), /Make my plan/i.test(await r.text())); }
    await row({ burn: null, day: "2026-12-20" }); await q.evaluate(() => { const D = i => Food.addDays("2026-12-22", -i), n = [...Array(28).keys()]; Store.put("log", n.map(i => ({ day: D(i + 1), meal: "Lunch", name: "x", g: 100, kcal: 2300, p: 1, c: 1, f: 1, fib: 1 }))); Store.put("weights", n.map(i => ({ id: "w-" + D(i), day: D(i), kg: 90 }))); }); await r.idle();
    await q.click("[data-act=planedit]"); await q.click("#f .btn"); check("the same answers do not go round the check-in", /2,600/.test(await q.innerText("#dlg")), await q.innerText("#dlg")); await q.click("#back"); await q.fill("#pm", "50"); await q.click("#f .btn"); await q.click("#back"); check("Back keeps the answers", await q.inputValue("#pm") === "50"); await q.click("#f .btn"); check("another answer moves a measured plan 200 kcal at most", /2,400/.test(await q.innerText("#dlg")), await q.innerText("#dlg")); check("no page errors", !r.errs.length, r.errs);
  },
  async upgrades(b) {
    // a gym tab that never answers must not hold back a save
    const s = sheet(); s.tabs.push({ title: "Daily", sheetId: 5, rows: [] }, { title: "Targets", sheetId: 6, rows: [] }); const a = await phone(b, s); await a.ctx.route(/Daily/, () => {}); await a.page.evaluate(() => { Store.sync(true); }); await a.page.waitForTimeout(300);
    await a.page.evaluate(() => { Store.put("log", { day: "2026-12-22", meal: "Lunch", name: "x", g: 100, kcal: 1 }); }); await a.page.waitForFunction(() => !Store.queue().length, null, { timeout: 4000 }).catch(() => {}); check("the gym app's tab does not answer: food is saved", rowsOf(s).length === 1);
    // a sheet and a device from before the plan, with the old window still open
    const o = sheet(), c = await phone(b, o); await log(c, "banana", 100); o.tabs = o.tabs.filter(t => !/weights|plan/.test(t.title)); await c.page.evaluate(async () => { Store.set("sheet", null); });
    await c.page.goto(HOST + "config.js"); await c.page.evaluate(id => new Promise(ok => { indexedDB.deleteDatabase("kitchen").onsuccess = () => { const r = indexedDB.open("kitchen", 1); r.onupgradeneeded = () => ["log", "foods", "meals", "queue"].forEach(k => r.result.createObjectStore(k)); r.onsuccess = () => { window.old = r.result; const x = { id: "old1", day: "2026-12-22", meal: "Lunch", name: "Old food", g: 100, kcal: 5, at: 5 }, t = old.transaction(["log", "queue"], "readwrite"); t.objectStore("log").put(x, x.id); t.objectStore("queue").put({ kind: "log", x }, "log|old1|5"); t.oncomplete = ok; }; }; localStorage.setItem("gk.sheet", JSON.stringify(id)); }), ID);
    const p2 = await c.ctx.newPage(); await p2.goto(HOST); await p2.waitForFunction(() => /Close the other windows/.test(document.getElementById("banner").innerText), null, { timeout: 4000 }).catch(() => {}); check("an old window is open: the app says so", /Close the other windows/.test(await p2.innerText("#banner")));
    await c.page.evaluate(() => old.close()); await p2.waitForFunction(() => !Store.working && !Store.queue().length, null, { timeout: 5000 }).catch(() => {}); check("then the old food is there and goes to the old sheet", rowsOf(o).some(r => r[0] === "old1") && o.tabs.length === 6 && await p2.innerText("#banner") === "", [rowsOf(o), await p2.innerText("#banner")]);
  },
  async shopping(b) {
    const F = globalThis.Food, R = { r: { serves: 4, items: [{ name: "Rice", food: "1", g: 300 }, { name: "Oil", food: "", g: 20 }] }, q: { serves: 2, items: [{ name: "Rice", food: "1", g: 150 }, { name: "oil", food: "", g: 10 }] } }, P = (food, n) => Array(n).fill({ food, name: "Old pot", g: 350 });
    const say = xs => F.shopping(xs, id => R[id]).map(x => x.name + " " + x.g).join(); check("3 of 4 portions need the whole pot, 5 need two", say(P("r", 3)) === "Oil 20,Rice 300" && say(P("r", 5)) === "Oil 40,Rice 600", say(P("r", 5))); check("the same food in two recipes is one line", say([...P("r", 1), ...P("q", 1)]) === "Oil 30,Rice 450", say([...P("r", 1), ...P("q", 1)])); check("a deleted recipe is a line with its name, no plans is no list", say(P("gone", 2)) === "Old pot 700" && say([]) === "");
    const a = await phone(b, sheet(), { now: "2026-12-22T09:00:00", hash: "#meals", w: 320 }), pg = a.page, win = () => pg.innerText("#dlg");
    await pg.click("[data-act=shop]"); check("no plans: says so", /No meals are planned/.test(await win())); await pg.fill("#own", "Milk <b>x</b>"); await pg.press("#own", "Enter"); check("own things can be added, as text", /Milk <b>x<\/b>/.test(await win())); await pg.click("#dlg [data-act=close]");
    const plan = (n, from) => pg.evaluate(([n, from]) => { const r = Store.list("meals")[0] || Store.put("meals", { name: "Pot", serves: 4, cooked: null, steps: "", items: [{ name: "Chicken breast, no skin, a long name that has to wrap on a small phone", g: 600, kcal: 700, p: 130, c: 0, f: 10, fib: 0, src: "USDA", food: "9" }, { name: "Rice", g: 1200, kcal: 1500, p: 30, c: 300, f: 5, fib: 5, src: "USDA", food: "8" }] })[0]; Store.put("log", [...Array(n).keys()].map(i => ({ day: Food.addDays("2026-12-22", from + i), meal: "Planned Lunch", name: r.name, src: "My recipe", food: r.id, g: 450, kcal: 550, p: 40, c: 75, f: 4, fib: 1 }))); }, [n, from]);
    await plan(4, 1); await a.idle(); await pg.click("[data-act=shop]"); check("the plan is added up", /600 g/.test(await win()) && /1\.2 kg/.test(await win()) && !/protein/.test(await win()), await win());
    check("fits a small phone, targets 44 px", await pg.evaluate(() => { const d = document.getElementById("dlg"); return d.scrollWidth <= d.clientWidth && [...d.querySelectorAll("label.tick,button")].every(e => e.getBoundingClientRect().height >= 44); })); if (process.env.SHOTS) await pg.screenshot({ path: `${process.env.SHOTS}/shop.png` });
    await pg.check("#b0"); await pg.reload(); await a.idle(); await pg.click("[data-act=shop]"); check("a tick stays after a reload", await pg.isChecked("#b0") && !await pg.isChecked("#b1")); await pg.click("#dlg [data-act=close]");
    await plan(1, 6); await a.idle(); await pg.click("[data-act=shop]"); check("one more meal needs one more pot, not two", !await pg.isChecked("#b0") && /600 g/.test(await win()) && /2\.4 kg/.test(await win()), await win()); await pg.check("#b0"); await pg.click("[data-rm='0']"); check("own things can be removed", !/Milk/.test(await win())); await pg.click("#dlg [data-act=close]");
    // the pot bought for the 5th meal has 3 portions left: 3 more meals need no food, a 4th does
    await plan(3, 1); await a.idle(); await pg.click("[data-act=shop]"); check("portions left in the pot are used first", await pg.isChecked("#b0")); await pg.click("#dlg [data-act=close]"); await plan(1, 2); await a.idle(); await pg.click("[data-act=shop]"); check("then a new pot is asked for", !await pg.isChecked("#b0")); await pg.check("#b0"); await pg.click("#dlg [data-act=close]");
    await pg.clock.setSystemTime(new Date("2026-12-28T09:00:00")); await pg.reload(); await a.idle(); await pg.click("[data-act=shop]"); check("a half-eaten pot is not asked for again", await pg.isChecked("#b0"), await win()); await pg.click("#dlg [data-act=close]");
    await pg.clock.setSystemTime(new Date("2026-12-31T09:00:00")); await pg.reload(); await a.idle(); await plan(4, 10); await a.idle(); await pg.click("[data-act=shop]"); check("next week's pot is asked for", !await pg.isChecked("#b0") && /600 g/.test(await win()), await win());
    await pg.evaluate(() => { Object.defineProperty(navigator, "share", { value: undefined, configurable: true }); Object.defineProperty(navigator, "clipboard", { value: { writeText: async t => { window.copied = t; } }, configurable: true }); }); await pg.click("#send"); check("the list is copied and says so in the window", /List copied/.test(await win()) && /Rice, 1\.2 kg/.test(await pg.evaluate(() => window.copied))); await pg.click("#dlg [data-act=close]");
    for (const x of [null, 5, [], { got: null, own: null }, { got: { 8: null, 9: { g: 1, day: 3 } }, own: {} }, { own: [null, { name: 3 }] }]) { await pg.evaluate(x => Store.set("shop", x), x); await pg.click("[data-act=shop]"); check("broken storage still opens: " + JSON.stringify(x), /600 g/.test(await win())); await pg.click("#dlg [data-act=close]"); }
    await pg.evaluate(() => { Store.put("plans", { id: "plan", day: "2026-12-31", goal: "lose", sex: "m", cm: 180, level: "int", days: 4, mins: 60, act: "some", kcal: 2600 }); Store.put("weights", { id: "w-2026-12-31", day: "2026-12-31", kg: 90 }); }); await a.idle(); await pg.click("[data-act=shop]"); check("with a calorie plan: the protein of the planned days", /about 40 g of protein a day on average. Your plan is 196 g/.test(await win()), await win()); await pg.click("#dlg [data-act=close]"); check("no page errors", !a.errs.length, a.errs);
  },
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
    s.tabs[3].rows.push(["m1", "Meal", JSON.stringify(items), "", "", "", "", 5], ["__proto__", evil, "[null]", "", "", "", "", 5], ["m2", evil, "{}", 2, evil, evil, "", 5], ["m3", "Minus", "[]", -4, -1, "", "", 5], ["m4", "Empty", "[]", 4, 100, "", "", 5]); s.tabs[1].rows.push([], ["x"], ["__proto__", "2026-12-22", "Lunch", evil, evil, evil, evil, evil, evil, evil, evil, evil, "", 9], ["big", 1e300, "", "", 1, "", "", "", "", "", "", "", "", 9]);
    await a.page.reload(); await a.idle(); await a.page.evaluate(() => { location.hash = "#meals"; }); await a.idle(); check("odd portions are not a recipe", await a.page.locator("[data-act=recipe][data-id=m3]").count() === 0); await a.page.click("[data-act=recipe][data-id=m4]"); await a.page.click("#f .btn:not(.alt)"); check("an empty recipe says so", /no foods/.test(await a.page.innerText("#fErr"))); await a.page.click("[data-act=close]"); await a.page.click("[data-act=usemeal][data-id=m1]"); check("text in a shared sheet stays text", await a.page.evaluate(() => !document.querySelector("#evil"))); await a.page.click("#f .btn:not(.alt)"); await a.idle();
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
