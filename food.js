/* Food maths and search. No screen and no storage code, so tests can call it directly. */
(() => {
"use strict";
const UNITS = { g: 1, gram: 1, grams: 1, ml: 1, kg: 1000, l: 1000, litre: 1000, litres: 1000 };
/* A number as people type it: "72,5", "1,200", "2 000", "150 g", "1.5 kg" (1500).
   Two numbers, words only, another unit, or less than zero give null.
   Ported from numIn() in gym-log. */
function numIn(text) {
  let s = String(text ?? "").replace(/[\u200B-\u200D\uFEFF]/g, "").trim();
  const unit = /^(.*\d)\s*([a-z%]+)\.?$/i.exec(s);
  let times = 1;
  if (unit) { times = Object.hasOwn(UNITS, unit[2].toLowerCase()) && UNITS[unit[2].toLowerCase()]; if (!times) return null; s = unit[1]; }
  s = s.replace(/(\d)[\s\u00A0\u202F](?=\d{3}\b)/g, "$1");
  if (/^[1-9]\d{0,2}(,\d{3})+(\.\d+)?$/.test(s)) s = s.replace(/,/g, "");
  else if (/^\d{1,3}(\.\d{3})+,\d+$/.test(s)) s = s.replace(/\./g, "").replace(",", ".");
  else s = s.replace(",", ".");
  return /^(\d+\.?\d*|\.\d+)$/.test(s) ? parseFloat(s) * times : null;
}
const NUTS = ["kcal", "p", "c", "f", "fib"];
const round = (v, k) => k === "kcal" ? Math.round(v) : Math.round(v * 10) / 10;
// Food values are per 100 g. An unknown value stays null, so a missing fibre figure never reads as "0 g".
const forGrams = (food, g) => Object.fromEntries(NUTS.map(k => [k, food[k] == null ? null : round(food[k] * g / 100, k)]));
/* When no food has a figure, the total has none. "part" names the totals where only some foods have one: the real amount is higher. */
function total(items) {
  const t = { part: [] };
  for (const k of NUTS) { const known = items.filter(i => i[k] != null); t[k] = known.length ? round(known.reduce((a, i) => a + i[k], 0), k) : null; if (known.length && known.length < items.length) t.part.push(k); }
  return t;
}
/* A share of a pot, as one food. A figure that some ingredients do not have stays unknown, so it never reads too low. */
function share(items, part) {
  const t = total(items), g = items.reduce((a, i) => a + i.g, 0) * part;
  return Object.assign({ g: Math.round(g * 10) / 10 }, Object.fromEntries(NUTS.map(k => [k, t[k] == null || t.part.includes(k) ? null : round(t[k] * part, k)])));
}

// Both spellings are in the list: UK names for everyday foods, USDA names for the rest.
const SAME = { courgette: "zucchini", aubergine: "eggplant", coriander: "cilantro", rocket: "arugula", prawn: "shrimp", mince: "ground", porridge: "oatmeal",
  crisps: "potato chips", chips: "french fried", beetroot: "beets", swede: "rutabagas", sultana: "raisins", sweetcorn: "corn sweet", gammon: "ham", rapeseed: "canola", wholemeal: "whole wheat", jacket: "baked", marmite: "yeast extract", coke: "cola" };
const plain = s => String(s).toLowerCase().replace(/['’‘]/g, "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").normalize("NFC");
/* Two UK spellings of one word are one word. */
const words = s => plain(s).replace(/yoghurt/g, "yogurt").replace(/houmous/g, "hummus").replace(/\bchick pea/g, "chickpea").replace(/\bcous cous\b/g, "couscous").split(/[^\p{L}\p{N}%]+/u).filter(Boolean);
const stem = w => w.length > 3 ? w.replace(/(?:ies|y)$/, "i").replace(/(?:oes|o)$/, "o").replace(/s$/, "") : w;
/* Every word typed must start a word of the name. The first word of a generic name is the food itself ("Bananas, raw"),
   so a hit there comes first, then the word as it was typed (crisps before potato chips), then UK foods, raw or cooked plain foods, and short names. */
function search(list, query, max = 30) {
  const typed = words(query), us = typed.flatMap(w => { const k = [w, w.replace(/s$/, ""), w.replace(/es$/, "")].filter(x => Object.hasOwn(SAME, x)).map(x => SAME[x])[0]; return k ? k.split(" ") : [w]; });
  const asked = [typed, us].map(ws => ws.map(stem)); if (!typed.length) return [];
  const out = [];
  for (const food of list) {
    const n = food.words || (food.words = words(food.name).map(stem));
    const at = asked.findIndex(ws => ws.every(w => n.some(x => x.startsWith(w)))), q = asked[at]; if (!q) continue;
    const exact = q.filter(w => n.includes(w)).length;
    out.push([(food.own ? 100 : 0) + (food.everyday ? 40 : 0) + (food.uk ? 8 : 0) + (at ? 0 : 60) + (q.includes(n[0]) ? 30 : q.some(w => n[0].startsWith(w)) ? 15 : 0) + exact * 8 + (/\b(raw|cooked|boiled|roasted|plain|whole)\b/i.test(food.name) ? 6 : 0) - n.length, food]);
  }
  return out.sort((a, b) => b[0] - a[0]).slice(0, max).map(x => x[1]);
}
/* People type the names at Open Food Facts, and a slip on the keyboard hides the food from a search for chicken. "Chickn" stays: some brands write it so. */
const spell = t => t.replace(/\b(ch)(?:8cken|ucken|ocken|oken|ecken|ciken|cicken|iccken|i[ksvx]?ken|ick[dr]n|iclen)\b/gi, "$1icken");
/* The numbers of g grams, worked out for 100 g. */
const per100 = (f, g = f.porG) => Object.assign({}, f, { kcal: Math.min(900, Math.round(f.kcal * 100 / g)) }, Object.fromEntries(["p", "c", "f", "fib"].map(k => [k, f[k] == null ? null : Math.round(f[k] * 1000 / g) / 10])));
/* A branded food that off/fixes.js knows as wrong, with its right numbers and the serving that they were for. */
let fixes = null;
function fixed(f) {
  fixes ||= new Map((globalThis.BRAND_FIXES || "").trim().split(/\s*\n\s*/).map(l => { const [code, kcal, g, mark] = l.split(" "); return [code, { kcal: +kcal, g: +g, mark }]; }));
  const x = fixes.get(f.code); if (!x || x.kcal !== f.kcal) return f;
  const n = per100(f, x.g); if (x.mark === "=") n.fib = f.fib; if (x.mark === "-") n.fib = null;
  return x.mark === "s" ? n : Object.assign(n, { por: Math.abs(f.porG / x.g - 1) < .1 && f.por || "1 serving", porG: x.g });
}
/* The UK branded foods: 149,000 rows, so they stay text. keys holds the words of each row on one line, the same line number as rows. */
const row1 = r => { const [code, name, kcal, p, c, f, fib, por, porG] = r.split("\t"); return fixed({ id: "off:" + code, code, name: spell(name), src: "Open Food Facts", kcal: +kcal, p: +p, c: +c, f: +f, fib: fib === "" ? null : +fib, ...porG ? { por: por || "1 serving", porG: +porG } : {} }); };
const pack = text => { const rows = spell(text).split("\n"); return { rows, keys: "\n" + rows.map(r => " " + words(r.split("\t", 2)[1]).map(stem).join(" ")).join("\n") + "\n" }; };
function hits(part, ws, max) {
  const [first, ...rest] = ws.slice().sort((a, b) => b.length - a.length).map(w => " " + w), k = part.keys, out = []; let line = -1, from = 0;
  for (let at = k.indexOf(first); at > -1 && out.length < max;) {
    for (let n = k.indexOf("\n", from); n > -1 && n < at; n = k.indexOf("\n", from)) { line++; from = n + 1; }
    const end = k.indexOf("\n", at), key = k.slice(from - 1, end);
    if (rest.every(w => key.includes(w))) out.push([part.rows[line], key]);
    at = k.indexOf(first, end);
  }
  return out;
}
/* The most scanned products come first in the parts. A name that is all of the words typed goes up. With few full matches, one typed word may be missing. */
function branded(parts, query, max = 40) {
  const ws = [...new Set(words(spell(query)).map(stem))]; if (!ws.length) return { list: [], near: false, exact: 0 };
  const look = q => { const seen = new Set(), out = []; let n = 0; for (const part of parts) for (const [r, key] of hits(part, q, 150)) { const f = row1(r), same = key + f.kcal; n++; if (seen.has(same)) continue; seen.add(same); const own = key.trim().split(" "); out.push([n + (own.length - q.length) * 12 - q.filter(w => own.includes(w)).length * 60, f]); } return out; };
  let got = look(ws), near = false; const exact = got.length;
  if (got.length < 6 && ws.length > 1) { near = !got.length; const best = new Map(got.map(x => [x[1].code, x])); for (const w of ws) for (const [s, f] of look(ws.filter(x => x !== w))) if (!best.has(f.code)) best.set(f.code, [s + 1e6, f]); got = [...best.values()]; }
  return { list: got.sort((a, b) => a[0] - b[0]).slice(0, max).map(x => x[1]), near, exact };
}
/* The world list is far too long for the memory of a phone: it stays in files. A word gives a file of off/w/i with row numbers, and a row number gives a file of off/w/p. */
const SHARDS = 512, BLOCK = 2048, keys = name => words(name).map(stem), CJK = /[\u3040-\u9fff\uac00-\ud7af]/, shard = w => { let h = 7; for (const c of w.slice(0, CJK.test(w[0]) ? 1 : 3)) h = (h * 31 + c.codePointAt(0)) % 1000003; return h % SHARDS; };
const steps = (text, out) => { let at = 0; for (const x of text.split(" ")) out.add(at += parseInt(x, 36)); };
/* read(path) gives the text of a file. Rows come in the order of most scanned, and those of the country `land` first. Words of one or two letters are only checked on the rows. */
async function worldwide(read, query, land = "", max = 20) {
  const ws = [...new Set(keys(query))], long = ws.filter(w => w.length > 2 || CJK.test(w)); if (!long.length) return [];
  const lists = await Promise.all(long.map(async w => { const out = new Set(); for (const line of (await read(`i/${shard(w)}.txt`)).split("\n")) if (line.startsWith(w)) steps(line.slice(line.indexOf("\t") + 1), out); return out; }));
  const near = new Set(); if (land) try { steps(await read(`c/${land}.txt`), near); } catch (_) {}   // a country with no list
  lists.sort((a, b) => a.size - b.size); const ids = [...lists[0]].filter(i => lists.every(l => l.has(i))).sort((a, b) => near.has(b) - near.has(a) || a - b), out = [];
  for (let i = 0; i < ids.length && i < 200 && out.length < max; i += max) {
    const some = ids.slice(i, i + max), files = new Map(await Promise.all([...new Set(some.map(x => Math.floor(x / BLOCK)))].map(async n => [n, (await read(`p/${n}.tsv`)).split("\n")])));
    for (const x of some) { const r = files.get(Math.floor(x / BLOCK))[x % BLOCK], f = row1(r), k = keys(f.name + " " + r.split("\t", 2)[1]);   // the index has the name as it was typed
      if (ws.every(w => k.some(y => y.startsWith(w)))) { if (near.has(x)) f.near = 1; out.push(f); } }
    if (long.length === ws.length) break;
  }
  return out;
}
/* A UK id is text ("12-596"), a USDA id is a number. */
const fromRow = r => ({ id: (typeof r[0] === "string" ? "uk:" : "usda:") + r[0], name: r[1], kcal: r[2], p: r[3], c: r[4], f: r[5], fib: r[6], por: r[7], porG: r[8], everyday: r[9], uk: typeof r[0] === "string", src: typeof r[0] === "string" ? "UK" : "USDA" });

const iso = d => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
const addDays = (day, n) => { const [y, m, d] = day.split("-").map(Number); return iso(new Date(y, m - 1, d + n, 12)); };
function ageOn(dob, today) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dob) || dob > today) return null;
  const age = +today.slice(0, 4) - +dob.slice(0, 4) - (today.slice(5) < dob.slice(5) ? 1 : 0);
  return age > 110 ? null : age;
}
/* What to buy for the planned meals. A recipe is cooked as a whole pot, so 3 planned portions of a recipe for 4 need all of
   it. A plan whose recipe was deleted stays one line with its own name. */
function shopping(plans, recipeOf) {
  const pots = new Map(), out = new Map(), add = (i, g) => { const k = i.food || i.name.toLowerCase(), x = out.get(k) || { key: k, name: i.name, g: 0 }; x.g += g; out.set(k, x); };
  for (const p of plans) { const r = recipeOf(p.food); if (r && r.serves && r.items.length) pots.set(r, (pots.get(r) || 0) + 1); else add(p, p.g); }
  for (const [r, n] of pots) for (const i of r.items) add(i, i.g * Math.ceil(n / r.serves));
  return [...out.values()].map(x => Object.assign(x, { g: Math.max(1, Math.round(x.g)) })).sort((a, b) => a.name.localeCompare(b.name));
}
/* The list with what the person has already. got[key] = { ids, spare, day }: the plans that a tick covered, and the portions of
   each recipe that were left over in the pot. So a half-eaten pot is not asked for again, and a new pot is. */
const potsFor = (plans, recipeOf) => { const n = {}; for (const p of plans) { const r = recipeOf(p.food); if (r && r.serves) n[p.food] = (n[p.food] || 0) + 1; } return n; };
function uncovered(plans, tick) { const spare = Object.assign({}, tick?.spare); return !tick ? plans : plans.filter(p => !tick.ids.includes(p.id) && !(spare[p.food] > 0 && spare[p.food]--)); }
const toBuy = (plans, recipeOf, got) => shopping(plans, recipeOf).map(x => { const left = got[x.key] && shopping(uncovered(plans, got[x.key]), recipeOf).find(y => y.key === x.key); return left || Object.assign(x, { has: !!got[x.key] }); });
function tickOff(plans, recipeOf, old, day) {
  const spare = Object.assign({}, old?.spare), n = potsFor(plans.filter(p => !old?.ids.includes(p.id)), recipeOf);
  for (const id in n) { const s = recipeOf(id).serves, need = n[id] - (spare[id] || 0); spare[id] = need > 0 ? Math.ceil(need / s) * s - need : -need; }
  return { ids: [...new Set([...(old?.ids || []), ...plans.map(p => p.id)])], spare, day };
}
/* Vitamins and minerals, in the order of micro.json. [name, unit, men 19+, women 19+]: Government Dietary Recommendations
   (Public Health England, 2016). Iron for women over 50 is 8.7. */
const MICRO = [["Calcium", "mg", 700, 700], ["Iron", "mg", 8.7, 14.8], ["Magnesium", "mg", 300, 270], ["Potassium", "mg", 3500, 3500], ["Zinc", "mg", 9.5, 7], ["Vitamin C", "mg", 40, 40], ["Vitamin D", "µg", 10, 10], ["Vitamin B12", "µg", 1.5, 1.5], ["Folate", "µg", 200, 200], ["Iodine", "µg", 140, 140], ["Selenium", "µg", 75, 60]];
/* With no sex known, the higher of the two. */
const microNeed = (i, sex, age) => { const [n, , m, f] = MICRO[i], w = n === "Iron" && age > 50 ? 8.7 : f; return sex === "m" ? m : sex === "f" ? w : Math.max(m, w); };
/* The mean a day. A recipe counts by its foods, and its share of the pot is its share of the calories, so a cooked weight that is given later
   does not change a past day. A food with no figures (branded, own, hand guess) is unknown and goes in none. likeOf gives the plain food
   that the person matched it to: those figures go in est, never in v. counted is the number of foods with figures. */
function micros(rows, days, table, recipeOf, likeOf = () => null) {
  const sum = MICRO.map(() => ({ v: 0, est: 0, part: false, from: new Map() })), none = new Map(), figures = id => { const t = /^(uk|usda):/.test(id) && table[id.split(":")[1]]; return Array.isArray(t) && t.some(v => typeof v === "number") ? t : null; }; let counted = 0;
  const add = (x, times, name, deep) => {
    const r = !deep && recipeOf(x.food); if (r && r.items.length) { const of = k => r.items.reduce((a, i) => a + (i[k] || 0), 0), part = x.kcal > 0 && of("kcal") > 0 ? x.kcal / of("kcal") : x.g / (r.cooked > 0 ? r.cooked : of("g")); for (const i of r.items) add(i, part, i.name, true); return; }
    const t = figures(x.food), like = !t && x.food ? figures(likeOf(x.food)) : null; if (t) counted++; else if (!none.has(x.food || x)) none.set(x.food || x, { food: x.food, name, g: x.g, kcal: x.kcal, like: !!like });
    sum.forEach((s, i) => { const v = t && t[i], l = like && like[i]; if (typeof l === "number") s.est += l * x.g * times / 100; if (typeof v !== "number") { s.part = true; return; } const n = v * x.g * times / 100; s.v += n; s.from.set(name, (s.from.get(name) || 0) + n); });
  };
  for (const x of rows) add(x, 1, x.name, false);
  return { counted, none: [...none.values()], list: sum.map(s => ({ v: s.v / days, est: s.est / days, part: s.part, from: [...s.from].filter(x => x[1] > 0).sort((a, b) => b[1] - a[1]).slice(0, 2).map(x => x[0]) })) };
}
/* ---- things people count: slices, eggs, glasses. Only grams are saved. ----
   Weights: British Nutrition Foundation, "Get portion wise", 2019 (edible part, cooked where the name says so); fruit and potato: USDA; tsp and tbsp of oil: 5 and 15 ml. The first unit is the usual one. */
const BREAD = ["medium slice", 40, "thick slice", 47], EGG = ["medium egg", 50, "large egg", 60], COUNTED = [
  [/^toast,|^bread,.*toasted$/, ["medium slice", 34, "thick slice", 40]], [/^(white|wholemeal) bread$|^bread, (brown|seeded|malted wheat|wheatgerm|white, (?!french|crusty))/, BREAD],
  [/^bread rolls/, ["roll", 60, "large roll", 90, "small roll", 35]], [/^bread, pitta/, ["pitta", 60, "mini pitta", 45]], [/^bread, naan/, ["naan", 140]], [/^chapatis/, ["chapati", 45, "large chapati", 90]],
  [/^bagel, plain/, ["bagel", 85, "bagel thin", 50]], [/^tortilla wrap/, ["wrap", 65, "mini wrap", 30]], [/^crumpets/, ["crumpet", 50]], [/^egg, (boiled|fried|poached|raw|scrambled)|^eggs, chicken, whole, fried/, EGG],
  [/^bacon.* back.*raw$/, ["rasher", 37.5]], [/^bacon.* back/, ["rasher", 25]], [/^sausages, vegetarian/, ["sausage", 40]], [/^sausages.*raw$/, ["sausage", 57]], [/^(pork )?sausages, /, ["sausage", 45]], [/^fish fingers/, ["fish finger", 30]],
  [/^ham$/, ["slice", 15]], [/^oatcakes, plain/, ["oatcake", 12]], [/^cream crackers/, ["cracker", 8]], [/^weetabix/, ["biscuit", 20]], [/^crisps$/, ["bag", 25]], [/^avocado/, ["avocado", 160]],
  [/^banana$/, ["medium banana", 118]], [/^apple, with skin/, ["medium apple", 182]], [/^orange$/, ["large orange", 184]], [/^baked potato/, ["medium potato", 173]], [/^sweet potato, baked/, ["medium potato", 114]],
  
  [/^(\w+ )?oil$|^oil, /, ["tbsp", 14, "tsp", 4.6]], [/^peanut butter/, ["tbsp", 16]], [/^mayonnaise/, ["tbsp", 14]], [/^honey$/, ["tbsp", 21, "tsp", 7]], [/^sugar(,|$)/, ["tsp", 4]], [/^(whole|skimmed|semi-skimmed|soya|almond|oat) milk/, ["glass", 206]]];
/* Foods that come in sizes: small, medium, large. USDA SR Legacy, "small", "medium" and "large" of that food (grapefruit: twice the half). null = USDA names no such size. */
const SIZED = [
  [/^baked potato, with skin$|^potatoes, (baked, flesh and skin|(red|russet|white), flesh and skin, baked)/, "potato", 138, 173, 299], [/^potatoes, boiled(, cooked without skin.*)?$/, "potato", 125, 167, 300], [/^potatoes, ((red, )?flesh and skin, raw)/, "potato", 170, 213, 369], [/^potatoes, white, flesh and skin, raw/, "potato", 92, 213, 369],
  [/^sweet potato, (cooked, )?baked/, "potato", 60, 114, 180], [/^bananas?(, raw)?$/, "banana", 101, 118, 136], [/^apple, with skin/, "apple", 149, 182, 223], [/^apples, raw, golden delicious/, "apple", 129, 169, 215], [/^apples, raw, without skin$/, "apple", 132, 161, 216],
  [/^oranges?(, raw, all commercial varieties)?$/, "orange", 96, null, 184], [/^pears?(, with skin|, raw)$/, "pear", 148, 178, 230], [/^pears, raw, red anjou/, "pear", 126, 157, 223], [/^peaches, (yellow, raw|raw, flesh and skin)/, "peach", 130, 150, 175], [/^nectarines, (flesh and skin, )?raw/, "nectarine", 129, 142, 156],
  [/^tangerines, .*raw$/, "tangerine", 76, 88, 120], [/^grapefruit, (flesh only, )?raw/, "grapefruit", 200, 256, 332], [/^figs, (whole green fruit, )?raw/, "fig", 40, 50, 64], [/^strawberries(, raw)?$/, "strawberry", 7, 12, 18],
  [/^onions?, raw$/, "onion", 70, 110, 150], [/^onions, (boiled|cooked, boiled)/, "onion", 60, 94, 128], [/^(spring onions, bulbs and tops|onions, spring .*), raw$/, "spring onion", 5, 15, 25], [/^tomato$|^tomatoes, (green, raw|red, ripe, raw)/, "tomato", 91, 123, 182],
  [/^red pepper, raw|^peppers, (sweet, (red|green)|capsicum, green), raw/, "pepper", 74, 119, 164], [/^carrots?, raw$/, "carrot", 50, 61, 72], [/^courgette, raw|^squash, summer, (zucchini, includes skin|all varieties), raw/, "courgette", 118, 196, 323],
  [/^mushrooms?, (white, )?(exposed to ultraviolet light, )?raw/, "mushroom", 10, 18, 23], [/^radish(es, raw|, red, .*raw)$/, "radish", 2, 4.5, 9], [/^turnips?, (flesh only, )?raw/, "turnip", 61, 122, 183], [/^(swede, flesh only|rutabagas), raw/, "swede", 192, 386, 772],
  [/^muffins, (blueberry|corn), commercially|^muffins, oat bran/, "muffin", 66, 113, 139], [/^bagels, (cinnamon-raisin|oat bran|egg|plain, (un)?enriched.*\))$/, "bagel", 69, 105, 131]];
const NOBREAD = /crisp|short|ginger|banana|flat|garlic|pudding|crumb|stick|mix|flour|sauce|pit+a|naan|roll|malt|fruit|cheese|sandwich|soup|thin|bun|butter|crumpet|onion|mozz|pesto|pizza|piadina|mayo| on |with bread/, NOEGG = /scotch|mini|creme|picnic|quail|duck|noodle|mayo|white|yolks?$|cooked|bites|choc|liquid|salad|custard|pot|omelette|hard|boiled|spinach|plant/;
function units(f) {
  const name = plain(f.name), out = [], add = l => { for (let i = 0; i < l.length; i += 2) if (!out.some(u => u.g === l[i + 1])) out.push({ one: l[i], g: l[i + 1] }); };
  const sized = /^(UK|USDA)$/.test(f.src) && SIZED.find(s => s[0].test(name));   // the usual size first: medium
  if (sized) return ["medium", "large", "small"].map(size => ({ one: `${size} ${sized[1]}`, g: sized[{ small: 2, medium: 3, large: 4 }[size]], size })).filter(u => u.g);
  const own = f.porG > 0 && /^\s*(\d+(?:\.\d+)?|½|half an?|an?|one)?\s*([^,(\d][^,(]*)/i.exec(f.por || "1 portion"), n = own && (/^(½|half)/i.test(own[1]) ? .5 : parseFloat(own[1]) || 1);
  const mine = !own ? [] : /^(m?g|mcg|gm|grs?|gs|gram\w*|k?cal|kj|[mcdk]?ls?)\b/i.test(own[2]) || f.porG / n < .05 ? ["serving", f.porG] : [own[2].trim().toLowerCase().replace(...n > 1 ? [/([^s])s$/, "$1"] : ["", ""]), Math.round(f.porG / n * 10) / 10];
  const row = (f.code ? f.kcal > 170 && f.kcal < 330 && /\b(bread|loaf|toastie|bloomer)\b/.test(name) && !NOBREAD.test(name) ? BREAD : f.kcal > 110 && f.kcal < 160 && f.c < 2.5 && f.p > 10.5 && f.p < 15 && /\beggs?\b/.test(name) && !NOEGG.test(name) ? EGG : [] : (COUNTED.find(u => u[0].test(name)) || [0, []])[1]).slice(), size = /\b(thick|large)\b/.exec(name); if (size && row[2] && row[2].startsWith(size[1])) row.unshift(...row.splice(2, 2));
  const plainServing = /^(serving|portion)/.test(mine[0] || ""); if ((f.code || f.everyday === 0) && mine.length && !plainServing) { add(mine); return out; }
  add(row); if (plainServing || !row.length) add(mine);
  if (!out.length && f.serv) add(["serving", f.serv]);   // typed by the person
  return out;
}
const many = (n, one) => n <= 1 || /(\d|\b(medium|large|small|regular|whole|tbsp|tsp))$|s$/.test(one) ? one : one.replace(/(ch|sh|x|ato)$/, "$1e").replace(/([^aeiou])y$/, "$1ie") + "s";
/* The unit that the grams are a whole or a half number of. For small, medium and large, one wins, then a whole number: a small turnip is not half a medium one. */
const times = (u, g) => { const n = Math.round(g / u.g * 2) / 2; return n && n <= 20 && Math.abs(n * u.g - g) <= Math.max(.5, g * .01) ? n : 0; };
const unitAt = (us, g) => us[0]?.size && (us.find(u => times(u, g) === 1) || us.find(u => times(u, g) && times(u, g) % 1 === 0)) || us.find(u => times(u, g));
/* "2 medium slices", else "". Small and large only up to 3: 250 g of strawberries is not "14 large strawberries". */
function count(f, g) { const all = units(f), u = unitAt(all.filter((u, i) => !u.size || !i || [1, 2, 3].includes(times(u, g))), g), n = u && times(u, g); return u ? `${n % 1 ? (n > 1 ? Math.floor(n) : "") + "½" : n} ${many(n, u.one)}` : ""; }
/* ---- one question back ----
   [the words typed, the question, answer, what the name holds, ...]. The first question that still splits the foods is asked, so what the food is comes before raw or cooked. */
const RAW = /\b(raw|uncooked|unprepared|unheated)\b|, dr(y|ied)\b(?! heat)|\b(dry|dried)$/, COOKED = /^(?!.*\b(raw|uncooked|unprepared|unheated)\b).*\b(cooked|boiled|grilled|roast(ed)?|baked|fried|stewed|braised|broiled|steamed|microwaved|poached|scrambled|casseroled|simmered|rotisserie|barbecued|heated|chargrilled)\b/;
const ASK = [
  [/\b(chicken|turkey|duck)\b/, "Which part?", "Breast", /\bbreasts?\b/, "Thigh", /\bthighs?\b/, "Drumstick", /\bdrumsticks?\b/, "Wing", /\bwings?\b/, "Leg", /\b(legs?|quarters?)\b/, "Mince", /\b(minced?|ground)\b/],
  [/\bbeef\b/, "Which cut?", "Mince", /\b(minced?|ground)\b/, "Steak", /\bsteaks?\b/, "Roasting joint", /\b(roast|joint|topside|silverside)\b/, "Brisket", /\bbrisket\b/, "Ribs", /\bribs?\b/, "Burger", /\b(burgers?|patty|patties)\b/],
  [/\bpork\b/, "Which cut?", "Chop", /\bchops?\b/, "Loin", /\b(tender)?loins?\b/, "Shoulder", /\bshoulder\b/, "Belly", /\bbelly\b/, "Mince", /\b(minced?|ground)\b/, "Ham", /\bham\b/, "Sausage", /\bsausages?\b/],
  [/\blamb\b/, "Which cut?", "Leg", /\bleg\b/, "Shoulder", /\bshoulder\b/, "Chop", /\bchops?\b/, "Mince", /\b(minced?|ground)\b/, "Loin", /\bloin\b/, "Shank", /\bshank\b/],
  [/\bmilk\b/, "Which milk?", "Whole", /\bwhole milk\b|\bmilk, whole\b/, "Semi-skimmed", /semi.?skimmed|\b2%/, "Skimmed", /(?<!semi.?)\bskimmed\b|\bnonfat\b/, "Oat", /\boat\b/, "Soya", /\bsoya?\b/, "Almond", /\balmond\b/, "Chocolate", /\bchocolate\b/],
  [/\bcheese\b/, "Which cheese?", "Cheddar", /\bcheddar\b/, "Mozzarella", /\bmozzarella\b/, "Cottage", /\bcottage\b/, "Cream cheese", /\bcream cheese\b|\bcheese, cream\b/, "Feta", /\bfeta\b/, "Parmesan", /\bparmesan\b/, "Blue", /\b(blue|stilton)\b/],
  [/\bbread\b/, "Which bread?", "White", /\bwhite\b/, "Wholemeal", /\b(wholemeal|whole.?wheat)\b/, "Brown", /\bbrown\b/, "Seeded", /\b(seeded|seeds?|multi.?grain)\b/, "Rolls", /\brolls?\b/, "Pitta or naan", /\b(pitt?a|naan)\b/, "Gluten free", /\bgluten.?free\b/],
  [/\brice\b/, "Which rice?", "White", /\bwhite\b/, "Brown", /\bbrown\b/, "Basmati", /\bbasmati\b/, "Egg fried", /\begg.*fried\b|\bfried.*egg\b/, "Rice cakes", /\bcakes?\b/, "Pudding", /\bpudding\b/],
  [/\bpotato(es)?\b/, "Which kind?", "Boiled", /\bboiled\b/, "Baked", /\bbaked\b/, "Mashed", /\bmash(ed)?\b/, "Roast", /\broast(ed)?\b/, "Chips", /\b(chips|french fried)\b/, "Crisps", /\b(crisps|potato chips)\b/, "Sweet potato", /\bsweet potato(es)?\b/],
  [/\beggs?\b/, "How was it made?", "Boiled", /\bboiled\b/, "Fried", /\bfried\b/, "Poached", /\bpoached\b/, "Scrambled", /\bscrambled\b/, "Omelette", /\bomelette?\b/, "Raw", /\braw\b/, "White only", /\b(egg )?whites?\b/],
  [/\byogh?urt\b/, "Which yoghurt?", "Greek", /\bgreek\b/, "Plain", /\b(plain|natural)\b/, "Fruit", /\b(fruit|strawberry|raspberry|blueberry|peach|cherry)\b/, "Low fat", /\b(low.?fat|nonfat|fat.?free|0%)/, "Frozen", /\bfrozen\b/],
  [/\bcoffee\b/, "Which coffee?", "With milk", /\b(milk|latte|cappuccino|white)\b/, "Black", /^coffee, infusion, (average|strong|weak)$|\b(black|espresso|brewed)\b/, "Instant", /\binstant\b/, "Decaf", /\bdecaff?(einated)?\b/],
  [/\b(fish|cod|haddock|salmon|tuna|mackerel)\b/, "Fresh, tinned or smoked?", "Tinned", /\b(canned|tinned|tin|brine)\b/, "Smoked", /\bsmoked\b/, "In batter or crumbs", /\b(batter(ed)?|bread(ed|crumbs?)|crumbs?)\b/, "Raw", RAW, "Cooked", COOKED],
  [/\b(beans|chickpeas?|lentils?)\b/, "Tinned or dried?", "Tinned", /\b(canned|tinned|tin)\b/, "Dried", RAW, "Boiled", /\b(boiled|cooked)\b/, "Baked beans", /\bbaked beans\b|\bbeans, baked\b/],
  [/\bwine\b/, "Which wine?", "Red", /\bred\b/, "White", /\bwhite\b/, "Rosé", /\brose\b/, "Sparkling", /\b(sparkling|prosecco|champagne)\b/],
  [/\bsoup\b/, "Which soup?", "Tomato", /\btomato\b/, "Chicken", /\bchicken\b/, "Vegetable", /\b(vegetable|minestrone)\b/, "Mushroom", /\bmushroom\b/, "Lentil or bean", /\b(lentil|beans?|peas?)\b/],
  [/\b(chicken|turkey|duck|beef|pork|lamb|mince|steak|bacon|sausages?|rice|pasta|spaghetti|noodles|oats|quinoa|couscous|carrots?|broccoli|spinach|mushrooms?|onions?|peppers?|cabbage|cauliflower)\b/, "Raw or cooked?", "Cooked", COOKED, "Raw or dry", RAW]];
/* list = every food that the search found, picked = the answers so far. Few foods left, or nothing that splits them: ask is null. rest = the foods that no answer holds, so the screen can offer a way past the question. */
function ask(list, query, picked = []) {
  const typed = plain(query), mine = ASK.filter(a => a[0].test(typed)).map(([, q, ...o]) => ({ q, options: o.flatMap((label, i) => i % 2 ? [] : [{ label, re: o[i + 1] }]) }));
  const open = mine.filter(a => { const o = a.options.find(o => picked.includes(o.label)); if (o) list = list.filter(f => o.re.test(plain(f.name))); return !o; });
  if (list.length > 12) for (const a of open) {
    const options = a.options.map(o => ({ label: o.label, n: list.filter(f => o.re.test(plain(f.name))).length })).filter(o => o.n);
    const rest = list.filter(f => { const n = plain(f.name); return !a.options.some(o => o.re.test(n)); }).length;
    if (options.length > 1 && options.every(o => o.n < list.length * .9) && rest < list.length * 7 / 8) return { list, ask: { q: a.q, options, rest } };
  }
  return { list, ask: null };
}
/* ---- a whole meal in one line ---- */
const NUMBER = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, half: .5, quarter: .25, couple: 2, "½": .5, "¼": .25, "¾": .75 };
const N = "(?:\\d+\\s+\\d/[1-9](?!\\d)|\\d/[1-9](?!\\d)|\\d+\\s*[½¼¾]|\\d+(?:[.,]\\d+)?|[½¼¾]|(?:(?:a )?(?:half|quarter|couple)(?: of)?(?: an?)?|an?(?! (?:few|bit|little|lot)\\b)|one|two|three|four|five|six|seven|eight|nine|ten)(?=\\s))";
const HEAVY = [[/^(kg|kilos?)$/, 1000], [/^(g|gr|grams?|ml)$/, 1], [/^mg$/, .001], [/^cl$/, 10], [/^(l|litres?)$/, 1000], [/^fl oz$/, 28.4], [/^(oz|ounces?)$/, 28.35], [/^(lbs?|pounds?)$/, 453.6], [/^pints?$/, 568]], heavy = u => HEAVY.find(x => x[0].test(u.toLowerCase()))[1];
const WEIGHT = "(" + HEAVY.map(x => x[0].source.slice(1, -1)).join("|").replace(/\((?!\?)/g, "(?:") + ")(?![\\p{L}'’])";
const MEASURE = /^(tablespoons?|tbsps?|teaspoons?|tsps?|slices?|rashers?|glass(?:es)?|cups?|mugs?|bowls?|cans?|tins?|packs?|packets?|bags?|bars?|scoops?|pieces?|portions?|servings?|bottles?|handfuls?|tubs?|pots?(?= of))\b\s*(?:of\s+)?/i, SIZE = /^(extra large|small|medium|large|thick|thin)\s+/i, POUR = /\b(milk|coffee|tea|juice|water|squash|cola|coke|lemonade|smoothie|latte|cappuccino|hot chocolate|wine|beer|cider)\b/;
const value = t => { const s = t.toLowerCase().trim(); if (Object.hasOwn(NUMBER, s)) return NUMBER[s]; const w = /\b(half|quarter|couple)\b/.exec(s); if (w) return NUMBER[w[1]]; const m = /^(\d+)?\s*(?:(\d)\/(\d)|([½¼¾]))$/.exec(s); return m ? +(m[1] || 0) + (m[4] ? NUMBER[m[4]] : m[2] / m[3]) : numIn(s); };
/* "2 slices of toast" → { n: 2, unit: "slice", name: "toast" }. A weight wins over a count: "2 x 40 g". */
function amountOf(part) {
  let s = part.trim().replace(/^(?:[-–•*"“”‘'\s]+|\d+[.)]\s+(?=\S))+|["“”\s]+$/g, "").replace(/^(?:and|plus|with|on)\b\s*/i, "").replace(/^(?:(?:i )?(?:had|ate)|some|my|the|about|around|a (?:few|bit of|little|lot of))\s+/i, ""), n = null, g = null, unit = "", size = "", m;
  const at = (re, side) => { m = new RegExp(re, "iu").exec(s); if (m) s = side ? s.slice(0, m.index) : s.slice(m[0].length); return m; };
  if (at(`^(${N})\\s*[x×]\\s*(${N})\\s*${WEIGHT}\\s*(?:of\\s+)?`)) { n = value(m[1]); g = n * value(m[2]) * heavy(m[3].toLowerCase()); }
  else if (at(`^(${N})\\s*${WEIGHT}\\s*(?:of\\s+)?`)) g = value(m[1]) * heavy(m[2].toLowerCase());
  else if (at(`\\s*\\(?\\b(\\d+(?:[.,]\\d+)?)\\s*${WEIGHT}\\)?$`, 1)) g = value(m[1]) * heavy(m[2].toLowerCase());
  else if (at("\\s*(?:[x×]\\s*(\\d+)|\\((\\d+)\\))$", 1)) n = +(m[1] || m[2]);
  else if (at(`^(${N})(?!\\s*(?:[%\\d/]|k?cal))(?:\\s*[x×])?\\s+(?:of\\s+)?`)) n = value(m[1]);
  else if (MEASURE.test(s.replace(SIZE, "")) && s.includes(" of ")) n = 1;
  if (g == null && n != null) { if ((m = SIZE.exec(s))) { size = m[1].toLowerCase(); s = s.slice(m[0].length); } if ((m = MEASURE.exec(s)) && s.length > m[0].length) { unit = m[1].toLowerCase().replace(/^tables.*/, "tbsp").replace(/^teas.*/, "tsp").replace(/(?<=s)es$|(?<!s)s$/, ""); s = s.slice(m[0].length); } }
  return { n, g, unit, size, name: s.trim() };
}
/* "10 crisps" are not 10 bags. */
const LOOSE = /\b(tbsp|tsp|tablespoons?|teaspoons?|bag|glass|cup|serving|portion|pack|packet|square)s?\b/, holds = (food, name) => { const have = keys(food.name); return keys(name).every(k => have.some(w => w.startsWith(k))); };
/* The grams of that amount. guess = the person must look at it: no amount was typed, or the size is a usual one. g = null when the weight of one is not known: 7 almonds are not 7 portions. */
function gramsOf(food, a) {
  if (a.g != null) return { g: a.g, guess: false };
  const us = units(food), usual = us[0]?.g || food.porG || 100, n = a.n;
  if (n == null) return { g: food.lastG || usual, guess: true };
  const has = (u, w) => u.one.split(/\W+/).some(x => x === w || x === w + "s"), alone = u => !(LOOSE.test(u.one) || /\bslice/.test(u.one) && !/\b(bread|toast|loaf)\b/.test(plain(food.name)));
  const fits = us.filter(u => a.unit ? has(u, a.unit) : alone(u)), u = fits.find(u => a.size && u.one.includes(a.size)) || fits[0];
  if (u) return { g: n * u.g, guess: !!a.size && !u.one.includes(a.size) || !holds(food, a.name) };
  const g = a.unit === "tbsp" ? 15 : a.unit === "tsp" ? 5 : POUR.test(plain(food.name)) && { glass: /\bwine\b/.test(plain(food.name)) ? 175 : 200, cup: 200, mug: 260, can: 330, tin: 330, bottle: 500 }[a.unit] || null;
  return { g: g && n * g, guess: true };
}
const TOGETHER = /^(fish and chips|mac(aroni)? and cheese|half and half|cookies and cream|pork and beans|bread and butter pudding|(cheese|salt|sour cream) and (onion|vinegar|chive)s?( crisps)?|.* (sandwich|toastie|baguette|panini|wrap))$/, DISH = /\s(soup|pie|pudding|pizza|salad|curry|roll|stew|pasta|crisps)$/;
/* find(text) gives foods, the best first. A row with food: null was not found. Foods joined by "and", "with" or "on" stay one food when the name is a dish, or when a food of the person has every word. */
/* all = the foods whose names can hold commas. Such a name is one food, also when only its first part is typed. */
const flat = t => t.toLowerCase().replace(/[\s,]+$/, "").replace(/\s*,\s*/g, ",").replace(/\s+/g, " ").trim(), HOLD = "\u0001";
function keepNames(text, named) {
  if (!named.size || !text.includes(",")) return text;
  return text.split(/([\n;•]+)/).map((part, k) => {
    if (k % 2) return part; const bits = part.split(/,(?!\d)|(?<!\d),/), out = [], name = t => flat(amountOf(t.trim()).name), whole = name(part);
    if (bits.length > 2 && whole.split(",").length > 2 && [...named.keys()].some(n => n.startsWith(whole))) return bits.join(HOLD);
    for (let i = 0; i < bits.length;) { let j = Math.min(bits.length - 1, i + 9); while (j > i && !named.has(name(bits.slice(i, j + 1).join(",")))) j--; out.push(bits.slice(i, j + 1).join(HOLD)); i = j + 1; }
    return out.join(",");
  }).join("");
}
function meal(line, find, all = []) {
  const named = new Map(all.filter(f => f.name.includes(",")).map(f => [flat(f.name), f]));
  const seen = new Map(), look = t => seen.get(t) || seen.set(t, find(t)).get(t);
  const one = (t, join) => {
    const name = amountOf(t).name.replace(/\s*[&+]\s*/g, " and "), f = look(name)[0]; if (TOGETHER.test(plain(name))) return true;
    return !!f && holds(f, name) && (f.own || DISH.test(plain(name)) || !f.code && /with|on/i.test(join));
  };
  const cut = t => {
    const bits = t.split(/(\s+(?:and|with|plus|on(?! the))\s+|\s*[&+]\s*)/i), out = [];
    for (let i = 0; i < bits.length;) {
      let j = Math.min(bits.length - 1, i + 6);
      for (; j > i; j -= 2) if (bits.slice(i + 2, j + 1).every((b, k) => { const a = amountOf(b); return k % 2 || a.n == null && a.g == null; }) && one(bits.slice(i, j + 1).join(""), bits[i + 1])) break;
      out.push(bits.slice(i, j + 1).join("").trim()); i = j + 2;
    }
    return out;
  };
  return keepNames(String(line).slice(0, 500), named).replace(/(\d+|\b(?:one|two|three|four|five|six|seven|eight|nine|ten)) and a half\b/gi, (_, n) => (NUMBER[n.toLowerCase()] || n) + " 1/2").replace(/(\d+) ?(?:lbs?|pounds?) (\d+) ?(?:oz|ounces?)\b/gi, (_, a, b) => Math.round(a * 453.6 + b * 28.35) + " g").replace(/(?<!baked )\bbeans on toast/gi, "baked beans on toast").split(/[\n;•]+|,(?!\d)|(?<!\d),|(?<=\p{L}{2})\.\s+|(?<=\p{L}{3})(?<!\s(?:and|with|plus)) (?=\d+(?:\s*[x×])? \p{L}{3})/u).flatMap(t => t.includes(HOLD) ? [t.replaceAll(HOLD, ",").trim()] : cut(t)).filter(t => !/^[a-z]?$/i.test(amountOf(t).name)).slice(0, 20).map(text => {
    const a = amountOf(text), list = look(a.name), food = named.get(flat(a.name)) || list[0] || null, x = food ? gramsOf(food, a) : { g: a.g, guess: true };
    return { text, name: a.name, food, list, g: x.g == null ? null : Math.round(x.g * 10) / 10, guess: x.guess };
  });
}
/* What 30 g of protein costs, the cheapest first. */
const byProtein = list => list.map(x => ({ x, g: 3000 / x.p, cost: x.pay / x.g * 3000 / x.p, kcal: x.kcal == null ? null : x.kcal * 30 / x.p })).sort((a, b) => a.cost - b.cost || (a.x.name < b.x.name ? -1 : 1));
globalThis.Food = { byProtein, spell, MICRO, microNeed, micros, shopping, toBuy, tickOff, ask, meal, NUTS, numIn, forGrams, total, share, search, pack, branded, worldwide, keys, shard, SHARDS, BLOCK, units, unitAt, count, many, fromBrand: row1, per100, fixed, fromRow, iso, addDays, ageOn };
})();
