/* Screens. Food (maths) and Store (data) hold everything that is not on the screen. */
(() => {
"use strict";
const CFG = KITCHEN, { numIn, forGrams, total, share, search, fromRow, iso, addDays, ageOn } = Food;
const $ = id => document.getElementById(id);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const MEALS = ["Breakfast", "Lunch", "Dinner", "Snacks"], TITLES = { today: "Today", food: "Food", meals: "Meals", shop: "Shop", progress: "Progress", me: "Me" };
const MOTTO = { today: "See what you stashed", food: "Go on, have a forage", meals: "Your stash for busy days", shop: "Gather before winter", progress: "Follow the trail", me: "Your tree, your rules" };
const DN = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"], MN = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"], dateOf = d => new Date(d + "T12:00");
const today = () => iso(new Date());
const fmt = v => typeof v === "number" && isFinite(v) ? v.toLocaleString("en-GB") : "–";
let day = today(), route = "today", sub = "", meQ = "", meal = "", q = "", generic = null;

/* Age: nobody under 13, and 13 to 17 with a parent's or guardian's yes, as in the gym app. Under 18, calorie numbers are
   off until the person turns them on. */
const age = () => ageOn(Store.get("dob", ""), today());
const allowed = () => { const a = age(); return a != null && a >= 13 && (a >= 18 || Store.get("guardian", false)); };
const numbers = () => Store.get("numbers", null) ?? age() >= 18;
/* What a part of the app can need before it shows. A new part asks shown("name of its need"), or names the need in its list. A new setting or window also gets a line in tests/gates.js. */
const NEED = { numbers, adult: () => age() >= 18, plan: () => age() >= 18 && numbers(), vitamins: () => age() >= 19 && numbers(), target: () => !!planKcal(), linked: () => Store.linked, uk: () => british() }, shown = need => !need || NEED[need]();

const dayName = d => d === today() ? "Today" : d === addDays(today(), -1) ? "Yesterday" : d === addDays(today(), 1) ? "Tomorrow" : new Date(d + "T12:00").toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });
const dayIn = d => dayName(d).replace(/^(Today|Yesterday|Tomorrow)$/, x => x.toLowerCase());
/* Water is a row in the log too, one for each glass, so two devices can count at the same time. It is never in the food totals. */
const WATER = "Water", GLASS = 250;
const glasses = d => Store.onDay("log", d).filter(x => !x.gone && x.meal === WATER).sort((a, b) => a.at - b.at);
/* A planned meal is a row whose meal is "Planned Lunch". It is in no total. "I ate it" makes it a normal row. */
const PLAN = "Planned ", isPlan = x => x.meal.startsWith(PLAN);
const plans = () => Store.list("log").filter(isPlan).sort((a, b) => a.day < b.day ? -1 : a.day > b.day ? 1 : a.at - b.at);
const onDay = d => Store.onDay("log", d).filter(x => !x.gone && x.meal !== WATER && x.meal !== PART && !isPlan(x)).sort((a, b) => a.id < b.id ? -1 : 1);
/* A day the person did not log in full is marked with one row, so the plan does not read it as a day with little food. */
const PART = "Not complete", partOf = d => { const x = Store.find("log", "part-" + d); return x && !x.gone ? x : undefined; };
const mealNow = () => { const h = new Date().getHours(); return h < 11 ? "Breakfast" : h < 15 ? "Lunch" : h < 17 ? "Snacks" : "Dinner"; };
// A guide a person can choose, with no judgement when a meal is under it: the total of the day counts more (Fuel 5.1).
const proteinGuide = () => age() >= 18 && numbers() ? Store.get("protein", 0) : 0;
/* ---- the calorie plan: adults with numbers on ---- */
// The fat share: 25, 30 or 35% of the calories, 0 = the app chooses, null = never picked. The training app keeps "25" or "".
const FATS = [25, 30, 35], fatIn = v => v == null ? null : FATS.includes(+v) ? +v : v === "" || v === 0 ? 0 : null;
/* The optional answers of the plan: { steps, cardio, effort, fat, fatKg, fatDay, hold, fatPct, own (1 = the person chose the calories), log (cardio from the training app, see Plan.guess) }. They are one text in "Goal" of the row "more": a new column would stop
   saving on the sheets that exist. A scan counts for 12 weeks and while the weight is within 3% (Rulebook F1). */
function more() {
  let x = null; try { x = JSON.parse(Store.list("plans").find(r => r.id === "more")?.goal); } catch (_) {} const out = {}; if (!x || typeof x !== "object") return out;
  for (const [k, [a, b]] of Object.entries(Plan.MORE)) if (typeof x[k] === "number" && x[k] >= a && x[k] <= b) out[k] = x[k];
  if (Object.hasOwn(Plan.EFFORTS, x.effort)) out.effort = x.effort; if (out.fat && x.fatKg > 0 && /^\d{4}-\d\d-\d\d$/.test(x.fatDay)) Object.assign(out, { fatKg: x.fatKg, fatDay: x.fatDay }); else delete out.fat;
  if (fatIn(x.fatPct) != null) out.fatPct = x.fatPct; if (x.own === 1) out.own = 1;
  if (Array.isArray(x.log) && x.log[0] > 0 && x.log[0] <= 10080 && x.log[1] >= 1 && x.log[1] <= 12) out.log = x.log.slice(0, 2);
  return out;
}
const withMore = (p, m = more(), kg = kgToday()) => Object.assign({}, p, m, { lean: m.fat && kg && addDays(m.fatDay, 84) >= today() && Math.abs(kg / m.fatKg - 1) < .03 ? m.fatKg * (1 - m.fat / 100) : null });
const plan = () => { const p = age() >= 18 && numbers() && Store.list("plans").find(x => x.id === "plan"); return Plan.ok(p) && p.kcal >= 1000 && p.kcal <= 8000 ? now(withMore(p)) : null; };
/* The last answer of f, until one of its inputs is another one. Nobody may change the answer. */
const once = (inputs, f) => { let was, out; return () => { const now = inputs(); if (!was || now.some((v, i) => v !== was[i])) { out = f(); was = now; } return out; }; };
const weights = once(() => [Store.times.weights, localStorage.getItem("gk.gymkg")], () => Object.assign({}, Store.get("gymkg", {}), Object.fromEntries(Store.list("weights").map(x => [x.day, x.kg]))));
let kgOf = null, kgs = new Map();
const kgOn = d => { const w = weights(); if (w !== kgOf) { kgOf = w; kgs = new Map(); } if (!kgs.has(d)) kgs.set(d, Plan.kgNow(w, d)); return kgs.get(d); }, kgToday = () => kgOn(today());
const aimOf = p => { const kg = kgToday(); return kg && Plan.aim(p, kg, age(), p.burn || Plan.guess(p, kg, age()).burn, !p.burn); };
/* The number for the screens, never under the floor. None with no weight, or when the person must not lose more. */
const planKcal = () => { const p = plan(), a = p && aimOf(p); return a && a.hold !== "bmi" ? Math.max(p.kcal, a.floor) : null; };
/* A week when the training app stops the deficit: what the person burns. A number the person chose stays, because the formula can be over it. */
const restKcal = p => { const a = aimOf(p); return Math.max(p.kcal, a.floor, p.burn || (onFormula(p) ? Math.round(Plan.guess(p, kgToday(), age()).burn / 10) * 10 : 0)); };
const resting = (d, p = plan()) => !!p && ["lose", "recomp"].includes(p.goal) && Store.linked && Store.get("gymrests", []).some(([a, b]) => d >= a && d <= b);
const dayKcal = d => { const k = planKcal(); return k && resting(d) ? restKcal(plan()) : k; };
const measured = p => { const g = Plan.guess(p, kgToday(), age()); return Plan.measure(weights(), eatenDays(), today(), g.rmr, p.burn || p.hold || g.burn); };
const eatenDays = once(() => [Store.times.log, Store.times.days, Store.linked], () => {
  const food = {}, bad = new Set();
  for (const x of Store.list("log")) if (x.meal === PART) bad.add(x.day); else if (x.meal !== WATER && !isPlan(x)) { if (x.kcal == null) bad.add(x.day); food[x.day] = (food[x.day] || 0) + x.kcal; }
  if (Store.linked) for (const r of Store.list("days")) { const { t, from } = dayTotals(r.day); if (from.has("kcal")) { food[r.day] = t.kcal; if (!partOf(r.day)) bad.delete(r.day); } }
  for (const d of bad) delete food[d];
  return food;
});
/* ---- the link with the training app: what this app has for a day, and how it takes a value over ---- */
const haveOf = d => { const xs = onDay(d), ws = Store.onDay("log", d).filter(x => x.meal === WATER);
  return { food: xs.length ? total(xs) : null, foodAt: Math.max(0, ...xs.map(x => x.at)), water: ws.length ? Math.round(ws.reduce((a, x) => a + (x.gone ? 0 : x.g), 0)) / 1000 : null, kg: Store.onDay("weights", d).find(x => !x.gone)?.kg ?? null }; };
const linkDay = d => Store.linked ? Store.find("days", Link.id(d)) : null;
/* The totals of a day in both apps. from: the figures that were typed in the training app. */
const dayTotals = d => { const h = haveOf(d), rec = linkDay(d), mine = h.food || { part: [] }; if (!rec || rec.gone) return { t: h.food, from: new Set() };
  const { total: t, from } = Link.dayTotal(h, rec); return { t: from.size || h.food ? Object.assign(t, { part: mine.part.filter(k => !from.has(k)) }) : null, from, mine: h.food }; };
Store.hooks = { today, have: haveOf,
  /* The sheet is read. A plan from the first questions that waited for it (at = 1) now counts from its real day, unless the sheet has a plan from before. */
  read() { const n = Store.get("newplan", null), p = Store.find("plans", "plan"); if (!n) return; Store.set("newplan", null); if (!p || p.at === 1 || (p.gone && p.at < n.t)) { const m = Store.find("plans", "more"), r = n.rows.find(x => x.id === "more") || (m && { ...n.rows[0], id: "more", goal: "{}" }); Store.put("plans", [n.rows[0], ...r && !(m?.at > n.t) ? [{ id: "more", day: r.day, gone: false, goal: r.goal }] : []]); } },
  adopt(list) {
    const kgs = [], cups = [];
    for (const { day: d, k, v } of list) {
      if (k === "kg") { const w = Store.list("weights").find(x => x.day === d); if (w) kgs.push(Object.assign({}, w, v == null ? { gone: true } : { kg: v })); continue; }
      for (const x of glasses(d)) cups.push(Object.assign({}, x, { gone: true }));
      if (v > 0) cups.push({ id: "water-" + d, day: d, meal: WATER, name: WATER, g: Math.round(v * 1000), kcal: 0, p: 0, c: 0, f: 0, fib: 0, gone: false });
    }
    if (kgs.length) Store.put("weights", kgs); if (cups.length) Store.put("log", [...new Map(cups.map(x => [x.id, x])).values()]);
  },
  /* rows: the training app's "App settings" tab: name, value, time of the change. Gives back the rows to change there. */
  answers(rows, cardio, dayOf) {
    const at = {}, s = {}; rows.forEach((r, i) => { if (i && r[0]) { at[r[0]] = { row: i, t: +r[2] || 0 }; try { s[r[0]] = JSON.parse(r[1]); } catch (_) {} } });
    const gym = Object.assign(Link.fromGym(s, Plan.heightIn), fatIn(s.fatPct) ? { fatPct: fatIn(s.fatPct) } : {}), seen = Store.get("gymsaw", null), kcal = Store.get("gymkcal", null), p = plan(), out = [];
    const log = Link.cardio(cardio, dayOf, addDays(today(), -27), today()); Store.set("gymlog", log); Store.set("gymrests", Link.rests(s, addDays));
    Store.set("gymans", Object.assign({}, gym, typeof s.name === "string" && s.name.trim() ? { name: s.name.trim().slice(0, 16) } : {})); const saw = Object.assign({}, gym, { kcal });
    if (age() == null) return { rows: [] };   // no birth date on this device yet: the first questions are open, and plan() is empty. Nothing counts as seen
    if (!p && !(s.kitchenPlan && Store.find("plans", "plan")?.gone)) return { rows: [], saw: gym };
    // one number for both apps lives in "kitchenPlan". A training app that reads it answers with "kitchenLink". Only then the other answers go there: a new goal alone would move its calories.
    const both = !!s.kitchenLink, key = s.kitchenPlan && s.kitchenPlan.kcal >= 1000 && s.kitchenPlan.kcal <= 8000 ? s.kitchenPlan.kcal : null, row = (k, v) => { if (JSON.stringify(s[k]) === JSON.stringify(v)) return; out.push({ row: at[k]?.row ?? null, cells: [k, JSON.stringify(v), String(Math.max(Date.now(), (at[k]?.t || 0) + 1))] }); };
    if (!p) { row("kitchenPlan", null); return { rows: out, saw: gym }; }
    saw.key = key;
    const f = fatIn(s.fatPct), m = more(), newer = (at.fatPct?.t || 0) > (Store.find("plans", "more")?.at || 0); saw.fat = f;
    // a pick saved here can be newer than the training app's cell, on this phone or another one: so not only what was seen counts, also the time
    let add = null; if (f !== (m.fatPct ?? null)) { if (f != null && (m.fatPct == null || (seen && seen.fat !== undefined ? f !== seen.fat && (m.fatPct === seen.fat || newer) : newer))) add = { fatPct: f }; else { row("fatPct", String(m.fatPct || "")); saw.fat = m.fatPct; } }
    // logged cardio counts once it moves the burn by 50 kcal, so the plan does not change every day. Cardio typed here wins.
    const burnOf = l => Plan.guess(Object.assign({}, p, { log: l }), kgToday(), age()).burn, moved = m.cardio == null && !!kgToday() && Math.abs(burnOf(log) - burnOf(m.log)) >= 50, formula = onFormula(p); if (moved) add = Object.assign({}, add, { log: log || undefined });
    const { adopt, send } = Link.answers(p, gym, seen, k => (at[Link.KEY[k]]?.t || 0) > p.at), q = Object.assign({}, p, adopt, moved ? { log } : {}), a = Object.keys(adopt).length || (moved && formula && !p.own) ? aimOf(q) : null; if (a && (adopt.goal || formula)) q.kcal = a.kcal;
    if (key && [undefined, q.goal].includes(s.kitchenPlan.goal) && key !== p.kcal && (seen?.key ? key !== seen.key : at.kitchenPlan.t > p.at && !near(key, p, planKg(p)))) { q.kcal = key; Store.set("ownplan", { old: 1 }); if (seen?.key) add = Object.assign({}, add, { own: 1 }); }   // changed there with the + and - buttons
    if (add) Store.put("plans", { id: "more", day: today(), goal: JSON.stringify(Object.assign(m, add)), gone: false });
    if (a || q.kcal !== p.kcal) { Store.put("plans", q); if (seen) Store.set("gymsaw", Object.assign({}, seen, adopt, { key, fat: f })); }
    if (both) for (const k of send) { row(Link.KEY[k], Link.toGym(k, q[k], s[Link.KEY[k]])); saw[k] = q[k]; }
    row("kitchenPlan", { kcal: q.kcal, burn: q.burn, day: q.day, goal: q.goal, rest: kgToday() && ["lose", "recomp"].includes(q.goal) ? restKcal(q) : undefined }); saw.key = q.kcal;
    return { rows: out, saw };
  } };
/* What the person eats now, as a start. Only for a goal at or near maintenance: for the others it is not the target. */
const eatNow = (p, a, kg) => { const x = a.hold || a.band[0] < -.3 || !["recomp", "stay"].includes(p.goal) ? null : Plan.eatingNow(weights(), eatenDays(), today(), Plan.guess(p, kg, age()).rmr, a.kcal); return x && x.kcal >= a.floor ? x : null; };
/* A plan that still has the formula's number goes down to the person's own number, once, when the logs are there. A number the person chose stays.
   Never up: in made-up people 6 of 10 such raises went over what holds the weight. The check-in can go up, it also knows the weight.
   shortcut: Undo is remembered on this device only, a mark in the sheet when somebody uses Undo and two devices. */
const onFormula = p => { const a = aimOf(p); return !!a && !p.burn && Math.abs(p.kcal / a.kcal - 1) < .01; };
const near = (k, p, kg) => [Plan.guess0, Plan.guess1].some(f => Math.abs(k / Plan.aim(p, kg, age(), f(p, kg, age()), f === Plan.guess1).kcal - 1) < .01);
const planKg = p => kgOn(p.day) || kgToday();
/* A plan that still has the older, higher first guess shows the new one. Not a save: that would need a read of the sheet first, and with no sign-in the old number stayed. */
function now(p) { const kg = kgToday(), a = !p.burn && !p.own && kg && aimOf(p); return a && !onFormula(p) && near(p.kcal, p, planKg(p)) ? Object.assign(p, { kcal: a.kcal }) : p; }
function ownPlan() {
  const p = plan(), kg = p && kgToday(), a = kg && aimOf(p); if (!a || p.own || Store.get("ownplan") || !onFormula(p)) return;
  const x = eatNow(p, a, kg); if (!x || x.kcal > p.kcal - 50) return;
  Store.set("ownplan", { old: p.kcal, days: x.days, show: 1 }); Store.put("plans", Object.assign({}, p, { kcal: x.kcal, day: today() }));
}
const ownNew = () => !!Store.get("ownplan")?.show && !!planKcal();
const ownSay = () => { const o = Store.get("ownplan"); open(`${head(`Your plan is now ${fmt(planKcal())} kcal`)}<p>It is the average of your own last ${o.days} logged days. It was ${fmt(o.old)}.</p><div class="row"><button class="btn alt" type="button" data-act="ownundo">Undo</button><button class="btn" type="button" data-act="ownok">OK</button></div>`); };
const isDue = p => addDays(p.day, Plan.EVERY) <= today() && kgToday() != null;
/* Calories typed with no food behind them. The row needs grams, so it has 1, and the screens show the words. */
const QUICK = "Quick add", LATER = "Not named yet", named = d => onDay(d).filter(x => x.src !== LATER), unnamed = d => onDay(d).filter(x => x.src === LATER);
const servings = n => `${fmt(n)} serving${n === 1 ? "" : "s"}`;   // a Quick add has no weight: its "grams" are servings
const gramsText = x => { if (x.src === QUICK) return [x.g > 1 ? servings(x.g) : "", x.name === QUICK ? "" : QUICK].filter(Boolean).join(" · "); if (x.src === LATER) return "Tap to name it"; const n = x.src !== "Hand guess" && Food.count(served(Store.find("foods", x.food) || { id: x.food, name: x.name, src: x.src }), x.g); return (n ? esc(n) + " · " : "") + fmt(x.g) + "\u00a0g"; };
const kcalText = x => numbers() && x.kcal != null ? `<span class="k">${fmt(x.kcal)} kcal</span>` : "";

/* ---- foods ---- */
const asOwn = x => Object.assign({}, x, { own: 1, src: x.src || "My food" }), own = () => Store.list("foods").map(asOwn);
let byId = new Map();   // the plain foods
const known = id => { const x = Store.find("foods", id); return x && !x.gone ? asOwn(x) : byId.get(id); };
async function loadGeneric() { if (generic) return; try { generic = (await (await fetch("foods.json")).json()).map(fromRow); byId = new Map(generic.map(f => [f.id, f])); } catch (_) { return; } if (route === "food") results(); }
/* The last different foods, newest first. The values per 100 g come from the food itself when it is still there. */
function recent() {
  const seen = new Set(), out = [];
  for (const x of Store.list("log").sort((a, b) => b.at - a.at)) {
    if (seen.has(x.food) || !x.food) continue; seen.add(x.food);
    const f = known(x.food);
    if (f) out.push(Object.assign({}, f, { lastG: x.g }));
    if (out.length === 20) break;
  }
  return out;
}
const foodRow = f => { const g = startG(f), t = forGrams(f, g), n = inMeal(f), size = gramsText({ food: f.id, name: f.name, src: f.src, g }); return `<div class="r fr"><button type="button" class="item" data-act="pick" data-id="${esc(f.id)}" aria-label="${esc(f.name)}, ${size}${numsSay(t)}"><span>${esc(f.name)}<small>${size}${f.src === Brand.SRC ? "" : ` · ${esc(f.src)}`}</small></span>${nums(t)}</button><button class="sq${n ? " in" : ""}" type="button" data-act="addnow" data-id="${esc(f.id)}" aria-label="Add ${esc(f.name)}, ${size}${n ? `. ${n} in ${meal}` : ""}">${n || "+"}</button></div>`; };
/* The person's own photo of a food or a saved meal. A packet goes by its barcode: it gets a new id when it is logged. */
const foodPho = f => f.code ? "code:" + f.code : f.id, mealPho = x => "meal:" + x.id;
const phoBtn = id => { const url = Store.photos.get(id); return url ? `<button class="pho" type="button" id="pho" aria-label="Change the photo"><img src="${esc(url)}" alt="Your photo"><span>${CAM}</span></button>` : `<button class="btn alt full" type="button" id="pho" style="margin-top:10px">${CAM} Add photo</button>`; };
/* photo(): a packet is kept with its photo, or the photo of one that was deleted before goes at the next start. */
/* A drawn copy, cut to the shape of a tile: small, and with none of the place or camera data of the file. */
async function shrink(file) {
  const im = await createImageBitmap(file), W = 540, H = 384, k = Math.max(W / im.width, H / im.height), c = Object.assign(document.createElement("canvas"), { width: W, height: H }), x = c.getContext("2d");
  x.fillStyle = "#fff"; x.fillRect(0, 0, W, H); x.imageSmoothingQuality = "high"; x.drawImage(im, (W - im.width * k) / 2, (H - im.height * k) / 2, im.width * k, im.height * k); im.close();
  return c.toDataURL("image/jpeg", .8);
}
function photo(id, name, back, food) {
  const url = Store.photos.get(id), pick = (n, t, cam) => `<label class="btn ${n ? "alt " : ""}full fil">${t}<input type="file" accept="image/jpeg,image/png,image/webp"${cam}></label>`;
  open(`${head(name)}<div class="pho">${url ? `<img src="${esc(url)}" alt="Your photo">` : CAM}</div>${pick(0, "Take a photo", ` capture="environment"`)}${pick(1, "Choose one you have", "")}<p class="err" id="fErr" role="alert"></p>
    <p class="mut" style="margin-top:12px">The photo stays on this device only. It is gone if you sign out or remove the app.${numbers() ? " The app does not guess calories from it." : ""}</p><div class="row"><button class="btn alt" type="button" id="bk">Back</button>${url ? `<button class="btn alt" type="button" id="rm">Remove photo</button>` : ""}</div>`);
  const bk = $("bk"), here = () => $("dlg").open && bk.isConnected;   // a photo takes a moment, and the person can close this window before it is ready
  const put = async (v, say) => { if (await Store.setPhoto(id, v)) { const f = v && food ? findFood(keepFood(food).id) || food : food; if (here()) back(f); toast(say); } else if (here()) $("fErr").textContent = "The device did not save this. Free some space and try again."; };
  for (const el of $("dlg").querySelectorAll("[type=file]")) el.onchange = async () => { const f = el.files[0]; el.value = ""; if (!f) return; $("fErr").textContent = ""; let v; try { v = await shrink(f); } catch (_) { if (here()) $("fErr").textContent = "This file does not open as a photo. Choose another one."; return; } if (here()) put(v, "Photo saved."); };
  bk.onclick = () => back(food); if (url) $("rm").onclick = () => put("", "Photo removed.");
}
/* A food as a picture. No photo: the name on a colour. */
const pics = () => Store.get("pics", false);
function foodTile(f, i) {
  const g = startG(f), t = forGrams(f, g), n = inMeal(f), size = gramsText({ food: f.id, name: f.name, src: f.src, g }), id = esc(f.id), name = esc(f.name), my = Store.photos.get(foodPho(f)), kind = !my && Pics.picOf(f), src = my ? esc(my) : kind && `pics/${kind}.webp`;
  return `<div class="fp" style="--sc:var(--c${i % 4})"><button type="button" class="item" data-act="pick" data-id="${id}" aria-label="${name}, ${size}${numsSay(t)}"><span class="ph" aria-hidden="true"><b>${esc(f.name.split(",")[0])}</b>${src ? `<img src="${src}" alt="" loading="lazy" decoding="async" width="360" height="256">` : ""}</span><span class="nm">${name}<small>${size}${f.src === Brand.SRC ? "" : ` · ${esc(f.src)}`}</small></span>${numbers() ? `<span class="nn">${COLS.map(([k, l]) => `<span><b>${whole(t[k])}${plus(t, k)}</b> <small>${l.toLowerCase()}</small></span>`).join("")}</span>` : ""}</button><button class="sq${n ? " in" : ""}" type="button" data-act="addnow" data-id="${id}" aria-label="Add ${name}, ${size}${n ? `. ${n} in ${meal}` : ""}">${n || "+"}</button>${src ? "" : `<button class="addp" type="button" data-act="photo" data-id="${id}" aria-label="Add a photo of ${name}">${CAM}</button>`}</div>`;
}
const viewHead = t => `<div class="vh"><h2 class="cap">${t}</h2><div class="vw" role="group" aria-label="Show foods as">${[["List", `<path d="M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01"/>`], ["Pictures", `<path d="M4 4h6.500v6.500H4zM13.500 4H20v6.500h-6.500zM4 13.500h6.500V20H4zM13.500 13.500H20V20h-6.500z"/>`]].map(([l, d], i) => `<button type="button" data-act="view" data-id="${["list", "pics"][i]}" aria-label="${l}" aria-pressed="${pics() === !!i}">${icon(d)}</button>`).join("")}</div></div>`;
const findFood = id => known(id) || ukShown.concat(brands.list).find(f => f.id === id);
/* What a person wants help with: a step more in the first steps. [answer, its need, text, done, page] */
const START_JOBS = [["protein", "plan", "Set a protein guide for each meal.", () => proteinGuide() > 0, "#me/numbers"], ["batch", "", "Save a recipe that you cook for days.", () => Store.list("meals").some(x => x.serves), "#meals"], ["plan", "", "Plan a meal for this week.", () => plans().length > 0, "#meals"]];
/* The first steps, until they are done or put away. With no sheet, the part about the sheet comes back after a week. */
function startCard() {
  const sheet = !!Store.get("sheet"), away = Store.get("later", 0) > Date.now() - 7 * 864e5, food = Store.list("log").some(x => x.meal !== WATER);
  const steps = [["Connect your Google Sheet. Without it, your meals are only on this device.", sheet, "#me/sheet"], ...age() >= 18 && numbers() ? [["Make a calorie plan, if you want one.", !!plan(), "#me/plan"]] : [], ...START_JOBS.filter(x => answers().jobs?.includes(x[0]) && shown(x[1])).map(x => [x[2], x[3](), x[4]]), [{ shop: "Scan your first packet, or search for a food.", out: "Log your first food, or tap Name it later." }[answers().where?.[0]] || "Log your first food.", food, "#food"]];
  if (away || (sheet && (food || Store.get("later", 0)))) return "";
  const left = food ? steps.filter(x => !x[1]).slice(0, 1) : steps;
  return `<section class="card" aria-label="First steps"><h2>${food ? "Keep your meals safe" : "Start here"}</h2><ul class="list">${left.map(([t, ok, to]) => `<li>${ok ? `<span class="item"><span>✓ ${t}</span></span>` : `<a class="item" href="${to}"><span>${t}</span><b aria-hidden="true">›</b></a>`}</li>`).join("")}</ul><button class="link" type="button" data-act="later">Not now</button></section>`;
}
const linkCard = () => Store.canLink ? `<section class="card" aria-label="Link with the Training app"><h2>Link with your Training app?</h2><p>Type it once, and see it in both apps: ${shown("plan") ? "calories, protein, carbs, fat, fibre, water, weight, height and goal" : "your water, the totals of your food, and a weight if you saved one"}.</p><p class="mut" style="margin-top:6px">This writes in the "Daily" and "App settings" tabs of your training sheet. A number that you typed there stays.</p><div class="row"><button class="btn alt" type="button" data-act="linkno">Not now</button><button class="btn" type="button" data-act="linkyes">Link both apps</button></div></section>` : "";
let swap = false, sheets = { at: 0, list: [] };
async function findSheets() {
  if (!$("found") || !Store.token()) return;
  const show = () => { const el = $("found"), now = [Store.get("sheet"), Store.gymSheet()]; if (el) el.innerHTML = sheets.list.filter(f => !now.includes(f.id)).map(f => `<button class="btn alt full" type="button" data-act="usefound" data-id="${esc(f.id)}" style="margin-top:12px">Use “${esc(f.name)}”</button>`).join(""); };
  show(); if (Date.now() - sheets.at < 60000) return; sheets.at = Date.now();
  try { sheets.list = await Store.mySheets(); show(); } catch (e) { if (!e || !e.code) throw e; }   // the other ways to connect stay
}
/* The brand files, once for each CFG.brands date, in their own database: a release of the gym app removes every cache on this address, but no database. */
const brandBox = (() => {
  let db = null;
  const ask = (mode, f) => db.then(d => new Promise((ok, no) => { const t = d.transaction("files", mode), r = f(t.objectStore("files")); t.oncomplete = () => ok(r && r.result); t.onerror = t.onabort = () => no(t.error); }));
  const open = () => db || (db = new Promise((ok, no) => { const r = indexedDB.open("kitchen-brands", 1); r.onupgradeneeded = () => r.result.createObjectStore("files"); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); })
    .then(async d => { db = Promise.resolve(d); if (await ask("readonly", s => s.get("date")) !== CFG.brands) await ask("readwrite", s => { s.clear(); s.put(CFG.brands, "date"); }); return d; }));
  const get = k => open().then(() => ask("readonly", s => s.get(k))).catch(() => null), put = (k, v) => open().then(() => ask("readwrite", s => s.put(v, k)));
  return { get, put, keys: () => open().then(() => ask("readonly", s => s.getAllKeys())), async read(k, must) {
    const kept = await get(k); if (typeof kept === "string") return kept;
    const res = await fetch(`off/${k}?v=${CFG.brands}`, { signal: AbortSignal.timeout(30000) }); if (!res.ok) throw 0; const text = await res.text(); if (/^\s*</.test(text)) throw 0;   // a Wi-Fi login page
    if (must || k[0] !== "w" || !Store.get("nobrands")) await put(k, text).catch(e => { if (must) throw e; }); return text;
  }, dropWorld: () => ask("readwrite", s => s.delete(IDBKeyRange.bound("w/", "w0"))).catch(() => {}) };
})();
/* The UK brands are in memory, so they show at once. A part is cut in small pieces with a pause between them, so typing stays smooth on a slow phone. */
let ukParts = [], ukState = "", ukTried = 0, ukNext = 0, ukShown = [];
async function loadBrands() {
  if (ukState === "loading" || ukState === "all" || Date.now() - ukTried < 20000) return; ukState = "loading";
  try {
    for (; ukNext < 8; ukNext++) {
      const text = await brandBox.read(ukNext + ".tsv"), more = [];
      for (let from = 0; from < text.length;) { let end = text.indexOf("\n", from + 130000); if (end < 0) end = text.length; more.push(Food.pack(text.slice(from, end))); from = end + 1; await new Promise(ok => setTimeout(ok)); }
      ukParts.push(...more); ukNews();
    }
    ukState = "all";
  } catch (_) { ukState = "failed"; ukTried = Date.now(); }
  ukNews(); if (ukState === "all") keepWorld();
}
/* The other countries: 50 MB on the network, one time, four files at once. A stop goes on from there the next time. */
let world = { q: "", list: [], busy: false }, worldPart = null, worldT;
const worldFiles = () => [...Array.from({ length: Food.SHARDS }, (_, i) => `w/i/${i}.txt`), ...Array.from({ length: CFG.brandBlocks }, (_, i) => `w/p/${i}.tsv`)];
async function keepWorld(asked) {
  if (worldPart !== null) return; worldPart = 0;
  try {
    const all = worldFiles(), have = new Set(await brandBox.keys()), left = all.filter(k => !have.has(k)); let done = all.length - left.length; worldPart = done / all.length;
    if (left.length && !asked && (navigator.connection?.saveData || Store.get("nobrands"))) { worldPart = null; return; }
    const one = async () => { for (let k; (k = left.shift());) { await brandBox.read(k, true); worldPart = ++done / all.length; } };
    const bad = (await Promise.allSettled([one(), one(), one(), one()])).find(x => x.reason !== undefined); if (bad) throw bad.reason; worldPart = 1;
  } catch (e) { worldPart = null; if (e && e.name === "QuotaExceededError") { Store.set("nobrands", CFG.brands); await brandBox.dropWorld(); } }   // no room: meals need the space more, and the search then asks for single files
}
addEventListener("online", () => { if (ukState === "all") keepWorld(); });
/* The country of the clock: no permission, and it follows the person on a trip. */
let zones = null;
async function landNow() { const tz = Intl.DateTimeFormat().resolvedOptions().timeZone; try { zones = zones || JSON.parse(await brandBox.read("zones.json")); } catch (_) {} return zones?.[tz] || (/-([A-Z]{2})\b/.exec(navigator.language) || [])[1]?.toLowerCase() || "gb"; }
function askWorld(text) {
  clearTimeout(worldT); world = { q: text, list: [], busy: true }; const mine = world;
  worldT = setTimeout(async () => { try { const land = await landNow(); mine.list = await Food.worldwide(k => brandBox.read("w/" + k), text, land === "gb" ? "" : land); } catch (_) {} mine.busy = false; if (world === mine) ukNews(); }, worldPart === 1 ? 60 : 250);
}
/* New brands show in the search that is open. Not while a finger is down: the food under it would be replaced and the tap lost. */
let down = false, ukWait = false;
function ukNews() { if (down) { ukWait = true; return; } ukWait = false; if ($("dlg").open) { if ($("iq")?.value.trim() && document.activeElement === $("iq")) $("iq").dispatchEvent(new Event("input", { bubbles: true })); } else if (route === "food" && q.trim()) results(); }
document.addEventListener("pointerdown", () => { down = true; }, true);
for (const e of ["pointerup", "pointercancel"]) document.addEventListener(e, () => { down = false; if (ukWait) setTimeout(ukNews, 60); }, true);
const ukByCode = code => { for (const p of ukParts) { const r = p.rows.find(x => x.startsWith(code + "\t")); if (r) return Food.fromBrand(r); } return null; };
async function worldByCode(code) { if (worldPart === 1) for (let i = 0; i < CFG.brandBlocks; i++) { const t = "\n" + await brandBox.get(`w/p/${i}.tsv`), at = t.indexOf(`\n${code}\t`); if (at > -1) return Food.fromBrand(t.slice(at + 1).split("\n", 1)[0]); } return null; }
/* One list: the person's own foods, then the best plain foods, then brands, then the other plain foods. */
function findAll(text, max = 60, wide = true) {
  if (wide && world.q !== text) askWorld(text);
  const mine = own(), plain = search(mine.concat(generic || []), text), saved = new Map(mine.map(f => [f.code, f])), uk = Food.branded(ukParts, text, Math.max(40, max)), top = plain.filter((f, i) => f.own || i < 6);
  ukShown = uk.list.filter(f => !saved.has(f.code)); const had = new Set(top.map(f => f.id)), other = world.q === text ? world.list : [], brand = [...other.filter(f => f.near), ...uk.list.slice(0, uk.exact), ...other, ...uk.list.slice(uk.exact)].map(f => saved.get(f.code) || f).filter(f => !had.has(f.id) && had.add(f.id)), first = 40 + other.length;
  ukShown = ukShown.concat(other);
  return { list: top.concat(brand.slice(0, first), plain.filter(f => !had.has(f.id)), brand.slice(first)).slice(0, max), sure: uk.exact + other.length > 0 };
}
let brands = { q: "", list: [], say: "" };
async function findBrands() {
  const text = q.trim(); if (!text || (brands.busy && brands.q === text)) return; const mine = brands = { q: text, list: [], say: "Searching…", busy: 1 }; let next; results();
  try { const list = (await Brand.byName(text)).map(f => Object.assign(f, { id: "off:" + f.code })); next = { q: text, list, say: list.length ? "" : "No branded food found. Scan its barcode, or add it as your own food." }; }
  catch (e) { next = { q: text, list: [], say: e.code === "offline" ? "No signal. Branded foods need the internet." : "Open Food Facts is busy. Try again in a minute." }; }
  if (brands === mine) { brands = next; results(); }   // a newer search wins
}

/* ---- screens ---- */
const plus = (t, k) => t.part && t.part.includes(k) ? "+" : "";
const tiles = t => `<div class="tiles">${[["p", "Protein"], ["c", "Carbs"], ["f", "Fat"], ["fib", "Fibre"]].map(([k, n]) => `<div><b>${fmt(t[k])}${t[k] == null ? "" : plus(t, k) + " g"}</b><span>${n}</span></div>`).join("")}</div>${t.part && t.part.length ? `<p class="mut" style="margin-top:8px">+ means the real amount is higher: some foods have no figure.</p>` : ""}`;
const COLS = [["kcal", "KCAL", "kcal"], ["p", "PRO", "g protein"], ["f", "FAT", "g fat"], ["c", "CARB", "g carbs"]], whole = v => fmt(typeof v === "number" ? Math.round(v) : v);
const nums = t => numbers() ? COLS.map(([k]) => `<b class="n-${k}">${whole(t[k])}${plus(t, k)}</b>`).join("") : "";
const numsSay = t => numbers() ? COLS.map(([k, , u]) => t[k] == null ? "" : `, ${whole(t[k])} ${u}`).join("") : "";
const colHead = (t, end = "") => numbers() ? `<div class="r h" aria-hidden="true"><span>${t}</span>${COLS.map(c => `<u>${c[1]}</u>`).join("")}${end}</div>` : "";
const seg = (act, names, on) => `<div class="sg" role="group" style="--n:${names.length};--g:${on}">${names.map((n, i) => `<button type="button" data-act="${act}" data-n="${i}" aria-pressed="${i === on}">${n}</button>`).join("")}</div>`;
let mealTab = 0, back = 0, shopOwn = "";
/* The bar is as long as the day so far, in the colours of where the energy came from. */
function mix(t, w) {
  const P = t.p * 4, C = t.c * 4, F = t.f * 9, A = P + C + F; if (!t.kcal) w = 0;
  return `<span class="pgr mix">${(A && !["p", "c", "f"].some(k => t[k] == null || plus(t, k)) ? [["kf", 1], ["kc", (P + C) / A], ["kp", P / A]] : [["kx", 1]]).map(([k, s]) => `<i class="${k}" style="transform:scaleX(${(w * s).toFixed(4)})"></i>`).join("")}</span>`;
}
function totals(d, t) {
  const p = plan(), kcal = dayKcal(d), a = kcal && kcalSplit(p, kcal), aim = a && { kcal, p: a.prot, f: a.fat, c: a.carb };
  return `<section class="tot side" aria-label="Eaten"><p class="say">${whole(t.kcal)}${plus(t, "kcal")} kcal eaten</p><div class="r"><span>Eaten</span>${nums(t)}</div>${mix(t, aim ? Math.min(1, t.kcal / kcal) : 1)}${aim ? `<div class="r left"><span>To eat</span>${nums(Object.fromEntries(Object.entries(aim).map(([k, v]) => [k, Math.max(0, v - Math.round(t[k] || 0))])))}</div>` : ""}</section>`;
}
/* A tap on a food opens this line under it: fewer or more, and what else can be done with it. */
let openRow = "";
const BIN = `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5"/></svg>`;
const baseOf = x => { const f = x.src !== QUICK && findFood(x.food); return f && sameFood(f, x) ? f : perHundred(x); };
const stepOf = x => { if (x.src === QUICK) return { one: "serving", g: 1 }; if (stepped.id === x.id && stepped.g === x.g) return stepped.u; const r = x.src === "My recipe" && Store.find("meals", x.food); if (r && !r.gone && r.serves) return { one: "portion", g: portion(r, 1).g }; const us = Food.units(served(findFood(x.food) || { id: x.food, name: x.name, src: x.src })); return Food.unitAt(us, x.g) || us[0] || { g: 10 }; };
const rowTools = x => { const u = stepOf(x), n = Math.round(x.g / u.g * 100) / 100, name = esc(x.name), b = (act, t, say) => `<button type="button" class="tag" data-act="${act}" data-id="${esc(x.id)}" aria-label="${say}: ${name}">${t}</button>`;
  return `<div class="strip" role="group" aria-label="${name}"><button type="button" class="sq" data-act="less" data-id="${esc(x.id)}" aria-label="One less: ${name}"${n > 1 ? "" : ' aria-disabled="true"'}>−</button><b>${u.one ? `${fmt(n)} ${esc(Food.many(n, u.one))}` : `${fmt(x.g)} g`}</b><button type="button" class="sq" data-act="more" data-id="${esc(x.id)}" aria-label="One more: ${name}">+</button><div>${b("change", "Change", "Change")}${b("copyto", "Copy to a day", "Copy to a day")}${b("del", "Delete", "Delete")}</div></div>`; };
let stepped = {};   // the numbers for 100 g before the first step, so that many steps do not round again and again, and the size that is counted: 2 small tomatoes weigh the same as a large one
const nutsReady = async x => { if (!generic && /^(uk|usda):/.test(x?.food)) await loadGeneric(); };
async function stepRow(id, up) {
  await nutsReady(Store.find("log", id)); const x = Store.find("log", id); if (!x || x.gone) return; const u = stepOf(x), n = Math.round(x.g / u.g * 100) / 100, to = up ? Math.floor(n) + 1 : Math.ceil(n) - 1; if (to < 1 || to * u.g > (x.src === QUICK ? 99 : 5000)) return;
  const g = Math.round(to * u.g * 10) / 10; const base = stepped.id === id && stepped.g === x.g && Food.NUTS.every(k => stepped[k] === x[k]) ? stepped.base : baseOf(x), now = Object.assign({}, x, { g }, forGrams(base, g));
  stepped = Object.assign({}, now, { base, u }); Store.put("log", now); $("say").textContent = $("view").querySelector(".strip>b")?.textContent || "";
}
function delRow(id) {
  const x = Store.find("log", id); if (!x || x.gone) return; openRow = "";
  const row = () => [...$("view").querySelectorAll(".f4")].find(e => e.dataset.id === id), put = gone => () => Store.put("log", Object.assign({}, x, { gone }));
  const at = [...$("view").querySelectorAll(".f4")].indexOf(row()), rows = () => [...$("view").querySelectorAll(".f4")];
  Fx.crumbs(row, put(true)); toast("Deleted.", () => { Fx.crumbs(row, put(false), true); if (document.activeElement === document.body) row()?.focus({ preventScroll: true }); }); if (document.activeElement === document.body) (rows()[Math.min(at, rows().length - 1)] || $("view")).focus({ preventScroll: true });
}
function copyTo(id) {
  const x = Store.find("log", id); if (!x || x.gone) return; const days = Array.from({ length: 15 }, (_, i) => addDays(today(), -i)).filter(d => d !== x.day); let to = days[0], m = x.meal;
  open(`${head("Copy to a day")}<p>${esc(x.name)}${gramsText(x) ? `, ${gramsText(x)}` : ""}</p><form id="f"><p class="mut" style="margin-top:12px">Which day</p><div class="chp" role="group" aria-label="Day" style="margin-top:6px">${days.map(d => `<button type="button" data-d="${d}" aria-pressed="${d === to}">${esc(dayName(d))}</button>`).join("")}</div><p class="mut" style="margin-top:12px">Which meal</p>${mealChips(m)}<div class="row"><button class="btn">Copy</button></div></form>`);
  pickMeal($("f"), v => { m = v; });
  $("f").addEventListener("click", e => { const b = e.target.closest("[data-d]"); if (b) { to = b.dataset.d; for (const y of $("f").querySelectorAll("[data-d]")) y.setAttribute("aria-pressed", y === b); } });
  $("f").onsubmit = e => { e.preventDefault(); const { id: _, at, ...rest } = x; close(); const made = Store.put("log", Object.assign(rest, { day: to, meal: m })); toast(`Copied to ${dayIn(to)}, ${m}.`, () => Store.put("log", made.map(y => Object.assign({}, y, { gone: true })))); };
}
const NONE = { kcal: 0, p: 0, c: 0, f: 0, fib: 0, part: [] };
const VIEWS = {
  today() {
    const items = onDay(day), { t, from, mine } = dayTotals(day), typed = numbers() && from.size, planned = plans().filter(x => x.day === day), water = Math.round(glasses(day).reduce((a, x) => a + x.g, 0) / GLASS * 10) / 10;
    const got = t || NONE, guide = proteinGuide(), full = items.length || typed, notes = [
      planKcal() && dayKcal(day) > planKcal() ? RESTS : "",
      typed ? !items.length ? "You typed this in the Training app." : `You typed ${from.has("kcal") ? "this total" : "part of this"} in the Training app. Your meals here come to ${fmt(mine.kcal)} kcal.` : ""].filter(Boolean).map(n => `<p class="mut">${n}</p>`).join("") + (typed && items.length ? `<button class="link" type="button" data-act="usemine">Use my meals</button>` : "") + (planKcal() && full ? `<label class="tick"><input type="checkbox" id="part" ${partOf(day) ? "checked" : ""}> I did not log all of this day</label>` : "");
    const offer = day === today() && MEALS.map(m => ({ m, html: again(m, items.filter(x => x.meal === m)) })).find(x => x.html);   // one question at a time
    return `<div class="cols day">${numbers() ? totals(day, got) : ""}
      <div>${day === today() ? startCard() : ""}${!full && named(addDays(day, -1)).length ? `<button class="btn alt full" type="button" data-act="copyday" style="margin-bottom:14px">Copy the day before</button>` : ""}
      ${colHead("Food and serving")}${MEALS.map((m, i) => { const xs = items.filter(x => x.meal === m), sum = total(xs), met = guide && sum.p != null && Math.round(sum.p) >= guide, soon = planned.filter(x => x.meal === PLAN + m);
        return `<section class="nd${xs.length ? " on" : ""}" aria-label="${m}" style="--sc:var(--c${i})"><div class="bx"><div class="r mh4${met ? " met" : ""}"><button class="sq" type="button" data-act="add" data-meal="${m}" aria-label="Add to ${m}">+</button><h2>${MEAL_I[i]}${m}</h2>${xs.length ? nums(sum) : ""}${met ? `<span class="say">Protein guide reached</span>` : ""}</div>
        ${i || xs.length || soon.length || day !== today() ? "" : usualRow()}${xs.map(x => `<div class="sl"><button type="button" class="slb" data-act="del" data-id="${esc(x.id)}" tabindex="-1" aria-hidden="true">${BIN}Delete</button><button class="r f4" type="button" data-act="entry" data-id="${esc(x.id)}"${x.src === LATER ? "" : ` aria-expanded="${x.id === openRow}"`} aria-label="${esc(x.name)}, ${gramsText(x)}${numsSay(x)}"><span>${esc(x.name)}<small>${gramsText(x)}</small></span>${x.src === LATER ? `<b class="qm" aria-hidden="true">?</b>` : nums(x)}</button></div>${x.id === openRow && x.src !== LATER ? rowTools(x) : ""}`).join("")}${soon.map(x => `<div class="plan"><span><b>${esc(x.name)}</b><span class="mut">Planned</span></span><button class="btn alt" type="button" data-act="ate" data-id="${esc(x.id)}" aria-label="I ate it: ${esc(x.name)}">I ate it</button><button class="sq" type="button" data-act="unplan" data-id="${esc(x.id)}" aria-label="Remove the plan: ${esc(x.name)}">×</button></div>`).join("")}${offer?.m === m ? offer.html : (xs.some(x => x.src !== LATER) ? `<button class="link" type="button" data-act="savemeal" data-meal="${m}">${SAVED}Save as a meal</button>` : "")}</div></section>`; }).join("")}
      ${notes ? `<section class="card notes" aria-label="About this day">${notes}</section>` : ""}${full || day === today() ? helpTiles(day, full && got) : ""}
      <section class="card" aria-label="Water"><div class="mh"><h2>Water</h2><span class="k">${water} glass${water === 1 ? "" : "es"}</span><button class="sq" type="button" data-act="water" data-n="-1" aria-label="One glass less" ${water ? "" : "aria-disabled=\"true\" style=\"opacity:.35\""}>−</button><button class="sq" type="button" data-act="water" data-n="1" aria-label="One glass more">+</button></div><div class="numb" role="img" aria-label="${fmt(water * GLASS / 1000)} litre${water * GLASS === 1000 ? "" : "s"}" data-ml="${water * GLASS}"></div><p class="mut">1 glass is ${GLASS} ml.</p></section>
      ${planKcal() || (Store.linked && age() >= 18 && numbers()) ? `<section class="card" aria-label="Weight"><div class="mh"><h2>Weight</h2>${weights()[day] ? `<span class="k">${kgText(weights()[day])}</span>` : ""}<button class="btn alt" type="button" data-act="weigh">${weights()[day] ? "Change" : "Add"}</button></div>${planKcal() && isDue(plan()) ? `<button class="btn full" type="button" data-act="checkin" style="margin-top:12px">Open my check-in</button>` : ""}</section>` : ""}</div></div>`;
  },
  food() {
    return `<div class="chips four" role="group" aria-label="Add to">${MEALS.map((m, i) => `<button type="button" data-act="meal" data-meal="${m}" aria-pressed="${m === meal}">${MEAL_I[i]}${m}</button>`).join("")}</div>${day === today() ? "" : `<p class="mut" style="margin:-2px 0 8px">Adding to ${esc(dayName(day))}.</p>`}
      <section id="line"></section><div class="foods"><section id="usual"></section><section id="res"></section></div>
      <div id="tools" class="grid"><button class="btn alt" type="button" data-act="hand">Use your hand</button><button class="btn alt" type="button" data-act="bowl">Bowl on a scale</button>${numbers() ? `<button class="btn alt" type="button" data-act="quick">Quick add</button>` : ""}<button class="btn alt" type="button" data-act="unnamed">Name it later</button></div>`;
  },
  meals() {
    const all = Store.list("meals").sort((a, b) => a.name.localeCompare(b.name)), ms = all.filter(m => !m.serves), rs = all.filter(m => m.serves), next = plans().filter(x => x.day >= today());
    const tile = (act, x, top, small, t, c) => `<button type="button" class="ti" data-act="${act}" data-id="${esc(x.id)}" style="--sc:var(--c${c % 4})"><span class="hd">${top}</span>${Store.photos.has(mealPho(x)) ? `<span class="ph"><img src="${esc(Store.photos.get(mealPho(x)))}" alt=""></span>` : ""}<span class="tn">${esc(x.name)}<small>${small}</small></span>${numbers() && t.p != null ? `<small>${whole(t.p)}${plus(t, "p")} g protein</small>` : ""}</button>`, kcal = (t, or) => numbers() && t.kcal != null ? `${whole(t.kcal)}${plus(t, "kcal")} kcal` : or;
    const build = `<button type="button" class="ti new" data-act="build"><svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg><span>Build a meal<small>main, side, extra</small></span></button>`, eatFirst = pots().slice(0, 2);
    const many = (n, w) => `${n} ${w}${n === 1 ? "" : "s"}`, part = [
      () => `${eatFirst.length ? fridge(eatFirst, "Eat first") : ""}<div class="gr">${build}${ms.map((m, i) => { const t = total(m.items), n = many(m.items.length, "food"); return tile("usemeal", m, kcal(t, "Meal"), n, t, i); }).join("")}</div>${ms.length ? "" : `<p class="card">Eat the same breakfast often? Log it once on Today, then tap <b>Save as a meal</b>. Next time you add all of it with one tap.</p>`}`,
      () => `${rs.length ? `<div class="gr">${rs.map((x, i) => { const t = share(x.items, 1 / x.serves); return tile("recipe", x, kcal(t, "Recipe"), many(x.serves, "portion"), t, i); }).join("")}</div>` : `<p class="card">Cook one pot, eat it on more than one day. Add what goes in, and the app works out one portion.</p>`}<button class="btn full" type="button" data-act="newrecipe">${drafts().new ? "Finish my recipe" : "Make a recipe"}</button>`,
      () => next.length ? `<div class="gr">${next.map(x => { const m = x.meal.slice(PLAN.length); return `<div class="ti" style="--sc:var(--c${Math.max(0, MEALS.indexOf(m))})"><span class="hd">${esc(dayName(x.day))}</span><span class="tn">${esc(x.name)}<small>${esc(m)}</small></span><button class="sq" type="button" data-act="unplan" data-id="${esc(x.id)}" aria-label="Remove the plan: ${esc(x.name)}, ${esc(dayName(x.day))}">×</button></div>`; }).join("")}</div>` : `<p class="card">Nothing is planned. Open a recipe, and tap <b>Plan it for more days</b>.</p>`,
      () => (pots().length ? fridge(pots(), "In your fridge") : "") + homeCard() + canCard()];
    return seg("mealtab", ["Meals", "Recipes", "Planned", "Fridge"], mealTab) + part[mealTab]();
  },
  shop() {
    const xs = week(), p = plan(), a = p && planKcal() ? aimOf(p) : null, later = xs.filter(x => x.day > today()), days = new Set(later.map(x => x.day)).size, t = total(later);   // today can be half eaten, so the protein is worked out from the days after it
    return `${xs.length ? "" : `<p class="card">No meals are planned for the next 7 days. Plan a recipe, and the app adds up what to buy.</p>`}<div id="shopL"></div>
      <form class="card" id="shopF" novalidate><label for="own">Add your own<input class="in" id="own" maxlength="60" autocomplete="off" enterkeyhint="done" placeholder="Milk" value="${esc(shopOwn)}"></label><p class="mut" id="shopSay" role="status" style="margin-top:8px"></p><div class="row"><button class="btn alt" type="button" id="send">Share</button><button class="btn">Add</button></div></form>
      ${numbers() ? `<section class="card"><h2>Cheap protein</h2><p>Type what you pay for a food, and see which one gives 30 g of protein for the least money.</p>${a && days && t.p != null ? `<p class="mut" style="margin-top:8px">The meals planned after today give about ${fmt(Math.round(t.p / days))}${plus(t, "p")} g of protein a day. Your plan is ${fmt(a.prot)} g a day.</p>` : ""}<button class="btn full" type="button" data-act="prices" style="margin-top:12px">Compare prices</button></section>` : ""}
      ${shopEnd()}`;
  },
  progress() {
    const end = addDays(today(), -7 * back), days = [6, 5, 4, 3, 2, 1, 0].map(n => addDays(end, -n)), full = eatenDays(), W = weights(), p = plan(), a = p && planKcal() ? aimOf(p) : null, D = days.map(d => ({ d, t: dayTotals(d).t, now: d === today(), full: d !== today() && full[d] != null }));
    const chart = (name, k, unit, aim, near, c) => {
      const xs = D.filter(x => x.full && x.t?.[k] != null), mean = xs.length ? Math.round(xs.reduce((n, x) => n + x.t[k], 0) / xs.length) : null, top = Math.max(1, aim ? aim + near : 0, ...D.map(x => x.t?.[k] || 0)) * 1.08;
      return `<section class="card" aria-label="${name}"><h2>${name}</h2>${mean == null ? `<p class="mut">No full day in this week yet.</p>` : `<p class="big">${fmt(mean)} <small>${unit} a day, ${xs.length} full day${xs.length === 1 ? "" : "s"}</small></p>`}<div class="br" style="--sc:var(--c${c})">${aim ? `<i class="z" style="bottom:${(aim - near) / top * 100}%;top:${100 - (aim + near) / top * 100}%"></i>` : ""}${D.map(x => { const v = x.t?.[k]; return `<button type="button" data-act="goday" data-d="${x.d}" data-n="${k}" aria-label="${esc(dayName(x.d))}: ${v == null ? "nothing logged" : whole(v) + " " + unit}"><i class="${x.full ? "" : "nw"}" style="height:${(v || 0) / top * 100}%">${v == null ? "" : whole(v)}</i><span>${x.now ? "Now" : DN[dateOf(x.d).getDay()]}</span></button>`; }).join("")}</div>${aim ? `<p class="mut kn"><i class="z"></i>Close enough to your ${fmt(aim)}${k === "p" ? " g" : ""}</p>` : ""}</section>`;
    };
    const n = {}; for (const x of Store.list("log")) if (x.food && x.day <= end && x.day > addDays(end, -28) && x.meal !== WATER && x.meal !== PART && !isPlan(x)) (n[x.food] ||= { name: x.name, n: 0 }).n++;
    const most = Object.values(n).filter(x => x.n > 1).sort((x, y) => y.n - x.n).slice(0, 5);
    return `<div class="pgcols">${numbers() ? chart("Calories", "kcal", "kcal", a && planKcal(), 100, 1) : `<section class="card"><h2>Days</h2><ul class="list">${[...D].reverse().map(({ d }) => { const c = onDay(d).length; return `<li><button class="item" type="button" data-act="goday" data-d="${d}"><span><b>${esc(dayName(d))}</b><span>${c ? `${c} food${c === 1 ? "" : "s"}` : "Nothing logged"}</span></span></button></li>`; }).join("")}</ul></section>`}
      ${planKcal() || (Store.linked && age() >= 18 && numbers()) ? weightChart(W, end) : ""}${numbers() ? chart("Protein", "p", "g", a && a.prot, 10, 0) : ""}
      ${trainCard(p)}
      ${most.length ? `<section class="card"><h2>You eat most often</h2><p class="mut">In 4 weeks</p><ul class="list">${most.map(x => `<li><span class="item"><b>${esc(x.name)}</b><span class="k">${x.n} times</span></span></li>`).join("")}</ul></section>` : ""}</div>`;
  },
  me() {
    const all = mePages(), page = sub || (!Store.get("sheet") || Store.state.code === "noaccess" || !all.plan ? "sheet" : planKcal() ? "" : "plan");
    if (sub === "news") Store.set("news", news()[0][0]);
    return `<div class="cols mecols${sub ? " pg" : ""}"><div class="mebody">${page ? all[page][1]() : `<a class="card dots mecard" href="#me/plan"><h2>My calorie plan</h2>${planTop(plan())}</a>`}</div>
      <nav class="memenu side" id="memenu" aria-label="Settings">${ME_GROUPS.map(([g, ids]) => `<section><h2 class="megh">${g}</h2><div class="megrp">${ids.filter(k => all[k]).map(k => { const t = `data-k="${ME[k][1]}"><b>${ME[k][0]}</b><span>${esc(all[k][0])}</span><i aria-hidden="true">›</i>`; return all[k][1] ? `<a class="merow" href="#me/${k}" ${k === sub ? `aria-current="page" ` : ""}${t}</a>` : `<button class="merow" type="button" data-act="${k}" ${t}</button>`; }).join("")}</div></section>`).join("")}<p class="mut" id="meNone" role="status"></p></nav></div>`;
  }
};
/* ---- food against training ---- */
/* Fisher's exact test, two-sided: how often chance alone gives a difference this big or bigger. a of n against b of m. */
function chance(a, n, b, m) {
  const lf = [0]; for (let i = 1; i <= n + m; i++) lf[i] = lf[i - 1] + Math.log(i); const c = (x, y) => lf[x] - lf[y] - lf[x - y], k = a + b, p = x => Math.exp(c(n, x) + c(m, k - x) - c(n + m, k)), here = p(a) * (1 + 1e-9);
  let sum = 0; for (let x = Math.max(0, k - m); x <= Math.min(n, k); x++) if (p(x) <= here) sum += p(x); return sum;
}
const SIDE = 10;
function trainCard(p) {
  const prot = shown("linked") && numbers() && p && planKcal() ? aimOf(p)?.prot : 0, days = Object.entries(Store.get("gymgood", {})); if (!prot || !days.length) return "";
  const full = eatenDays(), yes = [0, 0], no = [0, 0]; for (const [d, good] of days) { const eve = addDays(d, -1), g = full[eve] == null ? null : dayTotals(eve).t?.p; if (g == null) continue; const side = g >= prot - 10 ? yes : no; side[0] += good; side[1]++; }
  const row = (t, a, n) => `<div class="ft"><span>${t}</span><b class="k">${a} of ${n}</b><span class="pgr"><i style="width:${Math.min(100, a / n * 100)}%"></i></span></div>`, few = Math.min(yes[1], no[1]) < SIDE, more = yes[0] / yes[1] > no[0] / no[1];
  return `<section class="card" aria-label="Food against training"><h2>Food against training</h2>${few ? `<p class="mut">Sessions with the day before logged in full</p>${row("After enough protein", Math.min(SIDE, yes[1]), SIDE)}${row("After less protein", Math.min(SIDE, no[1]), SIDE)}<div class="note">Not enough sessions yet. It needs ${SIDE} on each side.</div>`
    : `<p class="mut">Sessions where you did every planned rep</p>${row("After enough protein", ...yes)}${row("After less protein", ...no)}<div class="note">${chance(...yes, ...no) >= .05 ? "Too close to call. The difference can be chance." : `More good sessions after ${more ? "enough" : "less"} protein. It is a pattern, not proof.`}</div>`}</section>`;
}
/* 3 weeks: a dot for each weight, and a line for the mean of the 7 days before it. Drawn at the width of the card, so its text keeps its size. */
const zoom = () => +getComputedStyle(document.documentElement).getPropertyValue("--z") || 1;
function weightChart(W, end) {
  const pts = Array.from({ length: 21 }, (_, i) => ({ i, d: addDays(end, i - 20) })).filter(x => W[x.d] > 0).map(x => Object.assign(x, { v: W[x.d] }));
  if (!pts.length) return "";
  for (const x of pts) { const near = pts.filter(y => y.i <= x.i && y.i > x.i - 7); x.m = near.reduce((n, y) => n + y.v, 0) / near.length; }
  const lo = Math.min(...pts.map(x => x.v)) - .2, hi = Math.max(...pts.map(x => x.v)) + .2, w = Math.round((innerWidth > 999 ? (Math.min((innerWidth - 220) / zoom(), 1080) - 80) / 2 : Math.min(innerWidth / zoom(), 680) - 32) - 32), X = i => 74 + i * (w - 84) / 20, Y = v => 10 + (hi - v) / (hi - lo) * 100;
  return `<section class="card" aria-label="Weight"><h2>Weight</h2><p class="big">${esc(kgText(pts.at(-1).m))} <small>7-day average</small></p><svg class="wc" viewBox="0 0 ${w} 132" role="img" aria-label="Weight in the 3 weeks to ${esc(dayName(end))}: from ${esc(kgText(pts[0].m))} to ${esc(kgText(pts.at(-1).m))}">${[hi - .2, (hi + lo) / 2, lo + .2].map(v => `<path class="gl" d="M74 ${Y(v)}H${w - 4}"/><text x="0" y="${Y(v) + 4}">${esc(kgText(v))}</text>`).join("")}${pts.map(x => `<circle cx="${X(x.i)}" cy="${Y(x.v)}" r="3.6"/>`).join("")}<path class="a" d="M${pts.map(x => X(x.i) + " " + Y(x.m)).join("L")}"/><text x="74" y="130">${esc(dayName(addDays(end, -20)))}</text><text x="${w - 4}" y="130" text-anchor="end">${esc(dayName(end))}</text></svg></section>`;
}
/* The breakfast that comes back: foods on half of the breakfast days of 4 weeks, and on 3 days or more. Newest amounts. */
function usualBreakfast() {
  const from = addDays(today(), -28), foods = new Map(), days = new Set();
  for (const x of Store.list("log")) if (x.meal === MEALS[0] && x.day > from && x.day < today() && x.src !== QUICK && x.src !== LATER) { days.add(x.day); const k = x.food || x.name, y = foods.get(k) || { days: new Set(), x }; y.days.add(x.day); if (x.day > y.x.day || (x.day === y.x.day && x.at > y.x.at)) y.x = x; foods.set(k, y); }
  return [...foods.values()].filter(y => y.days.size >= Math.max(3, days.size / 2)).map(({ x: { name, g, kcal, p, c, f, fib, src, food } }) => ({ name, g, kcal, p, c, f, fib, src, food }));
}
function usualRow() {
  const xs = usualBreakfast(), t = total(xs); if (!xs.length) return "";
  return `<div class="swp"><span class="un" aria-hidden="true">Add</span><div class="sw"><span><b>Your usual breakfast</b><small>${xs.map(x => esc(x.name.split(",")[0])).join(", ")}${numbers() ? ` · ${whole(t.kcal)}${plus(t, "kcal")} kcal` : ""}</small></span><button type="button" class="sq" data-act="usualadd" aria-label="Add your usual breakfast">+</button></div></div>`;
}
/* The foods eaten most at this meal in the last 60 days. The ones that come back on this day of the week are first. */
function usual() {
  const n = new Map(), from = addDays(today(), -60), wd = dateOf(day).getDay();
  for (const x of Store.list("log")) if (x.meal === meal && x.food && x.day > from && x.src !== "My recipe") { const y = n.get(x.food) || { n: 0, at: 0, days: new Set() }; y.n++; if (dateOf(x.day).getDay() === wd) y.days.add(x.day); if (x.at > y.at) Object.assign(y, { at: x.at, g: x.g }); n.set(x.food, y); }
  return [...n].filter(([, y]) => y.n > 1).map(([id, y]) => [id, Object.assign(y, { wd: y.days.size > 1 ? y.days.size : 0 })]).sort((a, b) => b[1].wd - a[1].wd || b[1].n - a[1].n || b[1].at - a[1].at).slice(0, 8).map(([id, y]) => { const f = known(id); return f && Object.assign({}, f, { lastG: y.g, wd: y.wd }); }).filter(Boolean);
}
const startG = f => f.lastG || f.porG || Food.units(served(f))[0]?.g || 100, inMeal = f => onDay(day).filter(x => x.meal === meal && x.food === f.id).length;
/* A meal typed in one line. A row that the person changed (mine) stays when more is typed. */
let line = { q: "", rows: [] }, lineWait = 0, asked = "", picked = [];
const rowOk = r => r.food && r.g > 0 && r.g <= 5000, rowKcal = r => numbers() && rowOk(r) ? whole(forGrams(r.food, r.g).kcal) : "";
function readLine() {
  const text = q.trim(); if (route !== "food" || !generic) return; if (down) { lineWait = setTimeout(readLine, 200); return; }
  const rows = Food.meal(text, t => findAll(t, 12, false).list, own().concat(generic)).map(r => line.rows.find(x => x.mine && x.text === r.text) || r);
  line = { q: text, parts: ukParts.length, rows: rows.length > 1 && rows.some(r => r.food) || rows[0]?.food && (rows[0].mine || rows[0].g && !rows[0].guess) ? rows : [] }; results();
}
const lineBtn = () => { const xs = line.rows, ok = xs.filter(rowOk); return `Add ${ok.length < xs.length ? ok.length + " of " : ""}${xs.length} food${xs.length === 1 ? "" : "s"}${numbers() && ok.length ? `, ${whole(ok.reduce((n, r) => n + forGrams(r.food, r.g).kcal, 0))} kcal` : ""}`; };
const lineCard = () => !line.rows.length ? "" : `<h2 class="cap">Your meal in one line</h2><div class="bx">${line.rows.map((r, i) => `<div class="lr"><button type="button" class="item" data-act="linepick" data-n="${i}"><span><b>${esc(r.food ? r.food.name : r.name || r.text)}</b><span>${r.food ? `"${esc(r.text)}"${r.guess ? " · check the amount" : ""}` : "Not found. Tap to choose."}</span></span></button><label><input class="in" id="lg${i}" data-lg="${i}" inputmode="decimal" autocomplete="off" value="${r.g ?? ""}" aria-label="Grams of ${esc(r.food ? r.food.name : r.text)}"> g</label><b class="n">${rowKcal(r)}</b></div>`).join("")}</div><button class="btn full" type="button" id="lineAdd" data-act="lineadd">${lineBtn()}</button>`;
const askCard = (a, n) => !a || !a.ask && !picked.length ? "" : `<div class="ask"><p><b>${n < 150 ? whole(n) : whole(Math.floor(n / 100) * 100) + "+"} food${n === 1 ? "" : "s"}</b>${a.ask ? `<span>${a.ask.q}</span>` : ""}</p>${picked.map(x => [x, true]).concat(a.ask ? a.ask.options.map(o => [o.label, false]) : []).map(([x, on]) => `<button type="button" data-act="askpick" data-n="${x}" aria-pressed="${on}">${x}</button>`).join("")}</div>`;
function results() {
  const el = $("res"); if (!el) return; const had = nameOf(document.activeElement), typed = q.trim();
  $("tools").hidden = !!typed; $("top").classList.toggle("typing", !!typed); if (typed && ukState === "failed") loadBrands();
  if (!typed) world = { q: "", list: [] };
  if (asked !== typed) { asked = typed; picked = []; }
  clearTimeout(lineWait); if (!typed) line = { q: "", rows: [] }; else if (line.q !== typed || line.parts !== ukParts.length) lineWait = setTimeout(readLine, 350);
  const many = line.rows.length > 1; if (!document.activeElement?.dataset.lg || !line.rows.length) $("line").innerHTML = lineCard();
  const still = typed && line.q === typed && !line.rows.length, { list: all, sure } = typed ? findAll(typed, still ? 1e4 : 60) : { list: recent() }, ask = still ? Food.ask(all, typed, picked) : null, list = (ask ? ask.list : all).slice(0, 60), ids = new Set(list.map(f => f.code)), online = brands.q === typed && !picked.length ? brands.list.filter(f => !own().some(o => o.code === f.code) && !ids.has(f.code)) : [], shown = list.concat(online);
  const wait = ukState === "loading" || world.busy, more = typed && !many && (ukState === "loading" || world.busy && !sure ? "Getting more brands…" : brands.q === typed ? online.length ? "" : brands.say || "The branded foods found are already in your foods." : "");
  const us = usual(); $("usual").innerHTML = us.length ? `<h2 class="cap">Your usual ${us[0].wd ? dateOf(day).toLocaleDateString("en-GB", { weekday: "long" }) + " " : ""}${meal.toLowerCase()}</h2><div class="chp">${us.map((f, i) => { const n = inMeal(f); return `<button type="button" data-act="addnow" data-id="${esc(f.id)}" data-n="u" style="--sc:var(--c${i % 4})" aria-label="Add ${esc(f.name)}${n ? `, ${n} in ${meal}` : ""}"><i>${n || "+"}</i><span>${esc(f.name)}</span>${numbers() ? `<small>${whole(forGrams(f, startG(f)).kcal)} kcal</small>` : ""}</button>`; }).join("")}</div>` : "";
  $("usual").parentNode.classList.toggle("find", !!typed);
  el.innerHTML = `${typed ? askCard(ask, ask?.list.length) : ""}${shown.length ? viewHead(typed ? "Best matches" : "Eaten lately") : typed ? "" : `<h2 class="cap">Eaten lately</h2>`}${shown.length ? `<div class="foodl ${pics() ? "gr" : "bx"}">${pics() ? shown.map(foodTile).join("") : colHead("Food and serving", "<u></u>") + shown.map(foodRow).join("")}${shown.some(f => f.src === Brand.SRC) ? `<p class="mut cr">Brand data: ${Brand.SRC}</p>` : ""}</div>` : many || typed && generic && (wait || line.q !== typed) ? "" : `<p class="card">${!generic ? "Loading the food list…" : typed ? `No food found for "${esc(typed)}". Check the spelling, scan the barcode, or add it as your own food.` : "Foods you log show here."}</p>`}
    ${more ? `<p class="mut" role="status">${esc(more)}</p>` : ""}${typed && line.q === typed && !many && !sure && !wait && !(brands.q === typed && (brands.busy || brands.list.length)) ? `<button class="btn alt full" type="button" data-act="brands" style="margin-top:10px">Look online</button>` : ""}
    <button class="btn alt full" type="button" data-act="foodnew" style="margin-top:14px">Add my own food</button>`;
  focusOn(had);
}
/* ---- Me: settings and help ---- */
const ME = {
  plan: ["My calorie plan", "goal target burn check-in weight lose gain steps cardio macros fat"], numbers: ["Numbers and protein", "display hide show calories nutrients guide meal"], you: ["About you", "birth date birthday age weight unit kg lb pounds stone diet vegetarian vegan allergy leave out"],
  look: ["Look and text size", "dark light mode theme font bigger larger contrast colour"], getbrands: ["Branded foods", "brands download offline barcode products world list"],
  news: ["What is new", "version update patch notes"], tell: ["Send feedback", "bug fault idea question note"], invite: ["Share the app", "friend link"], credits: ["Food data", "where source open food facts licence credit"],
  sheet: ["My Google Sheet", "connect sync save spreadsheet another"], link: ["Training app", "link gym stop both apps"], privacy: ["Privacy", "data policy contact email address maker"], data: ["Export and delete", "download csv backup file remove erase account"], app: ["App and account", "update version sign out log out logout google"]
};
const ME_GROUPS = [["Your food", ["plan", "numbers", "you"]], ["App", ["look", "getbrands"]], ["Help and news", ["news", "tell", "invite", "credits"]], ["Data and account", ["sheet", "link", "privacy", "data", "app"]]];
const meCard = (k, body) => `<section class="card"><h2>${ME[k][0]}</h2>${body}</section>`;
const meRow = (name, text, act, label) => `<div class="f"><div><b>${name}</b><p class="mut">${text}</p></div><button class="btn alt" type="button" data-act="${act}">${label}</button></div>`;
const mePages = () => ({
  ...age() >= 18 && numbers() ? { plan: [planKcal() ? Plan.GOALS[plan().goal] : plan() ? kgToday() ? "On hold" : "Add your weight" : "Not made yet", planCard] } : {},
  numbers: [numbers() ? "Shown" : "Hidden", numbersCard],
  you: [`Age ${age()}`, () => meCard("you", meRow("Birth date", new Date(Store.get("dob") + "T12:00").toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" }), "birth", "Change") + meRow("How you eat", eatingText(), "eating", "Change") + (shown("plan") ? pickRow("Weight unit", "unit", UNITS, unit()) : ""))],
  look: [lookText(), () => meCard("look", LOOK.map(x => pickRow(x[1], "look-" + x[0], x[2], lookOf(x))).join(""))],
  getbrands: [worldPart === 1 ? "All on this device" : worldPart ? `${Math.floor(worldPart * 100)}% on this device` : "Tap to download"],
  news: [news()[0][0] === Store.get("news") ? "" : "New", newsCard], tell: [""], invite: [""], credits: ["", creditsCard],
  sheet: [!Store.get("sheet") ? "Not connected" : Store.state.code === "noaccess" ? "Cannot open" : Store.queue().length ? Store.queue().length + " waiting" : Store.state.code ? "" : "All saved", sheetCard],
  ...Store.linked || Store.canLink || Store.gym ? { link: [Store.linked ? "Linked" : "Not linked", linkPage] } : {},
  privacy: [""],
  data: ["", () => meCard("data", meRow("Export", "Your food, weights and meals as files.", "saveout", "Export") + meRow("Delete my data", "From your sheet and this device.", "erase", "Delete"))],
  app: ["Version " + CFG.version, () => meCard("app", meRow("Update", "You have version " + CFG.version + ".", "update", "Update") + meRow("Sign out", "Clears this device. Your sheet keeps your meals.", "signout", "Sign out"))]
});
function sheetCard() {
  const id = Store.get("sheet", ""), wait = Store.queue().length, gym = Store.gymSheet(), lost = Store.state.code === "noaccess";
  return `<section class="card dots"><h2>My Google Sheet</h2>${id && !lost && !swap ? `<p>Your meals are saved in <a href="https://docs.google.com/spreadsheets/d/${esc(id)}" target="_blank" rel="noopener">your Google Sheet</a>.</p><p class="mut" style="margin-top:6px">${wait ? wait + " change" + (wait > 1 ? "s" : "") + " waiting." : Store.state.code ? "" : "Everything is saved."}</p>
        <div class="row">${Store.token() ? `<button class="btn alt" type="button" data-act="sync">Sync now</button>` : `<button class="btn" type="button" data-act="signin">Sign in to sync</button>`}</div><button class="link" type="button" data-act="swap" style="margin-top:6px">Use another sheet</button>`
      : `<p>${lost ? "The app cannot open your sheet. Your meals are still on this device. Choose a sheet, and the app saves all of them there." : swap ? "Choose the sheet to use from now on." : "Your meals are only on this device now. Connect a Google Sheet to keep them safe and see them on your other devices. Use the sheet of your Training app, so you have one sheet for both apps."}</p>${swap ? `<label class="tick" style="margin-top:4px"><input type="checkbox" id="take" checked> Take my meals to that sheet</label>` : ""}${Store.token() ? `${gym ? `<button class="btn full" type="button" data-act="gymsheet" style="margin-top:12px">Use my Gym Nut sheet</button>` : ""}<div id="found"></div><button class="btn ${gym ? "alt" : ""} full" type="button" data-act="newsheet" style="margin-top:12px">Make a new sheet</button>
        <label for="link" style="margin-top:16px">Or paste the link of a sheet from the gym app<input class="in" id="link" type="url" autocomplete="off"></label><p class="err" id="linkErr"></p><button class="btn alt full" type="button" data-act="linksheet" style="margin-top:10px">Use this sheet</button>${swap ? `<button class="link" type="button" data-act="swap" style="margin-top:6px">Keep my present sheet</button>` : ""}` : `<button class="btn full" type="button" data-act="signin" style="margin-top:12px">Sign in with Google</button>`}`}</section>`;
}
const linkPage = () => Store.canLink ? linkCard() : Store.linked ? `<section class="card"><h2>Training app</h2><p>Linked. What you type in one app shows in the other.</p><button class="link" type="button" data-act="linkno">Stop the link on this device</button></section>` : `<section class="card"><h2>Training app</h2><p>Not linked.</p><button class="btn alt full" type="button" data-act="linkyes" style="margin-top:12px">Link both apps</button></section>`;
const numbersCard = () => `<section class="card"><h2>Numbers and protein</h2><label class="tick"><input type="checkbox" id="numbers" ${numbers() ? "checked" : ""}> Show calorie and nutrient numbers</label><p class="mut">When this is off, you can log your meals with no numbers on the screens.</p>
        <div id="guide" ${numbers() ? "" : "hidden"}>${age() >= 18 ? `<label for="protein" style="margin-top:14px">Protein guide for each meal (g), if you want one<input class="in" id="protein" inputmode="decimal" autocomplete="off" value="${Store.get("protein", 0) || ""}"></label><p class="err" id="protErr" role="alert"></p><p class="mut" style="margin-top:6px">A meal that reaches it turns green. 25 to 40 g suits most adults. It is only a guide: the total for the day counts more.</p>` : ""}</div></section>`;
const ME_STOP = /^(how|do|does|did|i|i'm|im|my|me|the|a|an|to|can|could|where|what|which|is|it|its|in|of|for|on|at|please|change|set|find|want|wanna|need|make|get|go|be|are|you|your|this|that|with|and|all|from|edit|see|show|use|turn|put|there|here|way|should|would|will|like|just|some)$/;
function meFilter() {
  const all = meQ.toLowerCase().replace(/[?!.,;:]+/g, " ").split(/\s+/).filter(Boolean), keep = all.filter(w => !ME_STOP.test(w)), words = keep.length ? keep : all; let any = false;
  for (const g of $("memenu").querySelectorAll("section")) { let hit = false; for (const r of g.querySelectorAll(".merow")) { const t = (r.textContent + " " + r.dataset.k).toLowerCase(); r.hidden = !words.every(w => t.includes(w)); if (!r.hidden) hit = any = true; } g.hidden = !hit; }
  $("memenu").parentNode.classList.toggle("finding", words.length > 0); $("meNone").className = any ? "" : "card"; $("meNone").textContent = any ? "" : `No setting matches "${meQ.trim()}".`;
}
const gymSet = k => { try { return JSON.parse(localStorage.getItem("gl.settings"))[k]; } catch (_) { return null; } };   // the first choice is the one of the gym app
const LOOK = [["theme", "Light or dark", { auto: "Auto", light: "Light", dark: "Dark" }, "auto"], ["ts", "Text size", { s: "Standard", l: "Large", xl: "Larger" }, "s"], ["contrast", "Contrast", { std: "Standard", more: "More" }, "std"], ["motion", "Motion", { auto: "Auto", less: "Less" }, "auto"]];
const lookOf = ([k, , names, first]) => [Store.get("look." + k), gymSet(k), first].find(v => v && Object.hasOwn(names, v)), lookText = () => LOOK.map(x => x[2][lookOf(x)]).filter((n, i) => !i || !["Standard", "Auto"].includes(n)).join(", ");
const night = matchMedia("(prefers-color-scheme: dark)");
function dress() {
  const [theme, size, contrast, motion] = LOOK.map(lookOf), dark = theme === "dark" || (theme === "auto" && night.matches);
  Object.assign(document.documentElement.dataset, { theme: dark ? "dark" : "light", size, contrast, motion }); document.documentElement.toggleAttribute("data-stack", zoom() > 1 && innerWidth / zoom() < 345); document.querySelector("meta[name=theme-color]").content = dark ? "#17271D" : "#FFFFFF";
}
night.addEventListener("change", dress); addEventListener("resize", dress); dress();
const pickRow = (label, act, names, cur) => `<h3 class="pkh">${label}</h3><div class="chips" role="group" aria-label="${label}">${Object.entries(names).map(([v, n]) => `<button type="button" data-act="${act}" data-v="${v}" aria-pressed="${v === cur}">${n}</button>`).join("")}</div>`;
/* Weights are kept in kilos. The unit is only for the screens, and for a number typed with no unit. */
const UNITS = { kg: "kg", lb: "lb", st: "st and lb" }, unit = () => { const u = Store.get("unit") || gymSet("units")?.kg || "kg"; return Object.hasOwn(UNITS, u) ? u : "kg"; };
const inUnit = kg => { if (unit() === "kg") return String(Math.round(kg * 10) / 10); const lb = Math.round(kg / .045359237) / 10; return unit() === "lb" ? lb + " lb" : `${Math.floor(lb / 14)} st ${Math.round(lb % 14 * 10) / 10}`; };
const kgText = kg => unit() === "kg" ? fmt(Math.round(kg * 10) / 10) + " kg" : inUnit(kg), readKg = t => Plan.weightIn(/^\s*\d+([.,]\d+)?\s*$/.test(t) && unit() !== "kg" ? t + " " + unit() : t);
const news = () => CFG.notes.map(([v, d, xs]) => [v, d, xs.map(x => [].concat(x)).filter(x => !x[1] || shown(x[0])).map(x => x.at(-1))]).filter(n => n[2].length);
const newsCard = () => meCard("news", news().map(([v, d, xs]) => `<h3 style="font-size:15px;margin-top:14px">Version ${v}, ${new Date(d + "T12:00").toLocaleDateString("en-GB", { day: "numeric", month: "long" })}</h3><ul>${xs.map(x => `<li style="margin-top:6px">${esc(x)}</li>`).join("")}</ul>`).join(""));
const creditsCard = () => meCard("credits", `<p>Generic foods marked UK: McCance and Widdowson's Composition of Foods Integrated Dataset 2021, Public Health England, used under the <a href="https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/" target="_blank" rel="noopener noreferrer">Open Government Licence v3.0</a>. The others: USDA FoodData Central, SR Legacy. Branded foods: contains information from <a href="https://world.openfoodfacts.org" target="_blank" rel="noopener noreferrer">Open Food Facts</a>, made available here under the <a href="https://opendatacommons.org/licenses/odbl/1-0/" target="_blank" rel="noopener">Open Database License</a>. <a href="https://github.com/lemizalifts/gym-nut-kitchen/tree/main/off" target="_blank" rel="noopener noreferrer">The list</a> is free to copy. A barcode that is not in the list, or the words when you tap Look online, go to Open Food Facts. It gets nothing about you or your meals.</p>`);
/* A note goes to the maker's form, with the version and nothing else about the person. It waits here when there is no signal. */
let posting = null;
const postNotes = () => posting || (posting = (async () => { for (let q; (q = Store.get("notes", [])).length;) { if (q[0].length < 6 && await Store.ownNote(q[0])) { q[0].push("Owner"); Store.set("notes", q); } const body = new URLSearchParams(); q[0].forEach((v, i) => body.append(CFG.form.entries[i], v)); try { await fetch(`https://docs.google.com/forms/d/e/${CFG.form.id}/formResponse`, { method: "POST", mode: "no-cors", credentials: "omit", body }); } catch (_) { return false; } Store.set("notes", Store.get("notes", []).slice(1)); } return true; })().finally(() => { posting = null; }));
addEventListener("online", () => postNotes());
/* The box, the kinds and the microphone are those of the gym app's feedback button. */
const FBKINDS = [["Bug", "Broken, crashed, wrong data"], ["Visual / layout", "Text spills, alignment, dead space"], ["Confusing / UX", "Unclear or hard to find"], ["Missing food / barcode", "Food list, brands, scanner"], ["Calorie plan", "Numbers, goal, check-in", "plan"], ["Saving / sync", "Did not save, slow, offline"], ["Feature idea", "Something new"], ["Works well", "Keep this, do not change it"], ["Other", "Anything else"]];
// speech does not work in an iPhone app on the Home Screen
const fbSR = () => navigator.standalone ? null : window.SpeechRecognition || window.webkitSpeechRecognition || null;
let fbRec = null; const fbStop = () => { const r = fbRec; if (r) { r.onresult = null; try { r.stop(); } catch (_) {} r.onend(); } };
function fbListen() {
  const mic = $("fbmic"), say = $("fbsay"), box = $("fb"); if (fbRec) return fbStop();
  const r = new (fbSR())(); fbRec = r; r.lang = navigator.language || "en-GB"; r.interimResults = true; r.continuous = true;
  let base = box.value.trim() ? box.value.trim() + " " : "", fin = "", shown = null; mic.setAttribute("aria-pressed", "true"); say.textContent = "Listening. Tap the mic to stop.";
  r.onresult = e => { if (shown !== null && box.value !== shown) { base = box.value.trim() ? box.value.trim() + " " : ""; fin = ""; }   // words typed while it listens are kept
    let mid = ""; for (let i = e.resultIndex; i < e.results.length; i++) { const t = e.results[i][0].transcript; if (e.results[i].isFinal) fin += t.trim() + " "; else mid += t; }
    box.value = (base + fin + mid).replace(/\s+/g, " ").trimStart(); shown = box.value; Store.set("fbdraft", box.value); };
  r.onerror = e => { say.textContent = e.error === "not-allowed" || e.error === "service-not-allowed" ? "The microphone is blocked. Allow it in your browser settings, or type your note." : e.error === "no-speech" ? "No speech heard. Tap the mic and try again." : "The microphone stopped. Your text is kept."; };
  r.onend = () => { if (fbRec !== r) return; fbRec = null; mic.setAttribute("aria-pressed", "false"); if (/^Listening/.test(say.textContent)) say.textContent = "Check the text, then tap Send."; };
  try { r.start(); } catch (_) { r.onend(); }
}
function tell() {
  const sr = fbSR(), where = "Kitchen " + route;
  open(`${head("Feedback")}<form id="f" novalidate><h3 style="font-size:15px">What kind?</h3><p class="mut">Optional.</p><div class="fbkinds">${FBKINDS.filter(x => shown(x[2])).map(([k, d]) => `<button type="button" data-k="${k}" aria-pressed="false"><b>${k}</b><small>${d}</small></button>`).join("")}</div>
    <div class="fbta"><textarea class="in" id="fb" rows="5" maxlength="5000" aria-label="Your note" placeholder="What happened, or what would make this better?">${esc(Store.get("fbdraft", "") || "")}</textarea>${sr ? `<button type="button" class="fbmic" id="fbmic" aria-pressed="false" aria-label="Speak your note"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg></button>` : ""}</div>${sr ? `<p class="mut" id="fbsay" role="status">Tap the mic and talk. The app writes it down.</p>` : ""}
    <p class="err" id="fErr" role="alert"></p><p class="mut" style="margin-top:8px">Sent with: ${esc(where)}, v${esc(CFG.version)}. Your name, meals and weight are not sent.</p><div class="row"><button class="btn">Send</button></div></form>`);
  let kind = ""; $("fb").oninput = e => Store.set("fbdraft", e.target.value); if (sr) $("fbmic").onclick = fbListen;
  for (const b of $("f").querySelectorAll("[data-k]")) b.onclick = () => { kind = kind === b.dataset.k ? "" : b.dataset.k; for (const x of $("f").querySelectorAll("[data-k]")) x.setAttribute("aria-pressed", x.dataset.k === kind); };
  $("f").onsubmit = async e => { e.preventDefault(); fbStop(); const t = $("fb").value.trim(); if (!t) { $("fErr").textContent = "Type your note first."; return; } close(); Store.set("fbdraft", null);
    Store.set("notes", Store.get("notes", []).concat([[new Date().toISOString().slice(0, 16).replace("T", " "), "Kitchen " + CFG.version, where, kind || "Not sorted", t]])); toast(await postNotes() ? "Sent. Thank you." : "Saved. It goes when you have signal."); };
}
async function invite() { const url = CFG.redirectUri; try { if (navigator.share) await navigator.share({ title: CFG.name, url }); else { await navigator.clipboard.writeText(url); toast("Link copied."); } } catch (e) { if (e.name !== "AbortError") toast("The link is " + url); } }
/* A spreadsheet runs a cell that starts with = + - or @, so text gets a quote mark in front. */
const cell = v => { const s = typeof v === "string" && /^[=+\-@\t\r]/.test(v) ? "'" + v : String(v ?? ""); return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
async function give(name, type, text) {
  const file = new File([text], name, { type });
  if (matchMedia("(pointer: coarse)").matches && navigator.canShare?.({ files: [file] })) { try { return await navigator.share({ files: [file] }); } catch (e) { if (e.name === "AbortError") return; } }
  const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(file), download: name }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}
const foodCsv = () => "\ufeff" + [["Date", "Meal", "Food", "Grams", ...numbers() ? ["Calories kcal", "Protein g", "Carbs g", "Fat g", "Fibre g"] : [], "Source"], ...Store.list("log").filter(x => x.meal !== PART).sort((a, b) => a.day < b.day ? -1 : a.day > b.day ? 1 : a.at - b.at).map(x => [x.day, x.meal, x.name, x.g, ...numbers() ? [x.kcal, x.p, x.c, x.f, x.fib] : [], x.src])].map(r => r.map(cell).join(",")).join("\r\n");
const allJson = () => JSON.stringify(Object.fromEntries([["app", CFG.name + " " + CFG.version], ...["log", "foods", "meals", "weights", "plans", "prices"].map(k => [k, Store.list(k)]), ["birthDate", Store.get("dob")], ["answers", answers()], ["photos", Object.fromEntries(Store.photos)]]), null, 1);
const saveout = () => open(`${head("Export")}<p>These are copies. Your meals stay where they are.</p><button class="btn full" type="button" data-act="csv" style="margin-top:14px">Food log, for a spreadsheet</button><button class="btn alt full" type="button" data-act="json" style="margin-top:12px">Everything, in one file</button>`);
function erase() {
  const id = Store.get("sheet"), out = id && !Store.token();
  open(`${head("Delete my data?")}<p>This deletes your meals, foods, recipes, weights, plan and photos from this device${id ? ` and the "Kitchen" tabs from <a href="https://docs.google.com/spreadsheets/d/${esc(id)}" target="_blank" rel="noopener">your sheet</a>` : ""}. ${id ? `Your training data and the sheet itself stay.${Store.linked ? " So do the numbers that the Training app already has: day totals, weights, goal and calories." : ""}` : ""}${Share.on ? " The shared kitchen also stays, so stop sharing it first." : ""}</p><p style="margin-top:8px"><b>There is no undo in the app.</b> Export your data first if you want to keep it.</p>${out ? `<p class="err">Sign in first, so the app can reach your sheet.</p>` : ""}<p class="err" id="fErr" role="alert"></p>
    <div class="row"><button class="btn alt" type="button" data-act="saveout">Export</button>${out ? `<button class="btn" type="button" data-act="signin">Sign in</button>` : `<button class="btn" type="button" id="wipe">Delete</button>`}</div>`);
  if ($("wipe")) $("wipe").onclick = async e => { const b = e.currentTarget; b.disabled = true; if (!id) return Store.signOut(); if (!await Store.wipe()) { b.disabled = false; $("fErr").textContent = Store.state.code === "noaccess" ? "The app cannot open your sheet. Sign out clears this device, and you can delete the tabs in Google Sheets." : Store.state.code === "auth" ? "Your sign-in has ended. Sign in on Me, then delete." : "The app could not finish. Tap Delete again when you have signal."; } };
}
const NO_ROOM = "This browser has no room left for the app, so it cannot sign in. Another browser works.";
async function update() {
  if (Store.full && Store.queue().length) return toast("Some changes are not saved yet. Update later.");
  const r = await navigator.serviceWorker?.getRegistration().catch(() => null); if (fresh || !r) return location.reload();
  toast("Looking for a new version."); try { await r.update(); } catch (_) { return toast("No signal. Try again later."); }
  const w = r.installing || r.waiting; if (!w) return toast(`You have the newest version, ${CFG.version}.`);
  const end = () => { if (w.state === "activated" && !Store.working) location.reload(); else if (w.state === "activated") setTimeout(end, 300); else if (w.state === "redundant") toast("The new version did not load. Try again later."); }; toast("Loading the new version."); w.addEventListener("statechange", end); end();
}
const gymDob = () => { try { const d = JSON.parse(localStorage.getItem("gl.settings")).dob; return ageOn(d, today()) == null ? "" : d; } catch (_) { return ""; } }, isTeen = a => a >= 13 && a < 18;
function birth() {
  open(`${head("Your birth date")}<form id="f" novalidate><label for="dob"><span class="say">Birth date</span><input class="in" id="dob" type="date" max="${today()}" autocomplete="bday" value="${esc(Store.get("dob", ""))}"></label>
    <label class="tick" style="margin-top:8px" id="guardRow" ${isTeen(age()) ? "" : "hidden"}><input type="checkbox" id="guard" ${Store.get("guardian", false) ? "checked" : ""}> A parent or guardian says I can use this app</label><p class="err" id="ageErr" role="alert"></p><div class="row"><button class="btn">Save</button></div></form>`);
  $("f").onsubmit = e => { e.preventDefault(); if (saveAge()) { close(); render(true); toast("Saved."); } };
}
function saveAge() {
  const v = $("dob").value, a = ageOn(v, today()), no = t => { $("ageErr").textContent = t; return false; };
  if (a == null) return no("Type your birth date.");
  if (a < 13) return no("Sorry, you must be 13 or over to use this app.");
  if (a < 18 && !$("guard").checked) { $("guardRow").hidden = false; return no("Ask a parent or guardian first, then tick the box."); }
  if (a < 18 && !(age() < 18)) Store.set("numbers", null);   // calorie numbers start off under 18
  Store.set("dob", v); Store.set("guardian", a < 18); return true;
}
/* ---- the first questions (onboard.js) ---- */
let editing = false;   // the food page of the questions, opened from Me
/* answers: { name, jobs, diet, leave, where }, on this device only. The ideas on Meals leave out the foods of diet and leave, "Start here" uses jobs and where. */
const answers = () => Store.get("answers", {});
const ASK = {
  noRoom: NO_ROOM, calm: () => reduceMotion(), dark: () => document.documentElement.dataset.theme === "dark", look(v) { Store.set("look.theme", v); dress(); },
  safari: navigator.standalone === false,   // an iPhone or iPad, not opened from the Home Screen
  async country() { const land = await landNow(); try { return new Intl.DisplayNames(["en-GB"], { type: "region" }).of(land.toUpperCase()); } catch (_) { return land.toUpperCase(); } },
  /* a plan from before, on this device or from the sheet */
  kitchen() { const p = Store.find("plans", "plan"); return !!p && Plan.ok(p) && !p.gone; },
  /* what the Training app knows: with the link, all its answers; without it, only what it keeps in this browser */
  known() {
    const out = { dob: gymDob(), wu: unit() }; if (!Store.linked) return out; const { days, ...a } = Store.get("gymans", {});
    return Object.assign(out, a, { lift: days, kg: kgToday(), log: Store.get("gymlog", null), gymKcal: Store.get("gymkcal", 0) });
  },
  cancel() { editing = false; render(); focusOn("[data-act=eating]"); },
  done(s, only) {
    if (only) { Store.set("answers", Object.assign(answers(), { diet: s.diet, leave: s.leave })); ASK.cancel(); return toast("Saved."); }
    Store.set("dob", s.dob); Store.set("guardian", s.teen); Store.set("onboard", null);
    if (s.diet) Store.set("answers", { name: s.name.trim(), jobs: s.jobs.filter(x => !s.teen || !["goal", "vit"].includes(x)), diet: s.diet, leave: s.leave, where: s.where });
    if (s.teen || s.numbers) Store.set("numbers", s.teen ? null : s.numbers !== "none");
    if (!s.back) {
      if (s.kgNow) { if (s.wu !== unit()) Store.set("unit", s.wu); if (s.kgNow !== kgToday()) saveWeight(today(), Math.round(s.kg * 100) / 100); }
      if (s.plan) { const { log, fatPct, ...p } = s.plan, m = Object.assign({}, log && { log }, fatPct && { fatPct }, s.own && { own: 1 }), row = { day: today(), gone: false }, rows = [{ id: "plan", ...row, ...p }, ...Object.keys(m).length || Store.find("plans", "more") ? [{ id: "more", ...row, goal: JSON.stringify(m) }] : []];
        if (s.own) Store.set("ownplan", { old: 1 }); if (s.unread) { Store.set("newplan", { rows, t: Date.now() }); Store.put("plans", rows.slice(0, 1), 1); } else Store.put("plans", rows); }
      if (s.brands === "now") { Store.set("nobrands", null); ukTried = 0; loadBrands(); keepWorld(true); } else Store.set("nobrands", CFG.brands);
    }
    keepSafe(); go(); Store.sync(true).then(ok => { if (ok) ownPlan(); });
  }
};
function welcome() {
  if ($("ob")) return; $("app").classList.add("solo"); $("tabs").hidden = true; $("top").hidden = true; document.title = CFG.name;
  $("view").innerHTML = `<div id="ob"></div>`; Onboard.open($("ob"), ASK, editing && { diet: answers().diet, leave: answers().leave || [], more: true, touch: { dob: 1 }, y: +Store.get("dob").slice(0, 4), m: +Store.get("dob").slice(5, 7), d: +Store.get("dob").slice(8) });
}
const eatingText = () => { const { diet, leave = [] } = answers(); return diet ? Onboard.DIETS[diet][0] + (leave.length ? `. Left out: ${leave.map(k => Onboard.LEAVE.find(x => x[0] === k)[1].toLowerCase()).join(", ")}` : "") + "." : "The ideas on Meals then leave out what you do not eat."; };
/* A drawn screen has new buttons. The one that had the focus is found again, so a keyboard or screen reader keeps its place. */
const nameOf = el => !el || el === document.body ? "" : el.id ? "#" + CSS.escape(el.id) : el.dataset.act ? `[data-act="${el.dataset.act}"]` + ["id", "meal", "n", "d"].filter(k => el.dataset[k] != null).map(k => `[data-${k}="${CSS.escape(el.dataset[k])}"]`).join("") : "";
const focusOn = name => { const el = name && document.querySelector(name); if (el && el !== document.activeElement) el.focus({ preventScroll: true }); };
/* The picked icons of the meals, in the order of MEALS, and the bookmark of a saved meal. */
const icon = d => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`, CAM = icon(`<path d="M4 7.500h3.500L9 5h6l1.500 2.500H20V19H4z"/><circle cx="12" cy="13" r="3.500"/>`), SAVED = icon(`<path d="M6 3h12v18l-6-4.5L6 21z"/>`);
const MEAL_I = [`<path d="M4 8h12v6a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5z"/><path d="M16 10h2a2 2 0 0 1 0 4h-2"/><path d="M8 3v2M12 3v2"/>`, `<path d="M3 11 15.5 4a2 2 0 0 1 2.7.7L21 11z"/><path d="M3 15.5c1.5 0 1.5 1.5 3 1.5s1.5-1.5 3-1.5 1.5 1.5 3 1.5 1.5-1.5 3-1.5 1.5 1.5 3 1.5 1.5-1.5 3-1.5"/><path d="M3 21h18"/>`, `<path d="M4 16a8 8 0 0 1 16 0zM2 20h20M12 8V5"/>`, `<circle cx="8" cy="15" r="5"/><circle cx="16.5" cy="12.5" r="4.5"/><path d="M8 14v.01M16.5 11.5v.01M12 8c0-3 2-5 5-5 0 2.5-2 5-5 5z"/>`].map(icon);
const FB = `<button type="button" class="fbbtn" data-act="tell" aria-label="Send feedback"><svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M4 5h16v11H9l-5 4z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg></button>`;
const COG = `<span class="avcog" aria-hidden="true"><svg viewBox="0 0 24 24" width="13" height="13"><path fill="currentColor" fill-rule="evenodd" d="M20.4 12.8L23.1 14.3L21.4 18.2L18.5 17.4L17.4 18.5L18.2 21.4L14.3 23.1L12.8 20.4L11.2 20.4L9.7 23.1L5.8 21.4L6.6 18.5L5.5 17.4L2.6 18.2L0.9 14.3L3.6 12.8L3.6 11.2L0.9 9.7L2.6 5.8L5.5 6.6L6.6 5.5L5.8 2.6L9.7 0.9L11.2 3.6L12.8 3.6L14.3 0.9L18.2 2.6L17.4 5.5L18.5 6.6L21.4 5.8L23.1 9.7L20.4 11.2ZM15.3 12A3.3 3.3 0 1 0 8.7 12A3.3 3.3 0 1 0 15.3 12Z"/></svg></span>`;
const ME_BTN = `<a class="av" href="#me" aria-label="Me and settings"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21c0-4.500 3.500-7 8-7s8 2.500 8 7"/></svg>${COG}</a>`;
const SCAN = `<button type="button" class="sq" data-act="scan" aria-label="Scan a barcode"><svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true"><path d="M3 8V5a2 2 0 0 1 2-2h3M16 3h3a2 2 0 0 1 2 2v3M21 16v3a2 2 0 0 1-2 2h-3M8 21H5a2 2 0 0 1-2-2v-3"/><path d="M8 8v8M12 8v8M16 8v8"/></svg></button>`;
const LINE = {
  food: SCAN + `<input class="in" id="q" type="search" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="search" aria-label="Search food and brands" placeholder="Search or type a meal">`,
  me: `<input class="in" id="meQ" type="search" autocomplete="off" enterkeyhint="search" maxlength="100" aria-label="Search settings" placeholder="Search settings">`
};
const FIND = SCAN + `<button type="button" class="in sr" data-act="find"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.500" cy="10.500" r="6.500"/><path d="M15.500 15.500 21 21"/></svg>Search food</button>`;
const shortDay = d => `${dateOf(d).getDate()} ${MN[dateOf(d).getMonth()]}`;
const weekLine = () => { const end = addDays(today(), -7 * back); return `<div class="in wl"><button type="button" data-act="weeks" data-n="1" aria-label="Week before">‹</button><span role="status">${shortDay(addDays(end, -6))} to ${shortDay(end)}</span><button type="button" data-act="weeks" data-n="-1" aria-label="Week after" ${back ? "" : "disabled"}>›</button></div>`; };
let topNow = "", weekOpen = false;
function topBar() {
  const on = route === "today", d = dateOf(day), wd = DN[d.getDay()], date = `${day === today() ? wd + " " : ""}${d.getDate()} ${MN[d.getMonth()]}`, mon = addDays(day, -((d.getDay() + 6) % 7));
  return `<div class="tr">${sub ? `<a class="sq meup" href="#me" aria-label="Back to settings">‹</a>` : ""}<div class="ttl"><div class="l1"><h1>${sub ? ME[sub][0] : on && day !== today() ? wd : TITLES[route]}</h1>${on ? `<button type="button" class="dt" data-act="week" aria-expanded="${weekOpen}" aria-label="Choose a day, ${date}">${date}<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg></button>` : ""}</div><p>${sub ? "Settings" : MOTTO[route]}</p></div>${FB}${ME_BTN}</div>${on && weekOpen ? `<div class="wk" role="group" aria-label="Day"><button type="button" class="wa" data-act="day" data-n="-7" aria-label="Week before">‹</button>${[0, 1, 2, 3, 4, 5, 6].map(n => { const k = addDays(mon, n), x = dateOf(k), got = onDay(k).length > 0; return `<button type="button" class="${got ? "got" : ""}" data-act="goday" data-d="${k}" aria-pressed="${k === day}" aria-label="${DN[x.getDay()]} ${x.getDate()} ${MN[x.getMonth()]}${got ? ", has food" : ""}" ${k > today() ? "disabled" : ""}>${DN[x.getDay()]}<b>${x.getDate()}</b><i></i></button>`; }).join("")}<button type="button" class="wa" data-act="day" data-n="7" aria-label="Week after" ${addDays(mon, 7) > today() ? "disabled" : ""}>›</button></div>` : ""}<div class="r2">${route === "progress" ? weekLine() : LINE[route] || FIND}</div>`;
}
function fan(on) {
  const was = !$("fan").hidden; if (on === was) return; $("fan").hidden = !on; $("plus").setAttribute("aria-expanded", on); for (const id of ["view", "top", "banner"]) $(id).inert = on;
  if (on) { $("fan").querySelector("[data-go=quick]").hidden = !numbers(); $("fan").querySelector(".fan button").focus(); } else if ($("fan").contains(document.activeElement) || document.activeElement === document.body) $("plus").focus();
}
/* A food that is added from another page goes to today, not to the day that was open before. */
const aimToday = () => { newDay(); if (route !== "today" && route !== "food") day = today(); if (route !== "food") meal = mealNow(); };
function render(keepFocus) {
  if (!allowed() || editing) return welcome();
  const box = document.activeElement, had = keepFocus && nameOf(box), caret = had && box.type === "text" ? [box.selectionStart, box.selectionEnd] : null;
  $("app").classList.remove("solo"); $("tabs").hidden = false; $("top").hidden = false;
  document.title = (sub ? ME[sub][0] : TITLES[route]) + " · " + CFG.name;
  if (route === "me" && sub && !mePages()[sub]?.[1]) return location.replace("#me");
  const html = topBar(); if (html !== topNow) $("top").innerHTML = topNow = html;
  for (const a of $("tabs").querySelectorAll("a")) if (a.hash === "#" + route) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current");
  $("view").innerHTML = VIEWS[route]();
  $("top").classList.toggle("typing", route === "food" && !!q.trim());
  if (route === "food") { if ($("q").value !== q) $("q").value = q; results(); loadGeneric(); loadBrands(); }
  if (route === "me") { meFilter(); findSheets(); }
  if (route === "shop") shopPage();
  if (route === "today") { const tot = $("view").querySelector(".tot"); if (tot) Fx.totals(tot, day); Fx.water($("view").querySelector(".numb"), day); }
  banner();
  if (!keepFocus) { scrollTo(0, 0); $("view").focus({ preventScroll: true }); } else { focusOn(had); if (caret && document.activeElement !== box && document.activeElement.type === "text") document.activeElement.setSelectionRange(...caret); }
}
/* Every notice is a row { t, s, act }: title, small text, what a tap does. bad = food may be lost. */
function notices() {
  const { code, msg } = Store.state, n = Store.queue().length, w = n ? `${n} change${n === 1 ? "" : "s"} waiting.` : "", out = [], add = (t, s, act, bad) => out.push({ t, s, act, bad });
  if (code === "blocked") return [{ t: "Close the other windows of this app", s: "Then this one can open your meals.", bad: true }];
  if (!allowed()) return out;
  if (Share.on && Share.lost) add("A change of the shared kitchen was not saved", "This browser has no room left for the app.", "", true);
  if (Store.full || Store.tight) add("This device cannot keep your changes", "Its storage is full, or this is a private window. " + (Store.full && n ? "Keep the app open until they are in your sheet." : ""), "", true);
  if (code === "auth") add("Sign in to Google again", `${w} A sign-in lasts 1 hour.`.trim(), "signin");
  else if (code === "offline") { if (n && Store.get("sheet")) add(w.slice(0, -1), `${n === 1 ? "It saves" : "They save"} when you are online.`); }
  else if (code === "busy") add("Google is busy", w + " The app tries again by itself.");
  else if (code === "noaccess") add("The app cannot open that sheet", "Sign in with the Google account that made it in the gym app, or make a new sheet.", "", true);
  else if (code) add("Not saved to your sheet", msg, "", true);
  if (Share.on && /noaccess|heads/.test(Share.error)) add("The shared kitchen does not open", "Your changes wait on this phone.", "sharehome", true);
  if (ownNew()) add(`Your plan is now ${fmt(planKcal())} kcal`, "From your own logged days.", "ownsay");
  if (Store.canLink) add("Link with your Training app", "Type it once, see it in both apps.", "link");
  return out;
}
let notesNow = "", notesOpen = false;
function banner() {
  const xs = notices(), one = xs.length === 1 && xs[0].act; if (!xs.length || one) notesOpen = false;
  const html = xs.length ? `<button type="button" class="nt${xs[0].bad ? " bad" : ""}" data-act="${one || "notes"}"${one ? "" : ` aria-expanded="${notesOpen}"`}><b>${xs.length}</b><span>${esc(xs[0].t)}</span><svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="${one ? "m9 6 6 6-6 6" : "m6 9 6 6 6-6"}"/></svg></button><div class="ntl"${notesOpen ? "" : " hidden"}>${xs.map(x => x.act ? `<button type="button" class="ntr" data-act="${x.act}"><span>${esc(x.t)}<small>${esc(x.s)}</small></span><i aria-hidden="true">›</i></button>` : `<p class="ntr"><span>${esc(x.t)}<small>${esc(x.s)}</small></span></p>`).join("")}</div>` : "";
  if (html === notesNow) return;
  const had = $("banner").contains(document.activeElement); $("banner").innerHTML = notesNow = html; if (had) ($("banner").querySelector("button") || $("view")).focus();
}
const shutNotes = () => { if (notesOpen) { notesOpen = false; banner(); } };
addEventListener("keydown", e => { if (e.key === "Escape") shutNotes(); });
Fx.swipe($("view"), ".sw", () => ACT.usualadd()); Fx.slide($("view"), ".sl .f4", e => delRow(e.dataset.id));
let toastT;
/* An open window covers all that is outside it, so the message goes inside. */
const toastUp = (at = $("dlg").open ? $("dlg") : document.body) => { if ($("toast").parentNode !== at) at.append($("toast")); };
function toast(text, undo) {
  clearTimeout(toastT); toastUp();
  $("toast").innerHTML = `<span>${esc(text)}</span>${undo ? `<button class="link" type="button">Undo</button>` : ""}`;
  if (undo) $("toast").querySelector("button").onclick = () => { $("toast").innerHTML = ""; undo(); };
  toastT = setTimeout(() => { $("toast").innerHTML = ""; }, 6000);
}

/* ---- motion, from the gym app ---- */
const still = matchMedia("(prefers-reduced-motion: reduce)"), reduceMotion = () => still.matches || document.documentElement.dataset.motion === "less"; Fx.calm = reduceMotion;
let lastTab = -1, lastPage = -1;
const PAGES = ["today", "food", "meals", "shop", "progress", "me"], TABS = ["today", "meals", "", "shop", "progress"];
function animateIn(dir) {
  if (reduceMotion()) return;
  for (const el of [$("view"), $("top")]) { el.classList.remove("in-left", "in-right", "in-fade"); void el.offsetWidth; el.classList.add("in-" + dir); }
  $("top").onanimationend = e => { if (/^in[LRF]$/.test(e.animationName)) $("top").classList.remove("in-left", "in-right", "in-fade"); }; // or the title slides in again at the next tap
  [...$("view").querySelectorAll(".card,.megrp")].slice(0, 10).forEach((c, k) => { c.style.setProperty("--i", k); c.classList.add("rise"); });
}
function tabFx(from, to) {
  const nav = $("tabs"), w = 100 / TABS.length; nav.classList.toggle("none", to < 0); if (to < 0) return; nav.style.setProperty("--ti", to); if (from < 0 || from === to || reduceMotion()) return;
  const KS = [{ left: from * w + "%", width: w + "%" }, { left: Math.min(from, to) * w + "%", width: (Math.abs(to - from) + 1) * w + "%", offset: .45 }, { left: to * w + "%", width: w + "%" }];
  nav.querySelector(".tind").animate(KS, { duration: 460, easing: "cubic-bezier(.4,0,.2,1)" });
  nav.querySelector(".tpill").animate(KS, { duration: 480, easing: "cubic-bezier(.2,.8,.2,1)" });
  const K = [[{ transform: "rotate(-90deg) scale(.8)" }, { transform: "none" }],
    [{ transform: "rotate(0)" }, { transform: "rotate(-28deg) translateY(-4px)", offset: .4 }, { transform: "rotate(10deg)", offset: .75 }, { transform: "none" }], [],
    [{ transform: "perspective(60px) rotateX(80deg) translateY(-3px)" }, { transform: "none" }],
    [{ transform: "translateY(3px) scaleY(.6)" }, { transform: "translateY(-3px) scaleY(1.1)", offset: .6 }, { transform: "none" }]][to];
  nav.querySelectorAll("a,button")[to].querySelector("svg").animate(K, { duration: 520, easing: "cubic-bezier(.3,1.3,.5,1)" });
}
function sheetFx() {
  if (reduceMotion()) return;
  $("dlg").animate([{ transform: "translateY(100%)" }, { transform: "translateY(-12px)", offset: .62 }, { transform: "none" }], { duration: 480, easing: "cubic-bezier(.2,.8,.3,1)" });
  [...$("dlg").children].slice(0, 8).forEach((c, k) => c.animate([{ transform: "translateY(16px)", opacity: 0 }, { transform: "none", opacity: 1 }], { duration: 340, delay: 170 + k * 55, easing: "cubic-bezier(.3,1.2,.5,1)", fill: "backwards" }));
}
document.addEventListener("pointerdown", ev => {
  const b = ev.target.closest(".btn"); if (!b || b.disabled || reduceMotion()) return;
  const r = b.getBoundingClientRect(); b.style.setProperty("--tx", (ev.clientX - r.left) + "px"); b.style.setProperty("--ty", (ev.clientY - r.top) + "px");
  b.classList.remove("tapfill"); void b.offsetWidth; b.classList.add("tapfill"); setTimeout(() => b.classList.remove("tapfill"), 520);
}, { passive: true });
/* Typing in a box, and the return key of a phone keyboard, are no reason for a focus ring. Any other key is. */
addEventListener("pointerdown", () => { document.documentElement.dataset.tap = ""; }, true);
addEventListener("keydown", e => { if (/^(Tab|Arrow|Escape)/.test(e.key) || !e.target.matches?.("input,textarea")) delete document.documentElement.dataset.tap; }, true);
document.addEventListener("click", e => { const b = e.target.closest(".chips button"); if (b) setTimeout(() => { if (reduceMotion()) return; const on = b.isConnected ? b : document.activeElement; if (on.matches(".chips [aria-pressed=true]")) on.animate([{ transform: "scale(.9)" }, { transform: "scale(1.06)", offset: .6 }, { transform: "scale(1)" }], { duration: 220, easing: "cubic-bezier(.22,1,.36,1)" }); }); });

/* ---- windows ---- */
let opener = "";
const open = html => { const on = $("dlg").open; if (!on) opener = nameOf(document.activeElement); toastUp(document.body); $("dlg").innerHTML = html; if (on) $("dlgT").focus(); else { $("dlg").showModal(); sheetFx(); } toastUp(); };
const close = () => $("dlg").close();
const head = t => `<div class="dh"><h2 id="dlgT" tabindex="-1">${esc(t)}</h2><button class="sq" type="button" data-act="close" aria-label="Close">×</button></div>`;
/* One window for a new entry and for a change to one. food = values per 100 g. */
/* How it was made: the rows of the food tables with the same name but another milk, skin or way of cooking. No number is made up. */
/* Sizes to tap in the amount window. The size of a full pack ("pack") and of a serving ("serv") is typed once: one row for each food in the Kitchen plan tab, as for likeKey. */
const sizeId = (kind, id) => (kind + "-" + likeKey(id).replace(/[^\w-]/g, "-")).slice(0, 64);
const typedSize = (kind, id) => { const r = id && Store.find("plans", sizeId(kind, id)); if (!r || r.gone) return 0; try { const g = JSON.parse(r.goal).g; return g > 0 && g <= 5000 ? g : 0; } catch (_) { return 0; } };
/* The food with the serving that the person typed. The serving of a label wins, also over an older entry, which does not know it. */
const served = f => { const serv = typedSize("serv", f.id); return serv && !f.porG && !findFood(f.id)?.porG ? Object.assign({}, f, { serv }) : f; };
const sizesOf = (food, entry) => {
  if (!food.id || /^(My recipe|Hand guess)$/.test(food.src)) return []; const f = food.porG ? food : findFood(food.id) || food, u = Food.units(f)[0], part = +(/^(1|1\.0|0\.\d+) (?:of an? )?(?:pack|packet|package|can|tin|pot|tub|bag|bottle|carton)$/i.exec(f.por || "") || [])[1] || 0, isPack = part === 1, key = likeKey(food.id);
  const last = Store.list("log").filter(x => x.food && x.id !== entry?.id && !isPlan(x) && likeKey(x.food) === key).sort((a, b) => a.day < b.day ? 1 : a.day > b.day ? -1 : b.at - a.at)[0];
  const out = [f.porG ? [isPack ? "Full pack" : "Label serving", f.porG] : u ? ["1 " + u.one, u.g] : ["Serving", typedSize("serv", food.id), "serv"], ["100 g", 100], !isPack && (f.code || f.own || !u) && ["Full pack", typedSize("pack", food.id) || (part ? Math.round(f.porG / part) : 0), "pack"], last && ["Last time", last.g]].filter(Boolean);
  return out.filter(([t, g], i) => !g || t === "Full pack" || out.findIndex(y => y[1] === g) === i);
};
const MILKS = /\b(whole|semi-skimmed|skimmed|2%|1%|low fat|reduced fat|nonfat) milk\b/i, WAYS = [["Milk", MILKS], ["Skin", /\b(meat and skin|meat only|with skin|without skin|no skin)\b/i], ["Cooked", /\b(raw|boiled|grilled|fried|roasted|baked|steamed|poached|braised|microwaved|stewed)\b/i]];
const bare = (n, re) => (re === MILKS ? n.replace(/,? (with|and) (whole|semi-skimmed|skimmed) milk$/i, "") : n).replace(re, "#").toLowerCase();
const waysOf = food => food.own || food.code || !generic ? [] : WAYS.map(([t, re]) => { const k = bare(food.name, re), fs = generic.filter(f => f.src === food.src && bare(f.name, re) === k); return [t, fs.map(f => [(re.exec(f.name)?.[1] || "none").toLowerCase(), f])]; }).filter(([, fs]) => fs.length > 1 && new Set(fs.map(x => x[0])).size === fs.length);
const SUGAR = { name: "Sugar", src: "UK", food: "uk:17-063", kcal: 394, p: 0, c: 100, f: 0, fib: 0 }, SPOON = 4;
function amount(food, entry, back) {
  if (!food.id && food.code) food = Object.assign({}, food, { id: "off:" + food.code });   // the first scan of a barcode
  const ways = entry ? [] : waysOf(food), sweet = !entry && !food.code && /^(beverages, )?(coffee|tea)\b/i.test(food.name) && !/powder|leaves|sweetened|whitener|liqueur|irish|ready/i.test(food.name.replace(/unsweetened/i, "")); let spoons = back?.spoons || 0;
  const d = day;   // the day on the screen now, also when the person finishes after midnight
  let us = Food.units(served(food)), g = back?.g ? back.g : entry ? entry.g : food.lastG || food.porG || us[0]?.g || 100, m = back ? back.m : entry ? entry.meal : meal;
  const sizeOf = x => /^(small|medium|large) /.exec(x.one)?.[1], sized = us.length > 1 && us.every(sizeOf);
  let u = Food.unitAt(us, g) || us[0];
  const many = () => { if (!u) return; const n = numIn($("amt").value); $("n").value = n > 0 ? Math.round(n / u.g * 100) / 100 : ""; for (const x of $("f").querySelectorAll("[data-u]")) x.setAttribute("aria-pressed", us[x.dataset.u] === u); };
  const setN = n => { $("amt").value = n > 0 ? Math.round(n * u.g * 10) / 10 : ""; draw(); scale(n * u.g); };
  const sizes = sizesOf(food, entry), sizeSay = g => g ? `${fmt(g)} g${numbers() ? ` · ${whole(forGrams(food, g).kcal)} kcal` : ""}` : "Type it once", typed = {}; let kind = "", held = null;
  const draw = () => { held = null; const n = numIn($("amt").value), ok = n > 0 && n <= 5000; for (const x of $("f").querySelectorAll("[data-z]")) x.setAttribute("aria-pressed", ok && +x.dataset.z === n); if (ok) { const t = spoons ? total([Object.assign({ g: n }, forGrams(food, n)), Object.assign({ g: spoons * SPOON }, forGrams(SUGAR, spoons * SPOON))]) : forGrams(food, n); $("sum").innerHTML = numbers() ? `<div class="big">${fmt(t.kcal)} <small>kcal</small></div>${tiles(t)}` : ""; } else $("sum").innerHTML = ""; return ok ? n : null; };
  const chips = () => us.map((x, i) => [x, `<button type="button" data-u="${i}">${sized ? `${sizeOf(x)[0].toUpperCase()}${sizeOf(x).slice(1)} ${fmt(x.g)} g` : `${esc(x.one)} (${fmt(x.g)} g)`}</button>`]).sort(([a], [b]) => sized ? a.g - b.g : 0).map(x => x[1]).join("");
  const from = entry && entry.src === "My recipe" && Store.find("meals", entry.food), raw = from && !from.cooked;
  open(`${head(food.name)}<form id="f" novalidate>${sizes.length > 1 ? `<div class="szs" role="group" aria-label="Serving size">${sizes.map(([t, g, p]) => `<button type="button" data-z="${g}"${p ? ` data-p="${p}"` : ""} aria-pressed="false"><b>${esc(t)}</b><small>${sizeSay(g)}</small></button>`).join("")}</div><label for="pkG" id="pkL" hidden><span></span><input class="in" id="pkG" inputmode="decimal" autocomplete="off"></label>` : ""}<div id="cnt"${u ? "" : " hidden"}><label for="n">How many</label><div class="step"><button class="sq" type="button" data-n="-1" aria-label="One less">−</button><input class="in" id="n" inputmode="decimal" autocomplete="off"><button class="sq" type="button" data-n="1" aria-label="One more">+</button></div>
    <div class="chips${sized ? " sized" : ""}" role="group" aria-label="Counted in">${chips()}</div></div><label for="amt">${u ? "Or in grams" : "Amount in grams"}${raw ? ", raw weight" : ""}</label><div class="step"><button class="sq" type="button" data-s="-10" aria-label="10 grams less">−</button><input class="in" id="amt" inputmode="decimal" autocomplete="off" value="${g}"><button class="sq" type="button" data-s="10" aria-label="10 grams more">+</button></div><div class="rule" id="rule" aria-hidden="true"></div>
    ${ways.map(([t, fs], k) => `<div class="way" role="group" aria-label="${t}"><b>${t}</b>${fs.map(([w, f], i) => `<button type="button" data-way="${k}" data-i="${i}" aria-pressed="${f.id === food.id}">${w[0].toUpperCase() + w.slice(1).replace(/ milk$/, "")}</button>`).join("")}</div>`).join("")}${sweet ? `<div class="way" role="group" aria-label="Sugar, teaspoons"><b>Sugar, tsp</b>${[0, 1, 2, 3].map(n => `<button type="button" data-sp="${n}" aria-pressed="${n === spoons}">${n}</button>`).join("")}</div>` : ""}
    <p class="err" id="fErr" role="alert"></p><div id="sum"></div>${entry ? "" : brandNote(food) + (food.own ? `<button class="link" type="button" data-act="foodedit" data-id="${esc(food.id)}">Edit this food</button>` : "")}
    ${mealChips(m)}
    <div class="row">${entry ? `<button class="btn alt" type="button" id="rm">Delete</button>` : ""}<button class="btn">${entry ? "Save" : "Add"}</button></div>${entry ? "" : phoBtn(foodPho(food))}</form>`);
  const top = Math.max(g, ...us.filter(x => x.size).map(x => x.g)), max = top > 1000 ? 5000 : top > 400 ? 1000 : 500;
  const scale = Fx.ruler($("rule"), max, us.filter(x => x.g <= max).map(x => ({ g: x.g, size: sized, text: sized ? sizeOf(x) : x.one })), v => { $("amt").value = v; draw(); many(); });
  draw(); many(); scale(g); for (const x of $("f").querySelectorAll(".way [aria-pressed=true]")) x.parentElement.scrollLeft = x.offsetLeft + x.offsetWidth - x.parentElement.clientWidth + 16;
  $("amt").oninput = () => { draw(); many(); scale(numIn($("amt").value)); }; $("n").oninput = () => setN(numIn($("n").value));
  const countIn = g => { us = g ? [{ one: "serving", g }] : []; u = us[0]; $("cnt").hidden = !u; $("cnt").querySelector(".chips").innerHTML = chips(); };
  if ($("pkG")) $("pkG").oninput = () => { const t = $("pkG").value.trim(), g = Math.round(numIn(t) * 10) / 10, v = g >= 1 && g <= 5000 ? g : 0; typed[kind] = v || (t ? NaN : 0); if (kind === "serv") countIn(v);
    if (kind !== "serv" || !entry) $("amt").value = v || ""; else if (held) $("amt").value = held;   // the grams of a logged food stay: the serving only says how to count them
    draw(); many(); if (v) scale(numIn($("amt").value)); };
  $("f").onclick = e => { const b = e.target.closest("button"); if (!b) return;
    if (b.dataset.z) { const p = b.dataset.p, v = typed[p] || +b.dataset.z; $("pkL").hidden = !p; if (p) { kind = p; if (!typed[p]) delete typed[p]; $("pkG").value = v || ""; $("pkG").placeholder = `On the label, such as ${p === "serv" ? 30 : 500}`; $("pkL").firstChild.textContent = p === "serv" ? "Grams in one serving" : "Grams in the full pack"; }
      const was = held || $("amt").value; if (p === "serv") countIn(v);
      if (!v) return $("pkG").focus(); $("amt").value = v; draw(); many(); scale(v); if (p === "serv") held = was; }
    if (b.dataset.s) { $("amt").value = Math.max(1, Math.round(((numIn($("amt").value) || 0) + +b.dataset.s) * 10) / 10); draw(); many(); scale(numIn($("amt").value)); }
    if (b.dataset.n) { const n = numIn($("n").value) || 0; setN(b.dataset.n > 0 ? n < 1 ? n < .5 ? .5 : 1 : n + 1 : n > 1 ? Math.max(1, n - 1) : Math.min(n || .5, .5)); many(); }
    if (b.dataset.u) { const n = numIn($("n").value) || 1; u = us[b.dataset.u]; setN(n); many(); }
    if (b.dataset.m) { m = b.dataset.m; for (const x of $("f").querySelectorAll("[data-m]")) x.setAttribute("aria-pressed", x === b); }
    if (b.dataset.way) { const f = ways[b.dataset.way][1][b.dataset.i][1]; amount(f, null, { g: draw() || g, m, was: back?.was, spoons }); Fx.roll([...$("sum").querySelectorAll(".big,b")]); return $("f").querySelector(`[data-way="${b.dataset.way}"][data-i="${b.dataset.i}"]`)?.focus({ preventScroll: true }); }
    if (b.dataset.sp) { spoons = +b.dataset.sp; for (const x of $("f").querySelectorAll("[data-sp]")) x.setAttribute("aria-pressed", x === b); draw(); }
    if (b.id === "pho") { const now = { g: draw() || g, m, was: back?.was, spoons }; return photo(foodPho(food), food.name, f => amount(f, null, now), food); }
    if (b.id === "fix") return editFood(food, null, { g: draw() || g, m, was: back?.was });
    if (b.id === "rm") { close(); delRow(entry.id); } };
  $("f").onsubmit = e => { e.preventDefault(); const n = draw(); if (!n) { $("fErr").textContent = "Type an amount from 1 to 5,000 grams."; return; }
    const bad = Object.keys(typed).find(k => Number.isNaN(typed[k])); if (bad) { $("fErr").textContent = `Type the grams of ${bad === "serv" ? "one serving" : "the full pack"}, from 1 to 5,000.`; (bad === kind && !$("pkL").hidden ? $("pkG") : $("f").querySelector(`[data-p=${bad}]`)).focus(); return; }
    if (typed.serv) stepped = {};
    for (const k in typed) if (typed[k]) Store.put("plans", { id: sizeId(k, food.id), day: today(), goal: JSON.stringify({ g: typed[k] }) });
    const from = $("dlgT").getBoundingClientRect(); close();
    if (!entry && spoons) return addAll([{ name: food.name, src: food.src, food: food.id, g: n, ...forGrams(food, n) }, { ...SUGAR, g: spoons * SPOON, ...forGrams(SUGAR, spoons * SPOON) }], m, d, back?.was);
    if (!entry) return logFood(food, n, m, d, from, back?.was);
    Store.put("log", Object.assign({}, entry, { g: n, meal: m }, entry.g === n ? {} : forGrams(food, n))); toast("Saved."); };
}
// A branded food is kept with the person's own foods, so it is there next time, also with no signal.
const keepFood = f => f.src === Brand.SRC && !f.own ? own().find(o => f.code && o.code === f.code) || Object.assign({}, f, { id: Store.put("foods", Object.assign(clean(f), { id: "" }))[0].id }) : f;
function logFood(food, g, m, d, from, was) {
  food = keepFood(food);
  const [x] = Store.put("log", { ...was ? { id: was.id } : {}, day: d, name: food.name, src: food.src, food: food.id, g, meal: m, ...forGrams(food, g) }); toast(`Added to ${m}.`, () => Store.put("log", was || Object.assign({}, x, { gone: true })));
  if (from) Fx.fly(food.name, from, [$("view").querySelector(`[data-act=meal][data-meal=${m}]`), $("view").querySelector(`section[aria-label=${m}] .mh4 h2`)].find(e => e && e.getBoundingClientRect().top > $("top").offsetHeight - 20 && e.getBoundingClientRect().bottom < innerHeight) || $("tabs").querySelector("[href='#today'] svg"));
}
function brandNote(food) {
  if (food.src !== Brand.SRC) return ""; const o = numbers() && Brand.odd(food);
  return `<div class="note">${o ? `<b>${o === "missing" ? "Some numbers are missing." : "These numbers do not fit together."}</b> Compare them with the label. ` : ""}${numbers() ? `<button class="link" type="button" id="fix">Change the numbers</button>` : ""}Data from <a href="https://world.openfoodfacts.org/product/${esc(food.code)}" target="_blank" rel="noopener noreferrer">Open Food Facts</a>, made by volunteers (<a href="https://opendatacommons.org/licenses/odbl/1-0/" target="_blank" rel="noopener">ODbL</a>).</div>`;
}
/* ---- a meal with no label: the hand as a measure ----
   Palm: 120 g of cooked meat or fish (British Nutrition Foundation, "Get portion wise", 2019). Fist: about 1 cup, thumb:
   about 1 tablespoon (the usual hand measures, PMC4976119). Values per 100 g: rounded means of plain USDA foods (chicken,
   salmon and beef; cooked rice, pasta and potato; oil, butter and peanut butter). Eggs and tofu have far less protein. */
const HAND = [
  { id: "palm", name: "Meat or fish, by hand", label: "Palms of meat or fish", say: "Chicken, beef, salmon", porG: 120, kcal: 176, p: 26, c: 0, f: 8, fib: 0 },
  { id: "fist", name: "Rice, pasta or potato, by hand", label: "Fists of carbs", say: "Rice, pasta, potato", porG: 150, kcal: 120, p: 3.4, c: 25, f: 0.4, fib: 1.4 },
  { id: "thumb", name: "Oil, butter or nuts, by hand", label: "Thumbs of fat", say: "Oil, butter, dressing, nuts", porG: 15, kcal: 749, p: 8, c: 5, f: 77, fib: 2 }
];
function hand(was) {
  const d = day, m = was ? was.meal : meal, n = { palm: 1, fist: 1, thumb: 1 }, rows = () => HAND.filter(h => n[h.id]).map(h => Object.assign({ name: h.name, src: "Hand guess", food: "", g: h.porG * n[h.id] }, forGrams(h, h.porG * n[h.id])));
  open(`${head("Use your hand")}<p class="mut">Compare the plate with your own hand. A rough guess is fine.</p><form id="f" novalidate>${HAND.map(h => `<div class="hand"><div><b>${h.label}</b><span>${h.say}</span></div><button class="sq" type="button" data-h="${h.id}" data-n="-0.5" aria-label="Half less: ${h.label}">−</button><output id="n_${h.id}" aria-label="${h.label}"></output><button class="sq" type="button" data-h="${h.id}" data-n="0.5" aria-label="Half more: ${h.label}">+</button></div>`).join("")}
    <div id="sum"></div><p class="err" id="fErr" role="alert"></p><p class="mut" style="margin-top:10px">Adding to ${esc(m)}, ${esc(dayIn(d))}. For eggs, tofu, bread or vegetables, use the search.</p><div class="row"><button class="btn">Add</button></div></form>`);
  const draw = () => { for (const h of HAND) $("n_" + h.id).textContent = half(n[h.id]); const t = total(rows()); $("fErr").textContent = ""; $("sum").innerHTML = numbers() && rows().length ? `<div class="big">about ${fmt(Math.round(t.kcal / 10) * 10)} <small>kcal</small></div>${tiles(Object.fromEntries(Food.NUTS.map(k => [k, Math.round(t[k])])))}` : ""; };
  draw();
  $("f").onclick = e => { const b = e.target.closest("[data-h]"); if (b) { n[b.dataset.h] = Math.min(10, Math.max(0, n[b.dataset.h] + +b.dataset.n)); draw(); } };
  $("f").onsubmit = e => { e.preventDefault(); const xs = rows(); if (!xs.length) { $("fErr").textContent = "Add at least half a portion."; return; } close(); addAll(xs, m, d, was); };
}
// Adds foods in one go, with one Undo for all of them. was = the row with no name that they replace.
const addAll = (items, m, d, was, undo) => { const made = Store.put("log", items.map(i => Object.assign({}, i, { day: d, meal: m })).concat(was ? Object.assign({}, was, { gone: true }) : [])); toast(`Added to ${m}.`, () => { Store.put("log", made.map(y => Object.assign({}, y, { gone: !y.gone }))); undo?.(); }); };
function quick(x) {
  const d = day, F = [["p", "Protein (g)", 500], ["c", "Carbs (g)", 1000], ["f", "Fat (g)", 500]]; let m = x ? x.meal : meal;
  if (!numbers()) { open(`${head(x.name)}<form id="f">${mealChips(m)}<div class="row"><button class="btn alt" type="button" id="rm">Delete</button><button class="btn">Save</button></div></form>`); }
  else open(`${head(QUICK)}<p class="mut">For a meal when you know the calories, such as from a menu.</p><form id="f" novalidate><label for="qk" style="margin-top:10px">Calories (kcal)${x && x.g > 1 ? `, all ${servings(x.g)}` : ""}<input class="in" id="qk" inputmode="decimal" autocomplete="off" value="${x ? x.kcal ?? "" : ""}"></label><label for="qn" style="margin-top:12px">Name, if you want<input class="in" id="qn" maxlength="80" autocomplete="off" value="${x && x.name !== QUICK && x.src !== LATER ? esc(x.name) : ""}"></label>
    <div class="grid three">${F.map(([k, n]) => `<label for="q_${k}">${n}<input class="in" id="q_${k}" inputmode="decimal" autocomplete="off" value="${x ? x[k] ?? "" : ""}"></label>`).join("")}</div><p class="mut" style="margin-top:6px">Protein, carbs and fat can stay empty.</p>${mealChips(m)}<p class="err" id="fErr" role="alert"></p>
    <div class="row">${x ? `<button class="btn alt" type="button" id="rm">Delete</button>` : ""}<button class="btn">${x ? "Save" : "Add"}</button></div></form>`);
  pickMeal($("f"), v => { m = v; });
  if (x) $("rm").onclick = () => { close(); delRow(x.id); };
  $("f").onsubmit = e => { e.preventDefault(); if (!$("qk")) { close(); Store.put("log", Object.assign({}, x, { meal: m })); return toast("Saved."); }
    const bad = (id, t) => { $("fErr").textContent = t; $(id).focus(); }, kcal = numIn($("qk").value), out = {};
    if (!(kcal >= 1 && kcal <= 10000)) return bad("qk", "Calories: type a number from 1 to 10,000.");
    for (const [k, n, max] of F) { const t = $("q_" + k).value.trim(); out[k] = t ? numIn(t) : null; if (t && !(out[k] <= max && out[k] != null)) return bad("q_" + k, `${n.split(" (")[0]}: type a number up to ${fmt(max)}, or leave it empty.`); }
    const row = Object.assign({}, x, { name: $("qn").value.trim() || QUICK, src: QUICK, food: "", g: x && x.src === QUICK ? x.g : 1, kcal: Math.round(kcal), fib: null }, out);
    close(); if (x) { Store.put("log", Object.assign(row, { meal: m })); toast("Saved."); } else addAll([row], m, d); };
}
/* ---- barcode ---- */
let stopScan = null;
const CODE_PIC = `<svg viewBox="0 0 230 104" role="img" aria-label="A barcode with 13 digits under the lines. The first digit stands alone on the left."><rect width="230" height="104" fill="#fff"/><path d="M30 10h2v64h-2zM34 10h2v64h-2zM42 10h4v56h-4zM48 10h2v56h-2zM52 10h2v56h-2zM58 10h6v56h-6zM66 10h2v56h-2zM72 10h6v56h-6zM82 10h4v56h-4zM90 10h2v56h-2zM94 10h4v56h-4zM104 10h2v56h-2zM110 10h2v56h-2zM118 10h2v56h-2zM122 10h2v64h-2zM126 10h2v64h-2zM130 10h6v56h-6zM140 10h2v56h-2zM144 10h4v56h-4zM150 10h4v56h-4zM158 10h2v56h-2zM162 10h6v56h-6zM172 10h2v56h-2zM176 10h2v56h-2zM186 10h2v56h-2zM194 10h2v56h-2zM200 10h4v56h-4zM208 10h4v56h-4zM214 10h2v64h-2zM218 10h2v64h-2z" fill="#13241A"/><g font-size="17" font-weight="600" fill="#13241A"><text x="11" y="84">5</text><text x="38" y="84" textLength="80">000157</text><text x="132" y="84" textLength="80">024671</text></g><g fill="none" stroke="#0B6F74" stroke-width="2.5"><circle cx="16" cy="78" r="12"/><path d="M34 91v4h182v-4"/></g></svg>`;
const codeSay = t => { const n = t.replace(/\D/g, "").length; return !n ? "" : Brand.codeOf(t) ? n < 13 ? `${n} digits. Tap Find if the barcode has no more.` : "✓ That is a complete number. Tap Find." : n > 13 ? "Too many digits. Most barcodes have 13." : n === 13 ? "One digit is wrong. Compare them again." : `${n} of 13 digits`; };
function scan(done) {
  open(`${head("Scan a barcode")}<div class="cam" id="cam"><video id="vid" playsinline muted aria-label="Camera picture"></video></div><p class="mut" id="camSay" role="status" style="margin-top:8px">Hold the barcode${done ? "" : ", or a recipe code,"} in the green box.</p>
    <form id="f" novalidate><div class="bch">${CODE_PIC}<p><b>No camera? Type the digits.</b> Start with the small one on the left. Type all of them, with no spaces.</p></div><label for="code">The number under the barcode<input class="in" id="code" inputmode="numeric" autocomplete="off"></label><p class="cn" id="codeN" role="status"></p><p class="err" id="fErr" role="alert"></p><div class="row"><button class="btn">Find</button></div></form>`);
  $("code").oninput = () => { $("codeN").textContent = codeSay($("code").value); $("fErr").textContent = ""; };
  $("f").onsubmit = e => { e.preventDefault(); const c = Brand.codeOf($("code").value); if (c) lookUp(c, null, done); else { $("fErr").textContent = "That is not a barcode number. Check each digit."; $("code").focus(); } };
  stopScan = Brand.scan($("vid"), c => { navigator.vibrate?.(60); if (c[0] === "#") { if (done) { $("cam")?.remove(); $("camSay").textContent = "This code is a recipe. Here you need the barcode of a food."; return; } close(); return got(c.slice(5)); } lookUp(c, { at: $("cam").getBoundingClientRect(), t: Date.now() }, done); }, why => { $("cam")?.remove(); if ($("camSay")) $("camSay").textContent = why; });
}
async function lookUp(code, cam, done) {
  const show = f => { if (done) return done(f); amount(f); if (cam && Date.now() - cam.t < 2500) Fx.bars(cam.at, $("dlg")); };
  stopScan?.(); stopScan = null; const mine = own().find(f => f.code === code) || ukByCode(code); if (mine) return show(mine);
  open(`${head("Barcode " + code)}<p role="status">Looking for this product…</p>`); const here = $("dlg").firstElementChild;
  let food = null, why = "This product is not in Open Food Facts yet."; try { food = await Brand.byCode(code); } catch (e) { food = await worldByCode(code); why = e.code === "offline" ? "No signal, so the app cannot look for this product." : "Open Food Facts is busy."; }
  if (!here.isConnected || !$("dlg").open) return;   // the person closed the window
  if (food) return show(food);
  open(`${head("Barcode " + code)}<p>${why} Copy the label once, and the app knows it the next time you scan it.</p><div class="row"><button class="btn alt" type="button" id="again">Scan again</button>${done ? "" : `<button class="btn" type="button" id="own">Copy the label</button>`}</div>`);
  $("again").onclick = () => scan(done); if (!done) $("own").onclick = () => editFood(null, { code });
}
// An entry keeps its own values, so a later change to a food does not change past days. Per 100 g is worked back from them.
const perHundred = x => Object.assign({ id: x.food, name: x.name, src: x.src }, Object.fromEntries(Food.NUTS.map(k => [k, x[k] == null ? null : x[k] * 100 / x.g])));
function editEntry(id) { const x = Store.find("log", id); if (x && x.src === LATER) return nameIt(x); if (x && x.src === QUICK) return quick(x); const f = x && findFood(x.food); if (x) amount(f && sameFood(f, x) ? f : perHundred(x), x); }
const sameFood = (f, x) => Food.NUTS.every(k => forGrams(f, x.g)[k] === x[k]);

function editFood(food, start, back) {
  const F = [["kcal", "Calories (kcal)", 900], ["p", "Protein (g)", 100], ["c", "Carbs (g)", 100], ["f", "Fat (g)", 100], ["fib", "Fibre (g), if shown", 100], ["porG", "One portion (g), if you want", 2000]].filter(([k]) => k === "porG" || numbers());
  const saved0 = food && food.own, v = food || Object.assign({ name: start ? "" : q.trim() }, start);
  open(`${head(saved0 ? "Change my food" : food ? "Change the numbers" : "Add my own food")}<form id="f" novalidate><label for="fn">Name<input class="in" id="fn" maxlength="80" autocomplete="off" value="${esc(v.name)}"></label>${numbers() ? `<p class="mut" style="margin-top:12px">Copy the numbers from the "per 100 g" part of the label.</p>` : ""}
    <div class="grid">${F.map(([k, n]) => `<label for="f_${k}">${n}<input class="in" id="f_${k}" inputmode="decimal" autocomplete="off" value="${v[k] ?? ""}"></label>`).join("")}</div><p class="err" id="fErr" role="alert"></p>
    <div class="row">${saved0 ? `<button class="btn alt" type="button" id="rm">Delete</button>` : ""}<button class="btn">Save</button></div></form>`);
  if (saved0) $("rm").onclick = () => { close(); Store.put("foods", Object.assign({}, clean(food), { gone: true })); toast("Deleted. Days you logged keep it.", () => Store.put("foods", Object.assign({}, clean(food), { gone: false }))); };
  $("f").onsubmit = e => { e.preventDefault(); const bad = (id, t) => { $("fErr").textContent = t; $(id).focus(); };
    const x = { name: $("fn").value.trim() }; if (!x.name) return bad("fn", "Type a name.");
    for (const [k, n, max] of F) { const t = $("f_" + k).value.trim(), opt = k === "fib" || k === "porG"; x[k] = t ? numIn(t) : null; if ((!t && !opt) || (t && x[k] == null)) return bad("f_" + k, n.split(" (")[0] + ": type a number."); if (x[k] > max) return bad("f_" + k, `${n.split(" (")[0]}: the most is ${fmt(max)}.`); }
    if (x.p + x.c + x.f > 101) return bad("f_p", "Protein, carbs and fat add up to more than 100 g. Check the label.");
    x.por = x.porG ? "1 portion" : ""; close();
    const [saved] = Store.put("foods", Object.assign({}, food && clean(food), start, x, saved0 ? {} : { id: "" }));
    if (saved0 && !back) toast("Saved."); else amount(own().find(f => f.id === saved.id), null, back); };
}
const clean = f => { const x = Object.assign({}, f); delete x.own; if (x.src === "My food") delete x.src; delete x.lastG; delete x.wd; return x; };
function saveMeal(m) {
  const items = named(day).filter(x => x.meal === m).map(({ name, g, kcal, p, c, f, fib, src, food }) => ({ name, g, kcal, p, c, f, fib, src, food }));
  open(`${head("Save as a meal")}<form id="f" novalidate><label for="mn">Name<input class="in" id="mn" maxlength="60" autocomplete="off" placeholder="My usual ${esc(m.toLowerCase())}"></label><p class="err" id="fErr" role="alert"></p><p class="mut" style="margin-top:10px">${esc(items.map(x => x.name).join("; "))}</p><div class="row"><button class="btn">Save</button></div></form>`);
  $("f").onsubmit = e => { e.preventDefault(); const name = $("mn").value.trim(); if (!name) { $("fErr").textContent = "Type a name."; return; } close(); Store.put("meals", { name, items }); toast("Saved in Meals."); Fx.pack([...$("view").querySelectorAll(`section[aria-label=${m}] .f4`)], $("tabs").querySelector("[href='#meals'] svg")); };
}
function useMeal(id, was) {
  const x = Store.find("meals", id), d = day; if (!x) return; let m = was || meal || mealNow();
  open(`${head(x.name)}<ul class="list">${x.items.map(i => `<li><span class="item"><span><b>${esc(i.name)}</b><span>${gramsText(i)}</span></span>${kcalText(i)}</span></li>`).join("")}</ul><form id="f"><p class="mut" style="margin-top:12px">Add to ${esc(dayIn(day))}:</p>${mealChips(m)}
    <div class="row"><button class="btn alt" type="button" id="rm">Delete</button><button class="btn">Add all</button></div>${canDesk(x.items) ? `<button class="btn alt full" type="button" id="desk" style="margin-top:10px">Change the amounts</button>` : ""}${x.items.length > 1 ? `<button class="btn alt full" type="button" id="same" style="margin-top:10px">Have it all ready at the same time</button>` : ""}<button class="btn alt full" type="button" id="buy" style="margin-top:10px">Put the foods on my shopping list</button>${phoBtn(mealPho(x))}</form>`);
  $("pho").onclick = () => photo(mealPho(x), x.name, () => useMeal(id, m)); $("buy").onclick = () => toShop(x);
  if ($("same")) $("same").onclick = () => { ringOn(); together(x.name, x.items); };
  if ($("desk")) $("desk").onclick = () => desk(x.name, x.items, m, d);
  $("f").onclick = e => { const b = e.target.closest("[data-m]"); if (b) { m = b.dataset.m; for (const y of $("f").querySelectorAll("[data-m]")) y.setAttribute("aria-pressed", y === b); } };
  $("rm").onclick = () => { close(); Store.put("meals", Object.assign({}, x, { gone: true })); toast("Deleted.", () => Store.put("meals", Object.assign({}, x, { gone: false }))); };
  $("f").onsubmit = e => { e.preventDefault(); close(); addAll(x.items, m, d); };
}

const hitList = (hits, t, none = "") => hits.map((f, i) => `<li><button class="item" type="button" data-hit="${i}"><span><b>${esc(f.name)}</b><span>${esc(f.src)}</span></span><b aria-hidden="true">+</b></button></li>`).join("") || (t ? `<li><p class="mut">${ukState === "loading" || world.busy ? "Getting more brands…" : generic ? "No food found." + none : "Loading the food list…"}</p></li>` : "");
/* A window to choose one food. find("") gives the foods that show before the person types. */
async function pickFood(title, note, find, done, foot) {
  loadBrands(); await loadGeneric(); let hits = [];
  open(`${head(title)}<p class="mut">${note}</p><label for="iq" style="margin-top:12px">Search<input class="in" id="iq" type="search" autocomplete="off" placeholder="Try rice or chicken breast"></label><ul class="list" id="ires"></ul>${foot}`);
  const draw = () => { const t = $("iq").value.trim(); hits = find(t); $("ires").innerHTML = hitList(hits, t); };
  $("iq").oninput = draw; $("iq").onkeydown = e => { if (e.key === "Enter") { e.preventDefault(); $("ires").querySelector("[data-hit]")?.click(); } };
  $("ires").onclick = e => { const b = e.target.closest("[data-hit]"); if (b) done(hits[+b.dataset.hit]); };
  draw();
}
/* ---- eaten now, named later ---- */
const addUnnamed = () => { const now = new Date(), [x] = Store.put("log", { day, meal, name: "Ate something" + (day === today() ? ", " + now.toTimeString().slice(0, 5) : ""), src: LATER, food: "", g: 1 }); toast(`Saved in ${meal}. Name it when you have time.`, () => Store.put("log", Object.assign({}, x, { gone: true }))); };
async function nameIt(x) {
  meal = x.meal;
  const ms = Store.list("meals").filter(y => y.items.length).map(y => ({ name: y.name, src: y.serves ? "My recipe, 1 portion" : "Saved meal", m: y }));
  await pickFood("What was it?", `${esc(x.name)} · ${esc(x.meal)}`, t => t ? search(ms, t, 3).concat(findAll(t, 12).list) : ms.slice(0, 4).concat(usual().slice(0, 6)),
    f => { if (!f.m) return amount(f, null, { m: x.meal, was: x }); close(); addAll(f.m.serves ? [portion(f.m, 1)] : f.m.items, x.meal, x.day, x); },
    `<div class="grid"><button class="btn alt" type="button" id="byHand">Use your hand</button>${numbers() ? `<button class="btn alt" type="button" id="byKcal">Quick add</button>` : ""}<button class="btn alt wide" type="button" id="rm">Delete</button></div>`);
  $("byHand").onclick = () => hand(x); if ($("byKcal")) $("byKcal").onclick = () => quick(x);
  $("rm").onclick = () => { close(); Store.put("log", Object.assign({}, x, { gone: true })); toast("Deleted.", () => Store.put("log", x)); };
}
function unnamedTile(d) {
  const xs = unnamed(d); if (!xs.length) return "";
  return `<button type="button" class="ti wide" data-act="entry" data-id="${esc(xs[0].id)}" style="--sc:var(--c2)"><span class="hd">${xs.length} to name</span><span class="tn">${esc(xs[0].name)}<small>${numbers() ? "It is not in the total yet. " : ""}Tap to say what it was.</small></span></button>`;
}
/* ---- the same foods at a meal on 3 days: offer once to save them ---- */
const setOf = xs => [...new Set(xs.map(x => x.food).filter(Boolean))].sort();
function again(m, xs) {
  const s = setOf(xs), key = s.join("|"); if (s.length < 2 || Store.get("nomeal", []).includes(key) || Store.list("meals").some(y => setOf(y.items).join("|") === key)) return "";
  const days = new Map(), from = addDays(today(), -60); for (const x of Store.list("log")) if (x.day > from && s.includes(x.food) && !isPlan(x)) { const k = x.day + x.meal; days.set(k, (days.get(k) || new Set()).add(x.food)); }
  const n = [...days.values()].filter(y => y.size === s.length).length; if (n < 3) return "";
  return `<div class="again"><span><b>You ate these together ${n} times</b><small>Save them as a meal?</small></span><button class="btn alt" type="button" data-act="againno" data-meal="${m}">No</button><button class="btn" type="button" data-act="againyes" data-meal="${m}">Save</button></div>`;
}
/* ---- one bowl on the scale ----
   A bowl stays on the scale and each food is the difference from the number before it. A jar is weighed before and after. */
async function bowl() {
  loadBrands(); await loadGeneric();
  const d = day, kept = drafts().bowl, s = kept || { jar: 0, empty: "", lists: [[], []] }; let m = meal, hits = [];
  open(`${head("Bowl on a scale")}<form id="f" novalidate><div class="chips" role="group" aria-label="What is on the scale"><button type="button" data-jar="0">One bowl</button><button type="button" data-jar="1">From a jar</button></div><p class="mut" id="how"></p><ul class="list" id="ing"></ul>
    <label for="iq" style="margin-top:12px">Add a food<input class="in" id="iq" type="search" autocomplete="off" placeholder="Try yoghurt or oats"></label><ul class="list" id="ires"></ul><div id="sum"></div>${mealChips(m)}<p class="err" id="fErr" role="alert"></p><div class="row">${kept ? `<button class="btn alt" type="button" id="over">Start again</button>` : ""}<button class="btn">Add all</button></div></form>`);
  const L = () => s.lists[s.jar], keep = () => setDraft("bowl", s.empty || s.lists.flat().length ? s : null);
  const ends = i => s.jar ? [L()[i].b, L()[i].a] : [L()[i].a, i ? L()[i - 1].a : s.empty], grams = i => { const [a, b] = ends(i).map(numIn), g = a == null || b == null ? 0 : Math.round((a - b) * 10) / 10; return g > 0 && g <= 5000 ? g : null; };
  const entry = i => { const { f } = L()[i], g = grams(i); return g && Object.assign({ name: f.name, src: f.src, food: f.id || "", g }, forGrams(f, g)); };
  const box = (k, v, label) => `<input class="in" id="b_${k}" data-k="${k}" inputmode="decimal" autocomplete="off" value="${esc(v)}" aria-label="${esc(label)}"><span>g</span>`;
  const sum = () => { L().forEach((x, i) => { const g = grams(i); $("c" + i).textContent = g ? `${ends(i).map(v => fmt(numIn(v))).join(" − ")} = ${fmt(g)} g` : s.jar ? "Before and after" : "The scale shows"; }); const xs = L().map((x, i) => entry(i)).filter(Boolean); $("sum").innerHTML = xs.length && numbers() ? `<div class="big">${fmt(total(xs).kcal)} <small>kcal</small></div>${tiles(total(xs))}` : ""; };
  const draw = () => {
    for (const b of $("f").querySelectorAll("[data-jar]")) b.setAttribute("aria-pressed", +b.dataset.jar === s.jar);
    $("how").textContent = s.jar ? "Weigh the jar before and after you take some." : "Leave the bowl on the scale. After each food, type what the scale shows.";
    const xs = L(), out = i => s.jar || i === xs.length - 1 ? `<button class="sq" type="button" data-x="${i}" aria-label="Take out ${esc(xs[i].f.name)}">×</button>` : "";
    $("ing").innerHTML = (s.jar ? "" : `<li><label class="ing" for="b_empty"><span>The empty bowl<small class="mut">Not counted</small></span>${box("empty", s.empty, "Grams of the empty bowl")}</label></li>`) + xs.map((x, i) => `<li><div class="ing${s.jar ? " jar" : ""}"><span>${esc(x.f.name)}<small class="mut" id="c${i}"></small></span>${s.jar ? `<span class="ba"><small class="mut">Before</small>${box("b" + i, x.b, "Before, " + x.f.name)}<small class="mut">After</small>` : ""}${box("a" + i, x.a, (s.jar ? "After, " : "The scale shows, ") + x.f.name)}${s.jar ? "</span>" : ""}</div>${out(i)}</li>`).join("");
    sum();
  };
  const find = () => { const t = $("iq")?.value.trim(); if (t == null) return; hits = t ? findAll(t, 12).list : []; $("ires").innerHTML = hitList(hits, t); };
  draw(); pickMeal($("f"), v => { m = v; }); if (kept) $("over").onclick = () => { setDraft("bowl"); bowl(); };
  $("f").addEventListener("input", e => { const k = e.target.dataset.k; if (e.target.id === "iq") return find(); if (k === "empty") s.empty = e.target.value; else if (k) L()[+k.slice(1)][k[0]] = e.target.value; sum(); keep(); });
  $("f").addEventListener("click", e => { const j = e.target.closest("[data-jar]"), x = e.target.closest("[data-x]"), h = e.target.closest("[data-hit]");
    if (j) { s.jar = +j.dataset.jar; $("fErr").textContent = ""; draw(); keep(); }
    if (x) { L().splice(+x.dataset.x, 1); draw(); keep(); $("iq").focus(); }
    if (h) { const { words, ...f } = hits[+h.dataset.hit]; L().push({ f, a: "", b: "" }); $("iq").value = ""; find(); draw(); keep(); (!s.jar && !s.empty ? $("b_empty") : $((s.jar ? "b_b" : "b_a") + (L().length - 1))).focus(); } });
  $("f").addEventListener("keydown", e => { if (e.key !== "Enter" || e.target.tagName !== "INPUT") return; e.preventDefault(); if (e.target.id === "iq") $("ires").querySelector("[data-hit]")?.click(); else { const xs = [...$("ing").querySelectorAll("input")]; (xs[xs.indexOf(e.target) + 1] || $("iq")).focus(); } });
  $("f").onsubmit = e => { e.preventDefault(); const bad = (id, t) => { $("fErr").textContent = t; $(id).focus(); }, xs = L(), w = xs.findIndex((x, i) => !grams(i));
    if (!xs.length) return bad("iq", "Add at least one food."); if (!s.jar && numIn(s.empty) == null) return bad("b_empty", "Empty bowl: type what the scale shows. If you set the scale to zero, type 0.");
    if (w >= 0) return bad("b_a" + w, s.jar ? `${xs[w].f.name}: the jar must weigh less after than before.` : `${xs[w].f.name}: the scale must show more than ${ends(w)[1] || "before"} g.`);
    const rows = xs.map((x, i) => Object.assign(entry(i), { food: keepFood(x.f).id || "" })); close(); setDraft("bowl"); addAll(rows, m, d); };
}
/* ---- the person's own meals that fit what is left today ---- */
const LITTLE = 150;   // with less than this left, no number and no "fits": the app never says "do not eat"
const oneKcal = x => { const t = x.serves ? share(x.items, 1 / x.serves) : total(x.items); return plus(t, "kcal") ? null : t.kcal; };
function fits() {
  if (!shown("target")) return null; const xs = Store.list("meals").filter(x => x.items.length).map(x => ({ x, k: oneKcal(x) })); if (!xs.length) return null;
  const t = dayTotals(today()).t, left = dayKcal(today()) - (t?.kcal || 0), low = left < LITTLE; for (const y of xs) y.ok = !low && y.k != null && y.k <= left;
  return { left, low, most: t && plus(t, "kcal") ? "Up to " : "", n: xs.filter(y => y.ok).length, xs: xs.sort((a, b) => b.ok - a.ok || (a.ok ? b.k - a.k : (a.k ?? 1e9) - (b.k ?? 1e9)) || a.x.name.localeCompare(b.x.name)) };
}
function fitTile() {
  const f = fits(); if (!f) return "";
  return `<button type="button" class="ti" data-act="fit" style="--sc:var(--c0)"><span class="hd">What can I have?</span><span class="tn">${f.low ? "Your meals" : `${f.most}${fmt(Math.round(f.left))} kcal left`}<small>${f.low || !f.n ? "Tap to see your saved meals." : `${f.n} of your meals fit${f.n === 1 ? "s" : ""}.`}</small></span></button>`;
}
function fit() {
  const f = fits(); if (!f) return; meal = mealNow();
  open(`${head("What can I have?")}${f.low ? "" : `<div class="big">${f.most}${fmt(Math.round(f.left))} <small>kcal left today</small></div>`}<ul class="list">${f.xs.map(({ x, k, ok }) => `<li><button class="item" type="button" data-act="${x.serves ? "recipe" : "usemeal"}" data-id="${esc(x.id)}"><i class="dot${ok ? " on" : ""}" aria-hidden="true"></i><span><b>${esc(x.name)}</b><span>${ok ? "Fits · " : ""}${x.serves ? "1 portion" : `${x.items.length} food${x.items.length === 1 ? "" : "s"}`}</span></span>${k == null ? "" : `<span class="k">${fmt(k)} kcal</span>`}</button></li>`).join("")}</ul>`);
}

/* ---- recipes ----
   A recipe is a saved meal with a number of portions. One portion is logged as one food, so a pot of ten things is one line. */
/* A recipe that is not saved yet stays on the device, so a tap beside the window, a new sign-in or a reload does not lose it. */
const drafts = () => Store.get("drafts", {}), setDraft = (id, s) => { const d = drafts(); if (s) d[id] = s; else delete d[id]; Store.set("drafts", d); };
const half = n => String(n).replace(/^0?\.5$/, "½").replace(/\.5$/, "½");
const pickMeal = (box, set) => box.addEventListener("click", e => { const b = e.target.closest("[data-m]"); if (b) { set(b.dataset.m); for (const y of box.querySelectorAll("[data-m]")) y.setAttribute("aria-pressed", y === b); } });
const mealChips = m => `<div class="chips four" role="group" aria-label="Meal">${MEALS.map((y, i) => `<button type="button" data-m="${y}" aria-pressed="${y === m}">${MEAL_I[i]}${y}</button>`).join("")}</div>`;
/* The weight that is logged is the cooked weight when the person weighed the pot, because that is what is on the plate. */
const portion = (r, n) => { const x = share(r.items, n / r.serves), out = Object.assign({ name: r.name, src: "My recipe", food: r.id }, x, r.cooked > 0 ? { g: r.cooked * n / r.serves } : {}); out.g = Math.max(.1, Math.round(out.g * 10) / 10); return out; };
/* now = the recipe with a food swapped, for this time only. It has no id, so the vitamins do not count the food that was taken out. */
function recipe(id, now) {
  const saved = Store.find("meals", id), d = day; if (!saved) return; const r = now?.r || saved; let n = now?.n || 1, m = now?.m || meal || mealNow();
  open(`${head(r.name)}<form id="f" novalidate><div class="hand"><div><b>Portions you eat</b><span>The recipe makes ${r.serves}</span></div><button class="sq" type="button" data-n="-0.5" aria-label="Half a portion less">−</button><output id="n" aria-label="Portions"></output><button class="sq" type="button" data-n="0.5" aria-label="Half a portion more">+</button></div>${r.cooked > 0 ? `<label for="pg" style="margin-top:10px">Or weigh what is on your plate (g)<input class="in" id="pg" inputmode="decimal" autocomplete="off"></label>` : ""}<p class="err" id="fErr" role="alert"></p><div id="sum"></div>
    <p class="mut" style="margin-top:10px">Add to ${esc(dayIn(d))}:</p>${mealChips(m)}<div class="row"><button class="btn">Add</button></div>${r === saved ? `<div class="row"><button class="btn alt" type="button" id="cook">I cooked this</button><button class="btn alt" type="button" id="ahead">Plan it for more days</button></div>` : ""}</form>
    ${r === saved ? "" : `<div class="note"><b>Changed for this time.</b> Your saved recipe stays as it was. <button class="link" type="button" id="undo">Put it back</button></div>`}<h2 style="margin-top:18px">What goes in</h2><ul class="list" id="ing">${r.items.map((i, k) => `<li><span class="item"><span><b>${esc(i.name)}</b><span>${gramsText(i)}</span></span></span><button class="btn alt sw1" type="button" data-swap="${k}" aria-label="Swap ${esc(i.name)}">Swap</button></li>`).join("")}</ul><button class="btn alt full" type="button" id="buy" style="margin-top:10px">Put the foods on my shopping list</button>${r.steps ? `<h2 style="margin-top:18px">Steps</h2><p class="steps">${esc(r.steps)}</p>${r === saved ? `<button class="btn full" type="button" id="go" style="margin-top:10px">Cook one step at a time</button>` : ""}` : ""}<div class="row"><button class="btn alt" type="button" id="rm">Delete</button><button class="btn alt" type="button" id="give">Share</button><button class="btn alt" type="button" id="ed">Edit</button></div>${phoBtn(mealPho(saved))}`);
  $("pho").onclick = () => photo(mealPho(saved), saved.name, () => recipe(id, { r, n, m }));
  $("give").onclick = () => shareRecipe(saved); $("buy").onclick = () => toShop(r);
  const draw = () => { $("n").textContent = half(Math.round(n * 100) / 100); const x = portion(r, n); $("sum").innerHTML = numbers() ? `<div class="big">${fmt(x.kcal)} <small>kcal</small></div>${tiles(x)}` : ""; };
  draw(); pickMeal($("f"), v => { m = v; });
  $("f").addEventListener("click", e => { const b = e.target.closest("[data-n]"); if (b) { n = Math.min(r.serves, Math.max(.5, Math.round(n * 2) / 2 + +b.dataset.n)); if ($("pg")) $("pg").value = ""; $("fErr").textContent = ""; draw(); } });
  const plate = () => { const t = $("pg")?.value.trim(); if (!t) return true; const g = numIn(t); if (!(g >= 1 && g <= r.cooked)) return false; n = g / r.cooked * r.serves; return true; };
  if ($("pg")) $("pg").oninput = () => { if (!$("pg").value.trim()) n = 1; if (plate()) { $("fErr").textContent = ""; draw(); } };
  if (r === saved) { $("ahead").onclick = () => planAhead(r); $("cook").onclick = () => { close(); cooked(r); }; if ($("go")) $("go").onclick = () => { ringOn(); cook(id); }; } else { $("undo").onclick = () => recipe(id, { n, m }); Fx.roll([...$("sum").querySelectorAll(".big,b")]); }
  $("ing").onclick = e => { const b = e.target.closest("[data-swap]"); if (!b) return; const k = +b.dataset.swap, i = r.items[k];
    pickFood("Swap " + i.name, `Your new food goes in at the same weight, ${fmt(i.g)} g.`, t => t ? findAll(t, 12).list : recent().filter(f => f.id !== i.food).slice(0, 8), f => { const swaps = Object.assign({}, r.swaps, { [k]: f.name }), items = r.items.slice(); items[k] = Object.assign({ name: f.name, src: f.src, food: f.id || "", g: i.g }, forGrams(f, i.g));
      recipe(id, { n, m, r: Object.assign({}, r, { id: "", name: `${saved.name}, with ${Object.values(swaps).join(", ")}`, items, swaps }) }); }, `<div class="row"><button class="btn alt" type="button" id="back">Back</button></div>`).then(() => { $("back").onclick = () => recipe(id, { n, m, r }); }); };
  $("ed").onclick = () => editRecipe(saved);
  $("rm").onclick = () => { close(); Store.put("meals", Object.assign({}, saved, { gone: true })); toast("Deleted. Days you logged keep it.", () => Store.put("meals", Object.assign({}, saved, { gone: false }))); };
  $("f").onsubmit = e => { e.preventDefault(); if (!r.items.length) { $("fErr").textContent = "This recipe has no foods. Tap Edit to add them."; return; } if (!plate()) { $("fErr").textContent = `Type grams from 1 to ${fmt(r.cooked)}, the weight of the whole pot.`; return $("pg").focus(); } close(); addAll([portion(r, n)], m, d); };
}
/* ---- a recipe as a code or a link ----
   All of it is in the text after "#", which a browser does not send to a server. A food of the app goes as its id and grams, so the code stays small. */
const pipe = async (bytes, by) => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(by)).arrayBuffer());
async function packRecipe(r, steps, salt = 0) {
  const items = r.items.map(i => { const f = byId.get(i.food); return f && sameFood(f, i) ? [f.id, i.g] : [0, i.g, i.name, i.src, /^off:/.test(i.food) ? i.food : "", ...Food.NUTS.map(k => i[k])]; });
  const bytes = await pipe(new TextEncoder().encode(JSON.stringify([1, r.name, r.serves, r.cooked, steps ? r.steps : "", items, salt])), new CompressionStream("deflate-raw"));
  return location.origin + location.pathname + "#got/" + btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
async function unpackRecipe(text) {
  if (text.length > 8000) return null;
  const raw = await pipe(Uint8Array.from(atob(text.replace(/-/g, "+").replace(/_/g, "/")), c => c.charCodeAt(0)), new DecompressionStream("deflate-raw")); if (raw.length > 60000) return null;
  const [v, name, serves, cooked, steps, items] = JSON.parse(new TextDecoder().decode(raw)), str = (t, n) => typeof t === "string" ? t.trim().slice(0, n) : "", num = (n, max) => typeof n === "number" && n >= 0 && n <= max;
  if (v !== 1 || !str(name, 60) || !Number.isInteger(serves) || serves < 1 || serves > 50 || !Array.isArray(items) || !items.length || items.length > 100) return null;
  const xs = items.map(i => { if (!Array.isArray(i) || !num(i[1], 20000) || !i[1]) return null; const g = i[1]; if (i[0]) { const f = byId.get(i[0]); return f ? Object.assign({ name: f.name, src: f.src, food: f.id, g }, forGrams(f, g)) : null; }
    const vals = Food.NUTS.map((k, n) => i[5 + n]); return str(i[2], 300) && vals.every((x, n) => num(x, 2e5) || x === null && Food.NUTS[n] === "fib") ? Object.assign({ name: str(i[2], 300), src: str(i[3], 60), food: /^off:\d{8,14}$/.test(i[4]) ? i[4] : "", g }, Object.fromEntries(Food.NUTS.map((k, n) => [k, vals[n]]))) : null; });
  return xs.includes(null) ? null : { name: str(name, 60), serves, cooked: num(cooked, 50000) && cooked >= 10 ? cooked : null, steps: str(steps, 2000), items: xs };
}
async function shareRecipe(r) {
  open(`${head("Share " + r.name)}<p role="status">Making the code…</p>`); const here = $("dlg").firstElementChild; let all = "", part = "", code = null;
  try { await loadGeneric(); all = await packRecipe(r, true); part = all.length > 900 && r.steps ? await packRecipe(r) : all; if (part.length <= 900) for (let n = 0; n < 8 && !(code?.reads === 3); n++) { const c = await Brand.qr(n ? await packRecipe(r, part === all, n) : part); if (!code || c.reads > code.reads) code = c; } } catch (_) {}
  if (!here.isConnected || !$("dlg").open) return;
  if (!all) return open(`${head("Share " + r.name)}<div class="note">This browser cannot make the code. Update the phone, then try again.</div>`);
  open(`${head("Share " + r.name)}${code ? `<svg class="qr" viewBox="0 0 ${code.n} ${code.n}" shape-rendering="crispEdges" role="img" aria-label="QR code of this recipe"><path d="${code.d}"/></svg><div class="note"><b>On the other phone:</b> open Gym Nut Kitchen, tap the barcode button and hold the camera over this code.${part !== all ? " The steps are too long for the code. The link has them." : ""}</div>` : `<div class="note">This recipe is too big for a code. Send the link: it has everything.</div>`}
    <div class="row"><button class="btn${code ? " alt" : ""}" type="button" id="send">Send as a link</button></div><p class="mut" style="margin-top:10px">Only the recipe goes with it: name, foods, portions and steps.</p>`);
  $("send").onclick = async () => { try { if (navigator.share) await navigator.share({ title: r.name, url: all }); else { await navigator.clipboard.writeText(all); toast("Link copied."); } } catch (e) { if (e.name !== "AbortError") toast("This browser cannot share the link."); } };
}
async function got(text) {
  open(`${head("A recipe for you")}<p role="status">Opening the recipe…</p>`); const here = $("dlg").firstElementChild; let r = null; await loadGeneric(); try { r = generic && await unpackRecipe(text); } catch (_) {}
  if (!here.isConnected || !$("dlg").open) return;
  if (!r) return open(`${head("A recipe for you")}<div class="note">The app cannot read this recipe. The link can be cut off, or the app needs an update. Close the app, open it again, and try once more.</div>`);
  const key = x => JSON.stringify([x.name, x.serves, x.steps, x.items.map(i => [i.name, i.g, i.kcal])]), mine = Store.list("meals").find(x => key(x) === key(r)), one = portion(Object.assign({ id: "" }, r), 1);
  open(`${head(r.name)}<p class="mut">${r.serves === 1 ? "1 portion" : `${r.serves} portions. The numbers are for one.`}</p>${numbers() ? `<div class="big">${fmt(one.kcal)} <small>kcal</small></div>${tiles(one)}` : ""}<h2 style="margin-top:18px">What goes in</h2><ul class="list">${r.items.map(i => `<li><span class="item"><span><b>${esc(i.name)}</b><span>${gramsText(i)}</span></span></span></li>`).join("")}</ul>${r.steps ? `<h2 style="margin-top:18px">Steps</h2><p class="steps">${esc(r.steps)}</p>` : ""}<div class="row"><button class="btn" type="button" id="gotIt">${mine ? "Open my copy" : "Save in my recipes"}</button></div>`);
  $("gotIt").onclick = () => { close(); if (mine) return recipe(mine.id); const [x] = Store.put("meals", r); recipe(x.id); toast("Saved in Meals."); };
}
/* ---- cooking: one step at a time, or all foods ready together ----
   A web page cannot ring when it is closed, so the screen stays on while one of these windows is open. */
let ring = null, awake = null, beat = 0, cooking = null, oven = null;
const ringOn = () => { try { ring ||= new (window.AudioContext || window.webkitAudioContext)(); ring.resume(); } catch (_) {} };
const ding = () => { navigator.vibrate?.([200, 100, 200]); try { for (const at of [0, .5, 1]) { const o = ring.createOscillator(), v = ring.createGain(); o.frequency.value = 880; v.gain.value = .15; o.connect(v); v.connect(ring.destination); o.start(ring.currentTime + at); o.stop(ring.currentTime + at + .3); } } catch (_) {} };
const stayOn = async () => { if (awake || !beat || document.hidden) return; try { const l = await navigator.wakeLock.request("screen"); if (!beat) return l.release(); awake = l; l.addEventListener("release", () => { awake = null; }); } catch (_) {} };
const cookStop = () => { clearInterval(beat); beat = 0; awake?.release(); };
const cookGo = tick => { clearInterval(beat); beat = setInterval(tick, 500); tick(); stayOn(); };
document.addEventListener("visibilitychange", stayOn);
const mmss = ms => { const t = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, "0")}`; };
const stepsOf = t => { const ls = String(t || "").split(/\n+/).map(x => x.trim()).filter(Boolean); return (ls.length > 1 ? ls : (ls[0] || "").split(/(?<=[a-z)]{2}[.!])\s+(?=[A-Z]|\d+[.)]\s)/)).map(x => x.replace(/^(?:step\s*)?\d+\s*[.):]\s*/i, "").trim()).filter(Boolean); };
const minsOf = t => { const m = /\b(half an|an?|\d+(?:[.,]\d+)?)\s*(?:(?:-|–|to)\s*\d+\s*)?(min(?:ute)?s?|hours?|hrs?)\b(?:\s*(?:and\s*)?(\d+)\s*min)?/i.exec(t); if (!m) return 0; const n = /half/i.test(m[1]) ? .5 : /^a/i.test(m[1]) ? 1 : numIn(m[1]); return Math.min(600, Math.round(n * (/^h/i.test(m[2]) ? 60 : 1) + +(m[3] || 0))); };
const PLAIN = new Set(Food.keys("white fresh dried red green low fat raw cooked whole black").concat("no", "with"));
const foodsIn = (step, items) => { const said = Food.keys(step); return items.filter(i => Food.keys(i.name.split(",")[0]).some(k => k.length > 2 && !PLAIN.has(k) && said.includes(k))); };
function cook(id) {
  const r = Store.find("meals", id), S = r ? stepsOf(r.steps) : []; if (!S.length) return;
  if (cooking?.id !== id) cooking = { id, at: 0, ends: {}, rang: {} };
  const C = cooking, i = C.at = Math.min(C.at, S.length - 1), min = minsOf(S[i]), has = foodsIn(S[i], r.items), last = i === S.length - 1;
  open(`${head(r.name)}<div class="mh"><h3>Step ${i + 1} of ${S.length}</h3><b class="k" id="ckT" role="timer"></b></div>${min ? `<span class="pgr ckb"><i id="ckB"></i></span>` : ""}<p class="ckt">${esc(S[i])}</p>${has.length ? `<div class="ckf">${has.map(x => `<span>${esc(x.name)}, ${fmt(x.g)} g</span>`).join("")}</div>` : ""}<p class="note" id="ckO" role="timer" hidden></p>
    ${last && r.serves > 1 ? `<label class="tick"><input type="checkbox" id="ckF" checked> The rest goes in my fridge</label>` : ""}<div class="row">${i ? `<button class="btn alt" type="button" id="ckP">Back</button>` : ""}${min ? `<button class="btn alt" type="button" id="ckS"></button>` : ""}</div><div class="row"><button class="btn" type="button" id="ckN">${last ? "I ate 1 portion" : "Next step"}</button></div><p class="mut" style="margin-top:10px">Keep this window open. The timer cannot ring when it is closed.</p>`);
  const go = to => { C.at = to; cook(id); };
  if (i) $("ckP").onclick = () => go(i - 1);
  if (min) $("ckS").onclick = () => { ringOn(); if (C.ends[i]) { delete C.ends[i]; delete C.rang[i]; } else C.ends[i] = Date.now() + min * 6e4; tick(); };
  $("ckN").onclick = () => { if (!last) return go(i + 1); cooking = null; const back = [usedUp(r), $("ckF")?.checked && setPot(id, potOf(r))]; close(); addAll([portion(r, 1)], mealNow(), today(), null, () => back.forEach(f => f && f())); };
  const tick = () => {
    if (!$("ckT")) return cookStop(); const now = Date.now(), end = C.ends[i];
    for (const k in C.ends) if (C.ends[k] <= now && !C.rang[k]) { C.rang[k] = 1; ding(); }
    if (min) { $("ckT").textContent = !end ? min + " min" : end > now ? mmss(end - now) : "Time is up"; $("ckB").style.width = (end ? Math.min(100, 100 - (end - now) / min / 600) : 0) + "%"; $("ckS").textContent = end ? "Stop the timer" : `Start ${min} min`; }
    const say = Object.keys(C.ends).filter(k => +k !== i).map(k => `Step ${+k + 1}: ${C.ends[k] > now ? mmss(C.ends[k] - now) : "time is up"}`).join(" · "); if ($("ckO").textContent !== say) $("ckO").textContent = say; $("ckO").hidden = !say;
  };
  cookGo(tick);
}
function together(name, items) {
  const key = items.map(x => x.name).join("|"), kept = Store.get("mins", {}); if (oven?.key !== key || oven.eat < Date.now() - 6e5) oven = { key, on: false, eat: 0, rang: {}, rows: items.map(x => ({ name: x.name, min: kept[x.name] || 0 })) };
  const O = oven, five = t => Math.ceil(t / 3e5) * 3e5, most = () => Math.max(0, ...O.rows.map(x => x.min)), soon = () => five(Date.now() + most() * 6e4), hm = t => new Date(t).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
  open(`${head("Ready at the same time")}<div class="hand"><div><b>Eat at</b><span>${esc(name)}</span></div><button class="sq" type="button" data-e="-5" aria-label="5 minutes earlier">−</button><output id="ovE" aria-label="Eat at"></output><button class="sq" type="button" data-e="5" aria-label="5 minutes later">+</button></div>
    <div class="ov" id="ov">${O.rows.map((x, i) => `<div><b>${esc(x.name)}</b><span id="ova${i}"></span><label><input class="in" id="ovm${i}" data-i="${i}" inputmode="numeric" autocomplete="off" value="${x.min || ""}" aria-label="Minutes for ${esc(x.name)}"> min</label><div class="ovt"><i id="ovb${i}"></i><u hidden></u></div></div>`).join("")}</div><p class="err" id="fErr" role="alert"></p><p class="note" id="ovS" role="timer" hidden></p><div class="row"><button class="btn" type="button" id="ovGo"></button></div><p class="mut" style="margin-top:10px">Type how long each food cooks. Keep this window open: it cannot ring when it is closed.</p>`);
  const draw = () => {
    const now = Date.now(), long = most(), from = O.eat - long * 6e4; if (!O.on) O.eat = Math.max(O.eat, soon());
    $("ovE").textContent = hm(O.eat); $("ovGo").textContent = O.on ? "Stop" : "Start"; for (const b of $("dlg").querySelectorAll("[data-e]")) b.disabled = O.on || +b.dataset.e < 0 && O.eat - 3e5 < soon();
    O.rows.forEach((x, i) => { $("ova" + i).textContent = x.min ? "Start " + hm(O.eat - x.min * 6e4) : "Not cooked"; $("ovb" + i).style.width = (long ? x.min / long * 100 : 0) + "%"; $("ovm" + i).disabled = O.on; });
    for (const u of $("ov").querySelectorAll("u")) { u.hidden = !O.on || now < from; u.style.left = Math.min(100, Math.max(0, (now - from) / long / 600)) + "%"; }
    if (!O.on) { $("ovS").hidden = true; return; }
    const at = [...O.rows.filter(x => x.min).map(x => ({ t: O.eat - x.min * 6e4, say: x.name })), { t: O.eat, end: 1 }].sort((a, b) => a.t - b.t), done = at.filter(x => x.t <= now), next = at.find(x => x.t > now), lately = done.filter(x => x.t === done[done.length - 1].t);
    for (const x of done) if (!O.rang[x.t]) { O.rang[x.t] = 1; ding(); }
    const say = !next ? "All ready. Eat." : (done.length ? `Now: ${lately.map(x => x.say).join(", ")}. ` : "") + (next.end ? `All ready in ${mmss(next.t - now)}.` : `Next: ${at.filter(x => x.t === next.t).map(x => x.say).join(", ")} in ${mmss(next.t - now)}.`);
    $("ovS").hidden = false; $("ovS").textContent = say;
  };
  $("dlg").querySelectorAll("[data-e]").forEach(b => { b.onclick = () => { O.eat += b.dataset.e * 6e4; draw(); }; });
  $("ov").oninput = e => { const x = O.rows[+e.target.dataset.i], n = numIn(e.target.value) || 0; if (n > 600) { $("fErr").textContent = "Type 600 minutes or less."; return; } const was = O.eat === soon(); x.min = Math.round(n); if (was) O.eat = 0; Store.set("mins", Object.assign(Store.get("mins", {}), { [x.name]: x.min })); $("fErr").textContent = ""; draw(); };
  $("ovGo").onclick = () => { ringOn(); if (!most()) { $("fErr").textContent = "Type the minutes for one food first."; $("ovm0").focus(); return; } O.on = !O.on; O.rang = {}; draw(); };
  cookGo(() => $("ovE") ? draw() : cookStop());
}
/* ---- what is left of a pot ----
   One pot for each recipe, on this device. What is left = the portions it made, less what the log has of it since then, so Undo and Delete are right by themselves.
   shortcut: not in the sheet, a "Kitchen fridge" tab when somebody cooks with two devices.
   Days: the UK advice on GOV.UK, 48 hours for leftovers and 24 hours for rice. */
const FRIDGE = "https://www.gov.uk/government/publications/how-to-chill-freeze-and-defrost-food-safely/how-to-chill-freeze-and-defrost-food-safely";
const eatenOf = (id, from, g) => Store.list("log").filter(x => x.food === id && x.day >= from && !isPlan(x)).reduce((n, x) => n + x.g / g, 0);
const potOf = r => ({ id: r.id, day: today(), n: r.serves, g: portion(r, 1).g, was: eatenOf(r.id, today(), portion(r, 1).g), keep: [r.name, ...r.items.map(i => i.name)].some(t => /\brice\b/i.test(t)) ? 1 : 2 });
const pots = () => Store.get("pots", []).map(p => { const r = Store.find("meals", p.id); return r && !r.gone && Object.assign({}, p, { r, left: Math.round((p.n - Math.max(0, eatenOf(p.id, p.day, p.g) - p.was)) * 2) / 2, by: p.ice ? "" : addDays(p.day, p.keep) }); })
  .filter(p => p && p.left > 0).sort((x, y) => (x.by || "9") < (y.by || "9") ? -1 : 1);
const setPot = (id, p) => { const was = Store.get("pots", []); Store.set("pots", was.filter(x => x.id !== id).concat(p || [])); render(true); return () => { Store.set("pots", was); render(true); }; };
function cooked(r) { const a = usedUp(r), b = setPot(r.id, potOf(r)), undo = () => { a(); b(); }; toast(`In your fridge: ${r.serves} portion${r.serves === 1 ? "" : "s"}.`, undo); }
const longDay = d => d === today() ? "today" : d === addDays(today(), 1) ? "tomorrow" : d === addDays(today(), -1) ? "yesterday" : dateOf(d) > dateOf(addDays(today(), -7)) ? "on " + dateOf(d).toLocaleDateString("en-GB", { weekday: "long" }) : "on " + dayName(d);
const potSay = p => p.ice ? "In the freezer" : p.by < today() ? `Cooked ${longDay(p.day)}, past the ${p.keep === 1 ? "1 day" : "2 days"} for the fridge` : `Cooked ${longDay(p.day)}, eat by ${longDay(p.by).replace("on ", "")}`;
const fridge = (xs, t) => `<section class="card pots" aria-label="${t}"><div class="mh"><h2>${t}</h2><span class="k">portions left</span></div>${xs.map(p => `<div class="pot1"><button type="button" class="pn" data-act="pot" data-id="${esc(p.id)}">${esc(p.r.name)}<small${!p.ice && p.by < today() ? ` class="late"` : ""}>${potSay(p)}</small></button><b role="img" aria-label="${p.left} left">${half(p.left)}</b>${!p.ice && p.by < today() ? `<button type="button" class="btn alt" data-act="potout" data-id="${esc(p.id)}" aria-label="Remove ${esc(p.r.name)}">Remove</button>` : `<button type="button" class="btn" data-act="eatone" data-id="${esc(p.id)}" aria-label="Eat ${p.left < 1 ? "half a" : "one"} portion of ${esc(p.r.name)}">Eat ${p.left < 1 ? "½" : "one"}</button>`}</div>`).join("")}<p class="mut">UK food advice: eat leftovers within 2 days, and rice within 1 day. <a href="${FRIDGE}" target="_blank" rel="noopener">Read it</a></p></section>`;
function eatOne(id) { const p = pots().find(x => x.id === id); if (p) addAll([portion(p.r, Math.min(1, p.left))], mealNow(), today()); }
function takeOut(id) { const undo = setPot(id); toast("Removed from your fridge.", undo); }
function pot(id) {
  const p = pots().find(x => x.id === id); if (!p) return; let n = p.left;
  open(`${head(p.r.name)}<form id="f"><p>${potSay(p)}.</p><div class="hand"><div><b>Portions left</b><span>Change it when somebody else ate some</span></div><button class="sq" type="button" data-n="-0.5" aria-label="Half a portion less">−</button><output id="n" aria-label="Portions left"></output><button class="sq" type="button" data-n="0.5" aria-label="Half a portion more">+</button></div>
    <label class="tick"><input type="checkbox" id="ice" ${p.ice ? "checked" : ""}> It is in the freezer</label>${p.ice ? `<p class="mut">After it has thawed, eat it within 24 hours.</p>` : ""}<div class="row"><button class="btn alt" type="button" id="out">Remove</button><button class="btn">Save</button></div></form>`);
  const draw = () => { $("n").textContent = half(n); }; draw();
  $("f").onclick = e => { const b = e.target.closest("[data-n]"); if (b) { n = Math.min(50, Math.max(.5, n + +b.dataset.n)); draw(); } };
  $("out").onclick = () => { close(); takeOut(id); };
  $("f").onsubmit = e => { e.preventDefault(); const ice = $("ice").checked, kept = Store.get("pots", []).find(x => x.id === id); close();
    const out = p.ice && !ice; setPot(id, Object.assign({}, kept, { ice, n: kept.n + n - p.left }, out ? { day: today(), keep: 1, n, was: eatenOf(id, today(), p.g) } : {})); toast("Saved."); };
}
/* ---- food at home ----
   Raw foods and packets, on this device, like the pots. An amount goes down when the same food is logged. g is null when the person did not say how much. */
const short = Home.label, soonest = (x, y) => (x.by || "9") < (y.by || "9") ? -1 : (x.by || "9") > (y.by || "9") ? 1 : x.name.localeCompare(y.name);
const atHome = () => Share.on ? Share.rows("home").map(x => { const m = bagNote[x.key]; return Object.assign({}, x.food, { id: x.key, name: x.name, g: x.g, left: x.g, by: x.day, day: today(), was: 0 }, m && m.g === x.g && m.by === x.day ? { prev: m.prev, bag: m.bag } : {}); }).sort(soonest) : Store.get("home", []).map(x => Object.assign({}, x, { left: x.g == null ? null : Math.round(x.g - Math.max(0, eatenOf(x.id, x.day, 1) - x.was)) })).filter(x => x.left == null || x.left > 0).sort(soonest);
/* Undo puts back only the foods that this change touched. A finished food stays 60 days, so that Undo or Delete in the log can bring it back. */
let bagNote = {};   // with a shared list: what a food was before a tick in Shop, until it changes again
const asShared = xs => xs.map(x => ({ key: x.id, name: x.name, food: x, g: x.g, day: x.by || "" })), drawHome = () => { if (route === "meals") render(true); };
const setHome = f => { if (Share.on) { const was = atHome(), now = f(was.map(x => Object.assign({}, x))), back = Share.change("home", asShared(was), asShared(now)); for (const x of now) if (x.prev !== undefined) bagNote[x.id] = { g: x.g, by: x.by || "", prev: x.prev, bag: x.bag }; drawHome(); return () => { back(); drawHome(); }; }
  const was = Store.get("home", []), live = new Set(atHome().map(x => x.id)), now = f(was.filter(x => live.has(x.id) || x.day > addDays(today(), -60)).map(x => Object.assign({}, x))), of = (xs, id) => xs.find(x => x.id === id), draw = () => { if (route === "meals") render(true); };
  const ids = [...new Set(was.concat(now).map(x => x.id))].filter(id => JSON.stringify(of(was, id)) !== JSON.stringify(of(now, id))); Store.set("home", now); draw();
  return () => { Store.set("home", Store.get("home", []).filter(x => !ids.includes(x.id)).concat(ids.map(id => of(was, id)).filter(Boolean))); draw(); }; };
const homeRow = (f, g, by = "") => Object.assign({}, ...["id", "name", "src", "code", "por", "porG", ...Food.NUTS].map(k => ({ [k]: f[k] ?? null })), { g, by, day: today(), was: eatenOf(f.id, today(), 1) });
/* More of a food that is there: the amounts join and the earliest date stays. What is past its date does not join. bag: the row as it was before a tick in Shop. */
const putHome = (f, g, by, bag) => setHome(a => { const before = a.find(x => x.id === f.id), had = good().find(x => x.id === f.id), left = had?.left; if (before) { delete before.prev; delete before.bag; }
  return a.filter(x => x !== before).concat(Object.assign(homeRow(f, had && left == null ? null : g == null ? left ?? null : g + (left || 0), [by, had?.by].filter(Boolean).sort()[0]), bag ? { prev: before || null, bag: g } : {})); });
const usedUp = r => setHome(a => a.map(x => { const g = r.items.filter(i => i.food === x.id).reduce((n, i) => n + i.g, 0); return g && x.g != null ? Object.assign(x, { g: x.g - g, prev: undefined, bag: undefined }) : x; }));
const homeUnit = f => { const u = Food.units(f)[0]; return u && /\b(egg|slice|roll|wrap|bagel|pitta|naan|rasher|sausage|avocado|banana|apple|orange|potato)$/.test(u.one) ? u : null; };
const leftSay = x => {   // safe to put in the page
  const u = homeUnit(x), n = u && Math.round(x.left / u.g * 2) / 2; return x.left == null ? "some" : u ? `${half(n)} ${esc(Food.many(n, u.one))}` : `${fmt(x.left)} g`; };
const byDay = d => { const n = Math.round((dateOf(d) - dateOf(today())) / 864e5); return n < 0 ? "Past its date" : n < 2 ? `Eat ${n ? "by tomorrow" : "today"}` : "Eat by " + dateOf(d).toLocaleDateString("en-GB", n < 7 ? { weekday: "long" } : { day: "numeric", month: "short" }); };
const old = x => x.by && x.by < today(), good = () => atHome().filter(x => !old(x));
/* The numbers for a food that is known by its id, or only by a name such as "Milk". */
const foodOf = (id, name) => { const same = x => id && x.food === id && x.g > 0, row = findFood(id) || [...Store.list("meals").flatMap(m => m.serves && m.id === id ? [] : m.items), ...Store.list("log").filter(x => x.src !== "My recipe")].find(same); return row && (row.food ? perHundred(row) : row) || findFood(Home.typed(name)?.food); };
const homeCard = () => { const xs = atHome(), full = x => xs.some(y => y !== x && short(y.name) === short(x.name)) ? x.name : short(x.name);
  return `<section class="card lz" aria-label="Food at home"><div class="mh"><h2>Food at home</h2><button type="button" class="btn alt" data-act="homeadd">Add food</button></div>${xs.map(x => `<div class="lzr"><button type="button" class="pn" data-act="homeedit" data-id="${esc(x.id)}">${esc(full(x))}<small${old(x) ? ` class="late"` : ""}>${x.by ? byDay(x.by) : "Add its date"}</small></button><b>${leftSay(x)}</b>${old(x) ? `<button type="button" class="sq" data-act="homeout" data-id="${esc(x.id)}" aria-label="Take out: ${esc(short(x.name))}">×</button>` : `<button type="button" class="sq go" data-act="homeeat" data-id="${esc(x.id)}" aria-label="Eat: ${esc(short(x.name))}">+</button>`}</div>`).join("") || `<p>Add what you have, or tick a food in Shop. Then you see here what you can make. After you cook a recipe, tap <b>I cooked this</b>, and the portions that are left show here too.</p>`}${shareBtn("margin-top:10px")}</section>`; };
let allIdeas = false;
const canCard = () => { const xs = atHome(), no = Onboard.banned({ leave: [], ...answers() }), can = Home.canMake(good(), Store.list("meals")).filter(x => x.m || !Home.holds(x, no)); if (!xs.length) return "";
  return `<section class="card lz" aria-label="What you can make"><h2>What you can make</h2>${can.slice(0, allIdeas ? 99 : 6).map(x => `<div class="lzr mk"><button type="button" class="pn" data-act="${!x.m ? "idea" : x.m.serves ? "recipe" : "usemeal"}" data-id="${x.m ? esc(x.m.id) : x.i}">${esc(x.name)}<small>${x.miss.length ? `Missing: ${esc(x.miss.map(p => p.label.toLowerCase()).join(", "))}` : "You have it all"}</small></button><span class="pie" style="--p:${100 - x.miss.length / x.n * 100}%" role="img" aria-label="${x.n - x.miss.length} of ${x.n} foods"><b>${x.n - x.miss.length}/${x.n}</b></span></div>`).join("") || `<p>No meal in the app uses these foods yet.</p>`}<div class="row">${can.length > 6 ? `<button type="button" class="btn alt" data-act="ideas">${allIdeas ? "Show fewer" : `Show all ${can.length}`}</button>` : ""}${good().length ? `<button type="button" class="btn" data-act="makehome">Choose foods</button>` : ""}</div></section>`; };
async function homeAdd() {
  await pickFood("Add food at home", "Search, or scan the packet.", t => t ? findAll(t, 12).list : recent().filter(f => f.src !== "My recipe").slice(0, 6), f => homeEdit(keepFood(f), true), `<div class="row"><button class="btn" type="button" id="homeScan">Scan the barcode</button></div>`);
  $("homeScan").onclick = () => scan(f => homeEdit(keepFood(f), true));
}
function homeEdit(x, fresh) {
  const u = homeUnit(x), g = fresh ? typedSize("pack", x.id) || null : x.left;
  open(`${head(short(x.name))}<form id="f" novalidate><label for="hg">${u ? `How many (1 ${esc(u.one.replace(/^medium /, ""))} is ${fmt(u.g)} g)` : "How much, in grams"}<input class="in" id="hg" inputmode="decimal" autocomplete="off" placeholder="Leave it empty if you do not know" value="${g == null ? "" : u ? Math.round(g / u.g * 10) / 10 : g}"></label><label for="hd" style="margin-top:12px">Date on the packet<input class="in" id="hd" type="date" value="${x.by || ""}"></label><p class="err" id="fErr" role="alert"></p><div class="row">${fresh ? "" : `<button class="btn alt" type="button" id="rm">Take out</button>`}<button class="btn">Save</button></div></form>`);
  const g0 = $("hg").value, d0 = $("hd").value;   // what the person does not change stays as it is now: the other person can use the food meanwhile
  if (!fresh) $("rm").onclick = () => { close(); homeOut(x.id); };
  $("f").onsubmit = e => { e.preventDefault(); const t = $("hg").value.trim(), n = t ? numIn(t) * (u ? u.g : 1) : null, by = $("hd").value; if (t && !(n > 0 && n <= 50000)) { $("fErr").textContent = "Type an amount, or leave it empty."; return $("hg").focus(); }
    close(); toast(fresh ? `${short(x.name)} is in your food at home.` : "Saved.", fresh ? putHome(x, n, by) : setHome(a => { const now = atHome().find(y => y.id === x.id); return a.map(y => y.id === x.id ? homeRow(y, t === g0 && now ? now.left : n, by === d0 && now ? now.by : by) : y); })); };
}
const homeOut = id => { toast("Taken out.", setHome(a => a.filter(x => x.id !== id))); if (document.activeElement === document.body) focusOn("[data-act=homeadd]"); };
/* A meal from foods to tick: one of the common meals, or what is at home. rows: { f, g, on, note, miss }. */
function make(title, note, rows) {
  let m = mealNow(); const miss = rows.filter(r => r.miss);
  open(`${head(title)}<p class="mut">${note}</p><form id="f" novalidate>${rows.map((r, i) => `<div class="lr2"><label class="tick"><input type="checkbox" data-k="${i}" ${r.on ? "checked" : ""}><i>${esc(short(r.f.name))}<small>${r.note}</small></i></label><input class="in" id="mg${i}" inputmode="decimal" autocomplete="off" value="${r.g}" aria-label="Grams of ${esc(short(r.f.name))}"><span>g</span></div>`).join("")}<div id="sum"></div>${mealChips(m)}<p class="err" id="fErr" role="alert"></p><div class="row"><button class="btn alt" type="button" id="keep">Save as a meal</button><button class="btn">Eat it now</button></div>${miss.length ? `<button class="btn alt full" type="button" id="list" style="margin-top:10px">Put what is missing on my list</button>` : ""}</form>`);
  const items = () => rows.map((r, i) => ({ f: r.f, on: $("f").querySelector(`[data-k="${i}"]`).checked, g: numIn($("mg" + i).value) })).filter(x => x.on).map(({ f, g }) => Object.assign({ name: f.name, src: f.src, food: f.id, g }, g > 0 && g <= 5000 ? forGrams(f, g) : { bad: true })), draw = () => { const xs = items().filter(x => !x.bad), t = total(xs); $("sum").innerHTML = numbers() && xs.length ? `<div class="big">${fmt(t.kcal)} <small>kcal</small></div>${tiles(t)}` : ""; };
  const ready = () => { const xs = items(), bad = xs.some(x => x.bad); if (bad || !xs.length) $("fErr").textContent = bad ? "Type the grams for each food with a tick." : "Tick one food or more."; return !bad && xs.length && xs; };
  $("f").oninput = () => { $("fErr").textContent = ""; draw(); }; draw(); pickMeal($("f"), v => { m = v; });
  $("keep").onclick = () => { const xs = ready(); if (!xs) return; const name = rows.some(r => r.kind) ? title : [...new Set(xs.map(x => short(x.name)))].slice(0, 2).join(" and "); close(); const [y] = Store.put("meals", { name: name.slice(0, 60), items: xs }); toast(`Saved in Meals: ${y.name}.`, () => Store.put("meals", Object.assign({}, y, { gone: true }))); };
  if (miss.length) $("list").onclick = () => { close(); addShop(miss.map(r => ({ name: r.kind.label, food: r.f.id }))); };
  $("f").onsubmit = e => { e.preventDefault(); const xs = ready(); if (xs) { close(); addAll(xs, m, today()); } };
}
async function idea(i) {
  await loadGeneric(); if (!generic) return toast("The food list did not load. Try again."); const c = Home.COMMON[i], home = good();
  make(c.name, "For one person. Oil, salt and spices are not counted.", c.kinds.map(k => { const at = Home.homeFor(home, "", k.label, k), f = at || findFood(k.food); return { f, kind: k, g: Math.min(Home.plate(k, f), at?.left ?? 1e9), on: true, miss: !at, note: at ? `At home: ${leftSay(at)}` : "Missing" }; }));
}
const makeHome = () => { const xs = good(); if (xs.length) make("A meal from your food", "Tick what goes in.", xs.map((x, i) => { const k = Home.kindOf(x.name), u = homeUnit(x); return { f: x, g: Math.min(x.left ?? 1e9, k ? Home.plate(k, x) : u ? u.g : x.porG || 100), on: i < 2, note: `${leftSay(x)}${x.by ? ` · ${byDay(x.by)}` : ""}` }; })); };
/* ---- one kitchen for two people ---- */
const shareErr = { auth: "Sign in to Google again. Then try once more.", offline: "That did not work. Check your signal and try again.", noaccess: "Google does not open the shared list for this account. Ask your partner to share it again.", heads: "That file is not a shared kitchen, or its headings were changed.", busy: "Google is busy. Try again in a minute.", full: "This browser has no room left for the app, so your kitchen is not shared." };
const shareBtn = style => shown("adult") || Share.on ? `<button type="button" class="btn alt full" data-act="sharehome"${style ? ` style="${style}"` : ""}>${Share.on ? "Shared kitchen" : "Share with a partner"}</button>` : "";
async function shareHome() {
  const mine = () => ({ home: asShared(atHome()), shop: ownThings(readBag().own) }), mail = `<label for="sm">Your partner's Google email<input class="in" id="sm" type="email" autocomplete="off" autocapitalize="none" placeholder="name@gmail.com"></label>`, err = `<p class="err" id="fErr" role="alert"></p>`;
  /* One step at a time: the buttons wait, and an error shows in words. */
  const run = async f => { const bs = [...$("dlg").querySelectorAll(".btn")], here = $("dlgT"); bs.forEach(b => { b.disabled = true; }); $("fErr").textContent = ""; try { await f(); } catch (e) { if (!e || !e.code) throw e; if ($("dlgT") === here) $("fErr").textContent = e.code === "http" ? `Google says: ${e.msg}` : shareErr[e.code] || shareErr.offline; } finally { bs.forEach(b => { b.disabled = false; }); } };
  const email = () => { const v = $("sm").value.trim(); if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) return v; $("fErr").textContent = "Type the whole email address."; $("sm").focus(); return ""; };
  if (!Store.token()) { open(`${head("Shared kitchen")}<p>The shared lists are in a Google Sheet, so sign in to Google first.</p><button class="btn full" type="button" data-act="signin">Sign in with Google</button>`); return; }
  if (!Share.on) {
    open(`${head("Share with a partner")}<p>You both see one list of the food at home and one shopping list. The foods for your planned meals show there too. When you log a food from it, the amount goes down for both, and your partner can see the food, the grams and the time. The rest of your food log stays private.</p><form id="f" novalidate style="margin-top:14px">${mail}${err}<div class="row"><button class="btn">Share my kitchen</button></div></form><div id="sf"></div><p class="mut" style="margin:14px 0 8px">Did your partner share theirs with you?</p><button class="btn alt full" type="button" id="sj">Join their kitchen</button>`);
    const enter = async id => { await Share.join(id, mine()); close(); toast("You now share one kitchen."); };
    Share.mine().then(xs => { if ($("sf") && xs.length) { $("sf").innerHTML = `<p class="mut" style="margin-top:14px">You already have a shared kitchen.</p>${xs.map(x => `<button class="btn full" type="button" data-f="${esc(x.id)}">Open “${esc(x.name)}”</button>`).join("")}`; $("sf").onclick = e => { const b = e.target.closest("[data-f]"); if (b) run(() => enter(b.dataset.f)); }; } }).catch(e => { if (!e || !e.code) throw e; });
    $("f").onsubmit = e => { e.preventDefault(); const to = email(); if (to) run(async () => { await Share.create(mine()); await shareHome(); $("sm").value = to; try { await Share.invite(to); } catch (e) { if (!e || !e.code) throw e; $("fErr").textContent = e.code === "http" ? `Google says: ${e.msg}` : shareErr[e.code] || shareErr.offline; return; } await shareHome(); toast("Shared. Google sends your partner an email."); }); };
    $("sj").onclick = () => run(async () => { const id = await Share.pick(); if (id) await enter(id); });
    return;
  }
  open(`${head("Shared kitchen")}${Share.error ? `<p class="err">${shareErr[Share.error] || shareErr.offline}</p>` : ""}<div id="sp" class="list"><p class="mut">Looking for who is in it.</p></div><form id="f" novalidate style="margin-top:14px">${shown("adult") ? mail : ""}${err}${shown("adult") ? `<div class="row"><button class="btn">Add this person</button></div>` : ""}</form><p class="mut" style="margin-top:14px">Your partner opens the Kitchen, taps Meals, Fridge, Share with a partner, then Join their kitchen.</p><div class="row"><button class="btn alt" type="button" id="so">Stop sharing here</button><a class="btn alt" href="https://docs.google.com/spreadsheets/d/${encodeURIComponent(Share.id)}/edit" target="_blank" rel="noopener noreferrer">Open the sheet</a></div>`);
  const who = async () => { const xs = await Share.people(); if (!$("sp")) return; $("sp").innerHTML = xs.map(x => `<div class="tk"><span class="who">${esc(x.name)}</span>${x.owner ? `<small class="mut">Made it</small>` : `<button type="button" class="sq" data-p="${esc(x.id)}" aria-label="Remove ${esc(x.name)}">×</button>`}</div>`).join(""); };
  $("f").onsubmit = e => { e.preventDefault(); const to = email(); if (to) run(async () => { await Share.invite(to); $("sm").value = ""; await who(); toast("Google sends them an email."); }); };
  $("sp").onclick = e => { const b = e.target.closest("[data-p]"); if (b) run(async () => { await Share.remove(b.dataset.p); await who(); }); };
  $("so").onclick = () => run(async () => {
    const x = await Share.leave(); Store.set("home", x.home.map(y => homeRow(Object.assign({}, y.food, { id: y.key, name: y.name }), y.g, y.day))); Store.set("shop", Object.assign({}, Store.get("shop", {}), { own: x.shop.map(y => ({ name: y.name, day: y.day, g: y.g, food: y.food.id })) }));
    close(); toast("This phone keeps its own copy of both lists.");
  });
  await who().catch(e => { if (!e || !e.code) throw e; if ($("sp")) $("sp").innerHTML = ""; });
}
/* ---- foods to the shopping list ---- */
function addShop(xs) {
  const was = readBag(), own = was.own.map(x => Object.assign({}, x)); for (const x of xs) { const y = own.find(o => !o.day && (o.food && o.food === x.food || o.name.toLowerCase() === x.name.toLowerCase())); if (!y) own.push(Object.assign({ day: "" }, x)); else { y.food ||= x.food; if (x.g) y.g = (y.g || 0) + x.g; } }
  const draw = () => { if (route === "shop") render(true); }; const back = saveBag(Object.assign({}, was, { own })); draw(); toast(`${xs.length} food${xs.length === 1 ? "" : "s"} on your shopping list.`, () => { back(); draw(); });
}
function toShop(x) {
  const home = good(), at = x.items.map(i => Home.homeFor(home, i.food, i.name));
  open(`${head("To my shopping list")}<p class="mut">${esc(x.name)}${x.serves ? `, ${x.serves} portion${x.serves === 1 ? "" : "s"}` : ""}. ${at.some(Boolean) ? "What you have at home has no tick." : "Take the tick off what you have."}</p><form id="f">${x.items.map((i, k) => `<div class="lr2"><label class="tick"><input type="checkbox" data-k="${k}" ${at[k] ? "" : "checked"}><i>${esc(short(i.name))}${at[k] ? `<small>At home: ${leftSay(at[k])}</small>` : ""}</i></label><b class="k">${fmt(i.g)} g</b></div>`).join("")}<p class="err" id="fErr" role="alert"></p><div class="row"><button class="btn">Add to my list</button></div></form>`);
  $("f").onsubmit = e => { e.preventDefault(); const xs = x.items.filter((_, k) => $("f").querySelector(`[data-k="${k}"]`).checked); if (!xs.length) { $("fErr").textContent = "Tick one food or more."; return; } close(); addShop(xs.map(i => ({ name: short(i.name), food: i.food, g: i.g }))); };
}
/* A tick in Shop puts the food in the list of food at home, and taking the tick off takes it out again. */
async function bought({ name, food, g }, on) {
  await loadGeneric(); const f = foodOf(food, name); if (!f) return on && !generic && toast("The food list did not load, so this is not in your food at home.");
  if (on) return toast(`${short(name)} is in your food at home.`, putHome(f, g || null, "", true));
  setHome(a => a.flatMap(x => x.id !== f.id ? [x] : x.prev !== undefined && x.bag === (g || null) ? x.prev || [] : g && x.g != null ? x.g > g ? [Object.assign(x, { g: x.g - g, prev: undefined, bag: undefined })] : [] : Share.on && x.tick && x.g == null && !g ? [] : [x]));
}
/* ---- a meal from a main, a side and an extra: foods from the person's own lunches and dinners, then plain ones ---- */
const START = [["chicken breast grilled", 150], ["salmon grilled", 130], ["eggs boiled", 100], ["basmati rice boiled", 180], ["baked potato", 200], ["pasta boiled", 180], ["broccoli boiled", 80], ["tomatoes raw", 80], ["yogurt greek", 150]];
const sortOf = x => x.kcal > 0 && x.p >= 12 && x.p * 4 / x.kcal > .22 ? 0 : x.kcal >= 80 && x.c * 4 / x.kcal > .5 ? 1 : 2;
function rowsOf() {
  const out = [[], [], []], seen = new Map(), add = (x, k) => { if (out[k].length < 8 && !out[k].some(y => y.name === x.name)) out[k].push(x); };
  for (const x of Store.list("log")) if (["Lunch", "Dinner"].includes(x.meal) && x.day > addDays(today(), -60) && x.food && x.kcal != null && x.src !== LATER) { const y = seen.get(x.food) || { n: 0, at: 0 }; y.n++; if (x.at >= y.at) Object.assign(y, { at: x.at, x }); seen.set(x.food, y); }
  for (const { x: { name, g, kcal, p, c, f, fib, src, food } } of [...seen.values()].sort((s, t) => t.n - s.n || t.at - s.at)) { const i = { name, g, kcal, p, c, f, fib, src, food }; add(i, sortOf(i)); }
  START.forEach(([t, g], i) => { const k = i / 3 | 0, f = out[k].length < 3 && search(generic || [], t)[0]; if (f) add(Object.assign({ name: f.name, src: f.src, food: f.id, g }, forGrams(f, g)), k); });
  return out;
}
async function buildMeal() {
  await loadGeneric(); const d = day, rows = rowsOf(), on = rows.map(() => 0); let m = meal || mealNow(); rows[1].push(null); rows[2].push(null);
  open(`${head("Build a meal")}<form id="f">${rows.map((xs, k) => `<h3 class="bk">${["Main", "Side", "Extra"][k]}</h3><div class="sw5" data-r="${k}" style="--sc:var(--c${k})">${xs.map((x, i) => `<button type="button" data-i="${i}"><b>${x ? esc(x.name) : "Nothing"}</b><small>${x ? gramsText(x) + (numbers() ? `, ${fmt(x.kcal)} kcal` : "") : ""}</small></button>`).join("")}</div>`).join("")}<div id="sum"></div>${mealChips(m)}<p class="err" id="fErr" role="alert"></p>
    <div class="row">${age() >= 18 && numbers() ? `<button class="btn alt" type="button" id="desk">Change the amounts</button>` : ""}<button class="btn">Add</button></div><button class="btn alt full" type="button" id="same" style="margin-top:10px">Have it all ready at the same time</button></form>`);
  $("same").onclick = () => { if (items().length < 2) { $("fErr").textContent = "Choose two foods or more first."; return; } ringOn(); together("Build a meal", items()); };
  const items = () => rows.map((xs, k) => xs[on[k]]).filter(Boolean), all = [...$("f").querySelectorAll(".sw5")];
  const draw = () => { all.forEach((e, k) => [...e.children].forEach((b, i) => b.setAttribute("aria-pressed", i === on[k]))); const xs = items(); $("sum").innerHTML = numbers() && xs.length ? `<div class="big">${fmt(total(xs).kcal)} <small>kcal, ${fmt(total(xs).p)} g protein</small></div>` : ""; };
  const go = (e, b) => e.scrollTo({ left: b.offsetLeft - (e.clientWidth - b.offsetWidth) / 2, behavior: reduceMotion() ? "auto" : "smooth" });
  all.forEach((e, k) => { let t = 0; e.onclick = v => { const b = v.target.closest("[data-i]"); if (b) { t = Date.now(); on[k] = +b.dataset.i; draw(); go(e, b); } };
    e.onscroll = () => { if (Date.now() - t < 700) return; const mid = e.scrollLeft + e.clientWidth / 2, near = [...e.children].reduce((n, b, i) => Math.abs(b.offsetLeft + b.offsetWidth / 2 - mid) < n[0] ? [Math.abs(b.offsetLeft + b.offsetWidth / 2 - mid), i] : n, [1e9, 0])[1]; if (near !== on[k]) { on[k] = near; draw(); } }; });
  draw(); pickMeal($("f"), v => { m = v; });
  if ($("desk")) $("desk").onclick = () => { if (canDesk(items())) desk("Build a meal", items(), m, d); else $("fErr").textContent = "Choose two foods or more first."; };
  $("f").onsubmit = e => { e.preventDefault(); const xs = items(); if (!xs.length) { $("fErr").textContent = "Choose a food."; return; } close(); addAll(xs, m, d); };
}
/* ---- linked sliders: one food goes up, the others go down, and the calories stay ---- */
const canDesk = xs => age() >= 18 && numbers() && xs.filter(x => x.kcal > 0 && x.g > 0).length > 1 && xs.every(x => x.kcal != null && x.g > 0);
function desk(name, items, m, d) {
  const F = items.map(perHundred), K = F.map(f => f.kcal / 100), max = items.map(i => Math.max(50, Math.ceil(i.g * 2 / 10) * 10)); let g = items.map(i => i.g), w = g.slice(), T = 0, lock = true;
  open(`${head(name)}<form id="f"><div id="sum"></div>${items.map((x, i) => `<label class="fd"><span>${esc(x.name)}</span><b id="g${i}"></b><input type="range" data-i="${i}" min="0" max="${max[i]}" step="1" aria-label="${esc(x.name)}, grams"></label>`).join("")}<label class="tick"><input type="checkbox" id="lock" checked> Keep the calories the same</label>${mealChips(m)}<p class="err" id="fErr" role="alert"></p><div class="row"><button class="btn">Add all</button></div></form>`);
  const R = [...$("f").querySelectorAll("[type=range]")], out = () => items.map((x, i) => Object.assign({}, x, { g: Math.round(g[i]) }, forGrams(F[i], Math.round(g[i])))).filter(x => x.g > 0);
  const draw = () => { R.forEach((e, i) => { e.value = g[i]; $("g" + i).textContent = Math.round(g[i]) + " g"; }); const t = total(out()); $("sum").innerHTML = `<div class="big">${fmt(t.kcal || 0)} <small>kcal, ${fmt(t.p || 0)} g protein</small></div>`; };
  const hold = () => { w = g.slice(); T = g.reduce((n, x, i) => n + x * K[i], 0); };
  const move = (i, v) => { g = w.slice(); g[i] = v; if (!lock || !K[i]) return draw();
    const o = K.map((k, j) => j).filter(j => j !== i && K[j]), s = o.map(j => Math.max(w[j], .5)), sum = o.reduce((n, j, q) => n + s[q] * K[j], 0); let need = T - w.reduce((n, x, j) => j === i || o.includes(j) ? n : n + x * K[j], 0) - v * K[i];
    const part = need / sum; o.forEach((j, q) => { g[j] = Math.max(0, Math.min(max[j], s[q] * part)); need -= g[j] * K[j]; }); for (const j of o) { const x = Math.max(0, Math.min(max[j], g[j] + need / K[j])); need -= (x - g[j]) * K[j]; g[j] = x; }
    g[i] = Math.max(0, Math.min(max[i], g[i] + need / K[i])); draw(); };
  hold(); draw(); pickMeal($("f"), v => { m = v; });
  for (const e of R) { e.onpointerdown = e.onkeydown = hold; e.oninput = () => move(+e.dataset.i, +e.value); }
  $("lock").onchange = () => { lock = $("lock").checked; hold(); };
  $("f").onsubmit = e => { e.preventDefault(); const xs = out(); if (!xs.length) { $("fErr").textContent = "Every food is at 0 g."; return; } close(); addAll(xs, m, d); };
}
function planAhead(r) {
  let m = "Lunch", n = Math.min(4, r.serves);
  open(`${head("Plan " + r.name)}<form id="f" novalidate><label for="from">1. First day<input class="in" id="from" type="date" min="${today()}" max="${addDays(today(), 60)}" value="${addDays(today(), 1)}"></label><p style="margin-top:14px;font-weight:600">2. Which meal</p>${mealChips(m)}
    <div class="hand"><div><b>3. How many days</b><span id="until"></span></div><button class="sq" type="button" data-n="-1" aria-label="One day less">−</button><output id="n" aria-label="Days"></output><button class="sq" type="button" data-n="1" aria-label="One day more">+</button></div><p class="err" id="fErr" role="alert"></p><p class="mut" style="margin-top:10px">One portion each day. A plan is not counted until you tap "I ate it".</p><div class="row"><button class="btn">Plan it</button></div></form>`);
  const from = () => $("from").value, ok = () => from() >= today() && from() <= addDays(today(), 60);
  const draw = () => { $("n").textContent = n; $("until").textContent = ok() ? n === 1 ? dayName(from()) : `${dayName(from())} to ${dayName(addDays(from(), n - 1))}` : ""; };
  draw(); $("from").oninput = draw; pickMeal($("f"), v => { m = v; });
  $("f").addEventListener("click", e => { const b = e.target.closest("[data-n]"); if (b) { n = Math.min(r.serves, 14, Math.max(1, n + +b.dataset.n)); draw(); } });
  $("f").onsubmit = e => { e.preventDefault(); if (!ok()) { $("fErr").textContent = "Choose a day from today to 60 days from now."; return $("from").focus(); }
    const first = from(); close(); const made = Store.put("log", Array.from({ length: n }, (_, i) => Object.assign(portion(r, 1), { day: addDays(first, i), meal: PLAN + m }))); toast(`Planned for ${n} day${n === 1 ? "" : "s"}.`, () => Store.put("log", made.map(y => Object.assign({}, y, { gone: true })))); };
}
async function editRecipe(old) {
  loadBrands();
  await loadGeneric();   // with the food's own values, a new weight is as exact as adding the food again
  const id = old ? old.id : "new", per = i => { const f = findFood(i.food); return f && sameFood(f, i) ? f : perHundred(i); }, kept = drafts()[id];
  const s = kept || (old ? { name: old.name, serves: String(old.serves), cooked: String(old.cooked || ""), steps: old.steps, items: old.items.map(i => ({ f: per(i), g: String(i.g) })) } : { name: "", serves: "4", cooked: "", steps: "", items: [] });
  open(`${head(old ? "Change my recipe" : "Make a recipe")}<form id="f" novalidate><label for="rn">Name<input class="in" id="rn" maxlength="60" autocomplete="off" value="${esc(s.name)}"></label><label for="rs" style="margin-top:12px">How many portions it makes<input class="in" id="rs" inputmode="numeric" autocomplete="off" value="${esc(s.serves)}"></label>
    <label for="rc" style="margin-top:12px">Weight of the cooked food (g), if you weigh it<input class="in" id="rc" inputmode="decimal" autocomplete="off" value="${esc(s.cooked)}"></label><p class="mut" style="margin-top:6px">Weigh the full pot and take off the empty pot. Then you can share it by weight.</p>
    <h2 style="margin-top:18px">What goes in</h2><ul class="list" id="ing"></ul><label for="iq" style="margin-top:12px">Add a food<input class="in" id="iq" type="search" autocomplete="off" placeholder="Try rice or chicken breast"></label><ul class="list" id="ires"></ul><div id="sum"></div>
    <label for="rt" style="margin-top:14px">Steps, if you want them<textarea class="in" id="rt" rows="4" maxlength="2000">${esc(s.steps)}</textarea></label><p class="err" id="fErr" role="alert"></p><div class="row">${kept ? `<button class="btn alt" type="button" id="over">Start again</button>` : ""}<button class="btn">Save</button></div></form>`);
  if (kept) $("over").onclick = () => { setDraft(id); editRecipe(old); };
  let hits = [];
  const keep = () => { s.name = $("rn").value; s.serves = $("rs").value; s.cooked = $("rc").value; s.steps = $("rt").value; setDraft(id, old || s.name.trim() || s.items.length || s.steps.trim() ? s : null); };
  const items = () => s.items.map(({ f, g }) => { const n = numIn(g); return n > 0 && n <= 20000 ? Object.assign({ name: f.name, src: f.src, food: f.id || "", g: n }, forGrams(f, n)) : null; });
  const parts = () => { const n = numIn($("rs").value); return Number.isInteger(n) && n >= 1 && n <= 50 ? n : 0; };
  const sum = () => { const xs = items().filter(Boolean), n = parts(); $("sum").innerHTML = xs.length && n && numbers() ? `<div class="big">${fmt(share(xs, 1 / n).kcal)} <small>kcal in one portion</small></div>${tiles(share(xs, 1 / n))}` : ""; };
  const rows = () => { $("ing").innerHTML = s.items.map((x, i) => `<li><label class="ing" for="g${i}"><span>${esc(x.f.name)}<small class="mut" id="c${i}">${esc(Food.count(x.f, numIn(x.g)))}</small></span><input class="in" id="g${i}" data-i="${i}" inputmode="decimal" autocomplete="off" value="${esc(x.g)}" aria-label="Grams of ${esc(x.f.name)}"><span>g</span></label><button class="sq" type="button" data-x="${i}" aria-label="Take out ${esc(x.f.name)}">×</button></li>`).join(""); sum(); };
  const find = () => { const t = $("iq")?.value.trim(); if (t == null) return; hits = t ? findAll(t, 12).list : []; $("ires").innerHTML = hitList(hits, t, " Add it on the Food screen first; this recipe stays here."); };
  rows();
  $("f").oninput = e => { const i = e.target.dataset.i; if (i) { s.items[i].g = e.target.value; $("c" + i).textContent = Food.count(s.items[i].f, numIn(s.items[i].g)); } if (e.target.id === "iq") find(); else sum(); keep(); };
  $("f").onclick = e => { const x = e.target.closest("[data-x]"), h = e.target.closest("[data-hit]");
    if (x) { s.items.splice(+x.dataset.x, 1); rows(); keep(); $("iq").focus(); }
    if (h) { const f = Object.fromEntries(["id", "name", "src", ...Food.NUTS].map(k => [k, hits[+h.dataset.hit][k]])), hit = hits[+h.dataset.hit]; s.items.push({ f, g: String(hit.porG || Food.units(hit)[0]?.g || 100) }); $("iq").value = ""; find(); rows(); keep(); const g = $("g" + (s.items.length - 1)); g.focus(); g.select(); } };
  // Enter in the search box adds the first food. It does not save half a recipe.
  $("iq").onkeydown = e => { if (e.key === "Enter") { e.preventDefault(); $("ires").querySelector("[data-hit]")?.click(); } };
  $("ing").onkeydown = e => { if (e.key === "Enter" && e.target.dataset.i) { e.preventDefault(); $("iq").focus(); } };
  $("f").onsubmit = e => { e.preventDefault(); const bad = (id, t) => { $("fErr").textContent = t; $(id).focus(); }, xs = items(), name = $("rn").value.trim(), n = parts();
    if (!name) return bad("rn", "Type a name."); if (!n) return bad("rs", "Portions: type a whole number from 1 to 50."); if (!xs.length) return bad("iq", "Add at least one food."); const w = xs.indexOf(null); if (w >= 0) return bad("g" + w, `${s.items[w].f.name}: type the grams.`);
    const c = $("rc").value.trim(), cooked = c ? numIn(c) : null; if (c && !(cooked >= 10 && cooked <= 50000)) return bad("rc", "Cooked weight: type it in grams (1.2 kg is 1200), or leave it empty.");
    const steps = $("rt").value.trim(); close(); setDraft(id); const [saved] = Store.put("meals", Object.assign({}, old, { name, items: xs, serves: n, cooked, steps })); recipe(saved.id); toast("Saved in Meals."); };
}

/* ---- food before training ----
   Rules: a meal 1 to 3 h before a hard or long session, or a snack 30 to 60 min before; an easy session under 60 min needs
   nothing (Fuel 12.9). Carbs for a hard session over 45 min after 8 h with no food (Fuel 7.2). Protein within 2 to 3 h
   before or after, with no 30-minute window (Fuel 5.4). No numbers, so it is the same for every age. */
const FUEL = [["Less than 1 h", "You have eaten. If it was a big meal, it can feel heavy in a hard session, so leave more time if you can."],
  ["1 to 3 h", "This is a good time for a hard or long session. You need nothing more."],
  ["3 to 8 h", "For an easy session of less than 60 minutes, you need nothing more. Before a hard or long one, a snack 30 to 60 minutes before can help: a banana, or toast with honey."],
  ["8 h or more", "For an easy session of less than 60 minutes, this is fine. For a hard session of more than 45 minutes, or any long one, have some carbs before or during it: a banana, toast with honey, or a sports drink."]];
/* When the last food of today was logged. The id starts with the time a row was made. A planned meal is made
   earlier, so the time of "I ate it" is kept on this device; on another device its save time counts when it was planned before today. */
function lastFood() {
  const now = Date.now(), start = new Date().setHours(0, 0, 0, 0), ate = Store.get("ate", {}), all = onDay(today()).map(x => { const made = ate[x.id] || parseInt(x.id.slice(0, 8), 36); return { x, t: made >= start && made <= now ? made : x.at }; });
  return all.sort((a, b) => b.t - a.t)[0] || null;
}
/* The session of today comes from the Training app's plan. With no such plan the tile stays, and on a day with no session it is gone. */
const SOON = ["You ate less than 1 h ago. After a big meal, leave more time.", "A good time for a hard or long session.", "Before a hard or long session, have a snack: a banana, or toast with honey.", "Before a hard session, have some carbs first: a banana, or toast with honey."];
function fuelTile() {
  const w = Store.get("gymweek", null), s = w && w[(new Date().getDay() + 6) % 7]; if (w && s == null) return "";
  const last = lastFood(), h = last && (Date.now() - last.t) / 36e5;
  return `<button type="button" class="ti" data-act="fuel" style="--sc:var(--c3)"><span class="hd">${s ? "Before " + esc(s) : "Before training"}</span><span class="tn">${last ? `Last food ${new Date(last.t).toTimeString().slice(0, 5)}` : "No food logged today"}<small>${last ? SOON[fuelAt(h)] : "Tap to see what to eat before you train."}</small></span></button>`;
}
const fibreAim = () => age() < 16 ? 25 : 30;   // UK government advice, g a day
function fibreTile(t) {
  if (!t || !numbers()) return "";
  const none = t.fib == null;
  return `<button type="button" class="ti wide" data-act="fibre" style="--sc:var(--c0)"><span class="hd">Fibre</span><span class="tn">${none ? "Not known" : `${whole(t.fib)}${plus(t, "fib")} g of ${fibreAim()} g`}<small>${none ? "Your foods have no fibre figure." : t.part?.length ? "+ means the real amount is higher: some foods have no figure." : "Tap to see where it comes from."}</small></span>${none ? "" : `<span class="pgr" aria-hidden="true"><i style="width:${Math.min(100, t.fib / fibreAim() * 100)}%"></i></span>`}</button>`;
}
function fibre() {
  const xs = onDay(day).filter(x => x.fib >= .5).sort((a, b) => b.fib - a.fib).slice(0, 5);
  open(`${head("Fibre")}<p>UK advice is ${fibreAim()} g a day${age() < 16 ? " at your age" : " for adults"}. ${xs.length ? "Most of it on this day came from:" : "No food on this day has a fibre figure of 0.5 g or more."}</p>${xs.length ? `<ul class="list">${xs.map(x => `<li><span class="item"><span><b>${esc(x.name)}</b><span>${gramsText(x)}</span></span><span class="k">${fmt(Math.round(x.fib * 10) / 10)} g</span></span></li>`).join("")}</ul>` : ""}
    <p class="mut" style="margin-top:12px">Beans, lentils, wholemeal bread, oats, nuts, fruit and vegetables have a lot. Add more a little at a time, and drink enough with it.</p><div class="row"><button class="btn" type="button" data-act="close">OK</button></div>`);
}
const helpTiles = (d, t) => { const x = unnamedTile(d) + fibreTile(t) + microTile() + (d === today() ? fuelTile() + fitTile() : ""); return x && `<div class="gr two">${x}</div>`; };
const fuelAt = h => h < 1 ? 0 : h < 3 ? 1 : h < 8 ? 2 : 3;
function fuel() {
  const last = lastFood(), h = last ? (Date.now() - last.t) / 36e5 : null; let n = h == null ? -1 : fuelAt(h);
  open(`${head("Training soon?")}<p>${last ? `Your last food was logged at ${new Date(last.t).toTimeString().slice(0, 5)}, in ${esc(last.x.meal)}. If you ate at another time, change it here.` : "No food is logged today. When did you last eat?"}</p>
    <div class="chips pair" role="group" aria-label="Time since you last ate" id="ago">${FUEL.map(([t], i) => `<button type="button" data-i="${i}">${t}</button>`).join("")}</div><p id="fuelSay" role="status" style="margin-top:12px"></p>
    <p class="mut" style="margin-top:12px">A meal with protein in the 2 to 3 hours before or after training is enough. You do not have to eat straight after. If you use insulin or have diabetes, follow the plan from your own care team.</p><div class="row"><button class="btn" type="button" data-act="close">OK</button></div>`);
  const draw = () => { for (const b of $("ago").children) b.setAttribute("aria-pressed", +b.dataset.i === n); $("fuelSay").textContent = n < 0 ? "" : FUEL[n][1]; };
  $("ago").onclick = e => { const b = e.target.closest("[data-i]"); if (b) { n = +b.dataset.i; draw(); } };
  draw();
}

/* ---- cheap protein: the person's own prices ---- */
const money = n => n.toLocaleString("en-GB", { style: "currency", currency: "GBP" });
function prices() {
  // an own food that was corrected later counts with its new values
  const mine = new Map(own().filter(f => f.p >= 1).map(f => [f.id, f])), now = x => { const f = mine.get(x.food); return f ? Object.assign({}, x, { name: f.name, p: f.p, kcal: f.kcal }) : x; };
  const list = Food.byProtein(Store.list("prices").map(now));
  open(`${head("Cheap protein")}<p class="mut">${list.length ? "The cost of 30 g of protein, the cheapest first." : "Add a food you buy, its price and the size of the pack."}</p>${list.length ? `<ul class="list">${list.map(({ x, g, cost, kcal }) => `<li><button class="item" type="button" data-price="${esc(x.id)}"><span><b>${esc(x.name)}</b><span>${fmt(Math.round(g))} g of it${kcal == null ? "" : `, ${fmt(Math.round(kcal))} kcal`} · price from ${new Date(x.at).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}</span></span><span class="k">${money(cost)}</span></button></li>`).join("")}</ul>` : ""}
    <div class="row"><button class="btn" type="button" id="padd">Add a price</button></div>`);
  $("padd").onclick = () => findPrice();
  $("dlg").querySelectorAll("[data-price]").forEach(b => { b.onclick = () => editPrice(now(Store.find("prices", b.dataset.price))); });
}
function findPrice() {
  loadBrands();
  let hits = [];
  open(`${head("Add a price")}<form id="f" novalidate><label for="iq">Which food?<input class="in" id="iq" type="search" autocomplete="off" placeholder="Try chicken breast or lentils"></label><p class="mut" style="margin-top:6px">Choose the food as you buy it: raw chicken, not grilled.</p><ul class="list" id="ires"></ul></form>`);
  const find = () => { const t = $("iq").value.trim(); hits = t ? findAll(t).list.filter(f => f.p >= 1).slice(0, 12) : []; $("ires").innerHTML = hits.map((f, i) => `<li><button class="item" type="button" data-hit="${i}"><span><b>${esc(f.name)}</b><span>${esc(f.src)} · ${fmt(f.p)} g protein per 100 g</span></span></button></li>`).join("") || (t ? `<li><p class="mut">${ukState === "loading" || world.busy ? "Getting more brands…" : generic ? "No food with protein found. You can add your own on the Food screen." : "Loading the food list…"}</p></li>` : ""); };
  $("iq").oninput = find; $("f").onsubmit = e => { e.preventDefault(); $("ires").querySelector("[data-hit]")?.click(); };
  $("ires").onclick = e => { const b = e.target.closest("[data-hit]"); if (b) { const f = hits[+b.dataset.hit]; editPrice(Object.assign({}, Store.list("prices").find(x => x.food === f.id), { name: f.name, p: f.p, kcal: f.kcal, food: f.id })); } };
  $("iq").focus(); if (!generic) loadGeneric().then(() => { if ($("iq")) find(); });
}
function editPrice(x) {
  if (!x) return prices();
  open(`${head(x.name)}<form id="f" novalidate><div class="grid"><label for="pay">Price (£)<input class="in" id="pay" inputmode="decimal" autocomplete="off" value="${x.pay ?? ""}"></label><label for="pack">Food in the pack (g)<input class="in" id="pack" inputmode="decimal" autocomplete="off" value="${x.g ?? ""}"></label></div><p class="mut" style="margin-top:6px">1 kg is 1000. For a tin, use the drained weight on the label.</p><p class="err" id="fErr" role="alert"></p>
    <div class="row">${x.id ? `<button class="btn alt" type="button" id="rm">Delete</button>` : ""}<button class="btn">Save</button></div></form>`);
  if (x.id) $("rm").onclick = () => { close(); Store.put("prices", Object.assign({}, x, { gone: true })); toast("Deleted.", () => Store.put("prices", Object.assign({}, x, { gone: false }))); };
  $("f").onsubmit = e => { e.preventDefault(); const bad = (id, t) => { $("fErr").textContent = t; $(id).focus(); }, pay = numIn($("pay").value.replace("£", "")), g = numIn($("pack").value);
    if (!(pay >= .01 && pay <= 1000)) return bad("pay", "Price: type it in pounds, such as 3.50."); if (!(g >= 10 && g <= 50000)) return bad("pack", "Food in the pack: type the grams, from 10 to 50,000.");
    // one id for each food, so two devices never make two prices for it
    Store.put("prices", Object.assign({}, x, { id: x.id || ("p-" + x.food.replace(/[^\w-]/g, "-")).slice(0, 64), pay, g, gone: false })); prices(); };
  $("pay").focus();
}

/* ---- vitamins and minerals ----
   The tile counts the day on the screen. The mean of the 7 days before it stands beside it, because the body keeps a store of most of them.
   A food with no figures is never counted. The person can match it to a plain food: those figures are an estimate and stay apart. */
let microTable = null, microBusy = false;
const loadMicro = async () => { microTable ||= await (await fetch("micro.json")).json(); };
const microDays = () => Array.from({ length: 7 }, (_, i) => addDays(day, -i - 1)).filter(d => !partOf(d) && onDay(d).length);
/* One row for each matched food in the Kitchen plan tab, as JSON in "goal", so old sheets need no new column. A packet and the person's own copy of it share one match. */
const likeKey = id => { const f = Store.find("foods", id); return f && f.code ? "off:" + f.code : id; }, likeId = id => ("like-" + likeKey(id).replace(/[^\w-]/g, "-")).slice(0, 64);
const likeOf = id => { const r = id && Store.find("plans", likeId(id)); if (!r || r.gone) return null; try { const x = JSON.parse(r.goal); return x && typeof x.food === "string" && /^(uk|usda):/.test(x.food) && typeof x.name === "string" ? x : null; } catch (_) { return null; } };
const microOf = ds => Food.micros(ds.flatMap(onDay), ds.length, microTable, id => { const r = Store.find("meals", id); return r && r.serves ? r : null; }, id => likeOf(id)?.food);
const foodsN = n => `${n} food${n === 1 ? "" : "s"}`;
function microTile() {
  if (!shown("vitamins")) return "";
  const tile = (big, small, bars = "") => `<button type="button" class="ti" data-act="micro" style="--sc:var(--c1)"><span class="hd">Vitamins, minerals</span><span class="tn">${big}<small>${small}</small></span>${bars}</button>`, on = day === today() ? " today" : "";
  if (!onDay(day).length) return tile("Nothing logged yet", "It fills as you add food.");
  if (!microTable) { if (!microBusy) { microBusy = true; loadMicro().then(() => { if (route === "today" && !$("dlg").open) render(true); }, () => {}).finally(() => { microBusy = false; }); } return tile("Vitamins" + on, "Tap to see all 11."); }
  const m = microOf([day]), out = m.none.filter(x => !x.like).length, est = m.none.length - out, need = i => Food.microNeed(i, plan()?.sex, age()), part = m.list.map((x, i) => x.v / need(i));
  const say = [out ? `${foodsN(out)} ${out === 1 ? "has" : "have"} no figures, so the real amount is higher.` : "", est ? `Striped: estimate for ${foodsN(est)}.` : ""].filter(Boolean).join(" ") || (m.list.some(x => x.part) ? "Some figures are missing, so the real amount can be higher." : `From all the food of ${on ? "today" : "this day"}.`);
  if (!m.counted && !est) return tile("Not known", `${foodsN(out)} ${out === 1 ? "has" : "have"} no figures. Tap to see what you can do.`);
  return tile(m.counted ? `${part.filter(v => v >= 1).length} of ${part.length} reached${on}` : "Not known", say, `<span class="mb" aria-hidden="true">${part.map((v, i) => { const h = Math.min(1, v), e = Math.min(1 - h, m.list[i].est / need(i)); return `<span>${e > 0 ? `<i class="es" style="height:${e * 100}%"></i>` : ""}<i class="${v >= 1 ? "" : "lo"}" style="height:${h * 100}%"></i></span>`; }).join("")}</span>`);
}
async function micro() {
  open(`${head("Vitamins and minerals")}<p role="status">Loading…</p>`); const here = $("dlg").firstElementChild;
  try { await loadMicro(); } catch (_) { if (here.isConnected) $("dlg").querySelector("[role=status]").textContent = "The list did not load. Try again when you are online."; return; }
  if (!here.isConnected || !$("dlg").open) return;
  const end = `<div class="row"><button class="btn" type="button" data-act="close">OK</button></div>`, on = day === today() ? "Today" : dayName(day);
  if (!onDay(day).length) return open(`${head("Vitamins and minerals")}<p>No food is logged on this day. Add food, and the amounts show here.</p>${end}`);
  const m = microOf([day]), ds = microDays(), w = ds.length ? microOf(ds) : null, sex = plan()?.sex, one = v => fmt(v >= 100 ? Math.round(v) : Math.round(v * 10) / 10), mean = ds.length === 1 ? "The day before" : `${ds.length}-day average`;
  const val = x => x.part && !x.from.length ? "?" : one(x.v) + (x.part ? "+" : "");
  open(`${head("Vitamins and minerals")}<p class="mut">${on}${w ? `, with the average of the ${ds.length === 1 ? "one full day" : ds.length + " full days"} in the week before it` : ""}, beside the UK recommendation for adults${sex === "m" ? " (men)" : sex === "f" ? " (women)" : ""}.</p>${m.list.some(x => x.part) ? `<p style="margin-top:8px">+ means that some foods have no figure, so the real amount can be higher.</p>` : ""}
    ${m.none.length ? `<h3 class="mh3">Not counted</h3><ul class="list">${m.none.map((x, i) => { const l = x.like && likeOf(x.food); return `<li><span class="item"><span><b>${esc(x.name)}</b><span>${l ? `Estimate, from: ${esc(l.name)}` : "No vitamin or mineral figures."}</span></span></span>${x.food ? `<button class="btn alt sw1" type="button" data-like="${i}" aria-label="${l ? "Change the match for" : "Match"} ${esc(x.name)}">${l ? "Change" : "Match"}</button>` : ""}</li>`; }).join("")}</ul>` : ""}
    <h3 class="mh3">${on}</h3><ul class="list">${m.list.map((x, i) => { const [name, unit] = Food.MICRO[i]; return `<li><span class="item"><span><b>${name}</b><span>${x.from.length ? "Most from: " + esc(x.from.join("; ")) : x.part ? "Not known for the foods you logged" : "None in the foods you logged"}</span>${x.est > 0 ? `<span>Estimate, not in this number: about ${one(x.est)} ${unit} more</span>` : ""}${w ? `<span>${mean}: ${val(w.list[i])} ${unit}</span>` : ""}</span><span class="k">${val(x)} of ${fmt(Food.microNeed(i, sex, age()))} ${unit}</span></span></li>`; }).join("")}</ul>
    <p class="mut" style="margin-top:12px">These are estimates. One day says little, and a low number does not mean that you lack something. A GP can check that. In pregnancy the needs are different.</p><p class="mut" style="margin-top:8px"><b>Vitamin D:</b> food alone seldom gives 10 µg. UK advice is to consider a daily 10 µg supplement in autumn and winter.</p>
    <p class="mut" style="margin-top:8px">Figures: the UK government's food tables, then USDA. For USDA foods, the vitamins that US makers add are left out. Recommendations: <a href="https://assets.publishing.service.gov.uk/government/uploads/system/uploads/attachment_data/file/618167/government_dietary_recommendations.pdf" target="_blank" rel="noopener noreferrer">Public Health England, 2016</a>.</p>${end}`);
  $("dlg").querySelectorAll("[data-like]").forEach(b => { b.onclick = () => matchFood(m.none[b.dataset.like]); });
}
function matchFood(x) {
  const old = likeOf(x.food), per = x.g > 0 && x.kcal != null ? Math.round(x.kcal / x.g * 100) : null, save = goal => { Store.put("plans", { id: likeId(x.food), day: today(), goal, gone: !goal }); micro(); };
  let hits = [];
  open(`${head("Match " + x.name)}<form id="f" novalidate><label for="iq">Which plain food is most like it?<input class="in" id="iq" type="search" autocomplete="off" placeholder="Try sandwich or yogurt"></label><p class="mut" style="margin-top:6px">Its vitamins and minerals show as an estimate, each time you log this food.${per == null ? "" : ` This food has ${fmt(per)} kcal per 100 g. Choose one that is close.`}</p><ul class="list" id="ires"></ul><div class="row">${old ? `<button class="btn alt" type="button" id="rm">Remove match</button>` : ""}<button class="btn" type="button" data-act="micro">Back</button></div></form>`);
  const find = () => { const t = $("iq").value.trim(); hits = t && generic ? Food.search(generic, t).filter(f => microTable[f.id.split(":")[1]]?.some(v => v != null)).slice(0, 12) : []; $("ires").innerHTML = hits.map((f, i) => `<li><button class="item" type="button" data-hit="${i}"><span><b>${esc(f.name)}</b><span>${esc(f.src)} · ${fmt(f.kcal)} kcal per 100 g</span></span></button></li>`).join("") || (t ? `<li><p class="mut">${generic ? "No plain food with this name. Try one word." : "Loading the food list…"}</p></li>` : ""); };
  $("iq").oninput = find; $("f").onsubmit = e => { e.preventDefault(); $("ires").querySelector("[data-hit]")?.click(); };
  $("ires").onclick = e => { const b = e.target.closest("[data-hit]"); if (b) { const f = hits[+b.dataset.hit]; save(JSON.stringify({ food: f.id, name: f.name.slice(0, 200) })); } };
  if (old) $("rm").onclick = () => save("");
  $("iq").focus(); if (!generic) loadGeneric().then(() => { if ($("iq") && $("ires")) find(); });
}

/* ---- shopping list ----
   Ticks and own things stay on this device. After 7 days, food left in a pot no longer counts, and a tick on an own thing ends. */
const recipeOf = id => { const r = Store.find("meals", id); return r && !r.gone ? r : null; };
const week = () => plans().filter(x => x.day >= today() && x.day <= addDays(today(), 6));
/* Saves the ticks and the person's own things, and gives the way back. The own things go to the shared list when there is one. */
const ownThings = xs => [...new Map(xs.map(x => [x.name.trim().toLowerCase(), x])).values()].map(x => ({ key: x.name.trim().toLowerCase(), name: x.name, food: { id: x.food || "" }, g: x.g ?? null, day: x.day }));
function saveBag(bag) {
  const was = Store.get("shop", {}); if (!Share.on) { Store.set("shop", bag); return () => Store.set("shop", was); }
  const got = Object.assign({}, was.got), same = (a, b) => JSON.stringify(a) === JSON.stringify(b); const mine = []; for (const k of new Set([...Object.keys(bag.got), ...Object.keys(bag.had)])) if (!same(bag.got[k], bag.had[k])) { mine.push(k); if (bag.got[k]) got[k] = bag.got[k]; else delete got[k]; }
  const put = to => { takeGot(Object.fromEntries(mine.map(k => [k, to[k]]))); for (const k of mine) Share.tick(k, to[k]); };
  put(got); const back = Share.change("shop", bag.was, ownThings(bag.own)); return () => { put(was.got || {}); back(); };
}
function readBag() {
  // with a shared list, "was" is the list as this page knows it: what came in later is not deleted by a save
  const s = Store.get("shop", {}), got = {}, isDay = d => /^\d{4}-\d\d-\d\d$/.test(d), old = d => addDays(d, 7) <= today();
  for (const [k, t] of Object.entries(s.got || {})) if (t && isDay(t.day) && Array.isArray(t.ids) && addDays(t.day, 90) > today()) got[k] = { ids: t.ids, day: t.day, spare: old(t.day) ? {} : Object.assign({}, t.spare) };
  const own = (Share.on ? Share.rows("shop").map(x => ({ name: x.name, day: x.day, g: x.g, food: x.food.id })) : Array.isArray(s.own) ? s.own : []).filter(x => x && typeof x.name === "string").map(x => Object.assign({}, x, { day: isDay(x.day) && !old(x.day) ? x.day : "" }));
  return Share.on ? { got, own, was: ownThings(own), had: Object.assign({}, got) } : { got, own };
}
const AREAS = ["Fruit and veg", "Meat and fish", "Dairy and eggs", "Cupboard", "My own things"], AREA_C = [0, 2, 3, 1, 0], GROUP = { 13: 0, 14: 0, 16: 1, 18: 1, 19: 1, 12: 2 };
/* UK foods carry their group in the id. For the others the name decides. */
function areaOf({ key, name }) {
  const n = name.toLowerCase(), has = x => new RegExp(`\\b(${x})`).test(n);
  if (has("canned|tinned|dried|powder|sauce|stock|oil|flour|rice|pasta|noodle|bread|toast|wrap|oats?\\b|cereal|crisps|peanut|almond|cashew|walnut|nuts?\\b|seeds?\\b|juice|jam|honey|sugar|spice|beans in|baked beans|coconut milk|soya sauce")) return 3;
  const g = GROUP[/^uk:(\d\d)-/.exec(key)?.[1]]; if (g != null) return g;
  if (has("chicken|beef|pork|lamb|turkey|duck|bacon|ham\\b|sausage|mince|steak|gammon|salami|fish|salmon|tuna|cod\\b|haddock|prawn|mackerel|sardine|trout")) return 1;
  if (has("milk|yoghurt|yogurt|cheese|cheddar|mozzarella|feta|butter\\b|cream|eggs?\\b|quark|skyr|kefir|halloumi")) return 2;
  if (has("apple|banana|orange|lemon|lime|blueberr|strawberr|raspberr|grape|pear|peach|plum|mango|melon|kiwi|avocado|tomato|onion|garlic|carrot|potato|pepper|broccoli|spinach|kale|lettuce|salad|cucumber|courgette|aubergine|mushroom|cabbage|cauliflower|celery|leek|parsnip|pea|sweetcorn|green bean|asparagus|beetroot|ginger|herb|basil|coriander|parsley")) return 0;
  return 3;
}
/* What British farms have in each month, from the seasonal guide of the British Dietetic Association. Other countries need their own list, so they see none. */
const SEASON = ["Leeks,Parsnips,Kale,Pears,Brussels sprouts,Swede,Celeriac,Cabbage", "Purple sprouting broccoli,Leeks,Kale,Pears,Parsnips,Brussels sprouts,Cabbage,Swede", "Purple sprouting broccoli,Rhubarb,Leeks,Spring greens,Spring onions,Radishes,Watercress,Carrots", "Rhubarb,Spinach,New potatoes,Spring greens,Radishes,Rocket,Watercress,Kale", "Asparagus,Strawberries,New potatoes,Peas,Spinach,Lettuce,Radishes,Rhubarb", "Strawberries,Asparagus,Broad beans,Cherries,Peas,Courgettes,Raspberries,Cucumber", "Raspberries,Blueberries,Courgettes,Tomatoes,Broad beans,French beans,Cherries,New potatoes", "Tomatoes,Sweetcorn,Plums,Runner beans,Blackberries,Courgettes,Aubergine,Peppers", "Blackberries,Plums,Sweetcorn,Butternut squash,Pears,Runner beans,Tomatoes,Leeks", "Apples,Pumpkin,Pears,Butternut squash,Beetroot,Sweetcorn,Kale,Leeks", "Parsnips,Apples,Brussels sprouts,Pumpkin,Cranberries,Leeks,Celeriac,Kale", "Leeks,Parsnips,Kale,Pears,Brussels sprouts,Red cabbage,Swede,Cranberries"].map(x => x.split(",")), IN_SEASON = new Set(SEASON.flat());
const british = () => /^(Europe\/(London|Belfast|Jersey|Guernsey|Isle_of_Man)|GB|UTC|Etc\/.*)$/.test(Intl.DateTimeFormat().resolvedOptions().timeZone);
const shopEnd = () => (shown("uk") ? `<section aria-label="In season now"><h2 class="cap">In season now <small>British ${dateOf(today()).toLocaleDateString("en-GB", { month: "long" })}</small></h2><div class="chp" id="sea">${SEASON[dateOf(today()).getMonth()].map((x, i) => `<button type="button" data-sea="${x}" aria-pressed="false" style="--sc:var(--c${i % 4})"><i></i><span>${x}</span></button>`).join("")}</div></section>` : "") + (numbers() ? `<button class="btn alt full" type="button" data-act="compare" style="margin-top:18px">Compare two foods</button>` : "") + (Share.on ? shareBtn("margin-top:12px") : "");
/* Two foods side by side, per 100 g. The app names no winner. */
const LINES = [["kcal", "Calories", ""], ["p", "Protein", " g"], ["c", "Carbs", " g"], ["f", "Fat", " g"], ["fib", "Fibre", " g"]];
const alike = (a, b, k) => a == null || b == null ? a == b : Math.abs(a - b) < (k === "kcal" ? Math.max(5, Math.max(a, b) * .03) : .5);
async function compare(F = [null, null], all = false) {
  const at = F.findIndex(x => !x), put = f => compare(F.map((x, i) => i === at ? f : x));
  if (at > -1) { await pickFood(at || F[1] ? "Now the other food" : "Compare two foods", at || F[1] ? "Next to " + esc((F[0] || F[1]).name) : "Hold two packets in the shop and scan both, or search.", t => t ? findAll(t, 12).list : recent().slice(0, 6), put, `<div class="row"><button class="btn" type="button" id="cmpScan">Scan the barcode</button></div>`); $("cmpScan").onclick = () => scan(put); return; }
  const same = LINES.filter(([k]) => alike(F[0][k], F[1][k], k)), show = all ? LINES : LINES.filter(x => !same.includes(x)), cell = (f, k, u) => `<b>${f[k] == null ? "–" : fmt(Math.round(f[k] * 10) / 10) + u}</b>`;
  open(`${head("Two foods")}<p class="mut">Per 100 g. Tap a name to change that food.</p><div class="bx cp"><div class="cph"><span></span>${F.map((f, i) => `<button type="button" data-side="${i}">${esc(f.name)}</button>`).join("")}</div>${show.map(([k, n, u]) => `<div class="${same.some(x => x[0] === k) ? "same" : ""}"><span>${n}</span>${cell(F[0], k, u)}${cell(F[1], k, u)}</div>`).join("") || `<p>These two are nearly the same in each line.</p>`}</div>${same.length ? `<button class="btn alt full" type="button" id="cmpAll" style="margin-top:14px">${all ? "Only the differences" : "Show all lines"}</button>` : ""}`);
  if ($("cmpAll")) $("cmpAll").onclick = () => compare(F, !all);
  $("dlg").querySelectorAll("[data-side]").forEach(b => { b.onclick = () => compare(F.map((x, i) => i === +b.dataset.side ? null : x)); });
}
function shopPage() {
  const bag = readBag(), save = () => { saveBag(bag); if (Share.on) Object.assign(bag, readBag()); }, xs = week(), theirs = () => Share.on ? Share.rows("plan", k => !k.startsWith(Share.me + ":")) : [];
  let list = []; const grams = g => g >= 1000 ? fmt(Math.round(g / 10) / 100) + " kg" : fmt(g) + " g";
  const draw = () => { const had = nameOf(document.activeElement), was = Object.fromEntries([...$("shopL").querySelectorAll("label")].map(x => [x.dataset.k, x.getBoundingClientRect().top])); list = Food.toBuy(xs, recipeOf, bag.got); const them = theirs();
    const all = [...list.map((x, i) => ({ k: x.key, id: "b" + i, at: `data-i="${i}"`, name: x.name, w: grams(x.g), has: x.has, area: areaOf(x) })), ...bag.own.map((x, i) => ({ k: "o" + x.name, id: "o" + i, at: `data-o="${i}"`, name: x.name, w: x.g > 0 ? grams(x.g) : "", has: !!x.day, area: x.food ? areaOf({ key: x.food, name: x.name }) : IN_SEASON.has(x.name) ? 0 : 4, rm: i, rmAt: `data-rm="${i}"` })), ...them.map((x, i) => ({ k: x.key, id: "t" + i, at: `data-t="${esc(x.key)}"`, name: x.name, w: x.g > 0 ? grams(x.g) : "", has: !!x.day, area: areaOf({ key: x.food.id || "", name: x.name }), them: true, rm: i, rmAt: `data-rt="${esc(x.key)}"` }))], got = all.filter(x => x.has).length;
    $("shopL").innerHTML = `${all.length ? `<section class="card" aria-label="In the bag"><div class="bag"><span>${got} of ${all.length} in the bag</span><span class="pgr"><i style="width:${got / all.length * 100}%"></i></span></div>${xs.length ? `<p class="mut">For planned meals to ${esc(dayName(addDays(today(), 6)))}. Weights as in the recipe.</p>` : ""}</section>` : ""}${AREAS.map((name, j) => { const ys = all.filter(x => x.area === j).sort((x, y) => x.has - y.has), left = ys.filter(x => !x.has).length; return ys.length ? `<section class="gp" style="--sc:var(--c${AREA_C[j]})"><h2 class="hd">${name}<small>${left ? left + " to buy" : "Done"}</small></h2>${ys.map(x => `<div class="tk"><label class="tick" data-k="${esc(x.k)}"><input type="checkbox" id="${x.id}" ${x.at} ${x.has ? "checked" : ""}><span>${esc(x.name)}${x.them ? `<small>For your partner's meal</small>` : ""}</span><b>${x.w}</b></label>${x.rm == null ? "" : `<button class="sq" type="button" ${x.rmAt} aria-label="Remove ${esc(x.name)}">×</button>`}</div>`).join("")}</section>` : ""; }).join("")}`; focusOn(had);
    if (!reduceMotion()) for (const x of $("shopL").querySelectorAll("label")) { const d = was[x.dataset.k] - x.getBoundingClientRect().top; if (d) x.parentNode.animate([{ transform: `translateY(${d}px)` }, { transform: "none" }], { duration: 340, easing: "cubic-bezier(.2,.8,.2,1)" }); }
    for (const b of $("sea")?.children || []) { const on = bag.own.some(x => x.name === b.dataset.sea && !x.day); b.setAttribute("aria-pressed", on); b.firstElementChild.textContent = on ? "✓" : "+"; } };
  draw();
  if ($("sea")) $("sea").onclick = e => { const name = e.target.closest("[data-sea]")?.dataset.sea; if (!name) return; const i = bag.own.findIndex(x => x.name === name); if (i > -1 && !bag.own[i].day) bag.own.splice(i, 1); else if (i > -1) bag.own[i].day = ""; else bag.own.push({ name, day: "" }); save(); draw(); };
  $("shopL").onchange = e => { const { i, o, t } = e.target.dataset, on = e.target.checked;
    if (t) { const was = theirs(), x = was.find(y => y.key === t); if (x) { bought({ name: x.name, food: x.food.id, g: x.g }, on); Share.change("plan", was, was.map(y => y === x ? Object.assign({}, y, on ? { day: today() } : { day: "", got: null }) : y)); } return draw(); }
    bought(i != null ? { name: list[i].name, food: list[i].key, g: list[i].g } : bag.own[o], on); if (i != null) { const k = list[i].key; if (on) bag.got[k] = Food.tickOff(xs, recipeOf, bag.got[k], today()); else delete bag.got[k]; } else bag.own[o].day = on ? today() : ""; save(); draw(); };
  $("shopL").onclick = e => { const r = e.target.closest("[data-rt]"); if (r) { const was = theirs(); Share.change("plan", was, was.filter(x => x.key !== r.dataset.rt)); draw(); $("own").focus(); return; } const b = e.target.closest("[data-rm]"); if (b) { bag.own.splice(+b.dataset.rm, 1); save(); draw(); $("own").focus(); } };
  $("own").oninput = () => { shopOwn = $("own").value; };
  $("shopF").onsubmit = e => { e.preventDefault(); const name = $("own").value.trim(); if (!name) return $("own").focus(); bag.own.push({ name, day: "" }); save(); $("own").value = shopOwn = ""; draw(); };
  $("send").onclick = async () => { const say = m => { if ($("shopSay")) $("shopSay").textContent = m; }, text = [...list.filter(x => !x.has).map(x => `${x.name}, ${grams(x.g)}`), ...bag.own.concat(theirs()).filter(x => !x.day).map(x => x.name + (x.g > 0 ? `, ${grams(x.g)}` : ""))].join("\n"); if (!text) return say("Nothing left to buy.");
    try { if (navigator.share) await navigator.share({ text }); else { await navigator.clipboard.writeText(text); say("List copied."); } } catch (e) { if (e.name !== "AbortError") say("This browser cannot share the list."); } };
}

/* ---- the plan's windows ---- */
const HOLD = {
  bmi: `<p>From your height and weight, the app sets no calorie plan for losing fat. You can still log your meals.</p><p style="margin-top:10px">If food or body weight worries you, <a href="https://www.beateatingdisorders.org.uk" target="_blank" rel="noopener noreferrer">Beat</a> can help.</p>`,
  age60: "From 60, eating less than you burn can cost muscle and bone. From your height and weight, the plan keeps you at your present weight."
};
const RESTS = "For now it holds your weight, because of Hold progress, a maintenance week or a race in your Training app.";
const macros = a => `<div class="tiles three">${[["prot", "Protein"], ["carb", "Carbs"], ["fat", "Fat"]].map(([k, n]) => `<div><b>${fmt(a[k])} g</b><span>${n}</span></div>`).join("")}</div>`;
const kcalSplit = (p, kcal) => { const a = aimOf(p); return Object.assign({}, a, a.split(kcal)); };
const planTop = p => { const kcal = dayKcal(today()); return `<div class="big">${fmt(kcal)} <small>kcal a day</small></div>${macros(kcalSplit(p, kcal))}${kcal > planKcal() ? `<p style="margin-top:12px">${RESTS} After that it is ${fmt(planKcal())} kcal again.</p>` : ""}`; };
function planCard() {
  const p = plan(), a = p && aimOf(p);
  if (!p) return `<section class="card"><h2>My calorie plan</h2><p>Give the app your goal. It starts with a first guess, then learns what you really burn from your meals and your weight.</p><button class="btn full" type="button" data-act="planedit" style="margin-top:12px">Make my plan</button></section>`;
  return `<section class="card"><h2>My calorie plan</h2>${!a ? `<p>Add your weight to see your plan.</p>` : a.hold === "bmi" ? HOLD.bmi : `${planTop(p)}
    <p style="margin-top:12px"><b>${Plan.GOALS[p.goal]}.</b> ${p.burn && p.burn === p.hold ? `You typed that ${fmt(p.burn)} kcal a day hold your weight.` : p.burn ? `You burn about ${fmt(p.burn)} kcal a day, measured from your meals and weight.` : !onFormula(p) ? "This is your own number." : `This is a first guess. It can be 10% too high or too low.${p.cardio == null && p.log ? ` It counts the cardio in your Training app: ${fmt(p.log[0])} minutes a week.` : ""}`}</p>${p.fat && !p.lean ? `<p class="mut" style="margin-top:6px">Your body fat scan is out of date. Tap Change my plan.</p>` : ""}${a.hold ? `<p class="mut" style="margin-top:6px">${HOLD.age60}</p>` : ""}`}
    <div class="row">${a && a.hold !== "bmi" ? `<button class="btn" type="button" data-act="checkin">Check-in</button>` : `<button class="btn" type="button" data-act="weigh">Add weight</button>`}<button class="btn alt" type="button" data-act="planedit">Change my plan</button></div><button class="link" type="button" data-act="planstop" style="margin-top:6px">Stop using a plan</button></section>`;
}
/* What the gym app knows already, when it is used in this browser. */
function fromGym() {
  let s = null; try { s = JSON.parse(localStorage.getItem("gl.settings")); } catch (_) {} if (!s || typeof s !== "object") return Store.get("gymans", {});
  const g = Array.isArray(s.goals) ? s.goals : [], cm = Plan.heightIn(s.height);
  return { goal: g.includes("fatloss") ? g.includes("muscle") ? "recomp" : "lose" : g.includes("muscle") ? "gain" : "", sex: { male: "m", female: "f" }[s.gender] || "", cm, level: { start: "new", lt1: "new", "1to3": "int", "3plus": "adv" }[s.exp] || "", days: +s.days || null, mins: +s.mins || null, act: Object.hasOwn(Plan.ACTS, s.activity) ? s.activity : "", fatPct: fatIn(s.fatPct) };
}
const gymLog = () => more().log || (Store.linked && Store.get("gymlog", null)) || null;
// "Lose fat" and "Lose fat and build muscle" sit on opposite corners: next to each other in a list, the wrong one got the tap.
const GOAL_TILES = [["lose", "Eat less than you burn"], ["gain", "Eat a little more"], ["stay", "Eat what you burn"], ["recomp", "Eat a little less, and lift"]];
const ANSWERS = ["goal", "sex", "cm", "level", "days", "mins", "act"];
function editPlan(typed) {
  const old = Store.find("plans", "plan"), had = more(), v = typed || Object.assign({}, Plan.ok(old) ? old : fromGym(), had), kg = kgToday(); if (!withMore({}, v).lean) delete v.fat;
  const pick = (id, label, list, now) => `<label for="${id}" class="wide">${label}<select class="in" id="${id}"><option value="">Choose</option>${list.map(([k, n]) => `<option value="${k}" ${k === now ? "selected" : ""}>${esc(n)}</option>`).join("")}</select></label>`;
  open(`${head("My calorie plan")}<p class="mut">For adults. Not for pregnancy or breastfeeding: follow your midwife or doctor then.</p><form id="f" novalidate><div class="grid"><fieldset class="goals wide" id="pg"><legend>Goal</legend>${GOAL_TILES.map(([k, t]) => `<label><input type="radio" name="goal" value="${k}" ${k === v.goal ? "checked" : ""}><b>${Plan.GOALS[k]}</b><small>${t}</small></label>`).join("")}</fieldset>
    <label for="ph">Height<input class="in" id="ph" autocomplete="off" placeholder="178 or 5'10" value="${v.cm || ""}"></label><label for="pw">Weight now<input class="in" id="pw" autocomplete="off" placeholder="82 or 12 st 7" value="${kg ? inUnit(kg) : ""}"></label>
    ${pick("ps", "Body for the calorie formula", [["m", "Male"], ["f", "Female"], ["x", "Between the two"]], v.sex)}
    <label for="pd">Gym sessions a week<input class="in" id="pd" inputmode="numeric" autocomplete="off" value="${v.days ?? ""}"></label><label for="pm">Minutes for each<input class="in" id="pm" inputmode="numeric" autocomplete="off" value="${v.mins ?? ""}"></label>
    ${pick("pl", "Time you have lifted weights", Object.entries(Plan.LEVELS), v.level)}${pick("pa", "The rest of your day", Object.entries(Plan.ACTS).map(([k, x]) => [k, x[0]]), v.act)}
    <label for="pf" class="wide">Fat, part of your calories<select class="in" id="pf"><option value="">The app chooses</option>${FATS.map(n => `<option ${n === v.fatPct ? "selected" : ""} value="${n}">${n}%${n === 25 ? ", more carbs" : ""}</option>`).join("")}</select></label></div>
    <details id="more" ${Object.keys(Plan.MORE).some(k => v[k] != null) ? "open" : ""}><summary>For a closer number, if you know these</summary><div class="grid"><label for="ms">Steps on a normal day, without cardio<input class="in" id="ms" inputmode="numeric" autocomplete="off" placeholder="7000" value="${v.steps ?? ""}"></label><label for="mc">Cardio, minutes a week<input class="in" id="mc" inputmode="numeric" autocomplete="off" placeholder="60" value="${v.cardio ?? ""}"></label>${v.cardio == null && gymLog() ? `<p class="mut wide">Empty: the app counts the ${fmt(gymLog()[0])} minutes a week from your Training app.</p>` : ""}
    ${pick("me", "How hard the cardio is", Object.entries(Plan.EFFORTS).map(([k, x]) => [k, x[0]]), v.effort)}<label for="mf" class="wide">Body fat %, only from a DXA or Bod Pod scan of the last 12 weeks<input class="in" id="mf" inputmode="decimal" autocomplete="off" value="${v.fat ?? ""}"></label>
    <label for="mh" class="wide">Calories a day that hold your weight<input class="in" id="mh" inputmode="numeric" autocomplete="off" value="${v.hold ?? ""}"><small class="mut">From your own tracking. The app then uses this in place of a formula.</small></label></div></details><p class="err" id="fErr" role="alert"></p><div class="row"><button class="btn">See my plan</button></div></form>`);
  $("f").onsubmit = e => { e.preventDefault(); const bad = (id, t) => { $("fErr").textContent = t; if ($(id).closest("details")) $("more").open = true; (id === "pg" ? $("pg").querySelector("input") : $(id)).focus(); }, goal = $("f").elements.goal.value;
    if (!goal) return bad("pg", "Choose a goal.");
    const cm = Plan.heightIn($("ph").value); if (!cm) return bad("ph", "Height: type it as 178 (cm) or 5'10.");
    const w = kg && $("pw").value.trim() === inUnit(kg) ? kg : readKg($("pw").value); if (!w) return bad("pw", "Weight: type it as 82 (kg), 180 lb or 12 st 7.");
    if (!$("ps").value) return bad("ps", "Choose which body the formula uses.");
    const days = numIn($("pd").value), mins = days === 0 ? 0 : numIn($("pm").value); if (days == null || days > 7) return bad("pd", "Sessions: type a number from 0 to 7."); if (mins == null || mins > 300) return bad("pm", "Minutes: type a number from 0 to 300.");
    if (!$("pl").value) return bad("pl", "Choose how long you have lifted."); if (!$("pa").value) return bad("pa", "Choose what the rest of your day is like.");
    const m2 = {}; for (const [k, id, t] of [["steps", "ms", "Steps: type a number from 0 to 60,000."], ["cardio", "mc", "Cardio: type the minutes a week, from 0 to 2,000."], ["fat", "mf", "Body fat: type a number from 3 to 65."], ["hold", "mh", "Calories that hold your weight: type a number from 1,000 to 8,000."]]) { if (!$(id).value.trim()) continue; const n = numIn($(id).value.replace("%", "")), [a, b] = Plan.MORE[k]; if (n == null || n < a || n > b) return bad(id, t); m2[k] = n; }
    if (m2.cardio) { if (!$("me").value) return bad("me", "Choose how hard the cardio is."); m2.effort = $("me").value; }
    if (m2.cardio == null && gymLog()) m2.log = gymLog();
    const fat = +$("pf").value || (had.fatPct == null && !v.fatPct ? null : 0);
    if (m2.fat) Object.assign(m2, m2.fat === v.fat ? { fatKg: v.fatKg, fatDay: v.fatDay } : { fatKg: null, fatDay: today() });
    const p = withMore({ goal, sex: $("ps").value, cm, level: $("pl").value, days, mins, act: $("pa").value }, {});
    if (w !== kg) saveWeight(today(), w); if (m2.fatKg === null) m2.fatKg = kgToday(); if (fat != null) m2.fatPct = fat; Object.assign(p, withMore({}, m2));
    if (p.hold > 3.5 * Plan.guess(p, kgToday(), age()).rmr) return bad("mh", "Calories that hold your weight: this is more than a body of your size can burn. Look for a typing error.");
    const typedNow = p.hold && p.hold !== had.hold, m = measured(Object.assign({}, p, { burn: !typedNow && Plan.ok(old) && old.burn !== had.hold && old.burn })), kgs = w === kg ? kg : kgToday(), real = m.ready && !m.odd ? m.burn : !typedNow && Plan.ok(old) && old.burn !== had.hold && old.burn || null, burn = real || p.hold || null, a = Plan.aim(p, kgs, age(), burn || Plan.guess(p, kgs, age()).burn, !burn);
    if (a.hold === "bmi") return open(`${head("My calorie plan")}${HOLD.bmi}<div class="row"><button class="btn" type="button" data-act="close">OK</button></div>`);
    // the gym app's number wins when it is for the same goal: it also knows the cardio
    const bare = x => JSON.stringify(Object.assign({}, x, { fatPct: undefined, own: undefined })), sameAnswers = ANSWERS.every(k => old?.[k] === p[k]) && bare(m2) === bare(withMore({}, had).lean ? had : Object.assign({}, had, { fat: undefined, fatKg: undefined, fatDay: undefined })), goalSame = plan() && old.goal === p.goal, now = burn ? null : eatNow(p, a, kgs), gym = Store.get("gymkcal", 0), same = !now && !burn && !a.hold && gym >= a.floor && Math.abs(gym / a.kcal - 1) < .15 && !near(gym, p, kgs), was = goalSame ? planKcal() : null, kcal = was && sameAnswers ? was : was && real ? Math.max(a.floor, Math.min(was + 200, Math.max(was - 200, a.kcal))) : now ? now.kcal : same ? Math.round(gym) : a.kcal;
    open(`${head("My calorie plan")}<div class="big">${fmt(kcal)} <small>kcal a day</small></div><div id="mac"></div><p style="margin-top:12px" id="goalSay">${plan() && old.goal !== goal ? `Your goal changes from <b>${Plan.GOALS[old.goal]}</b> to <b>${Plan.GOALS[goal]}</b>.` : `Your goal: <b>${Plan.GOALS[goal]}</b>.`}</p><p style="margin-top:8px">${was && kcal === was ? "This is your plan now." : now ? `This is your own number: the average of your last ${now.days} logged days.` : real ? `From what you really burn: about ${fmt(burn)} kcal a day.` : burn ? `From the ${fmt(burn)} kcal that hold your weight.` : same ? "This is the number from your Training app." : "This is a first guess. It can be 10% too high or too low."}</p>${a.hold ? `<p style="margin-top:8px">${HOLD.age60}</p>` : a.little ? `<p style="margin-top:8px">The app never suggests less than ${fmt(a.floor)} kcal for you. That is close to what you burn or above it, so expect little or no fat loss from food alone. More steps help.</p>` : ""}
      <p class="mut" style="margin-top:8px">${burn ? "" : `Log your meals and weigh yourself some mornings. After ${Plan.SPAN} days, the check-in shows what you really burn. `}It is an average for the week. No single day has to match it.</p>
      <label for="kc" style="margin-top:12px">Your own number, if you have a better one (kcal)<input class="in" id="kc" inputmode="numeric" autocomplete="off" placeholder="${kcal}"></label><p class="err" id="fErr" role="alert"></p><div class="row"><button class="btn alt" type="button" id="back">Back</button><button class="btn" type="button" id="use">Use this plan</button></div>`);
    $("back").onclick = () => editPlan(p);
    const own = () => { const t = $("kc").value.trim(), n = t ? numIn(t) : kcal; return n >= Math.max(1000, a.floor) && n <= 8000 ? Math.round(n) : null; }, mac = () => { const n = own() || kcal; $("dlg").querySelector(".big").innerHTML = `${fmt(n)} <small>kcal a day</small>`; $("mac").innerHTML = macros(Object.assign({}, a, a.split(n))); };
    mac(); $("kc").oninput = () => { $("fErr").textContent = ""; mac(); };
    $("use").onclick = () => { const n = own(); if (!n) { $("fErr").textContent = `Type a number from ${fmt(Math.max(1000, a.floor))}, the lowest the app allows for you, to 8,000.`; return $("kc").focus(); } close(); if ($("kc").value.trim()) Store.set("ownplan", { old: 1 }); if ($("kc").value.trim() || (had.own && n === was)) m2.own = 1; if (was && n === was && sameAnswers) { if (fat === (had.fatPct ?? null)) return toast("Your plan stays the same. The check-in can change it."); const put = x => Store.put("plans", { id: "more", day: today(), goal: JSON.stringify(x), gone: false }); put(m2); return toast("Your fat share is changed.", () => put(Object.assign({}, had, { fatPct: had.fatPct || 0 }))); } putPlan(Object.assign(p, { burn, kcal: n }), "Your plan is ready.", m2); }; };
}
function putPlan(p, text, extra) { const old = Store.find("plans", "plan"), was = Store.find("plans", "more"), back = [Object.assign({}, old || p, { id: "plan", day: old ? old.day : today(), gone: old ? old.gone : true })], now = [Object.assign({}, p, { id: "plan", day: today(), gone: false })];
  if (extra && (was || Object.keys(extra).length)) { now.push({ id: "more", day: today(), goal: JSON.stringify(extra), gone: false }); back.push(extra.fatPct ? { id: "more", day: today(), goal: JSON.stringify(Object.assign(more(), { fatPct: more().fatPct || 0 })), gone: false } : was || { id: "more", day: today(), goal: "{}", gone: true }); }
  Store.put("plans", now); toast(text, () => Store.put("plans", back)); }
const saveWeight = (d, kg) => Store.put("weights", { id: "w-" + d, day: d, kg, gone: false });
function weigh() {
  const d = route === "today" ? day : today(), mine = Store.list("weights").find(x => x.day === d), now = weights()[d]; let sure = 0;
  open(`${head("Weight, " + dayIn(d))}<form id="f" novalidate><label for="wt">In the morning, before you eat, is best<input class="in" id="wt" autocomplete="off" placeholder="82.4 kg, 180 lb or 12 st 7" value="${now ? inUnit(now) : ""}"></label><p class="err" id="fErr" role="alert"></p>
    <p class="mut" style="margin-top:8px">One morning can be half a kilo up or down from water. The app only reads the trend. ${Object.keys(Store.get("gymkg", {})).length ? "Weights you type in the Training app come here by themselves." : ""}</p><div class="row">${mine ? `<button class="btn alt" type="button" id="rm">Delete</button>` : ""}<button class="btn">Save</button></div></form>`);
  if (mine) $("rm").onclick = () => { close(); const r = linkDay(d), kgs = Store.get("gymkg", {}), was = kgs[d]; Store.put("weights", Object.assign({}, mine, { gone: true }));
    if (r) { Store.put("days", Object.assign({}, r, { typed: r.typed.split(",").filter(k => k && k !== "kg").join() })); delete kgs[d]; Store.set("gymkg", kgs); render(true); }
    toast("Deleted.", () => { if (was) Store.set("gymkg", Object.assign(Store.get("gymkg", {}), { [d]: was })); Store.put("weights", Object.assign({}, mine)); }); };
  $("f").onsubmit = e => { e.preventDefault(); const kg = readKg($("wt").value); if (!kg) { $("fErr").textContent = "Type a weight as 82.4 (kg), 180 lb or 12 st 7."; return $("wt").focus(); }
    const last = kgToday(); if (last && Math.abs(kg / last - 1) > .08 && sure !== kg) { sure = kg; $("fErr").textContent = `That is ${kgText(kg)}, and your last weight is ${kgText(last)}. If it is right, tap Save again.`; return; } close(); saveWeight(d, kg); toast("Saved."); };
}
function checkIn() {
  const p = plan(), kg = kgToday(); if (!p || !kg) return; const m = measured(p), end = `<div class="row"><button class="btn" type="button" data-act="close">OK</button></div>`;
  const count = (n, of, what) => `<div class="hand"><div><b>${what}</b></div><span class="k">${n} of ${of}</span></div>`;
  if (!m.ready) return open(`${head("Check-in")}<p>The app needs more days before it can say what you burn. Until then, your plan stays as it is.</p>${count(Math.min(m.food, Plan.FOOD_DAYS), Plan.FOOD_DAYS, "Full days of food")}${count(Math.min(m.weighed, Plan.WEIGH_INS), Plan.WEIGH_INS, "Morning weights")}
    <p class="mut" style="margin-top:10px">It looks at the last ${Plan.SPAN} days, with at least 2 weights in each week. Missed days are fine. When you did not log a full day, mark it on Today.</p>${end}`);
  if (m.odd) return open(`${head("Check-in")}<p>The food and the weight of the last ${Plan.SPAN} days do not fit together, so the app keeps your plan as it is.</p><p class="mut" style="margin-top:8px">Look for a weight or an amount with a typing error, and mark the days that you did not log in full.</p>${end}`);
  const cur = planKcal() || p.kcal, n = Plan.next(p, cur, kg, age(), m), kgw = Math.round(m.week * 10) / 10, move = kgw === 0 ? "steady" : `${kgw > 0 ? "+" : "−"}${unit() === "kg" ? fmt(Math.abs(kgw)) + " kg" : Math.round(Math.abs(m.week) / .045359237) / 10 + " lb"}`;
  if (n.hold === "bmi") return open(`${head("Check-in")}${HOLD.bmi}${end}`);
  const early = !isDue(p) && n.kcal !== cur && cur >= n.floor, stay = early || n.kcal === cur;
  open(`${head("Check-in")}<p class="mut">The last ${Plan.SPAN} days</p><div class="tiles three"><div><b>${fmt(m.mean)}</b><span>kcal eaten a day</span></div><div><b>${move}</b><span>${kgw === 0 ? "weight" : "a week"}</span></div><div><b>${fmt(m.burn)}</b><span>kcal you burn</span></div></div>
    <p class="mut" style="margin-top:8px">The true burn is probably between ${fmt(m.burn - m.off)} and ${fmt(m.burn + m.off)}.</p>
    <p style="margin-top:12px">${early ? `Your plan changed less than ${Plan.EVERY} days ago. Give it time: the next change can come ${esc(dayName(addDays(p.day, Plan.EVERY)))}.` : stay && !n.fits && Math.abs(m.mean - cur) > 100 ? `Your weight does not move as your goal asks, but you ate about ${fmt(m.mean)} kcal a day and your plan is ${fmt(cur)}. Eat close to the plan first. Then the app can see if the plan is right.` : stay && n.lowest ? `Your weight does not move as your goal asks, but your plan of ${fmt(cur)} kcal is already the lowest number the app gives you. Do not eat less. Look if oil, drinks and snacks are all in your log. More steps help too.` : stay && !n.fits ? `Your weight does not move as your goal asks yet, but the last weeks are not clear enough for a new number. Keep ${fmt(cur)} kcal a day until the next check-in.` : stay ? `This fits your goal. Keep ${fmt(cur)} kcal a day.` : `For your goal, <b>${fmt(n.kcal)} kcal</b> a day fits better than ${fmt(cur)}.`}</p>
    <div class="row">${stay ? `<button class="btn" type="button" id="keep">OK</button>` : `${cur >= n.floor ? `<button class="btn alt" type="button" id="keep">Keep ${fmt(cur)}</button>` : ""}<button class="btn" type="button" id="use">Use ${fmt(n.kcal)}</button>`}</div>`);
  if ($("keep")) $("keep").onclick = () => { close(); if (isDue(p)) putPlan(Object.assign({}, p, { burn: m.burn, kcal: cur }), "Your plan stays the same."); };
  if (!stay) $("use").onclick = () => { close(); putPlan(Object.assign({}, p, { burn: m.burn, kcal: n.kcal }), `Your plan is now ${fmt(n.kcal)} kcal a day.`); };
}

async function connect(f, id) {
  const was = Store.state.code !== "noaccess" && Store.get("sheet"), take = !!$("take")?.checked, ok = await (id ? f(id, take) : f(take)), { code } = Store.state;
  if (ok) { swap = false; toast("Connected."); } else if (was && was === Store.get("sheet")) toast(`${code === "noaccess" ? "The app cannot open that sheet." : code === "offline" ? "No signal." : "That did not work."} You still use the sheet from before.`); render(true);
}
/* ---- taps ---- */
const ACT = {
  day(b) { const d = addDays(day, +b.dataset.n), was = day; day = d > today() ? today() : d; if (day !== was) render(true); },
  weeks(b) { back = Math.max(0, back + +b.dataset.n); render(true); }, mealtab(b) { mealTab = +b.dataset.n; render(true); },
  usualadd() { const d = today(), xs = usualBreakfast(); if (day === d && xs.length && !onDay(d).some(x => x.meal === MEALS[0])) addAll(xs, MEALS[0], d); },
  addnow(b) { const f = usual().concat(recent()).find(x => x.id === b.dataset.id && (b.dataset.n || !q.trim())) || findFood(b.dataset.id); if (f) { newDay(); logFood(f, startG(f), meal, day, b.getBoundingClientRect()); } },
  view(b) { Store.set("pics", b.dataset.id === "pics"); results(); },
  askpick(b) { const x = b.dataset.n; picked = picked.includes(x) ? picked.filter(y => y !== x) : picked.concat(x); results(); },
  linepick(b) {
    const was = line.rows[+b.dataset.n];
    pickFood("Which food?", `"${esc(was.text)}"`, t => t ? findAll(t, 12).list : was.list, f => { const r = line.rows.find(x => x.text === was.text) || was; if (!r.mine) Object.assign(r, (({ g, guess }) => ({ g, guess }))(Food.meal(r.text, () => [f])[0])); Object.assign(r, { food: f, mine: true }); close(); results(); }, "");
  },
  lineadd() {
    if (line.q !== q.trim()) return readLine(); const ok = line.rows.filter(rowOk); if (!ok.length) return toast("Type the grams first."); newDay();
    q = $("q").value = line.rows.filter(r => !rowOk(r)).map(r => r.text).join(", "); line = { q: "", rows: [] };
    addAll(ok.map(r => { const f = keepFood(r.food); return { name: f.name, src: f.src, food: f.id, g: r.g, ...forGrams(f, r.g) }; }), meal, day); results();
  },
  compare() { compare(); },
  add(b) { newDay(); meal = b.dataset.meal; q = ""; location.hash = "#food"; },
  meal(b) { meal = b.dataset.meal; render(true); },
  pick(b) { const f = recent().find(x => x.id === b.dataset.id && !q.trim()) || findFood(b.dataset.id); if (f) amount(f); },
  entry(b) { const id = b.dataset.id, x = Store.find("log", id); if (x && x.src === LATER) return editEntry(id); openRow = openRow === id ? "" : id; render(true); if (openRow && !generic) nutsReady(x).then(() => { if (openRow === id && route === "today" && !$("dlg").open) render(true); }); },
  change(b) { editEntry(b.dataset.id); }, less(b) { stepRow(b.dataset.id, false); }, more(b) { stepRow(b.dataset.id, true); }, del(b) { delRow(b.dataset.id); }, copyto(b) { copyTo(b.dataset.id); }, foodnew() { editFood(); }, foodedit(b) { editFood(findFood(b.dataset.id)); }, photo(b) { const f = recent().find(x => x.id === b.dataset.id && !q.trim()) || findFood(b.dataset.id); if (f) photo(foodPho(f), f.name, f => { opener = `[data-act="pick"][data-id="${CSS.escape(f.id)}"]`; close(); }, f); },
  againno(b) { Store.set("nomeal", [...Store.get("nomeal", []), setOf(onDay(day).filter(x => x.meal === b.dataset.meal)).join("|")].slice(-100)); render(true); },
  againyes(b) { const m = b.dataset.meal, xs = onDay(day).filter(x => x.meal === m && x.food), usual = `My usual ${m.toLowerCase()}`; if (!xs.length) return;
    const [x] = Store.put("meals", { name: Store.list("meals").some(y => y.name === usual) ? xs.slice(0, 2).map(y => y.name.split(",")[0]).join(" and ") : usual, items: xs }); toast(`Saved in Meals as "${x.name}".`, () => Store.put("meals", Object.assign({}, x, { gone: true }))); Fx.pack([...$("view").querySelectorAll(`section[aria-label=${m}] .f4`)], $("tabs").querySelector("[href='#meals'] svg")); },
  savemeal(b) { saveMeal(b.dataset.meal); }, usemeal(b) { useMeal(b.dataset.id); }, close,
  scan() { aimToday(); fan(false); scan(); }, hand() { hand(); }, bowl, fit, unnamed() { aimToday(); fan(false); addUnnamed(); }, quick() { quick(); }, plus() { fan($("fan").hidden); }, unfan() { fan(false); },
  find() { aimToday(); fan(false); if (route !== "food") { q = ""; history.pushState(null, "", "#food"); go(); } $("q").focus(); },
  fanGo(b) { fan(false); if (b.dataset.go === "quick") { aimToday(); quick(); } else location.hash = "#meals"; },
  week() { weekOpen = !weekOpen; render(true); }, goday(b) { if (b.dataset.d > today()) return; day = b.dataset.d; if (route === "today") render(true); else location.hash = "#today"; }, brands: findBrands,
  getbrands() { Store.set("nobrands", null); ukTried = 0; loadBrands(); keepWorld(true); toast(worldPart === 1 ? "All branded foods are on this device." : "The download goes on while the app is open. It is about 50 MB, one time."); },
  copyday() { const xs = named(addDays(day, -1)), d = day; if (!xs.length) return; const made = Store.put("log", xs.map(({ id, at, ...x }) => Object.assign(x, { day: d }))); toast(`${made.length} food${made.length === 1 ? "" : "s"} copied.`, () => Store.put("log", made.map(y => Object.assign({}, y, { gone: true })))); },
  build() { aimToday(); buildMeal(); }, pot(b) { pot(b.dataset.id); }, eatone(b) { eatOne(b.dataset.id); }, potout(b) { takeOut(b.dataset.id); },
  homeadd: homeAdd, sharehome: shareHome, homeedit(b) { const x = atHome().find(y => y.id === b.dataset.id); if (x) homeEdit(x); }, homeout(b) { homeOut(b.dataset.id); }, makehome: makeHome, idea(b) { idea(+b.dataset.id); }, ideas() { allIdeas = !allIdeas; render(true); },
  homeeat(b) { const x = atHome().find(y => y.id === b.dataset.id); if (!x) return; aimToday(); meal = mealNow(); if (!findFood(x.id) && x.src === Brand.SRC) Store.put("foods", Object.assign(clean(x), { id: x.id, gone: false })); amount(Object.assign({}, findFood(x.id) || x, { lastG: Math.min(x.left ?? 1e9, homeUnit(x)?.g || x.porG || 100) })); },
  recipe(b) { recipe(b.dataset.id); }, newrecipe() { editRecipe(); },
  ate(b) { const x = Store.find("log", b.dataset.id); if (x && isPlan(x)) { const t = Date.now(); Store.set("ate", Object.assign(Object.fromEntries(Object.entries(Store.get("ate", {})).filter(e => e[1] > t - 864e5)), { [x.id]: t })); const r = Store.find("meals", x.food), m = x.meal.slice(PLAN.length);   // a recipe that changed after the plan was made counts as it is now
    Store.put("log", Object.assign({}, x, r && !r.gone && r.serves && r.items.length ? portion(r, 1) : {}, { meal: m })); focusOn(`[data-act="add"][data-meal="${m}"]`); toast(`Added to ${x.meal.slice(PLAN.length)}.`, () => Store.put("log", Object.assign({}, x))); } },
  unplan(b) { const x = Store.find("log", b.dataset.id); if (x) { Store.put("log", Object.assign({}, x, { gone: true })); focusOn(route === "today" ? `[data-act="add"][data-meal="${x.meal.slice(PLAN.length)}"]` : "[data-act=newrecipe]"); toast("Plan removed.", () => Store.put("log", Object.assign({}, x, { gone: false }))); } },
  water(b) { newDay(); if (+b.dataset.n > 0) Store.put("log", { day, meal: WATER, name: WATER, g: GLASS, kcal: 0, p: 0, c: 0, f: 0, fib: 0 }); else { const last = glasses(day).at(-1); if (last) Store.put("log", Object.assign({}, last, last.g > GLASS ? { g: last.g - GLASS } : { gone: true })); }
    const n = Math.round(glasses(day).reduce((a, x) => a + x.g, 0) / GLASS * 10) / 10; $("say").textContent = `${n} glass${n === 1 ? "" : "es"} of water`; },
  micro, fuel, fibre, prices, weigh, checkin: checkIn, planedit() { editPlan(); },
  planstop() { const p = Store.find("plans", "plan"); Store.put("plans", Object.assign({}, p, { gone: true })); toast("Plan removed. Your meals stay.", () => Store.put("plans", Object.assign({}, p, { gone: false }))); },
  signin() {
    const no = Store.signIn(), n = Store.queue().length; if (no === "room") { close(); toast(NO_ROOM); }
    if (no === "lost" && confirm(`This device could not keep ${n} change${n === 1 ? "" : "s"}, and a sign-in leaves this page. To keep a copy, tap Cancel, then Export in Me, Your data. Sign in and lose ${n === 1 ? "it" : "them"}?`)) Store.signIn(true);
  }, sync() { Store.sync(true).then(ok => { if (ok) toast("Everything is saved."); }); },
  linkyes() { Store.link(true).then(ok => { if (ok) { ownPlan(); toast("Both apps are linked."); } }); }, ownsay: ownSay, link() { location.hash = "#me/link"; }, notes() { notesOpen = !notesOpen; banner(); }, ownok() { close(); Store.set("ownplan", { old: 1 }); render(true); }, ownundo() { close(); const o = Store.get("ownplan"), p = Store.find("plans", "plan"); Store.set("ownplan", { old: 1 }); if (p && !p.gone) Store.put("plans", Object.assign({}, p, { kcal: o.old })); render(true); }, linkno() { Store.link(false); render(true); },
  usemine() { const r = linkDay(day), on = r && r.typed; if (!r) return; Store.put("days", Object.assign({}, r, { typed: on.split(",").filter(k => !Link.FOOD.includes(k)).join() })); toast("Your meals count for this day.", () => Store.put("days", Object.assign({}, r, { typed: on, since: Date.now() }))); Store.linkSoon(7000); },   // after the Undo is gone, the sheet gets the new total
  tell, invite, privacy() { location.href = "privacy.html"; }, saveout, erase, update, csv() { give("gym-nut-kitchen-food.csv", "text/csv", foodCsv()); }, json() { give("gym-nut-kitchen.json", "application/json", allJson()); },
  ...Object.fromEntries(LOOK.map(([k]) => ["look-" + k, b => { Store.set("look." + k, b.dataset.v); dress(); render(true); focusOn(`[data-act="look-${k}"][data-v="${b.dataset.v}"]`); }])), unit(b) { Store.set("unit", b.dataset.v); render(true); focusOn(`[data-act=unit][data-v=${b.dataset.v}]`); },
  birth, eating() { editing = true; render(); }, later() { Store.set("later", Date.now()); render(true); }, swap() { swap = !swap; render(true); },
  gymsheet() { return connect(Store.useSheet, Store.gymSheet()); }, usefound(b) { return connect(Store.useSheet, b.dataset.id); }, newsheet() { return connect(Store.newSheet); },
  async linksheet() { const id = Store.sheetIdOf($("link").value); if (!id) { $("linkErr").textContent = "That is not a Google Sheets link."; return; } return connect(Store.useSheet, id); },
  signout() { const n = Store.queue().length + Share.waiting, ph = Store.photos.size ? " Your own photos are only on this device and will be deleted." : ""; if (confirm((n ? `${n} change${n > 1 ? "s are" : " is"} not in a sheet yet and will be deleted. Sign out?` : "Sign out and remove your meals from this device?") + ph)) Store.signOut(); }
};
document.addEventListener("click", e => { const b = e.target.closest("[data-act]"); if (!e.target.closest(".nt")) shutNotes(); if (b) ACT[b.dataset.act](b); });
document.addEventListener("input", e => { if (e.target.dataset.lg) { const r = line.rows[+e.target.dataset.lg]; Object.assign(r, { g: numIn(e.target.value) || null, mine: true, guess: false }); e.target.closest(".lr").querySelector(".n").textContent = rowKcal(r); $("lineAdd").textContent = lineBtn(); } if (e.target.id === "q") { q = e.target.value; if (scrollY) scrollTo(0, 0); results(); } if (e.target.id === "meQ") { meQ = e.target.value; meFilter(); scrollTo(0, 0); } });
document.addEventListener("change", e => {
  if (e.target.id === "numbers") { Store.set("numbers", e.target.checked); render(true); }
  if (e.target.id === "part") Store.put("log", { id: "part-" + day, day, meal: PART, name: PART, g: 1, gone: !e.target.checked });
  if (e.target.id === "protein") { const t = e.target.value.trim(), n = t ? numIn(t) : 0, ok = !t || (n >= 5 && n <= 100); $("protErr").textContent = ok ? "" : "Type a number from 5 to 100, or leave it empty."; if (ok) Store.set("protein", n); }
  if (e.target.id === "dob") { const a = ageOn(e.target.value, today()); $("guardRow").hidden = !isTeen(a); }
});
const keepSafe = () => navigator.storage?.persist?.().catch(() => {});   // asks the browser not to clear the meals when space is low
document.addEventListener("keydown", e => { if (e.key === "Escape" && !$("fan").hidden) fan(false); });
$("dlg").addEventListener("click", e => { if (e.target === $("dlg")) close(); });
// A phone keeps the app open overnight: come back to the new day, not to yesterday.
let seen = today();
function newDay() { if (seen === today()) return false; if (day === seen) day = today(); seen = today(); meal = mealNow(); return true; }
const go = () => { editing = false; if ($("dlg").open) close(); fan(false); newDay(); const [r, s] = location.hash.slice(1).split("/"); route = Object.hasOwn(VIEWS, r) ? r : "today"; sub = route === "me" && Object.hasOwn(ME, s) ? s : ""; meQ = ""; openRow = ""; if (!meal) meal = mealNow(); render(); if (!allowed()) return; if (route === "progress") Store.readGood();
  if (r === "got") { history.replaceState(null, "", "#meals"); route = "meals"; mealTab = 1; render(); got(s || ""); }
  const page = PAGES.indexOf(route), tab = TABS.indexOf(route); animateIn(lastPage < 0 || page === lastPage ? "fade" : page > lastPage ? "left" : "right"); tabFx(lastTab, tab); lastPage = page; lastTab = tab; };
addEventListener("hashchange", go);
addEventListener("hashchange", () => { if (LISTS.includes(route)) Share.sync(); });
// Today with nothing open or half typed: the page can leave and come back and look the same.
const atRest = () => !document.hidden && allowed() && route === "today" && day === today() && !$("dlg").open && $("fan").hidden && !openRow && !$("toast").querySelector("button") && !Store.working && !document.activeElement?.matches("input,textarea,select");
document.addEventListener("visibilitychange", () => { if (document.hidden) { Store.flush(); if (stopScan) close(); return; } if (newDay() && !$("dlg").open) render(true); if (fresh && !$("dlg").open && !q.trim() && !Store.working && !Store.full) return location.reload(); (atRest() ? Store.renew(atRest) : Promise.resolve()).then(() => { Store.sync(true); Share.sync(); }); if (navigator.serviceWorker) navigator.serviceWorker.getRegistration().then(r => r && r.update()).catch(() => {}); });
// A screen that is being typed in is not drawn again.
const LISTS = ["meals", "shop"], redraw = () => { banner(); if (allowed() && !$("dlg").open && route !== "food" && !["link", "protein"].includes(document.activeElement?.id) && !$("protErr")?.textContent) render(true); else if (route === "food" && $("res") && !$("dlg").open) results(); };
const eatShared = () => Share.eaten(Store.any("log"), isPlan, iso, Store.queue().filter(q => q.kind === "log" && Date.now() - parseInt(q.x.id.slice(0, 8), 36) < 60000).map(q => q.x.id));
Store.onChange = () => { if (Share.on && shown("adult")) { if (Store.queue().some(x => x.kind === "meals" || x.kind === "log")) Share.soon(); eatShared(); } redraw(); };
const takeGot = ticks => { const s = Store.get("shop", {}); Store.set("shop", Object.assign({}, s, { got: Object.assign({}, s.got, ticks) })); };
Share.hooks = { changed: redraw, today, got: () => Store.get("shop", {}).got || {}, take: takeGot, log: eatShared,
  plan() { const xs = week(), { got } = readBag(); return Food.toBuy(xs, recipeOf, got).map(x => { const own = xs.filter(p => Food.shopping([p], recipeOf).some(y => y.key === x.key)); return Object.assign({}, x, { ids: own.map(p => p.id), next: Food.tickOff(own, recipeOf, got[x.key], today()) }); }); } };
// While a list is on the screen, the other person's changes come in by themselves.
setInterval(() => { if (Share.on && !document.hidden && LISTS.includes(route)) Share.sync(); }, 20000);
addEventListener("online", () => Share.sync());
addEventListener("storage", e => { if (e.key === "gk.share") redraw(); });   // another window of this app
$("dlg").addEventListener("close", () => { toastUp(); cookStop(); fbStop(); stopScan?.(); stopScan = null; if (route !== "food") render(true); else results(); focusOn(opener); });

Store.start().then(() => { go(); if (Store.refused) toast("Google did not give access, so your meals stay on this device. You can sign in again in Me."); if (allowed()) { keepSafe(); if (navigator.standalone || matchMedia("(display-mode: standalone)").matches) setTimeout(loadBrands, 3000); } postNotes(); Share.sync(); Store.sync(true).then(ok => { if (ok || !Store.get("sheet")) ownPlan(); }); });
// A phone can keep the app open for weeks. The new version shows when the person comes back to it.
let fresh = false; if (navigator.serviceWorker) { let had = !!navigator.serviceWorker.controller; navigator.serviceWorker.addEventListener("controllerchange", () => { fresh = had; had = true; }); }
// A photo that does not load goes away: the name on the colour is behind it.
document.addEventListener("error", e => { if (e.target.matches?.(".ph img")) e.target.remove(); }, true);
if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js", { updateViaCache: "none" }).catch(() => {});
})();
