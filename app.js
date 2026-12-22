/* Screens. Food (maths) and Store (data) hold everything that is not on the screen. */
(() => {
"use strict";
const CFG = KITCHEN, { numIn, forGrams, total, search, fromUsda, iso, addDays, ageOn } = Food;
const $ = id => document.getElementById(id);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const MEALS = ["Breakfast", "Lunch", "Dinner", "Snacks"], TITLES = { today: "Today", food: "Food", meals: "Meals", me: "Me" };
const today = () => iso(new Date());
const fmt = v => typeof v === "number" && isFinite(v) ? v.toLocaleString("en-GB") : "–";
let day = today(), route = "today", meal = "", q = "", usda = null;

/* Age: nobody under 13, and 13 to 17 with a parent's or guardian's yes, as in the gym app. Under 18, calorie numbers are
   off until the person turns them on. */
const age = () => ageOn(Store.get("dob", ""), today());
const allowed = () => { const a = age(); return a != null && a >= 13 && (a >= 18 || Store.get("guardian", false)); };
const numbers = () => Store.get("numbers", null) ?? age() >= 18;

const dayName = d => d === today() ? "Today" : d === addDays(today(), -1) ? "Yesterday" : new Date(d + "T12:00").toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });
/* Water is a row in the log too, one for each glass, so two devices can count at the same time. It is never in the food totals. */
const WATER = "Water", GLASS = 250;
const glasses = d => Store.list("log").filter(x => x.day === d && x.meal === WATER).sort((a, b) => a.at - b.at);
const onDay = d => Store.list("log").filter(x => x.day === d && x.meal !== WATER).sort((a, b) => a.id < b.id ? -1 : 1);
const mealNow = () => { const h = new Date().getHours(); return h < 11 ? "Breakfast" : h < 15 ? "Lunch" : h < 17 ? "Snacks" : "Dinner"; };
// A guide a person can choose, with no judgement when a meal is under it: the total of the day counts more (Fuel 5.1).
const proteinGuide = () => age() >= 18 && numbers() ? Store.get("protein", 0) : 0;
const proteinText = xs => { const t = total(xs), g = proteinGuide(), got = g && Math.round(t.p) >= g; return t.p == null ? "" : `<span class="pill${got ? " got" : ""}">${got ? "✓ " : ""}${fmt(Math.round(t.p))}${plus(t, "p")} g protein</span>`; };
const gramsText = x => fmt(x.g) + " g";
const kcalText = x => numbers() && x.kcal != null ? `<span class="k">${fmt(x.kcal)} kcal</span>` : "";

/* ---- foods ---- */
const own = () => Store.list("foods").map(x => Object.assign({}, x, { own: 1, src: x.src || "My food" }));
async function loadUsda() { if (usda) return; try { usda = (await (await fetch("foods.json")).json()).map(fromUsda); } catch (_) { return; } if (route === "food") results(); }
/* The last different foods, newest first. The values per 100 g come from the food itself when it is still there. */
function recent() {
  const seen = new Set(), all = own(), out = [];
  for (const x of Store.list("log").sort((a, b) => b.at - a.at)) {
    if (seen.has(x.food) || !x.food) continue; seen.add(x.food);
    const f = all.find(y => y.id === x.food) || (usda || []).find(y => y.id === x.food);
    if (f) out.push(Object.assign({}, f, { lastG: x.g }));
    if (out.length === 20) break;
  }
  return out;
}
const foodRow = f => `<li><button class="item" type="button" data-act="pick" data-id="${esc(f.id)}"><span><b>${esc(f.name)}</b><span>${esc(f.src)} · per 100 g</span></span>${kcalText(f)}</button>${f.own ? `<button class="link" type="button" data-act="foodedit" data-id="${esc(f.id)}" aria-label="Edit ${esc(f.name)}">Edit</button>` : ""}</li>`;
const findFood = id => own().find(f => f.id === id) || (usda || []).find(f => f.id === id) || brands.list.find(f => f.id === id);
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
const VIEWS = {
  today() {
    const items = onDay(day), t = total(items), water = glasses(day).length;
    return `<div class="cols"><section class="card dots side"><div class="day"><button class="sq" type="button" data-act="day" data-n="-1" aria-label="Day before">‹</button><h2>${esc(dayName(day))}</h2><button class="sq" type="button" data-act="day" data-n="1" aria-label="Day after" ${day >= today() ? "disabled style=\"opacity:.35\"" : ""}>›</button></div>
      ${!items.length ? `<p class="mut" style="margin-top:12px">No food logged for this day.</p>` : numbers() ? `<div class="big">${fmt(t.kcal)}${plus(t, "kcal")} <small>kcal eaten</small></div>${tiles(t)}` : `<p style="margin-top:12px">${items.length} food${items.length > 1 ? "s" : ""} logged.</p>`}
      <button class="btn full" type="button" data-act="add" data-meal="${day === today() ? mealNow() : "Breakfast"}" style="margin-top:14px">Log a meal</button></section>
      <div>${MEALS.map(m => { const xs = items.filter(x => x.meal === m); return `<section class="card" aria-label="${m}"><div class="mh"><h2>${m}</h2>${xs.length && numbers() ? `<span class="k">${fmt(total(xs).kcal)}${plus(total(xs), "kcal")} kcal</span>` : ""}<button class="sq" type="button" data-act="add" data-meal="${m}" aria-label="Add to ${m}">+</button></div>
        ${xs.length && numbers() ? proteinText(xs) : ""}${xs.length ? `<ul class="list">${xs.map(x => `<li><button class="item" type="button" data-act="entry" data-id="${esc(x.id)}"><span><b>${esc(x.name)}</b><span>${gramsText(x)}</span></span>${kcalText(x)}</button></li>`).join("")}</ul><button class="link" type="button" data-act="savemeal" data-meal="${m}">Save as a meal</button>` : ""}</section>`; }).join("")}
      <section class="card" aria-label="Water"><div class="mh"><h2>Water</h2><span class="k">${water} glass${water === 1 ? "" : "es"}</span><button class="sq" type="button" data-act="water" data-n="-1" aria-label="One glass less" ${water ? "" : "aria-disabled=\"true\" style=\"opacity:.35\""}>−</button><button class="sq" type="button" data-act="water" data-n="1" aria-label="One glass more">+</button></div><p class="mut" style="margin-top:6px">${water ? fmt(water * GLASS / 1000) + " litres. " : ""}1 glass is ${GLASS} ml. Drink when you are thirsty.</p></section></div></div>`;
  },
  food() {
    return `<section class="card dots"><label for="q">Search food<input class="in" id="q" type="search" autocomplete="off" enterkeyhint="search" placeholder="Try chicken breast or oats" value="${esc(q)}"></label>
      <div class="chips" role="group" aria-label="Add to">${MEALS.map(m => `<button type="button" data-act="meal" data-meal="${m}" aria-pressed="${m === meal}">${m}</button>`).join("")}</div>
      <p class="mut">Adding to ${esc(meal)}, ${esc(dayName(day))}.</p><button class="btn full" type="button" data-act="scan" style="margin-top:12px">Scan a barcode</button><button class="btn alt full" type="button" data-act="hand" style="margin-top:10px">Eating out? Use your hand</button></section><section class="card" id="res"></section>`;
  },
  meals() {
    const ms = Store.list("meals").sort((a, b) => a.name.localeCompare(b.name));
    return `<section class="card dots"><h2>My meals</h2>${ms.length ? `<ul class="list">${ms.map(m => `<li><button class="item" type="button" data-act="usemeal" data-id="${esc(m.id)}"><span><b>${esc(m.name)}</b><span>${m.items.length} food${m.items.length === 1 ? "" : "s"}</span></span>${kcalText(total(m.items))}</button></li>`).join("")}</ul>` : `<p>Eat the same breakfast often? Log it once on Today, then tap <b>Save as a meal</b>. Next time you add all of it with one tap.</p>`}</section>`;
  },
  me() {
    const id = Store.get("sheet", ""), wait = Store.queue().length, gym = Store.gymSheet(), lost = Store.state.code === "noaccess";
    return `<section class="card dots"><h2>My sheet</h2>${id && !lost ? `<p>Your meals are saved in <a href="https://docs.google.com/spreadsheets/d/${esc(id)}" target="_blank" rel="noopener">your Google Sheet</a>.</p><p class="mut" style="margin-top:6px">${wait ? wait + " change" + (wait > 1 ? "s" : "") + " waiting." : Store.state.code ? "" : "Everything is saved."}</p>
        <div class="row">${Store.token() ? `<button class="btn alt" type="button" data-act="sync">Sync now</button>` : `<button class="btn" type="button" data-act="signin">Sign in to sync</button>`}</div>`
      : `<p>${lost ? "The app cannot open your sheet. Your meals are still on this device. Choose a sheet, and the app saves all of them there." : "Your meals are only on this device now. Connect a Google Sheet to keep them safe and see them on your other devices."}</p>${Store.token() ? `${gym ? `<button class="btn full" type="button" data-act="gymsheet" style="margin-top:12px">Use my Gym Nut sheet</button>` : ""}<button class="btn ${gym ? "alt" : ""} full" type="button" data-act="newsheet" style="margin-top:12px">Make a new sheet</button>
        <label for="link" style="margin-top:16px">Or paste the link of a sheet from the gym app<input class="in" id="link" type="url" autocomplete="off"></label><p class="err" id="linkErr"></p><button class="btn alt full" type="button" data-act="linksheet" style="margin-top:10px">Use this sheet</button>` : `<button class="btn full" type="button" data-act="signin" style="margin-top:12px">Sign in with Google</button>`}`}</section>
      <section class="card"><h2>Display</h2><label class="tick"><input type="checkbox" id="numbers" ${numbers() ? "checked" : ""}> Show calorie and nutrient numbers</label><p class="mut">When this is off, you can log your meals with no numbers on the screens.</p>
        <div id="guide" ${numbers() ? "" : "hidden"}>${age() >= 18 ? `<label for="protein" style="margin-top:14px">Protein guide for each meal (g), if you want one<input class="in" id="protein" inputmode="decimal" autocomplete="off" value="${Store.get("protein", 0) || ""}"></label><p class="err" id="protErr" role="alert"></p><p class="mut" style="margin-top:6px">A meal that reaches it turns green. 25 to 40 g suits most adults. It is only a guide: the total for the day counts more.</p>` : ""}</div></section>
      <section class="card"><h2>My data</h2><p>Sign out removes your meals from this device. Your sheet keeps them.</p><button class="btn alt full" type="button" data-act="signout" style="margin-top:12px">Sign out</button></section>
      <p class="mut">${esc(CFG.name)} ${esc(CFG.version)}. Generic food data: USDA FoodData Central, SR Legacy. Branded food searches and barcodes go to <a href="https://world.openfoodfacts.org" target="_blank" rel="noopener noreferrer">Open Food Facts</a>, which gives its data under the <a href="https://opendatacommons.org/licenses/odbl/1-0/" target="_blank" rel="noopener">Open Database License</a>. It gets the words or the number, and nothing about you or your meals.</p>`;
  }
};
function results() {
  const el = $("res"); if (!el) return; const had = nameOf(document.activeElement);
  const typed = q.trim(), list = typed ? search(own().concat(usda || []), typed) : recent();
  const saved = new Set(own().map(f => f.code)), found = brands.q === typed ? brands.list.filter(f => !saved.has(f.code)) : [];
  el.innerHTML = `<h2>${typed ? "Results" : "Recent"}</h2>${list.length ? `<ul class="list">${list.map(foodRow).join("")}</ul>` : `<p>${!usda ? "Loading the food list…" : typed ? `No food found for "${esc(typed)}". Try one word, or add it as your own food.` : "Foods you log show here."}</p>`}
    ${typed ? `<h2 style="margin-top:18px">Branded foods</h2>${found.length ? `<ul class="list">${found.map(foodRow).join("")}</ul>` : brands.q === typed ? `<p class="mut">${esc(brands.say || "The branded foods found are already in your foods.")}</p>` : ""}${brands.q === typed && (brands.busy || brands.list.length) ? "" : `<button class="btn alt full" type="button" data-act="brands" style="margin-top:10px">Search branded foods</button>`}` : ""}
    <button class="btn alt full" type="button" data-act="foodnew" style="margin-top:14px">Add my own food</button>`;
  focusOn(had);
}
function welcome() {
  $("app").classList.add("solo"); $("tabs").hidden = true; $("top").hidden = true;
  $("view").innerHTML = `<div class="hello"><img src="icons/lockup.svg" alt=""><h1>${esc(CFG.name)}</h1><p class="mut">${esc(CFG.tagline)}</p>
    <form class="card" id="ageForm" novalidate><label for="dob">Your birth date<input class="in" id="dob" type="date" max="${today()}" autocomplete="bday"></label><p class="mut" style="margin-top:6px">The app is for people aged 13 and over. Your birth date stays on this device.</p>
    <label class="tick" id="guardRow" hidden><input type="checkbox" id="guard"> A parent or guardian says I can use this app</label><p class="err" id="ageErr" role="alert"></p><button class="btn full" style="margin-top:14px">Start</button></form></div>`;
}
/* A drawn screen has new buttons. The one that had the focus is found again, so a keyboard or screen reader keeps its place. */
const nameOf = el => !el || el === document.body ? "" : el.id ? "#" + CSS.escape(el.id) : el.dataset.act ? `[data-act="${el.dataset.act}"]` + ["id", "meal", "n"].filter(k => el.dataset[k] != null).map(k => `[data-${k}="${CSS.escape(el.dataset[k])}"]`).join("") : "";
const focusOn = name => { const el = name && document.querySelector(name); if (el && el !== document.activeElement) el.focus({ preventScroll: true }); };
function render(keepFocus) {
  if (!allowed()) return welcome();
  const had = keepFocus && nameOf(document.activeElement);
  $("app").classList.remove("solo"); $("tabs").hidden = false; $("top").hidden = false;
  document.title = TITLES[route] + " · " + CFG.name;
  $("top").innerHTML = `<img src="icons/mark.svg" alt=""><div><h1>${TITLES[route]}</h1><p>${esc(CFG.tagline)}</p></div>`;
  for (const a of $("tabs").children) if (a.hash === "#" + route) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current");
  $("view").innerHTML = VIEWS[route]();
  if (route === "food") { results(); loadUsda(); }
  banner();
  if (!keepFocus) { scrollTo(0, 0); $("view").focus({ preventScroll: true }); } else focusOn(had);
}
function banner() {
  const { code, msg } = Store.state, n = Store.queue().length, w = n + " change" + (n === 1 ? "" : "s") + " waiting. ";
  const text = !allowed() ? "" : Store.full ? "This device cannot keep your changes: its storage is full, or this is a private window. " + (n ? "Keep the app open until they are in your sheet." : "")
    : !Store.get("sheet") && !code ? "" : code === "auth" ? (n ? w : "") + "Your Google sign-in ran out (it lasts 1 hour)." : code === "offline" ? (n ? w + "They save when you are online." : "") : code === "busy" ? "Google is busy. The app tries again by itself."
    : code === "noaccess" ? "The app cannot open that sheet. Sign in with the Google account that made it in the gym app, or make a new sheet." : code ? "Not saved to your sheet: " + msg : "";
  $("banner").innerHTML = text ? `<div class="msg">${esc(text)}${code === "auth" ? ` <button class="link" type="button" data-act="signin">Sign in again</button>` : ""}</div>` : "";
}
let toastT;
function toast(text, undo) {
  clearTimeout(toastT);
  $("toast").innerHTML = `<span>${esc(text)}</span>${undo ? `<button class="link" type="button">Undo</button>` : ""}`;
  if (undo) $("toast").querySelector("button").onclick = () => { $("toast").innerHTML = ""; undo(); };
  toastT = setTimeout(() => { $("toast").innerHTML = ""; }, 6000);
}

/* ---- windows ---- */
let opener = "";
const open = html => { if (!$("dlg").open) opener = nameOf(document.activeElement); $("dlg").innerHTML = html; if (!$("dlg").open) $("dlg").showModal(); };
const close = () => $("dlg").close();
const head = t => `<div class="dh"><h2 id="dlgT">${esc(t)}</h2><button class="sq" type="button" data-act="close" aria-label="Close">×</button></div>`;
/* One window for a new entry and for a change to one. food = values per 100 g. */
function amount(food, entry, back) {
  const d = day;   // the day on the screen now, also when the person finishes after midnight
  let g = back ? back.g : entry ? entry.g : food.lastG || food.porG || 100, m = back ? back.m : entry ? entry.meal : meal;
  const draw = () => { const n = numIn($("amt").value), ok = n > 0 && n <= 5000; $("sum").innerHTML = ok && numbers() ? `<div class="big">${fmt(forGrams(food, n).kcal)} <small>kcal</small></div>${tiles(forGrams(food, n))}` : ""; return ok ? n : null; };
  open(`${head(food.name)}<form id="f" novalidate><label for="amt">Amount in grams</label><div class="step"><button class="sq" type="button" data-s="-10" aria-label="10 grams less">−</button><input class="in" id="amt" inputmode="decimal" autocomplete="off" value="${g}"><button class="sq" type="button" data-s="10" aria-label="10 grams more">+</button></div>
    ${food.porG ? `<div class="chips"><button type="button" data-g="${food.porG}">${esc(food.por || "1 portion")} (${fmt(food.porG)} g)</button></div>` : ""}<p class="err" id="fErr" role="alert"></p><div id="sum"></div>${entry ? "" : brandNote(food)}
    <div class="chips" role="group" aria-label="Meal">${MEALS.map(x => `<button type="button" data-m="${x}" aria-pressed="${x === m}">${x}</button>`).join("")}</div>
    <div class="row">${entry ? `<button class="btn alt" type="button" id="rm">Delete</button>` : ""}<button class="btn">${entry ? "Save" : "Add"}</button></div></form>`);
  draw();
  $("amt").oninput = draw;
  $("f").onclick = e => { const b = e.target.closest("button"); if (!b) return;
    if (b.dataset.s) { $("amt").value = Math.max(1, Math.round(((numIn($("amt").value) || 0) + +b.dataset.s) * 10) / 10); draw(); }
    if (b.dataset.g) { $("amt").value = b.dataset.g; draw(); }
    if (b.dataset.m) { m = b.dataset.m; for (const x of $("f").querySelectorAll("[data-m]")) x.setAttribute("aria-pressed", x === b); }
    if (b.id === "fix") return editFood(food, null, { g: draw() || g, m });
    if (b.id === "rm") { close(); Store.put("log", Object.assign({}, entry, { gone: true })); toast("Deleted.", () => Store.put("log", Object.assign({}, entry, { gone: false }))); } };
  $("f").onsubmit = e => { e.preventDefault(); const n = draw(); if (!n) { $("fErr").textContent = "Type an amount from 1 to 5,000 grams."; return; }
    close();
    // a branded food is kept with the person's own foods, so it is there next time, also with no signal
    if (!entry && food.src === Brand.SRC && !food.own) food = Object.assign({}, food, { id: Store.put("foods", Object.assign(clean(food), { id: "" }))[0].id });
    Store.put("log", Object.assign({}, entry || { day: d, name: food.name, src: food.src, food: food.id }, { g: n, meal: m }, entry && entry.g === n ? {} : forGrams(food, n)));
    toast(entry ? "Saved." : `Added to ${m}.`); };
}
function brandNote(food) {
  if (food.src !== Brand.SRC) return ""; const o = numbers() && Brand.odd(food);
  return `<div class="note">${o ? `<b>${o === "missing" ? "Some numbers are missing." : "These numbers do not fit together."}</b> Compare them with the label. ` : ""}${numbers() ? `<button class="link" type="button" id="fix">Change the numbers</button><br>` : ""}Data from <a href="https://world.openfoodfacts.org/product/${esc(food.code)}" target="_blank" rel="noopener noreferrer">Open Food Facts</a>, made by volunteers (<a href="https://opendatacommons.org/licenses/odbl/1-0/" target="_blank" rel="noopener">ODbL</a>).</div>`;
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
function hand() {
  const d = day, m = meal, n = { palm: 1, fist: 1, thumb: 1 }, rows = () => HAND.filter(h => n[h.id]).map(h => Object.assign({ name: h.name, src: "Hand guess", food: "", g: h.porG * n[h.id] }, forGrams(h, h.porG * n[h.id])));
  open(`${head("Use your hand")}<p class="mut">Compare the plate with your own hand. This is a rough guess, and that is fine for a meal out.</p><form id="f" novalidate>${HAND.map(h => `<div class="hand"><div><b>${h.label}</b><span>${h.say}</span></div><button class="sq" type="button" data-h="${h.id}" data-n="-0.5" aria-label="Half less: ${h.label}">−</button><output id="n_${h.id}" aria-label="${h.label}"></output><button class="sq" type="button" data-h="${h.id}" data-n="0.5" aria-label="Half more: ${h.label}">+</button></div>`).join("")}
    <div id="sum"></div><p class="err" id="fErr" role="alert"></p><p class="mut">Adding to ${esc(m)}, ${esc(dayName(d))}. For eggs, tofu, bread or vegetables, use the search.</p><div class="row"><button class="btn">Add</button></div></form>`);
  const draw = () => { for (const h of HAND) $("n_" + h.id).textContent = String(n[h.id]).replace(/^0?\.5$/, "½").replace(".5", "½"); const t = total(rows()); $("fErr").textContent = ""; $("sum").innerHTML = numbers() && rows().length ? `<div class="big">about ${fmt(Math.round(t.kcal / 10) * 10)} <small>kcal</small></div>${tiles(Object.fromEntries(Food.NUTS.map(k => [k, Math.round(t[k])])))}` : ""; };
  draw();
  $("f").onclick = e => { const b = e.target.closest("[data-h]"); if (b) { n[b.dataset.h] = Math.min(10, Math.max(0, n[b.dataset.h] + +b.dataset.n)); draw(); } };
  $("f").onsubmit = e => { e.preventDefault(); const xs = rows(); if (!xs.length) { $("fErr").textContent = "Add at least half a portion."; return; } close(); addAll(xs, m, d); };
}
// Adds foods in one go, with one Undo for all of them.
const addAll = (items, m, d) => { const made = Store.put("log", items.map(i => Object.assign({}, i, { day: d, meal: m }))); toast(`Added to ${m}.`, () => Store.put("log", made.map(y => Object.assign({}, y, { gone: true })))); };
/* ---- barcode ---- */
let stopScan = null;
function scan() {
  open(`${head("Scan a barcode")}<div class="cam" id="cam"><video id="vid" playsinline muted aria-label="Camera picture"></video></div><p class="mut" id="camSay" role="status" style="margin-top:8px">Hold the barcode in the green box.</p>
    <form id="f" novalidate><label for="code" style="margin-top:14px">Or type the number under the barcode<input class="in" id="code" inputmode="numeric" autocomplete="off"></label><p class="err" id="fErr" role="alert"></p><div class="row"><button class="btn">Find</button></div></form>`);
  $("f").onsubmit = e => { e.preventDefault(); const c = Brand.codeOf($("code").value); if (c) lookUp(c); else { $("fErr").textContent = "That is not a barcode number. Check each digit."; $("code").focus(); } };
  stopScan = Brand.scan($("vid"), c => { navigator.vibrate?.(60); lookUp(c); }, why => { $("cam")?.remove(); if ($("camSay")) $("camSay").textContent = why; });
}
async function lookUp(code) {
  stopScan?.(); stopScan = null; const mine = own().find(f => f.code === code); if (mine) return amount(mine);
  open(`${head("Barcode " + code)}<p role="status">Looking for this product…</p>`); const here = $("dlg").firstElementChild;
  let food = null, why = "This product is not in Open Food Facts yet."; try { food = await Brand.byCode(code); } catch (e) { why = e.code === "offline" ? "No signal, so the app cannot look for this product." : "Open Food Facts is busy."; }
  if (!here.isConnected || !$("dlg").open) return;   // the person closed the window
  if (food) return amount(food);
  open(`${head("Barcode " + code)}<p>${why} Copy the label once, and the app knows it the next time you scan it.</p><div class="row"><button class="btn alt" type="button" data-act="scan">Scan again</button><button class="btn" type="button" id="own">Copy the label</button></div>`);
  $("own").onclick = () => editFood(null, { code });
}
// An entry keeps its own values, so a later change to a food does not change past days. Per 100 g is worked back from them.
const perHundred = x => Object.assign({ id: x.food, name: x.name, src: x.src }, Object.fromEntries(Food.NUTS.map(k => [k, x[k] == null ? null : x[k] * 100 / x.g])));
function editEntry(id) { const x = Store.find("log", id); const f = x && findFood(x.food); if (x) amount(f && sameFood(f, x) ? f : perHundred(x), x); }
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
const clean = f => { const x = Object.assign({}, f); delete x.own; if (x.src === "My food") delete x.src; delete x.lastG; return x; };
function saveMeal(m) {
  const items = onDay(day).filter(x => x.meal === m).map(({ name, g, kcal, p, c, f, fib, src, food }) => ({ name, g, kcal, p, c, f, fib, src, food }));
  open(`${head("Save as a meal")}<form id="f" novalidate><label for="mn">Name<input class="in" id="mn" maxlength="60" autocomplete="off" placeholder="My usual ${esc(m.toLowerCase())}"></label><p class="err" id="fErr" role="alert"></p><p class="mut" style="margin-top:10px">${esc(items.map(x => x.name).join("; "))}</p><div class="row"><button class="btn">Save</button></div></form>`);
  $("f").onsubmit = e => { e.preventDefault(); const name = $("mn").value.trim(); if (!name) { $("fErr").textContent = "Type a name."; return; } close(); Store.put("meals", { name, items }); toast("Saved in Meals."); };
}
function useMeal(id) {
  const x = Store.find("meals", id), d = day; if (!x) return; let m = meal || mealNow();
  open(`${head(x.name)}<ul class="list">${x.items.map(i => `<li><span class="item"><span><b>${esc(i.name)}</b><span>${gramsText(i)}</span></span>${kcalText(i)}</span></li>`).join("")}</ul><form id="f"><p class="mut">Add to ${esc(dayName(day))}:</p><div class="chips" role="group" aria-label="Meal">${MEALS.map(y => `<button type="button" data-m="${y}" aria-pressed="${y === m}">${y}</button>`).join("")}</div>
    <div class="row"><button class="btn alt" type="button" id="rm">Delete</button><button class="btn">Add all</button></div></form>`);
  $("f").onclick = e => { const b = e.target.closest("[data-m]"); if (b) { m = b.dataset.m; for (const y of $("f").querySelectorAll("[data-m]")) y.setAttribute("aria-pressed", y === b); } };
  $("rm").onclick = () => { close(); Store.put("meals", Object.assign({}, x, { gone: true })); toast("Deleted.", () => Store.put("meals", Object.assign({}, x, { gone: false }))); };
  $("f").onsubmit = e => { e.preventDefault(); close(); addAll(x.items, m, d); };
}

/* ---- taps ---- */
const ACT = {
  day(b) { const d = addDays(day, +b.dataset.n); if (d <= today()) { day = d; render(); } },
  add(b) { newDay(); meal = b.dataset.meal; q = ""; location.hash = "#food"; },
  meal(b) { meal = b.dataset.meal; render(true); },
  pick(b) { const f = recent().find(x => x.id === b.dataset.id && !q.trim()) || findFood(b.dataset.id); if (f) amount(f); },
  entry(b) { editEntry(b.dataset.id); }, foodnew() { editFood(); }, foodedit(b) { editFood(findFood(b.dataset.id)); },
  savemeal(b) { saveMeal(b.dataset.meal); }, usemeal(b) { useMeal(b.dataset.id); }, close,
  scan, hand, brands: findBrands,
  water(b) { newDay(); if (+b.dataset.n > 0) Store.put("log", { day, meal: WATER, name: WATER, g: GLASS, kcal: 0, p: 0, c: 0, f: 0, fib: 0 }); else { const last = glasses(day).at(-1); if (last) Store.put("log", Object.assign({}, last, { gone: true })); }
    const n = glasses(day).length; $("say").textContent = `${n} glass${n === 1 ? "" : "es"} of water`; },
  signin() { Store.signIn(); }, sync() { Store.sync(true).then(ok => { if (ok) toast("Everything is saved."); }); },
  async gymsheet() { if (await Store.useSheet(Store.gymSheet())) toast("Connected."); render(true); },
  async newsheet(b) { b.disabled = true; if (await Store.newSheet()) toast("Your new sheet is ready."); render(true); },
  async linksheet() { const id = Store.sheetIdOf($("link").value); if (!id) { $("linkErr").textContent = "That is not a Google Sheets link."; return; } if (await Store.useSheet(id)) toast("Connected."); render(true); },
  signout() { const n = Store.queue().length; if (confirm(n ? `${n} change${n > 1 ? "s are" : " is"} not in a sheet yet and will be deleted. Sign out?` : "Sign out and remove your meals from this device?")) Store.signOut(); }
};
document.addEventListener("click", e => { const b = e.target.closest("[data-act]"); if (b) ACT[b.dataset.act](b); });
document.addEventListener("input", e => { if (e.target.id === "q") { q = e.target.value; results(); } });
document.addEventListener("change", e => {
  if (e.target.id === "numbers") { Store.set("numbers", e.target.checked); $("guide").hidden = !e.target.checked; }
  if (e.target.id === "protein") { const t = e.target.value.trim(), n = t ? numIn(t) : 0, ok = !t || (n >= 5 && n <= 100); $("protErr").textContent = ok ? "" : "Type a number from 5 to 100, or leave it empty."; if (ok) Store.set("protein", n); }
  if (e.target.id === "dob") { const a = ageOn(e.target.value, today()); $("guardRow").hidden = !(a >= 13 && a < 18); }
});
document.addEventListener("submit", e => { if (e.target.id !== "ageForm") return; e.preventDefault();
  const v = $("dob").value, a = ageOn(v, today());
  if (a == null) { $("ageErr").textContent = "Type your birth date."; return; }
  if (a < 13) { $("ageErr").textContent = "Sorry, you must be 13 or over to use this app."; return; }
  if (a < 18 && !$("guard").checked) { $("guardRow").hidden = false; $("ageErr").textContent = "Ask a parent or guardian first, then tick the box."; return; }
  Store.set("dob", v); Store.set("guardian", a < 18); render(); });
$("dlg").addEventListener("click", e => { if (e.target === $("dlg")) close(); });
// A phone keeps the app open overnight: come back to the new day, not to yesterday.
let seen = today();
function newDay() { if (seen === today()) return false; if (day === seen) day = today(); seen = today(); meal = mealNow(); return true; }
const go = () => { if ($("dlg").open) close(); newDay(); const r = location.hash.slice(1); route = VIEWS[r] ? r : "today"; if (!meal) meal = mealNow(); render(); };
addEventListener("hashchange", go);
document.addEventListener("visibilitychange", () => { if (document.hidden) { if (stopScan) close(); return; } if (newDay() && !$("dlg").open) render(true); Store.sync(true); if (navigator.serviceWorker) navigator.serviceWorker.getRegistration().then(r => r && r.update()).catch(() => {}); });
// A screen that is being typed in is not drawn again.
Store.onChange = () => { banner(); if (allowed() && !$("dlg").open && route !== "food" && !["link", "protein"].includes(document.activeElement?.id) && !$("protErr")?.textContent) render(true); else if (route === "food" && $("res") && !$("dlg").open) results(); };
$("dlg").addEventListener("close", () => { stopScan?.(); stopScan = null; if (route !== "food") render(true); else results(); focusOn(opener); });

Store.start().then(() => { go(); Store.sync(true); });
if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js", { updateViaCache: "none" }).catch(() => {});
})();
