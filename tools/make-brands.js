/* Builds off/*.tsv (UK branded foods) and off/w (branded foods of the other countries) from the daily file of Open Food Facts (ODbL 1.0).
   curl -L https://static.openfoodfacts.org/data/en.openfoodfacts.org.products.csv.gz | gunzip | node --max-old-space-size=8000 tools/make-brands.js
   Then set brands and brandBlocks in config.js. A row: code, name, kcal, protein, carbs, fat, fibre, portion name, portion g. The most scanned products come first.
   off/w/p/N.tsv: 2048 rows each. off/w/i/N.txt: for each word of a name, the row numbers it is in, as steps in base 36. Food.shard(word) gives N. off/w/c/jp.txt: the row numbers of one country. off/zones.json: time zone to country. */
"use strict";
const fs = require("fs"), path = require("path"), PARTS = 8, dir = path.join(__dirname, "..", "off");
require("../brand.js"); require("../food.js");
/* "en:united-states" to "us" */
const english = new Intl.DisplayNames(["en"], { type: "region" }), CODE = { turkey: "tr", "czech-republic": "cz", "hong-kong": "hk", macau: "mo", "ivory-coast": "ci", "democratic-republic-of-the-congo": "cd", "republic-of-the-congo": "cg", myanmar: "mm" };
for (let a = 65; a < 91; a++) for (let b = 65; b < 91; b++) { const c = String.fromCharCode(a, b), n = english.of(c); if (n !== c && new Intl.Locale("und-" + c).region === c && !["EU", "EZ", "UN", "XA", "XB"].includes(c)) CODE[n.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/&/g, "and").replace(/[^a-z]+/g, "-").replace(/^-|-$/g, "")] ??= c.toLowerCase(); }
const THIN = 20000;   // a country with few scanned products also gets products that nobody scanned, up to this number
const rows = [], world = []; let at = null;
const portionName = s => { const m = /^\s*(\d+(?:\.\d+)?|½|half an?|a|one)\s+([a-z][a-z -]{2,22}?)\s*(?:\(|=|,|$)/i.exec(s || ""); return m && !/^(g|grams?|ml|serving|portion|litres?|oz)\b/i.test(m[2]) ? `${m[1]} ${m[2]}`.toLowerCase() : ""; };
/* Products with the same words in the name. When the numbers of one fit the others only after they are worked out from its serving, they were the numbers of one serving. Only small servings: with a large one, the twin itself is often the wrong one. */
function twins(all) {
  const near = (a, b) => ["kcal", "p", "c", "f"].every(k => Math.abs(a[k] - b[k]) <= Math.max(k === "kcal" ? 8 : 1, b[k] * .08)), sets = new Map();
  for (const r of all) { const k = [...new Set(Food.keys(r[1].split("\t", 2)[1]))].sort().join(" "); sets.has(k) ? sets.get(k).push(r) : sets.set(k, [r]); }
  let n = 0; for (const set of sets.values()) if (set.length > 1) { const fs = set.map(r => Food.fromBrand(r[1])); set.forEach((r, i) => {
    const f = fs[i]; if (!(f.porG <= 60) || f.kcal < 20) return; const x = Food.per100(f), others = fs.filter(o => o !== f);
    if (Brand.odd(Brand.dryFix(Object.assign({}, x), "")) || others.some(o => near(f, o)) || !others.some(o => near(x, o))) return;
    const c = r[1].split("\t"); c.splice(2, 5, x.kcal, x.p, x.c, x.f, x.fib ?? ""); r[1] = c.join("\t"); n++; if (process.env.SAY) console.error([f.name, f.kcal, x.kcal, f.porG].join(" | ")); }); }
  console.log(n, "products had the numbers of one serving, by their twins");
}
require("readline").createInterface({ input: process.stdin }).on("line", line => {
  const c = line.split("\t"); if (!at) { at = Object.fromEntries(c.map((k, i) => [k, i])); return; }
  const v = k => c[at[k]] ?? "", scans = +v("unique_scans_n") || 0, uk = v("countries_tags").split(",").includes("en:united-kingdom"); const here = v("countries_tags").split(",").map(t => CODE[t.slice(3)]).filter(Boolean); if (!uk && !scans && !here.length) return;
  const f = Brand.fromOff({ code: v("code"), product_name: v("product_name"), brands: v("brands").replace(/(^|,)\s*by /gi, "$1"), serving_quantity: v("serving_quantity"), categories_tags: v("categories_tags"),
    nutriments: Object.fromEntries(["energy-kcal", "energy-kj", "proteins", "carbohydrates", "fat", "fiber"].map(k => [k + "_100g", v(k + "_100g")])) });
  if (!f || Brand.odd(f)) return;
  const por = f.porG ? portionName(v("serving_size")) : "";
  (uk ? rows : world).push([scans, [f.code, f.name.replace(/\s+/g, " "), f.kcal, f.p, f.c, f.f, f.fib ?? "", por, f.porG ?? ""].join("\t"), here]);
}).on("close", () => {
  twins([...rows, ...world]);
  const order = (a, b) => b[0] - a[0] || (a[1] < b[1] ? -1 : 1), save = (name, list) => fs.writeFileSync(path.join(dir, name), list.join("\n"));
  rows.sort(order); world.sort(order);
  const same = r => { const [, name, kcal] = r[1].split("\t"); return Food.keys(name).sort().join(" ") + kcal; }, seen = new Set(rows.map(same));
  const of = {}; for (const r of world) if (r[0]) for (const c of r[2]) of[c] = (of[c] || 0) + 1;
  const list = world.filter(r => { if (!r[0]) { const c = r[2].find(c => (of[c] || 0) < THIN); if (!c) return false; of[c] = (of[c] || 0) + 1; } const k = same(r); return !seen.has(k) && seen.add(k); }), byLand = {}, shards = Array.from({ length: Food.SHARDS }, () => new Map());
  // a download that failed or was cut off gives few rows: the lists only grow, so with a tenth less than now nothing is written
  const had = d => fs.existsSync(d) ? fs.readdirSync(d).filter(f => /^\d+\.tsv$/.test(f)).reduce((n, f) => n + fs.readFileSync(path.join(d, f), "utf8").split("\n").length, 0) : 0;
  for (const [what, n, now] of [["UK", rows.length, had(dir)], ["world", list.length, had(path.join(dir, "w/p"))]]) if (!n || n < now * .9) { console.error(`Only ${n} ${what} products, and off/ has ${now}: the download is not complete. Nothing is changed.`); process.exit(1); }
  fs.rmSync(path.join(dir, "w"), { recursive: true, force: true }); for (const d of ["w/p", "w/i", "w/c"]) fs.mkdirSync(path.join(dir, d), { recursive: true });
  const size = Math.ceil(rows.length / PARTS); for (let i = 0; i < PARTS; i++) save(i + ".tsv", rows.slice(i * size, (i + 1) * size).map(r => r[1]));
  for (let i = 0; i < list.length; i += Food.BLOCK) save(`w/p/${i / Food.BLOCK}.tsv`, list.slice(i, i + Food.BLOCK).map(r => r[1]));
  list.forEach((r, i) => { for (const w of new Set(Food.keys(r[1].split("\t", 2)[1]))) { const m = shards[Food.shard(w)]; m.has(w) ? m.get(w).push(i) : m.set(w, [i]); } });
  const steps = ids => ids.map((x, i) => (i ? x - ids[i - 1] : x).toString(36)).join(" "); list.forEach((r, i) => { for (const c of new Set(r[2])) (byLand[c] ||= []).push(i); });
  for (const c in byLand) save(`w/c/${c}.txt`, [steps(byLand[c])]);
  const zone = Object.fromEntries(fs.readFileSync("/usr/share/zoneinfo/zone.tab", "utf8").split("\n").filter(l => l && l[0] !== "#").map(l => l.split("\t")).flatMap(x => [x[2], new Intl.DateTimeFormat("en", { timeZone: x[2] }).resolvedOptions().timeZone].map(z => [z, x[0].toLowerCase()]))); save("zones.json", [JSON.stringify(zone)]);
  shards.forEach((m, n) => save(`w/i/${n}.txt`, [...m].map(([w, ids]) => w + "\t" + steps(ids))));
  console.log(rows.length, "UK products,", world.length, "in the world,", list.length, "without the doubles,", Math.ceil(list.length / Food.BLOCK), "blocks");
});
