/* Screens. Food (maths) and Store (data) hold everything that is not on the screen. */
(() => {
"use strict";
const CFG = window.KITCHEN, { numIn, forGrams, total, search, fromUsda, iso, addDays, ageOn } = Food;
const $ = id => document.getElementById(id);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const MEALS = ["Breakfast", "Lunch", "Dinner", "Snacks"], TITLES = { today: "Today", food: "Food", meals: "Meals", me: "Me" };
const today = () => iso(new Date());
const fmt = v => v == null ? "–" : v.toLocaleString("en-GB");
let day = today(), route = "today", meal = "", q = "", usda = null;

/* Age: nobody under 13, and 13 to 17 with a parent's or guardian's yes, as in the gym app. Under 18, calorie numbers are
   off until the person turns them on. */
const age = () => ageOn(Store.get("dob", ""), today());
const allowed = () => { const a = age(); return a != null && a >= 13 && (a >= 18 || Store.get("guardian", false)); };
const numbers = () => Store.get("numbers", null) ?? age() >= 18;

const dayName = d => d === today() ? "Today" : d === addDays(today(), -1) ? "Yesterday" : new Date(d + "T12:00").toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });
const onDay = d => Store.list("log").filter(x => x.day === d).sort((a, b) => a.id < b.id ? -1 : 1);
const mealNow = () => { const h = new Date().getHours(); return h < 11 ? "Breakfast" : h < 15 ? "Lunch" : h < 17 ? "Snacks" : "Dinner"; };
const gramsText = x => fmt(x.g) + " g";
const kcalText = x => numbers() ? `<span class="k">${fmt(x.kcal)} kcal</span>` : "";

/* ---- foods ---- */
const own = () => Store.list("foods").map(x => Object.assign({ own: 1, src: "My food" }, x));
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
const foodRow = f => `<li><button class="item" type="button" data-act="pick" data-id="${esc(f.id)}"><span><b>${esc(f.name)}</b><span>${f.own ? "My food" : "USDA"} · per 100 g</span></span>${kcalText(f)}</button>${f.own ? `<button class="link" type="button" data-act="foodedit" data-id="${esc(f.id)}" aria-label="Edit ${esc(f.name)}">Edit</button>` : ""}</li>`;
const findFood = id => own().find(f => f.id === id) || (usda || []).find(f => f.id === id);

/* ---- screens ---- */
const tiles = t => `<div class="tiles">${[["p", "Protein"], ["c", "Carbs"], ["f", "Fat"], ["fib", "Fibre"]].map(([k, n]) => `<div><b>${fmt(t[k])}${t[k] == null ? "" : " g"}</b><span>${n}</span></div>`).join("")}</div>`;
const VIEWS = {
  today() {
    const items = onDay(day), t = total(items);
    return `<div class="cols"><section class="card dots side"><div class="day"><button class="sq" type="button" data-act="day" data-n="-1" aria-label="Day before">‹</button><h2>${esc(dayName(day))}</h2><button class="sq" type="button" data-act="day" data-n="1" aria-label="Day after" ${day >= today() ? "disabled style=\"opacity:.35\"" : ""}>›</button></div>
      ${!items.length ? `<p class="mut" style="margin-top:12px">No food logged for this day.</p>` : numbers() ? `<div class="big">${fmt(t.kcal)} <small>kcal eaten</small></div>${tiles(t)}` : `<p style="margin-top:12px">${items.length} food${items.length > 1 ? "s" : ""} logged.</p>`}
      <button class="btn full" type="button" data-act="add" data-meal="${day === today() ? mealNow() : "Breakfast"}" style="margin-top:14px">Log a meal</button></section>
      <div>${MEALS.map(m => { const xs = items.filter(x => x.meal === m); return `<section class="card" aria-label="${m}"><div class="mh"><h2>${m}</h2>${xs.length && numbers() ? `<span class="k">${fmt(total(xs).kcal)} kcal</span>` : ""}<button class="sq" type="button" data-act="add" data-meal="${m}" aria-label="Add to ${m}">+</button></div>
        ${xs.length ? `<ul class="list">${xs.map(x => `<li><button class="item" type="button" data-act="entry" data-id="${esc(x.id)}"><span><b>${esc(x.name)}</b><span>${gramsText(x)}</span></span>${kcalText(x)}</button></li>`).join("")}</ul><button class="link" type="button" data-act="savemeal" data-meal="${m}">Save as a meal</button>` : ""}</section>`; }).join("")}</div></div>`;
  },
  food() {
    return `<section class="card dots"><label for="q">Search food<input class="in" id="q" type="search" autocomplete="off" enterkeyhint="search" placeholder="Try chicken breast or oats" value="${esc(q)}"></label>
      <div class="chips" role="group" aria-label="Add to">${MEALS.map(m => `<button type="button" data-act="meal" data-meal="${m}" aria-pressed="${m === meal}">${m}</button>`).join("")}</div>
      <p class="mut">Adding to ${esc(meal)}, ${esc(dayName(day))}.</p></section><section class="card" id="res"></section>`;
  },
  meals() {
    const ms = Store.list("meals").sort((a, b) => a.name.localeCompare(b.name));
    return `<section class="card dots"><h2>My meals</h2>${ms.length ? `<ul class="list">${ms.map(m => `<li><button class="item" type="button" data-act="usemeal" data-id="${esc(m.id)}"><span><b>${esc(m.name)}</b><span>${m.items.length} food${m.items.length === 1 ? "" : "s"}</span></span>${kcalText(total(m.items))}</button></li>`).join("")}</ul>` : `<p>Eat the same breakfast often? Log it once on Today, then tap <b>Save as a meal</b>. Next time you add all of it with one tap.</p>`}</section>`;
  },
  me() {
    const id = Store.get("sheet", ""), wait = Store.queue().length, gym = Store.gymSheet();
    return `<section class="card dots"><h2>My sheet</h2>${id ? `<p>Your meals are saved in <a href="https://docs.google.com/spreadsheets/d/${esc(id)}" target="_blank" rel="noopener">your Google Sheet</a>.</p><p class="mut" style="margin-top:6px">${wait ? wait + " change" + (wait > 1 ? "s" : "") + " waiting." : "Everything is saved."}</p>
        <div class="row">${Store.token() ? `<button class="btn alt" type="button" data-act="sync">Sync now</button>` : `<button class="btn" type="button" data-act="signin">Sign in to sync</button>`}</div>`
      : `<p>Your meals are only on this device now. Connect a Google Sheet to keep them safe and see them on your other devices.</p>${Store.token() ? `${gym ? `<button class="btn full" type="button" data-act="gymsheet" style="margin-top:12px">Use my Gym Nut sheet</button>` : ""}<button class="btn ${gym ? "alt" : ""} full" type="button" data-act="newsheet" style="margin-top:12px">Make a new sheet</button>
        <label for="link" style="margin-top:16px">Or paste the link of a sheet from the gym app<input class="in" id="link" type="url" autocomplete="off"></label><p class="err" id="linkErr"></p><button class="btn alt full" type="button" data-act="linksheet" style="margin-top:10px">Use this sheet</button>` : `<button class="btn full" type="button" data-act="signin" style="margin-top:12px">Sign in with Google</button>`}`}</section>
      <section class="card"><h2>Display</h2><label class="tick"><input type="checkbox" id="numbers" ${numbers() ? "checked" : ""}> Show calorie and nutrient numbers</label><p class="mut">When this is off, you can log your meals with no numbers on the screens.</p></section>
      <section class="card"><h2>My data</h2><p>Sign out removes your meals from this device. Your sheet keeps them.</p><button class="btn alt full" type="button" data-act="signout" style="margin-top:12px">Sign out</button></section>
      <p class="mut">${esc(CFG.name)} ${esc(CFG.version)}. Generic food data: USDA FoodData Central, SR Legacy.</p>`;
  }
};
function results() {
  const el = $("res"); if (!el) return;
  const typed = q.trim(), list = typed ? search(own().concat(usda || []), typed) : recent();
  el.innerHTML = `<h2>${typed ? "Results" : "Recent"}</h2>${list.length ? `<ul class="list">${list.map(foodRow).join("")}</ul>` : `<p>${!usda ? "Loading the food list…" : typed ? `No food found for "${esc(typed)}". Try one word, or add it as your own food.` : "Foods you log show here."}</p>`}
    <button class="btn alt full" type="button" data-act="foodnew" style="margin-top:14px">Add my own food</button>`;
}
function welcome() {
  $("app").classList.add("solo"); $("tabs").hidden = true; $("top").hidden = true;
  $("view").innerHTML = `<div class="hello"><img src="icons/lockup.svg" alt=""><h1>${esc(CFG.name)}</h1><p class="mut">${esc(CFG.tagline)}</p>
    <form class="card" id="ageForm" novalidate><label for="dob">Your birth date<input class="in" id="dob" type="date" max="${today()}" autocomplete="bday"></label><p class="mut" style="margin-top:6px">The app is for people aged 13 and over. Your birth date stays on this device.</p>
    <label class="tick" id="guardRow" hidden><input type="checkbox" id="guard"> A parent or guardian says I can use this app</label><p class="err" id="ageErr" role="alert"></p><button class="btn full" style="margin-top:14px">Start</button></form></div>`;
}
function render(keepFocus) {
  if (!allowed()) return welcome();
  $("app").classList.remove("solo"); $("tabs").hidden = false; $("top").hidden = false;
  document.title = TITLES[route] + " · " + CFG.name;
  $("top").innerHTML = `<img src="icons/mark.svg" alt=""><div><h1>${TITLES[route]}</h1><p>${esc(CFG.tagline)}</p></div>`;
  for (const a of $("tabs").children) if (a.hash === "#" + route) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current");
  $("view").innerHTML = VIEWS[route]();
  if (route === "food") { results(); loadUsda(); }
  banner();
  if (!keepFocus) { scrollTo(0, 0); $("view").focus({ preventScroll: true }); }
}
function banner() {
  const { code, msg } = Store.state, n = Store.queue().length, w = n + " change" + (n === 1 ? "" : "s") + " waiting. ";
  const text = !allowed() ? "" : code === "full" ? "This device's storage is full. Free some space, or your last change can be lost when you close the app."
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
const open = html => { $("dlg").innerHTML = html; if (!$("dlg").open) $("dlg").showModal(); };
const close = () => $("dlg").close();
const head = t => `<div class="dh"><h2>${esc(t)}</h2><button class="sq" type="button" data-act="close" aria-label="Close">×</button></div>`;
/* One window for a new entry and for a change to one. food = values per 100 g. */
function amount(food, entry) {
  let g = entry ? entry.g : food.lastG || food.porG || 100, m = entry ? entry.meal : meal;
  const draw = () => { const n = numIn($("amt").value), ok = n > 0 && n <= 5000; $("sum").innerHTML = ok && numbers() ? `<div class="big">${fmt(forGrams(food, n).kcal)} <small>kcal</small></div>${tiles(forGrams(food, n))}` : ""; return ok ? n : null; };
  open(`${head(food.name)}<form id="f" novalidate><label for="amt">Amount in grams</label><div class="step"><button class="sq" type="button" data-s="-10" aria-label="10 grams less">−</button><input class="in" id="amt" inputmode="decimal" autocomplete="off" value="${g}"><button class="sq" type="button" data-s="10" aria-label="10 grams more">+</button></div>
    ${food.porG ? `<div class="chips"><button type="button" data-g="${food.porG}">${esc(food.por || "1 portion")} (${fmt(food.porG)} g)</button></div>` : ""}<p class="err" id="fErr" role="alert"></p><div id="sum"></div>
    <div class="chips" role="group" aria-label="Meal">${MEALS.map(x => `<button type="button" data-m="${x}" aria-pressed="${x === m}">${x}</button>`).join("")}</div>
    <div class="row">${entry ? `<button class="btn alt" type="button" id="rm">Delete</button>` : ""}<button class="btn">${entry ? "Save" : "Add"}</button></div></form>`);
  draw();
  $("amt").oninput = draw;
  $("f").onclick = e => { const b = e.target.closest("button"); if (!b) return;
    if (b.dataset.s) { $("amt").value = Math.max(1, Math.round(((numIn($("amt").value) || 0) + +b.dataset.s) * 10) / 10); draw(); }
    if (b.dataset.g) { $("amt").value = b.dataset.g; draw(); }
    if (b.dataset.m) { m = b.dataset.m; for (const x of $("f").querySelectorAll("[data-m]")) x.setAttribute("aria-pressed", x === b); }
    if (b.id === "rm") { close(); Store.put("log", Object.assign({}, entry, { gone: true })); toast("Deleted.", () => Store.put("log", Object.assign({}, entry, { gone: false }))); } };
  $("f").onsubmit = e => { e.preventDefault(); const n = draw(); if (!n) { $("fErr").textContent = "Type an amount from 1 to 5,000 grams."; return; }
    close();
    Store.put("log", Object.assign({}, entry || { day, name: food.name, src: food.src, food: food.id }, { g: n, meal: m }, forGrams(food, n)));
    toast(entry ? "Saved." : `Added to ${m}.`); };
}
// An entry keeps its own values, so a later change to a food does not change past days. Per 100 g is worked back from them.
const perHundred = x => Object.assign({ id: x.food, name: x.name, src: x.src }, forGrams(x, 1e4 / x.g));
function editEntry(id) { const x = Store.data.log[id]; if (x) amount(Object.assign({}, perHundred(x), findFood(x.food) && sameFood(findFood(x.food), x) ? findFood(x.food) : {}), x); }
const sameFood = (f, x) => forGrams(f, x.g).kcal === x.kcal && forGrams(f, x.g).p === x.p;

function editFood(food) {
  const F = [["kcal", "Calories (kcal)", 900], ["p", "Protein (g)", 100], ["c", "Carbs (g)", 100], ["f", "Fat (g)", 100], ["fib", "Fibre (g), if shown", 100], ["porG", "One portion (g), if you want", 2000]];
  const v = food || { name: q.trim() };
  open(`${head(food ? "Change my food" : "Add my own food")}<form id="f" novalidate><label for="fn">Name<input class="in" id="fn" maxlength="80" autocomplete="off" value="${esc(v.name)}"></label><p class="mut" style="margin-top:12px">Copy the numbers from the "per 100 g" part of the label.</p>
    <div class="grid">${F.map(([k, n]) => `<label for="f_${k}">${n}<input class="in" id="f_${k}" inputmode="decimal" autocomplete="off" value="${v[k] ?? ""}"></label>`).join("")}</div><p class="err" id="fErr" role="alert"></p>
    <div class="row">${food ? `<button class="btn alt" type="button" id="rm">Delete</button>` : ""}<button class="btn">Save</button></div></form>`);
  if (food) $("rm").onclick = () => { close(); Store.put("foods", Object.assign({}, clean(food), { gone: true })); toast("Deleted. Days you logged keep it.", () => Store.put("foods", Object.assign({}, clean(food), { gone: false }))); };
  $("f").onsubmit = e => { e.preventDefault(); const bad = (id, t) => { $("fErr").textContent = t; $(id).focus(); };
    const x = { name: $("fn").value.trim() }; if (!x.name) return bad("fn", "Type a name.");
    for (const [k, n, max] of F) { const t = $("f_" + k).value.trim(), opt = k === "fib" || k === "porG"; x[k] = t ? numIn(t) : null; if ((!t && !opt) || (t && x[k] == null)) return bad("f_" + k, n.split(" (")[0] + ": type a number."); if (x[k] > max) return bad("f_" + k, `${n.split(" (")[0]}: the most is ${fmt(max)}.`); }
    if (x.p + x.c + x.f > 101) return bad("f_p", "Protein, carbs and fat add up to more than 100 g. Check the label.");
    x.por = x.porG ? "1 portion" : ""; close();
    const saved = Store.put("foods", Object.assign({}, food && clean(food), x));
    if (food) toast("Saved."); else amount(own().find(f => f.id === saved.id)); };
}
const clean = f => { const x = Object.assign({}, f); delete x.own; delete x.src; delete x.lastG; return x; };
function saveMeal(m) {
  const items = onDay(day).filter(x => x.meal === m).map(({ name, g, kcal, p, c, f, fib, src, food }) => ({ name, g, kcal, p, c, f, fib, src, food }));
  open(`${head("Save as a meal")}<form id="f" novalidate><label for="mn">Name<input class="in" id="mn" maxlength="60" autocomplete="off" placeholder="My usual ${esc(m.toLowerCase())}"></label><p class="err" id="fErr" role="alert"></p><p class="mut" style="margin-top:10px">${esc(items.map(x => x.name).join("; "))}</p><div class="row"><button class="btn">Save</button></div></form>`);
  $("f").onsubmit = e => { e.preventDefault(); const name = $("mn").value.trim(); if (!name) { $("fErr").textContent = "Type a name."; return; } close(); Store.put("meals", { name, items }); toast("Saved in Meals."); };
}
function useMeal(id) {
  const x = Store.data.meals[id]; if (!x) return; let m = meal || mealNow();
  open(`${head(x.name)}<ul class="list">${x.items.map(i => `<li><span class="item"><span><b>${esc(i.name)}</b><span>${gramsText(i)}</span></span>${kcalText(i)}</span></li>`).join("")}</ul><form id="f"><p class="mut">Add to ${esc(dayName(day))}:</p><div class="chips" role="group" aria-label="Meal">${MEALS.map(y => `<button type="button" data-m="${y}" aria-pressed="${y === m}">${y}</button>`).join("")}</div>
    <div class="row"><button class="btn alt" type="button" id="rm">Delete</button><button class="btn">Add all</button></div></form>`);
  $("f").onclick = e => { const b = e.target.closest("[data-m]"); if (b) { m = b.dataset.m; for (const y of $("f").querySelectorAll("[data-m]")) y.setAttribute("aria-pressed", y === b); } };
  $("rm").onclick = () => { close(); Store.put("meals", Object.assign({}, x, { gone: true })); toast("Deleted.", () => Store.put("meals", Object.assign({}, x, { gone: false }))); };
  $("f").onsubmit = e => { e.preventDefault(); close(); const made = x.items.map(i => Store.put("log", Object.assign({}, i, { day, meal: m }))); toast(`Added to ${m}.`, () => made.forEach(y => Store.put("log", Object.assign({}, y, { gone: true })))); };
}

/* ---- taps ---- */
const ACT = {
  day(b) { const d = addDays(day, +b.dataset.n); if (d <= today()) { day = d; render(); } },
  add(b) { meal = b.dataset.meal; q = ""; location.hash = "#food"; },
  meal(b) { meal = b.dataset.meal; render(true); },
  pick(b) { const f = recent().find(x => x.id === b.dataset.id && !q.trim()) || findFood(b.dataset.id); if (f) amount(f); },
  entry(b) { editEntry(b.dataset.id); }, foodnew() { editFood(); }, foodedit(b) { editFood(findFood(b.dataset.id)); },
  savemeal(b) { saveMeal(b.dataset.meal); }, usemeal(b) { useMeal(b.dataset.id); }, close,
  signin() { Store.signIn(); }, sync() { Store.sync(true).then(ok => { if (ok) toast("Everything is saved."); }); },
  async gymsheet() { if (await Store.useSheet(Store.gymSheet())) toast("Connected."); render(true); },
  async newsheet(b) { b.disabled = true; if (await Store.newSheet()) toast("Your new sheet is ready."); render(true); },
  async linksheet() { const id = Store.sheetIdOf($("link").value); if (!id) { $("linkErr").textContent = "That is not a Google Sheets link."; return; } if (await Store.useSheet(id)) toast("Connected."); render(true); },
  signout() { const n = Store.queue().length; if (confirm(n ? `${n} change${n > 1 ? "s are" : " is"} not in a sheet yet and will be deleted. Sign out?` : "Sign out and remove your meals from this device?")) Store.signOut(); }
};
document.addEventListener("click", e => { const b = e.target.closest("[data-act]"); if (b) ACT[b.dataset.act](b); });
document.addEventListener("input", e => { if (e.target.id === "q") { q = e.target.value; results(); } });
document.addEventListener("change", e => {
  if (e.target.id === "numbers") Store.set("numbers", e.target.checked);
  if (e.target.id === "dob") { const a = ageOn(e.target.value, today()); $("guardRow").hidden = !(a >= 13 && a < 18); }
});
document.addEventListener("submit", e => { if (e.target.id !== "ageForm") return; e.preventDefault();
  const v = $("dob").value, a = ageOn(v, today());
  if (a == null) { $("ageErr").textContent = "Type your birth date."; return; }
  if (a < 13) { $("ageErr").textContent = "Sorry, you must be 13 or over to use this app."; return; }
  if (a < 18 && !$("guard").checked) { $("guardRow").hidden = false; $("ageErr").textContent = "Ask a parent or guardian first, then tick the box."; return; }
  Store.set("dob", v); Store.set("guardian", a < 18); render(); });
$("dlg").addEventListener("click", e => { if (e.target === $("dlg")) close(); });
const go = () => { const r = location.hash.slice(1); route = VIEWS[r] ? r : "today"; if (!meal) meal = mealNow(); render(); };
addEventListener("hashchange", go);
// A phone keeps the app open overnight: come back to the new day, not to yesterday.
let seen = today();
document.addEventListener("visibilitychange", () => { if (document.hidden) return; if (seen !== today()) { if (day === seen) day = today(); seen = today(); meal = mealNow(); if (!$("dlg").open) render(true); } Store.sync(true); });
// A screen that is being typed in is not drawn again.
Store.onChange = () => { banner(); if (allowed() && !$("dlg").open && route !== "food" && document.activeElement?.id !== "link") render(true); else if (route === "food" && $("res") && !$("dlg").open) results(); };
$("dlg").addEventListener("close", () => { if (route !== "food") render(true); else results(); });

Store.readRedirect(); go(); Store.sync(true);
if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js", { updateViaCache: "none" }).catch(() => {});
})();
