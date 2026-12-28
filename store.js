/* What the app keeps: on the device first, then in the person's Google Sheet.

   Each sheet tab is a list that only grows. A change to an item adds a new row with the same id, and the newest row wins when
   the app reads the tab. So a request that is sent twice does no harm, and a person can sort or move rows in Google Sheets
   and the app still finds everything.
   shortcut: old versions of an item stay in the tab, tidy them when a tab passes about 50,000 rows. */
(() => {
"use strict";
const CFG = globalThis.KITCHEN, API = "https://sheets.googleapis.com/v4/spreadsheets";

/* ---- small settings ----
   The gym app is on the same web address and shares this storage. Its keys start with "gl.", ours with "gk.". */
const PRE = "gk.";
const get = (k, d) => { try { const v = JSON.parse(localStorage.getItem(PRE + k)); return v == null ? d : v; } catch (_) { return d; } };
const tight = new Set();   // what this storage had no room for
const set = (k, v) => { try { localStorage.setItem(PRE + k, JSON.stringify(v)); tight.delete(k); return true; } catch (_) { tight.add(k); return false; } };
const del = k => { localStorage.removeItem(PRE + k); tight.delete(k); };

/* ---- items ---- */
const TABS = {
  log: { title: "Kitchen log", cols: ["id", "day", "meal", "name", "g", "kcal", "p", "c", "f", "fib", "src", "food", "gone", "at"],
    head: ["Id", "Date", "Meal", "Food", "Grams", "Calories kcal", "Protein g", "Carbs g", "Fat g", "Fibre g", "Source", "Food id", "Deleted", "Saved at"] },
  foods: { title: "Kitchen foods", cols: ["id", "name", "kcal", "p", "c", "f", "fib", "por", "porG", "src", "code", "gone", "at"],
    head: ["Id", "Food", "Calories per 100 g", "Protein per 100 g", "Carbs per 100 g", "Fat per 100 g", "Fibre per 100 g", "Portion", "Portion g", "Source", "Barcode", "Deleted", "Saved at"] },
  meals: { title: "Kitchen meals", cols: ["id", "name", "items", "serves", "cooked", "steps", "gone", "at"], head: ["Id", "Meal", "Foods", "Portions", "Cooked weight g", "Steps", "Deleted", "Saved at"] },
  weights: { title: "Kitchen weights", cols: ["id", "day", "kg", "gone", "at"], head: ["Id", "Date", "Body weight kg", "Deleted", "Saved at"] },
  plans: { title: "Kitchen plan", cols: ["id", "day", "goal", "sex", "cm", "level", "days", "mins", "act", "burn", "kcal", "gone", "at"],
    head: ["Id", "Date", "Goal", "Sex", "Height cm", "Lifting", "Sessions a week", "Minutes", "Daily work", "Measured burn kcal", "Calories a day", "Deleted", "Saved at"] },
  prices: { title: "Kitchen prices", cols: ["id", "name", "pay", "g", "p", "kcal", "food", "gone", "at"], head: ["Id", "Food", "Price £", "Pack g", "Protein per 100 g", "Calories per 100 g", "Food id", "Deleted", "Saved at"] },
  // what the training app's cells held when this app last looked, see link.js
  days: { title: "Kitchen days", cols: ["id", "day", ...Link.KEYS, "typed", "since", "start", "gone", "at"], head: ["Id", "Date", "Body weight kg", "Calories kcal", "Protein g", "Carbs g", "Fat g", "Fibre g", "Water L", "Typed in the Training app", "Typed at", "First day of the block", "Deleted", "Saved at"] }
};
const kinds = Object.keys(TABS), TEXT = new Set(["id", "day", "meal", "name", "src", "food", "por", "code", "steps", "goal", "sex", "level", "act", "typed", "start"]);
const MEAL_ITEM = ["name", "g", "kcal", "p", "c", "f", "fib", "src", "food"];
// Google refuses a whole save when one cell is too long, so a pasted page or a broken emoji must not get that far.
const text = (v, max = 300) => { const s = typeof v === "string" || typeof v === "number" ? String(v) : ""; return (s.length > max ? [...s].slice(0, max).join("") : s).replace(/[\ud800-\udfff]/gu, ""); };
const number = v => v === "" || (typeof v !== "number" && typeof v !== "string") || !isFinite(+v) ? null : +v;
// A date a person typed in Google Sheets comes back as a day count from 30 Dec 1899.
const dayOf = v => typeof v === "number" ? !(v > 0 && v < 1e5) ? "" : new Date((Math.floor(v) - 25569) * 864e5).toISOString().slice(0, 10) : text(v).replace(/^(\d\d?)\/(\d\d?)\/(\d{4})$/, (_, d, m, y) => `${y}-${m.padStart(2, "0")}-${d.padStart(2, "0")}`);
/* Anyone the person shares the sheet with can type anything in it, so each value is made the kind the screens expect. */
function clean(kind, raw) {
  if (!raw || typeof raw !== "object") return null;
  const x = {};
  for (const c of TABS[kind].cols) {
    const v = raw[c];
    x[c] = c === "gone" ? v === true || v === "yes" : c === "day" ? dayOf(v) : TEXT.has(c) ? text(v, c === "steps" ? 2000 : 300)
      : c === "items" ? (Array.isArray(v) ? v : []).filter(i => i && typeof i === "object").slice(0, 100).map(i => Object.fromEntries(MEAL_ITEM.map(k => [k, TEXT.has(k) ? text(i[k]) : number(i[k])]))).filter(i => i.g > 0)
      : c === "serves" ? Number.isInteger(number(v)) && v >= 1 && v <= 50 ? +v : null : c === "cooked" ? number(v) >= 1 ? +v : null
      : number(v);
  }
  return /^[\w-]{1,64}$/.test(x.id) && x.at > 0 && (!("day" in x) || /^\d{4}-\d\d-\d\d$/.test(x.day)) && (kind !== "log" || x.g > 0) && (kind !== "prices" || (x.pay > 0 && x.g > 0 && x.p >= 1)) && (kind !== "weights" || (x.kg >= 25 && x.kg <= 350)) ? x : null;
}
const toRow = (kind, x) => TABS[kind].cols.map(c => c === "items" ? JSON.stringify(x.items) : c === "gone" ? (x.gone ? "yes" : "") : x[c] ?? "");
function fromRow(kind, r) {
  const x = Object.fromEntries(TABS[kind].cols.map((c, i) => [c, r[i]]));
  if (kind === "meals") try { x.items = JSON.parse(x.items); } catch (_) { x.items = []; }
  return clean(kind, x);
}
const data = Object.fromEntries(kinds.map(k => [k, new Map()]));
// Newest copy of each id. Gives back the items that were new.
const same = (kind, a, b) => TABS[kind].cols.every(c => a[c] === b[c] || (c === "items" ? JSON.stringify(a.items) === JSON.stringify(b.items) : (a[c] ?? "") === (b[c] ?? "")));
const merge = (kind, items) => { const out = items.filter(x => { if (!x) return false; const old = data[kind].get(x.id); if (old && old.at > x.at) return false; if (old && old.at === x.at && same(kind, old, x)) return false; data[kind].set(x.id, x); return true; }); if (out.length) changed(kind); return out; };
/* The lists that the screens ask for many times in one draw: made once, and again after a change of that kind. */
const made = {}, times = Object.fromEntries(kinds.map(k => [k, 0])), changed = kind => { delete made[kind]; times[kind]++; };
const lists = kind => made[kind] ||= { live: [...data[kind].values()].filter(x => !x.gone), days: null };
const list = kind => lists(kind).live.slice();
const empty = () => { for (const k of kinds) { data[k].clear(); changed(k); } };
/* Every row of one day, the deleted ones too. */
function onDay(kind, d) {
  const m = lists(kind); if (!m.days) { m.days = new Map(); for (const x of data[kind].values()) { const xs = m.days.get(x.day); if (xs) xs.push(x); else m.days.set(x.day, [x]); } }
  return m.days.get(d) || [];
}

/* ---- the device's copy: IndexedDB, with one record for each item and each change that waits ----
   An item and its waiting change are written together or not at all, and two open windows never write over each other. */
let db = null, full = false, saving = 0, started = false;
const waiting = new Map();   // "kind|id|at" -> { kind, x }
const keyOf = q => q.kind + "|" + q.x.id + "|" + q.x.at;
const openDb = () => new Promise((ok, no) => { const r = indexedDB.open("kitchen", 4); r.onupgradeneeded = () => { for (const s of [...kinds, "queue"]) if (!r.result.objectStoreNames.contains(s)) r.result.createObjectStore(s); }; r.onblocked = () => say("blocked"); r.onsuccess = () => { r.result.onversionchange = () => r.result.close(); if (state.code === "blocked") say(""); ok(r.result); }; r.onerror = () => no(r.error); });
const done = tx => new Promise((ok, no) => { tx.oncomplete = () => ok(); tx.onerror = tx.onabort = () => no(tx.error); });
const all = store => new Promise((ok, no) => { const r = db.transaction(store).objectStore(store).getAll(); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
async function keep(items, changes, sent = []) {
  saving++;
  try {
    const tx = db.transaction([...kinds, "queue"], "readwrite"), end = done(tx);
    for (const { kind, x } of items) tx.objectStore(kind).put(x, x.id);
    // after a failed save, everything that still waits is written again
    for (const q of full ? queue().filter(q => !sent.includes(keyOf(q))) : changes) { tx.objectStore("queue").put(q, keyOf(q)); if (full) tx.objectStore(q.kind).put(data[q.kind].get(q.x.id), q.x.id); }
    for (const k of sent) tx.objectStore("queue").delete(k);
    await end; full = false;
  } catch (_) { noStore(); }   // the changes stay in memory and are still sent while the app is open
  saving--;
}
/* The person's own photos, by food or meal: small pictures as text. They have their own database, so an older version of the app still opens the meals.
   shortcut: all of them are in memory, about 40 KB each. Read them one by one when someone has more than a few hundred. */
const photos = new Map(); let pdb = null;
const openPhotos = () => new Promise((ok, no) => { const r = indexedDB.open("kitchen-photos", 1); r.onupgradeneeded = () => r.result.createObjectStore("photos"); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
/* Sign out: PHOTOS_OUT stays until the photos are gone, so a database that does not answer now is cleared at the next start, before a photo shows. */
const PHOTOS_OUT = "kitchen-photos-out";
async function clearPhotos() { pdb ??= await openPhotos(); if (!localStorage.getItem(PHOTOS_OUT)) return; const tx = pdb.transaction("photos", "readwrite"), end = done(tx); tx.objectStore("photos").clear(); await end; localStorage.removeItem(PHOTOS_OUT); }
async function readPhotos() { await clearPhotos(); await new Promise((ok, no) => { const r = pdb.transaction("photos").objectStore("photos").openCursor(); r.onsuccess = () => { const c = r.result; if (!c) return ok(); photos.set(c.key, c.value); c.continue(); }; r.onerror = () => no(r.error); }); }
/* Keeps a photo, or removes it when url is empty. Gives false when the device did not save it. */
async function setPhoto(id, url) {
  if (localStorage.getItem(PHOTOS_OUT)) return false;   // the next start would clear it
  try { const tx = pdb.transaction("photos", "readwrite"), end = done(tx), s = tx.objectStore("photos"); url ? s.put(url, id) : s.delete(id); await end; } catch (_) { return false; }
  url ? photos.set(id, url) : photos.delete(id); tell({ photo: [id, url] }); onChange(); return true;
}
/* A deleted food or meal takes its photo with it at the next start, not at once: a delete can be undone. */
async function tidyPhotos() {
  for (const id of [...photos.keys()]) { const code = id.startsWith("code:") && id.slice(5), xs = code ? [...data.foods.values()].filter(f => f.code === code) : [data.foods.get(id) || data.meals.get(id.replace(/^meal:/, ""))]; if (xs.length && xs.every(x => x?.gone)) await setPhoto(id, ""); }
}
async function readItems() { for (const k of kinds) merge(k, (await all(k)).map(x => clean(k, x))); }
async function readQueue() {
  for (const q of await all("queue")) { const x = q && TABS[q.kind] && clean(q.kind, q.x); if (x) { waiting.set(keyOf({ kind: q.kind, x }), { kind: q.kind, x }); merge(q.kind, [x]); } }
}
const queue = () => [...waiting.values()];
const noDays = () => { data.days.clear(); changed("days"); for (const [k, q] of waiting) if (q.kind === "days") waiting.delete(k); };

let onChange = () => {}, state = { code: "" };
const say = (code, msg = "") => { state = { code, msg }; onChange(); };
const other = new BroadcastChannel("kitchen");
const tell = m => other.postMessage(m);
other.onmessage = ({ data: m }) => {
  if (m.out || (m.sheet && !full)) return location.reload();
  if (m.taken) noDays();   // the food is the same, so only the notes of the old Training tabs go
  if (m.sheet) { empty(); sync(true); }   // a new start would lose the changes that only this window has
  if (m.photo) m.photo[1] ? photos.set(...m.photo) : photos.delete(m.photo[0]);
  if (m.full) noStore();   // the device did not keep these changes, so they are only in the windows
  for (const q of m.changes || []) { merge(q.kind, [q.x]); waiting.set(keyOf(q), q); }
  for (const k of m.sent || []) waiting.delete(k);
  if (m.sent && db && !waiting.size) full = false;
  onChange();
};

const newId = () => Date.now().toString(36) + [...crypto.getRandomValues(new Uint32Array(3))].map(n => n.toString(36)).join("");
/* Save one item or a list. The screen changes at once. */
/* from: 1 makes a row that loses to any row of the same id in a sheet that is not read yet */
function put(kind, items, from = Date.now()) {
  const changes = [].concat(items).map(item => { const old = item.id && data[kind].get(item.id); return { kind, x: clean(kind, Object.assign({}, item, { id: item.id || newId(), at: Math.max(from, old ? old.at + 1 : 0) })) }; });
  for (const q of changes) { data[kind].set(q.x.id, q.x); waiting.set(keyOf(q), q); }
  changed(kind);
  onChange();
  keep(changes, changes).then(() => { tell({ changes, full }); if (full) onChange(); return sync(); });
  if (linked()) linkSoon();
  return changes.map(q => q.x);
}

/* ---- Google sign-in (from gym-log) ---- */
const token = () => { const a = get("auth"); return a && a.exp > Date.now() + 30000 ? a.token : null; };
/* Leaves the page, or gives back why not: "room" = no room to keep the answer of Google, "lost" = food that is only in memory would be lost. */
function signIn(email, sure) {
  const n = newId(), kept = set("authstate", { n, email, room: "x".repeat(500), hash: /token=|error=/.test(location.hash) ? "" : location.hash });
  const p = new URLSearchParams({ client_id: CFG.clientId, redirect_uri: CFG.redirectUri, response_type: "token", scope: "https://www.googleapis.com/auth/drive.file", state: n });
  if (email) { p.set("prompt", "none"); p.set("login_hint", email); }
  if (!kept) return "room";
  if (full && waiting.size && !pack() && !sure) return "lost";
  location[email ? "replace" : "assign"]("https://accounts.google.com/o/oauth2/v2/auth?" + p);
}
/* Food that is only in memory goes along to Google and back in the storage of the tab, which has its own room.
   "trip" is made when the device cannot keep something, and is gone after a sign-out in any window (PHOTOS_OUT: one runs now), so the food never comes back for the next person. */
const TRIP = PRE + "trip"; let trip = get("trip", "");
const noStore = () => { full = true; if (!trip && !localStorage.getItem(PHOTOS_OUT) && (get("trip") || set("trip", newId()))) trip = get("trip"); };
function pack() { try { const id = get("trip"); if (!id || id !== trip) return false; sessionStorage.setItem(TRIP, JSON.stringify({ id, sheet: get("sheet", ""), queue: queue() })); return true; } catch (_) { return false; } }
async function unpack() {
  let t = null; try { t = JSON.parse(sessionStorage.getItem(TRIP)); sessionStorage.removeItem(TRIP); } catch (_) {}
  if (!t || t.id !== trip || (t.sheet && t.sheet !== get("sheet"))) return;
  const back = t.queue.map(q => ({ kind: q.kind, x: clean(q.kind, q.x) })).filter(q => q.x && (merge(q.kind, [q.x]), data[q.kind].get(q.x.id).at === q.x.at)); for (const q of back) waiting.set(keyOf(q), q);
  if (back.length) await keep(back, back);
}
/* A new key without a question, for the account of the last one. It takes the page to Google and back, so only when still() says that nothing is lost.
   "email": not there = not known yet, "" = asked and no key came back. So a refusal or a lost answer is never asked again: the person signs in with the button. */
async function renew(still = () => true) {
  // signed out in the Training app in this browser: that is for both, also when its message to Google did not arrive
  let gym = false; try { gym = !!localStorage.getItem("gl.signedIn"); } catch (_) {}
  if (get("gymin") && !gym) set("email", ""); if (get("gymin", false) !== gym) set("gymin", gym);
  const email = get("email"), a = get("auth");
  if (!email || !get("sheet") || get("onboard") || full || !navigator.onLine || (a && a.exp > Date.now() + 25 * 60000)) return;
  // with no real signal the browser would show its error page in place of the app
  try { await fetch("https://www.googleapis.com/generate_204", { mode: "no-cors", cache: "no-store", credentials: "omit", signal: AbortSignal.timeout(1500) }); } catch (_) { return; }
  if (get("email") !== email || full || !still()) return;
  set("email", ""); if (signIn(email)) return void set("email", email);
  // the page is gone long before the 8 seconds, unless Google does not answer: then the trip stops, so it cannot take away what the person types next
  document.body.inert = true; await new Promise(ok => setTimeout(ok, 8000)); stop(); document.body.inert = false;
}
async function whoami() {
  const t = token();
  try { const j = await call("GET", "https://www.googleapis.com/drive/v3/about?fields=user(emailAddress)"); if (token() === t && get("email") == null && j.user?.emailAddress) set("email", j.user.emailAddress); } catch (_) {}
}
let refused = false;
function readRedirect() {
  if (!/access_token=|error=/.test(location.hash)) return false;
  const p = new URLSearchParams(location.hash.slice(1)), st = get("authstate", {}); del("authstate");
  refused = !p.get("access_token") && !st.email;
  if (st.n && p.get("state") === st.n && p.get("access_token")) { set("auth", { token: p.get("access_token"), exp: Date.now() + (+p.get("expires_in") || 3600) * 1000 }); st.email ? set("email", st.email) : del("email"); }
  history.replaceState(null, "", location.pathname + (st.hash || "#today"));
  return true;
}
/* Google ends access for every app of the same client at once, so this only forgets the key here: the gym app stays signed in. */
async function signOut() {
  for (const k of Object.keys(localStorage)) if (k.startsWith(PRE)) localStorage.removeItem(k);
  try { sessionStorage.removeItem(TRIP); localStorage.setItem(PHOTOS_OUT, "1"); } catch (_) {}
  if (db) { const tx = db.transaction([...kinds, "queue"], "readwrite"), end = done(tx); for (const s of tx.objectStoreNames) tx.objectStore(s).clear(); await end.catch(() => {}); }
  localStorage.setItem(PHOTOS_OUT, "1"); await Promise.race([clearPhotos().catch(() => {}), new Promise(ok => setTimeout(ok, 1500))]);
  tell({ out: true }); location.reload();
}

/* Removes this app's tabs from the sheet, then everything on this device. The person's other tabs stay. */
async function wipe() {
  if (busy) await busy;
  try {
    const have = (await call("GET", sheetUrl("?fields=sheets.properties(title,sheetId)"))).sheets.map(s => s.properties.sheetId), mine = kinds.map(tabNo).filter(n => have.includes(n));
    if (mine.length) await call("POST", sheetUrl(":batchUpdate"), { requests: [...(mine.length === have.length ? [{ addSheet: { properties: { title: "Sheet1" } } }] : []), ...mine.map(sheetId => ({ deleteSheet: { sheetId } }))] });   // a file must keep one tab
  } catch (e) { say(e.code || "http", e.msg); return false; }
  await signOut(); return true;
}

/* ---- the sheet ---- */
async function call(method, url, body) {
  const t = token(); if (!t) throw { code: "auth" };
  let r;
  try { r = await fetch(url, { method, headers: { Authorization: "Bearer " + t, "Content-Type": "application/json" }, body: body && JSON.stringify(body), signal: AbortSignal.timeout(method === "GET" ? 60000 : 20000) }); }
  catch (_) { throw { code: "offline" }; }
  // a Wi-Fi login page answers with a web page, also with status 401 or 403: that is no signal, and no reason to sign out
  if (!/json/i.test(r.headers.get("content-type") || "")) throw { code: r.ok || [401, 403].includes(r.status) || r.status >= 500 ? "offline" : "http", msg: "HTTP " + r.status };
  if (r.status === 401) { del("auth"); throw { code: "auth" }; }
  const j = await r.json().catch(() => null);
  if (!r.ok) throw { code: r.status === 403 || r.status === 404 ? "noaccess" : r.status === 429 || r.status >= 500 ? "busy" : "http", msg: j?.error?.message || "HTTP " + r.status };
  if (!j) throw { code: "offline" };   // the answer was cut off
  return j;
}
const sheetUrl = (path, id = get("sheet")) => API + "/" + encodeURIComponent(id) + path;
const sheetIdOf = v => (String(v || "").match(/\/d\/([-\w]{25,})/) || String(v || "").match(/^\s*([-\w]{25,})\s*$/) || [])[1] || "";
// The gym app's own sheet, when the person uses the gym app in this browser
const gymSheet = () => { try { return sheetIdOf(JSON.parse(localStorage.getItem("gl.settings")).sheetId); } catch (_) { return ""; } };

// Our tabs keep a fixed number inside the file, so a tab the person renamed is still found.
const tabNo = k => 710000000 + kinds.indexOf(k), titles = {};
const at = (kind, cells) => `'${titles[kind].replace(/'/g, "''")}'!${cells}`;
const ranges = rows => kinds.map(k => "ranges=" + encodeURIComponent(at(k, "A1:" + String.fromCharCode(64 + TABS[k].cols.length) + rows))).join("&");
const readTabs = async (rows, id) => (await call("GET", sheetUrl("/values:batchGet?valueRenderOption=UNFORMATTED_VALUE&" + ranges(rows), id))).valueRanges.map(v => v.values || []);
/* The gym app's own tabs, only read: the morning weights (Daily, column I) and the calories it asks for (Targets). They are
   not ours, so when they cannot be read the food is still saved. A new training block empties Daily: weights read before stay. */
let gymTabs = false, gymReads = 0, gymIds = {};
async function readGym(both) {
  if (!gymTabs) return; const id = get("sheet"); gymReads++;
  try {
    const ours = both ? ranges("") + "&" : "", got = (await call("GET", sheetUrl("/values:batchGet?valueRenderOption=UNFORMATTED_VALUE&" + ours + "ranges='Daily'!A1:P400&ranges='Targets'!A1:B30" + (gymIds["App settings"] == null ? "" : "&ranges='App settings'!A1:C300") + (gymIds.Program == null ? "" : "&ranges='Program'!A1:C60") + (gymIds.Cardio == null ? "" : "&ranges='Cardio'!A1:D")))).valueRanges.map(v => v.values || []);
    if (get("sheet") !== id) return;   // another sheet was connected meanwhile
    if (both) await take(got.splice(0, kinds.length));
    const [daily, targets] = got, answers = gymIds["App settings"] == null ? [] : got[2], program = gymIds.Program == null ? [] : got[gymIds["App settings"] == null ? 2 : 3], cardio = gymIds.Cardio == null ? [] : got.at(-1);
    const top = daily.findIndex(r => r[0] === "Date" && /^BW/.test(r[8])), kg = get("gymkg", {}), from = new Date(Date.now() - 70 * 864e5).toISOString().slice(0, 10);
    if (top >= 0) for (const r of daily.slice(top + 1)) { const d = dayOf(r[0]), v = number(r[8] ?? ""); if (/^\d{4}-/.test(d)) { if (v >= 25 && v <= 350) kg[d] = v; else delete kg[d]; } }
    for (const d in kg) if (d < from) delete kg[d];
    set("gymweek", Link.sessions(program)); set("gymkg", kg); set("gymkcal", number((targets.find(r => /^Calorie target, now/.test(r[0])) || [])[1] ?? ""));
    onChange(); return { daily, answers, cardio };
  } catch (e) { if (both || !e || !e.code) throw e; } finally { gymReads--; }
}
/* ---- the link with the training app ----
   Off until the person turns it on. The cells and our note of them go in one request, so they can never disagree. */
let hooks = null, linkT = 0;
const linked = () => !!get("sheet") && (get("link") === get("sheet") || (get("link") !== "no" && data.days.size > 0));
const linkSoon = (ms = 4000) => { clearTimeout(linkT); linkT = setTimeout(() => { linkT = 0; sync(true); }, ms); };
const cellOf = v => ({ userEnteredValue: v == null || v === "" ? {} : typeof v === "number" ? { numberValue: v } : { stringValue: String(v) } });
async function link() {
  const id = get("sheet"); let p, set3;
  // Ours is saved first. Then both apps' tabs are read again in one answer, so nothing slow stands between that read and the write.
  for (let i = 0; ; i++) {
    const g = await readGym(true), sheet = g && Link.read(g.daily, dayOf); if (!sheet || !hooks) return;
    p = Link.plan(sheet, d => data.days.get(Link.id(d)), hooks.have, hooks.today(), Date.now());
    if (p.adopt.length) hooks.adopt(p.adopt);
    set3 = g.answers.length ? hooks.answers(g.answers, g.cardio, dayOf) : { rows: [] };
    if (!p.adopt.length && !waiting.size) break;
    if (i === 3) return linkSoon();   // the person is still typing
    await send();
  }
  if (get("sheet") !== id) return;
  const cells = (sheetId, rowIndex, columnIndex, row) => ({ updateCells: { start: { sheetId, rowIndex, columnIndex }, fields: "userEnteredValue", rows: [{ values: row.map(cellOf) }] } }), more = (sheetId, rows) => ({ appendCells: { sheetId, fields: "userEnteredValue", rows: rows.map(r => ({ values: r.map(cellOf) })) } });
  const recs = p.recs.map(r => clean("days", Object.assign({ gone: false, at: Math.max(Date.now(), (data.days.get(r.id)?.at || 0) + 1) }, r))).filter(Boolean);
  const requests = [...p.writes.map(w => cells(gymIds.Daily, w.row, w.col, [w.v])), ...recs.length ? [more(tabNo("days"), recs.map(r => toRow("days", r)))] : [], ...set3.rows.map(s => s.row == null ? more(gymIds["App settings"], [s.cells]) : cells(gymIds["App settings"], s.row, 0, s.cells))];
  if (requests.length) await call("POST", sheetUrl(":batchUpdate"), { requests });
  if (get("sheet") !== id) return;   // another window changed it meanwhile
  if (set3.saw) set("gymsaw", set3.saw);
  if (recs.length) { merge("days", recs); await keep(recs.map(x => ({ kind: "days", x })), []); }
  set("linked", Date.now()); onChange();
}
/* The sessions of the training app, for Progress. Read when that page opens, at most once in 10 minutes. A new block empties the tab, so days read before stay. */
let goodAt = 0;
async function readGood() {
  if (Date.now() - goodAt < 6e5 || !token() || !linked()) return; goodAt = Date.now(); while (joining && busy) await busy; if (!linked()) return; const id = get("sheet");
  try { await openTabs(); if (!gymTabs || gymIds.Log == null) return;
    const [daily, log] = (await call("GET", sheetUrl("/values:batchGet?valueRenderOption=UNFORMATTED_VALUE&ranges='Daily'!A1:G400&ranges='Log'!A1:Q"))).valueRanges.map(v => v.values || []), was = get("gymgood", {}), now = Object.assign({}, was, Link.goodDays(daily, log, dayOf));
    if (get("sheet") === id && JSON.stringify(now) !== JSON.stringify(was)) { set("gymgood", now); onChange(); }
  } catch (_) { goodAt = 0; }
}
const setLink = on => { set("link", on ? get("sheet") : "no"); onChange(); return on ? sync(true) : Promise.resolve(true); };
let ready = "";   // the sheet id whose tabs were found since the app opened
async function openTabs(id = get("sheet")) {
  if (ready === id) return;
  const look = async () => { const have = (await call("GET", sheetUrl("?fields=sheets.properties(title,sheetId)", id))).sheets.map(s => s.properties);
    gymIds = Object.fromEntries(["Daily", "Targets", "App settings", "Program", "Cardio", "Log", "Feedback", "Form Responses 1"].map(t => [t, have.find(s => s.title === t)?.sheetId]));
    gymTabs = ["Daily", "Targets"].every(t => have.some(s => s.title === t));
    for (const k of kinds) titles[k] = (have.find(s => s.sheetId === tabNo(k)) || {}).title || TABS[k].title;
    return kinds.filter(k => !have.some(s => s.title === titles[k])); };
  const add = await look();
  // tabs and their headers go in one request, so a tab can never be left without its header
  if (add.length) try { await call("POST", sheetUrl(":batchUpdate", id), { requests: add.flatMap(k => { const sheetId = tabNo(k); return [
    { addSheet: { properties: { sheetId, title: TABS[k].title, gridProperties: { rowCount: 1000, columnCount: TABS[k].cols.length, frozenRowCount: 1 } } } },
    { updateCells: { start: { sheetId, rowIndex: 0, columnIndex: 0 }, fields: "userEnteredValue", rows: [{ values: TABS[k].head.map(h => ({ userEnteredValue: { stringValue: h } })) }] } }]; }) }); }
  catch (e) { if (!e || e.code !== "http" || (await look()).length) throw e; }   // another window or device made them a moment earlier
  ready = id;
}
function checkHeads(tabs) {
  kinds.forEach((k, i) => { if (TABS[k].head.some((h, c) => (tabs[i][0] || [])[c] !== h)) throw { code: "http", msg: `The headings of the "${titles[k]}" tab were changed. Put them back with File, Version history in Google Sheets.` }; });
}
async function load() { await take(await readTabs("")); }
async function take(tabs) {
  checkHeads(tabs);
  const fresh = kinds.flatMap((k, i) => merge(k, tabs[i].slice(1).map(r => fromRow(k, r))).map(x => ({ kind: k, x })));
  if (fresh.length) await keep(fresh, []);
}
async function send() {
  // another window can have changes too, also one that is closed now
  if (db && !full) await readQueue().catch(() => {});
  if (!waiting.size) return;
  // The headings are read before every save: a column added in the sheet must not put food under the wrong heading.
  checkHeads(await readTabs("1"));
  for (const kind of kinds) {
    const mine = queue().filter(q => q.kind === kind);
    for (let i = 0; i < mine.length; i += 500) {
      const part = mine.slice(i, i + 500);
      await call("POST", sheetUrl(`/values/${encodeURIComponent(at(kind, "A1"))}:append?valueInputOption=RAW&insertDataOption=INSERT_ROWS`), { values: part.map(q => toRow(kind, q.x)) });
      const sent = part.map(keyOf); sent.forEach(k => waiting.delete(k));
      await keep([], [], sent); tell({ sent });
    }
  }
}
let busy = null, again = "", tries = 0, timer = null;
function sync(read) {
  if (!get("sheet")) return Promise.resolve(false);
  if (busy) { again = read ? "read" : again || "send"; return busy; }
  clearTimeout(timer);
  busy = (async () => {
    try {
      await openTabs();
      await send();   // first: a slow read must not hold back a save
      if (read && (!(linked() && gymTabs && hooks) || get("newplan"))) { await load(); hooks?.read(); }
      if (read) { clearTimeout(linkT); linkT = 0; }
      if (read && linked() && gymTabs) await link();
      else if (read) readGym();   // not waited for: it must not hold back a save
      tries = 0; say(""); if (get("email") == null) whoami();
      return true;
    } catch (e) {
      if (!e || !e.code) throw e;
      if (e.code === "http" || e.code === "noaccess") ready = "";   // look for the tabs again next time: one can have a new name
      again = ""; say(e.code, e.msg);
      if (e.code === "busy" || (e.code === "offline" && navigator.onLine)) timer = setTimeout(() => sync(read), Math.min(64000, 1000 * 2 ** Math.min(tries++, 6)));
      return false;
    }
  })().finally(() => { busy = null; const next = again; again = ""; if (next) sync(next === "read"); });
  return busy;
}
/* The sheets that the two apps made or opened with this Google account. A new phone, or the Home Screen app on an iPhone,
   does not know which sheet the person has: without this list it makes a second one. */
async function mySheets() {
  const q = "mimeType='application/vnd.google-apps.spreadsheet' and trashed=false";
  const j = await call("GET", "https://www.googleapis.com/drive/v3/files?orderBy=modifiedTime%20desc&pageSize=50&fields=files(id,name)&q=" + encodeURIComponent(q));
  return (j.files || []).filter(f => sheetIdOf(f.id) && !/backup|kitchen shared$/i.test(f.name)).slice(0, 6);
}
/* Connect a sheet. When the sheet before it is gone, or with take, everything on this device is saved again in the new one.
   "sheet" stays the old one until the new one has answered and the food of the old one is off this device: a change that fails, or an app that closes in the middle, never puts old food in the new sheet. */
let joining = 0;   // a sheet is being connected
const join = f => async (...a) => { joining++; try { return await f(...a); } finally { joining--; } };
const useSheet = join(async (id, take) => {
  clearTimeout(timer); while (busy) await busy;
  const was = get("sheet"), moved = was && was !== id, lost = take || state.code === "noaccess";
  if (moved && !lost && !await sync()) return false;   // changes that wait for the old sheet go there first
  while (busy) await busy;
  let free, bad; busy = new Promise(ok => { free = ok; });   // a save that starts now waits
  if (!was) set("sheet", id); ready = "";
  try {
    await openTabs(id); checkHeads(await readTabs("1", id));
    if (was !== id) dropDays();
    if (moved) {
      if (lost) { const everything = kinds.flatMap(kind => [...data[kind].values()].map(x => ({ kind, x }))); for (const q of everything) waiting.set(keyOf(q), q); await keep([], everything); }
      else { await tidyPhotos(); empty(); if (db) { const tx = db.transaction(kinds, "readwrite"), end = done(tx); for (const k of kinds) tx.objectStore(k).clear(); await end.catch(() => {}); } }
    }
    if (was !== id) { set("sheet", id); dropDays();   // again: another window can have written some until now
      for (const k of ["gymkg", "gymkcal", "gymsaw", "gymlog", "gymrests", "gymweek", "gymgood", ...get("link") === "no" ? [] : ["link"]]) del(k); goodAt = 0; }
  } catch (e) { bad = e || {}; }
  busy = null; free();
  if (bad) {
    if (!bad.code) throw bad;
    if (!was && (take || bad.code === "http" || bad.code === "noaccess")) del("sheet");
    ready = ""; say(bad.code, bad.msg); if (was || again) sync(true); return false;
  }
  state = { code: "" };
  if (moved) tell(lost ? { taken: true } : { sheet: true });
  return sync(true);
});
function dropDays() {
  const days = queue().filter(q => q.kind === "days").map(keyOf); noDays(); if (!db) return;
  const tx = db.transaction(["days", "queue"], "readwrite"); tx.objectStore("days").clear(); for (const k of days) tx.objectStore("queue").delete(k);
}
let making = false;   // five quick taps must not make five sheets
const newSheet = join(async take => {
  if (making) return false; making = true;
  try { const j = await call("POST", API, { properties: { title: CFG.name } }); return await useSheet(j.spreadsheetId, take); }
  catch (e) { say(e.code || "http", e.msg); if (get("sheet")) sync(true); return false; }
  finally { making = false; }
});
addEventListener("online", () => sync(true));

async function start() {
  try { db = await openDb(); await readItems(); await readQueue(); } catch (_) { noStore(); }
  await unpack();
  // The first screen waits for the photos, but not for a database that does not answer.
  await Promise.race([readPhotos().then(tidyPhotos).then(() => started && onChange()).catch(() => {}), new Promise(ok => setTimeout(ok, 1500))]);
  if (!readRedirect()) await renew(); started = true;
}
/* The maker's own note goes to the Feedback tab first: the form's script trusts the name "Owner" only when that row is there.
   Only the maker's sheet also holds the form's answers. */
async function ownNote(row) {
  try { while (joining && busy) await busy; if (!token() || !get("sheet")) return false; await openTabs(); if (gymIds.Feedback == null || gymIds["Form Responses 1"] == null) return false;
    await call("POST", sheetUrl(":batchUpdate"), { requests: [{ appendCells: { sheetId: gymIds.Feedback, fields: "userEnteredValue", rows: [{ values: row.map(cellOf) }] } }] }); return true; } catch (_) { return false; }
}
globalThis.Store = { photos, setPhoto, ownNote, get, set, del, start, list, onDay, times, find: (kind, id) => data[kind].get(id), put, queue, token, call, signIn: sure => signIn("", sure), renew, signOut, wipe, sheetIdOf, gymSheet, mySheets, useSheet, newSheet, sync,
  link: setLink, linkSoon, readGood, get linked() { return linked() && gymTabs; }, get canLink() { return gymTabs && !linked() && get("link") !== "no"; }, get gym() { return gymTabs; }, set hooks(h) { hooks = h; }, any: kind => [...data[kind].values()], flush() { if (linkT) sync(true); },
  get refused() { return refused; }, get full() { return full; }, get tight() { return tight.size > 0; }, get working() { return !started || saving > 0 || joining > 0 || gymReads > 0 || !!linkT || !!busy; }, get state() { return state; }, set onChange(f) { onChange = f; } };
})();
