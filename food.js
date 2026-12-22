/* Food maths and search. No screen and no storage code, so tests can call it directly. */
(() => {
"use strict";
const UNIT = /^(kcal|cal|g|gram|grams|kg|ml|l|litre|litres|%)$/i;
/* A number as people type it: "72,5", "1,200", "2 000", "150 g". Two numbers, words only, or less than zero give null.
   Ported from numIn() in gym-log. */
function numIn(text) {
  let s = String(text ?? "").replace(/[\u200B-\u200D\uFEFF]/g, "").trim();
  const unit = /^(.*\d)\s*([a-z%]+)\.?$/i.exec(s);
  if (unit) { if (!UNIT.test(unit[2])) return null; s = unit[1]; }
  s = s.replace(/(\d)[\s\u00A0\u202F](?=\d{3}\b)/g, "$1");
  if (/^\d{1,3}(,\d{3})+(\.\d+)?$/.test(s)) s = s.replace(/,/g, "");
  else if (/^\d{1,3}(\.\d{3})+,\d+$/.test(s)) s = s.replace(/\./g, "").replace(",", ".");
  else s = s.replace(",", ".");
  return /^(\d+\.?\d*|\.\d+)$/.test(s) ? parseFloat(s) : null;
}
const NUTS = ["kcal", "p", "c", "f", "fib"];
const round = (v, k) => k === "kcal" ? Math.round(v) : Math.round(v * 10) / 10;
// Food values are per 100 g. An unknown value stays null, so a missing fibre figure never reads as "0 g".
const forGrams = (food, g) => Object.fromEntries(NUTS.map(k => [k, food[k] == null ? null : round(food[k] * g / 100, k)]));
const total = items => Object.fromEntries(NUTS.map(k => [k, round(items.reduce((a, i) => a + (i[k] || 0), 0), k)]));

// Both spellings are in the list: UK names for everyday foods, USDA names for the rest.
const SAME = { courgette: "zucchini", aubergine: "eggplant", coriander: "cilantro", rocket: "arugula", prawn: "shrimp", mince: "ground", porridge: "oatmeal",
  crisps: "potato chips", chips: "french fried", beetroot: "beets", swede: "rutabagas", sultana: "raisins", yoghurt: "yogurt", sweetcorn: "corn sweet", gammon: "ham", rapeseed: "canola", wholemeal: "whole wheat" };
const plain = s => String(s).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
const words = s => plain(s).split(/[^a-z0-9%]+/).filter(Boolean);
const stem = w => w.length > 3 ? w.replace(/(?:ies|y)$/, "i").replace(/(?:oes|o)$/, "o").replace(/s$/, "") : w;
/* Every word typed must start a word of the name. The first word of a USDA name is the food itself ("Bananas, raw"),
   so a hit there comes first, then raw or cooked plain foods, then short names. */
function search(list, query, max = 30) {
  const typed = words(query), us = typed.flatMap(w => { const k = SAME[w] || SAME[w.replace(/e?s$/, "")]; return k ? k.split(" ") : [w]; });
  const asked = [typed, us].map(ws => ws.map(stem)); if (!typed.length) return [];
  const out = [];
  for (const food of list) {
    const n = food.words || (food.words = words(food.name).map(stem));
    const q = asked.find(ws => ws.every(w => n.some(x => x.startsWith(w)))); if (!q) continue;
    const exact = q.filter(w => n.includes(w)).length;
    out.push([(food.own ? 100 : 0) + (food.everyday ? 40 : 0) + (q.includes(n[0]) ? 30 : q.some(w => n[0].startsWith(w)) ? 15 : 0) + exact * 8 + (/\b(raw|cooked|boiled|roasted|plain|whole)\b/i.test(food.name) ? 6 : 0) - n.length, food]);
  }
  return out.sort((a, b) => b[0] - a[0]).slice(0, max).map(x => x[1]);
}
const fromUsda = r => ({ id: "usda:" + r[0], name: r[1], kcal: r[2], p: r[3], c: r[4], f: r[5], fib: r[6], por: r[7], porG: r[8], everyday: r[9], src: "USDA" });

const iso = d => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
const addDays = (day, n) => { const [y, m, d] = day.split("-").map(Number); return iso(new Date(y, m - 1, d + n, 12)); };
function ageOn(dob, today) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dob) || dob > today) return null;
  const age = +today.slice(0, 4) - +dob.slice(0, 4) - (today.slice(5) < dob.slice(5) ? 1 : 0);
  return age > 110 ? null : age;
}
globalThis.Food = { NUTS, numIn, forGrams, total, search, fromUsda, iso, addDays, ageOn };
})();
