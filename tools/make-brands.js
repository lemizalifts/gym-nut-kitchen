/* Builds off/*.tsv, the UK list of branded foods, from the daily file of Open Food Facts (ODbL 1.0).
   curl -L https://static.openfoodfacts.org/data/en.openfoodfacts.org.products.csv.gz | gunzip | LC_ALL=C grep -aE "^code\t|united-kingdom" | node tools/make-brands.js
   Then raise BRANDS in config.js. A row: code, name, kcal, protein, carbs, fat, fibre, portion name, portion g. The most scanned products come first. */
"use strict";
const fs = require("fs"), path = require("path"), PARTS = 8, dir = path.join(__dirname, "..", "off");
require("../brand.js");
const rows = []; let at = null;
const portionName = s => { const m = /^\s*(\d+(?:\.\d+)?|½|half an?|a|one)\s+([a-z][a-z -]{2,22}?)\s*(?:\(|=|,|$)/i.exec(s || ""); return m && !/^(g|grams?|ml|serving|portion|litres?|oz)\b/i.test(m[2]) ? `${m[1]} ${m[2]}`.toLowerCase() : ""; };
require("readline").createInterface({ input: process.stdin }).on("line", line => {
  const c = line.split("\t"); if (!at) { at = Object.fromEntries(c.map((k, i) => [k, i])); return; }
  const v = k => c[at[k]] ?? ""; if (!v("countries_tags").split(",").includes("en:united-kingdom")) return;
  const f = Brand.fromOff({ code: v("code"), product_name: v("product_name"), brands: v("brands").replace(/(^|,)\s*by /gi, "$1"), serving_quantity: v("serving_quantity"),
    nutriments: Object.fromEntries(["energy-kcal", "energy-kj", "proteins", "carbohydrates", "fat", "fiber"].map(k => [k + "_100g", v(k + "_100g")])) });
  if (!f || Brand.odd(f)) return;
  const por = f.porG ? portionName(v("serving_size")) : "";
  rows.push([+v("unique_scans_n") || 0, [f.code, f.name.replace(/\s+/g, " "), f.kcal, f.p, f.c, f.f, f.fib ?? "", por, f.porG ?? ""].join("\t")]);
}).on("close", () => {
  rows.sort((a, b) => b[0] - a[0] || (a[1] < b[1] ? -1 : 1)); fs.mkdirSync(dir, { recursive: true });
  const size = Math.ceil(rows.length / PARTS); for (let i = 0; i < PARTS; i++) fs.writeFileSync(path.join(dir, i + ".tsv"), rows.slice(i * size, (i + 1) * size).map(r => r[1]).join("\n"));
  console.log(rows.length, "products in", PARTS, "parts");
});
