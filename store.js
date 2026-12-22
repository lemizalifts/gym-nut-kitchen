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
const set = (k, v) => { try { localStorage.setItem(PRE + k, JSON.stringify(v)); } catch (_) { full = true; } };
const del = k => localStorage.removeItem(PRE + k);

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
  prices: { title: "Kitchen prices", cols: ["id", "name", "pay", "g", "p", "kcal", "food", "gone", "at"], head: ["Id", "Food", "Price £", "Pack g", "Protein per 100 g", "Calories per 100 g", "Food id", "Deleted", "Saved at"] }
};
const kinds = Object.keys(TABS), TEXT = new Set(["id", "day", "meal", "name", "src", "food", "por", "code", "steps", "goal", "sex", "level", "act"]);
const MEAL_ITEM = ["name", "g", "kcal", "p", "c", "f", "fib", "src", "food"];
const text = v => typeof v === "string" || typeof v === "number" ? String(v) : "";
const number = v => v === "" || (typeof v !== "number" && typeof v !== "string") || !isFinite(+v) ? null : +v;
// A date a person typed in Google Sheets comes back as a day count from 30 Dec 1899.
const dayOf = v => typeof v === "number" ? !(v > 0 && v < 1e5) ? "" : new Date((Math.floor(v) - 25569) * 864e5).toISOString().slice(0, 10) : text(v).replace(/^(\d\d?)\/(\d\d?)\/(\d{4})$/, (_, d, m, y) => `${y}-${m.padStart(2, "0")}-${d.padStart(2, "0")}`);
/* Anyone the person shares the sheet with can type anything in it, so each value is made the kind the screens expect. */
function clean(kind, raw) {
  if (!raw || typeof raw !== "object") return null;
  const x = {};
  for (const c of TABS[kind].cols) {
    const v = raw[c];
    x[c] = c === "gone" ? v === true || v === "yes" : c === "day" ? dayOf(v) : TEXT.has(c) ? text(v)
      : c === "items" ? (Array.isArray(v) ? v : []).filter(i => i && typeof i === "object").map(i => Object.fromEntries(MEAL_ITEM.map(k => [k, TEXT.has(k) ? text(i[k]) : number(i[k])]))).filter(i => i.g > 0)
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
const merge = (kind, items) => items.filter(x => { if (!x) return false; const old = data[kind].get(x.id); if (old && old.at > x.at) return false; data[kind].set(x.id, x); return !old || old.at < x.at || toRow(kind, old).join("\t") !== toRow(kind, x).join("\t"); });
const list = kind => [...data[kind].values()].filter(x => !x.gone);

/* ---- the device's copy: IndexedDB, with one record for each item and each change that waits ----
   An item and its waiting change are written together or not at all, and two open windows never write over each other. */
let db = null, full = false, saving = 0, started = false;
const waiting = new Map();   // "kind|id|at" -> { kind, x }
const keyOf = q => q.kind + "|" + q.x.id + "|" + q.x.at;
const openDb = () => new Promise((ok, no) => { const r = indexedDB.open("kitchen", 3); r.onupgradeneeded = () => { for (const s of [...kinds, "queue"]) if (!r.result.objectStoreNames.contains(s)) r.result.createObjectStore(s); }; r.onblocked = () => say("blocked"); r.onsuccess = () => { r.result.onversionchange = () => r.result.close(); if (state.code === "blocked") say(""); ok(r.result); }; r.onerror = () => no(r.error); });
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
  } catch (_) { full = true; }   // the changes stay in memory and are still sent while the app is open
  saving--;
}
async function readItems() { for (const k of kinds) merge(k, (await all(k)).map(x => clean(k, x))); }
async function readQueue() {
  for (const q of await all("queue")) { const x = q && TABS[q.kind] && clean(q.kind, q.x); if (x) { waiting.set(keyOf({ kind: q.kind, x }), { kind: q.kind, x }); merge(q.kind, [x]); } }
}
const queue = () => [...waiting.values()];

let onChange = () => {}, state = { code: "" };
const say = (code, msg = "") => { state = { code, msg }; onChange(); };
const other = new BroadcastChannel("kitchen");
const tell = m => other.postMessage(m);
other.onmessage = ({ data: m }) => {
  if (m.out) return location.reload();
  for (const q of m.changes || []) { merge(q.kind, [q.x]); waiting.set(keyOf(q), q); }
  for (const k of m.sent || []) waiting.delete(k);
  onChange();
};

const newId = () => Date.now().toString(36) + [...crypto.getRandomValues(new Uint32Array(3))].map(n => n.toString(36)).join("");
/* Save one item or a list. The screen changes at once. */
function put(kind, items) {
  const changes = [].concat(items).map(item => { const old = item.id && data[kind].get(item.id); return { kind, x: clean(kind, Object.assign({}, item, { id: item.id || newId(), at: Math.max(Date.now(), old ? old.at + 1 : 0) })) }; });
  for (const q of changes) { data[kind].set(q.x.id, q.x); waiting.set(keyOf(q), q); }
  onChange();
  keep(changes, changes).then(() => { tell({ changes }); if (full) onChange(); return sync(); });
  return changes.map(q => q.x);
}

/* ---- Google sign-in (from gym-log) ---- */
const token = () => { const a = get("auth"); return a && a.exp > Date.now() + 30000 ? a.token : null; };
function signIn() {
  const n = newId(); set("authstate", { n, hash: /token=|error=/.test(location.hash) ? "" : location.hash });
  const p = new URLSearchParams({ client_id: CFG.clientId, redirect_uri: CFG.redirectUri, response_type: "token", scope: "https://www.googleapis.com/auth/drive.file", state: n });
  location.assign("https://accounts.google.com/o/oauth2/v2/auth?" + p);
}
function readRedirect() {
  if (!/access_token=|error=/.test(location.hash)) return;
  const p = new URLSearchParams(location.hash.slice(1)), st = get("authstate", {}); del("authstate");
  if (st.n && p.get("state") === st.n && p.get("access_token")) set("auth", { token: p.get("access_token"), exp: Date.now() + (+p.get("expires_in") || 3600) * 1000 });
  history.replaceState(null, "", location.pathname + (st.hash || "#today"));
}
/* Google ends access for every app of the same client at once, so this only forgets the key here: the gym app stays signed in. */
async function signOut() {
  for (const k of Object.keys(localStorage)) if (k.startsWith(PRE)) localStorage.removeItem(k);
  if (db) { const tx = db.transaction([...kinds, "queue"], "readwrite"), end = done(tx); for (const s of tx.objectStoreNames) tx.objectStore(s).clear(); await end.catch(() => {}); }
  tell({ out: true }); location.reload();
}

/* ---- the sheet ---- */
async function call(method, url, body) {
  const t = token(); if (!t) throw { code: "auth" };
  let r;
  try { r = await fetch(url, { method, headers: { Authorization: "Bearer " + t, "Content-Type": "application/json" }, body: body && JSON.stringify(body), signal: AbortSignal.timeout(method === "GET" ? 60000 : 20000) }); }
  catch (_) { throw { code: "offline" }; }
  if (r.status === 401) { del("auth"); throw { code: "auth" }; }
  // a Wi-Fi login page answers with a web page and status 200: that is no signal
  if (!/json/i.test(r.headers.get("content-type") || "")) throw { code: r.ok || r.status >= 500 ? "offline" : "http", msg: "HTTP " + r.status };
  const j = await r.json().catch(() => null);
  if (!r.ok) throw { code: r.status === 403 || r.status === 404 ? "noaccess" : r.status === 429 || r.status >= 500 ? "busy" : "http", msg: j?.error?.message || "HTTP " + r.status };
  if (!j) throw { code: "offline" };   // the answer was cut off
  return j;
}
const sheetUrl = path => API + "/" + encodeURIComponent(get("sheet")) + path;
const sheetIdOf = v => (String(v || "").match(/\/d\/([-\w]{25,})/) || String(v || "").match(/^\s*([-\w]{25,})\s*$/) || [])[1] || "";
// The gym app's own sheet, when the person uses the gym app in this browser
const gymSheet = () => { try { return sheetIdOf(JSON.parse(localStorage.getItem("gl.settings")).sheetId); } catch (_) { return ""; } };

// Our tabs keep a fixed number inside the file, so a tab the person renamed is still found.
const tabNo = k => 710000000 + kinds.indexOf(k), titles = {};
const at = (kind, cells) => `'${titles[kind].replace(/'/g, "''")}'!${cells}`;
const ranges = rows => kinds.map(k => "ranges=" + encodeURIComponent(at(k, "A1:" + String.fromCharCode(64 + TABS[k].cols.length) + rows))).join("&");
const readTabs = async rows => (await call("GET", sheetUrl("/values:batchGet?valueRenderOption=UNFORMATTED_VALUE&" + ranges(rows)))).valueRanges.map(v => v.values || []);
/* The gym app's own tabs, only read: the morning weights (Daily, column I) and the calories it asks for (Targets). They are
   not ours, so when they cannot be read the food is still saved. A new training block empties Daily: weights read before stay. */
let gymTabs = false, gymReads = 0;
async function readGym() {
  if (!gymTabs) return; const id = get("sheet"); gymReads++;
  try {
    const [daily, targets] = (await call("GET", sheetUrl("/values:batchGet?valueRenderOption=UNFORMATTED_VALUE&ranges='Daily'!A1:I400&ranges='Targets'!A1:B30"))).valueRanges.map(v => v.values || []);
    if (get("sheet") !== id) return;   // another sheet was connected meanwhile
    const top = daily.findIndex(r => r[0] === "Date" && /^BW/.test(r[8])), kg = get("gymkg", {}), from = new Date(Date.now() - 70 * 864e5).toISOString().slice(0, 10);
    if (top >= 0) for (const r of daily.slice(top + 1)) { const d = dayOf(r[0]), v = number(r[8] ?? ""); if (/^\d{4}-/.test(d)) { if (v >= 25 && v <= 350) kg[d] = v; else delete kg[d]; } }
    for (const d in kg) if (d < from) delete kg[d];
    set("gymkg", kg); set("gymkcal", number((targets.find(r => /^Calorie target, now/.test(r[0])) || [])[1] ?? ""));
    onChange();
  } catch (e) { if (!e || !e.code) throw e; } finally { gymReads--; }
}
let ready = "";   // the sheet id whose tabs were found since the app opened
async function openTabs() {
  const id = get("sheet"); if (ready === id) return;
  const look = async () => { const have = (await call("GET", sheetUrl("?fields=sheets.properties(title,sheetId)"))).sheets.map(s => s.properties);
    gymTabs = ["Daily", "Targets"].every(t => have.some(s => s.title === t));
    for (const k of kinds) titles[k] = (have.find(s => s.sheetId === tabNo(k)) || {}).title || TABS[k].title;
    return kinds.filter(k => !have.some(s => s.title === titles[k])); };
  const add = await look();
  // tabs and their headers go in one request, so a tab can never be left without its header
  if (add.length) try { await call("POST", sheetUrl(":batchUpdate"), { requests: add.flatMap(k => { const sheetId = tabNo(k); return [
    { addSheet: { properties: { sheetId, title: TABS[k].title, gridProperties: { rowCount: 1000, columnCount: TABS[k].cols.length, frozenRowCount: 1 } } } },
    { updateCells: { start: { sheetId, rowIndex: 0, columnIndex: 0 }, fields: "userEnteredValue", rows: [{ values: TABS[k].head.map(h => ({ userEnteredValue: { stringValue: h } })) }] } }]; }) }); }
  catch (e) { if (!e || e.code !== "http" || (await look()).length) throw e; }   // another window or device made them a moment earlier
  ready = id;
}
function checkHeads(tabs) {
  kinds.forEach((k, i) => { if (TABS[k].head.some((h, c) => (tabs[i][0] || [])[c] !== h)) throw { code: "http", msg: `The headings of the "${titles[k]}" tab were changed. Put them back with File, Version history in Google Sheets.` }; });
}
async function load() {
  const tabs = await readTabs(""); checkHeads(tabs);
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
      if (read) await load();
      tries = 0; say("");
      if (read) readGym();   // not waited for: it must not hold back a save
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
/* Connect a sheet. When the sheet before it is gone, everything on this device is saved again in the new one. */
let joining = 0;   // a sheet is being connected
const join = f => async id => { joining++; try { return await f(id); } finally { joining--; } };
const useSheet = join(async id => {
  const was = get("sheet"), lost = state.code === "noaccess"; clearTimeout(timer); if (busy) await busy;
  if (was && was !== id && !lost && !await sync()) return false;   // changes that wait for the old sheet go there first
  set("sheet", id); ready = "";
  try { await openTabs(); checkHeads(await readTabs("1")); }
  catch (e) {
    if (!e || !e.code) throw e;
    if (e.code === "http" || e.code === "noaccess") { if (was) set("sheet", was); else del("sheet"); ready = ""; }
    say(e.code, e.msg); return false;
  }
  if (was !== id) { del("gymkg"); del("gymkcal"); }
  if (was && was !== id) {
    if (lost) { const everything = kinds.flatMap(kind => [...data[kind].values()].map(x => ({ kind, x }))); for (const q of everything) waiting.set(keyOf(q), q); await keep([], everything); }
    else { for (const k of kinds) data[k].clear(); if (db) { const tx = db.transaction(kinds, "readwrite"), end = done(tx); for (const k of kinds) tx.objectStore(k).clear(); await end.catch(() => {}); } }
  }
  state = { code: "" };
  return sync(true);
});
const newSheet = join(async () => {
  try { const j = await call("POST", API, { properties: { title: CFG.name } }); return await useSheet(j.spreadsheetId); }
  catch (e) { say(e.code || "http", e.msg); return false; }
});
addEventListener("online", () => sync(true));

async function start() {
  try { db = await openDb(); await readItems(); await readQueue(); } catch (_) { full = true; }
  readRedirect(); started = true;
}
globalThis.Store = { get, set, start, list, find: (kind, id) => data[kind].get(id), put, queue, token, signIn, signOut, sheetIdOf, gymSheet, useSheet, newSheet, sync,
  get full() { return full; }, get working() { return !started || saving > 0 || joining > 0 || gymReads > 0 || !!busy; }, get state() { return state; }, set onChange(f) { onChange = f; } };
})();
