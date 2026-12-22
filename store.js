/* What the app keeps: on the phone first, then in the person's Google Sheet.

   Each sheet tab is a list that only grows. A change to an item adds a new row with the same id, and the newest row wins when
   the app reads the tab. So a request that is sent twice does no harm, and a person can sort or move rows in Google Sheets
   and the app still finds everything.
   shortcut: old versions of an item stay in the tab, tidy them when a tab passes about 50,000 rows. */
(() => {
"use strict";
const CFG = window.KITCHEN, API = "https://sheets.googleapis.com/v4/spreadsheets";
// The gym app is on the same web address and shares this storage. Its keys start with "gl.", ours with "gk.".
const PRE = "gk.";
const get = (k, d) => { try { const v = JSON.parse(localStorage.getItem(PRE + k)); return v == null ? d : v; } catch (_) { return d; } };
const set = (k, v) => { try { localStorage.setItem(PRE + k, JSON.stringify(v)); return true; } catch (_) { return false; } };
const del = k => localStorage.removeItem(PRE + k);

const TABS = {
  log: { title: "Kitchen log", cols: ["id", "day", "meal", "name", "g", "kcal", "p", "c", "f", "fib", "src", "food", "gone", "at"],
    head: ["Id", "Date", "Meal", "Food", "Grams", "Calories kcal", "Protein g", "Carbs g", "Fat g", "Fibre g", "Source", "Food id", "Deleted", "Saved at"] },
  foods: { title: "Kitchen foods", cols: ["id", "name", "kcal", "p", "c", "f", "fib", "por", "porG", "gone", "at"],
    head: ["Id", "Food", "Calories per 100 g", "Protein per 100 g", "Carbs per 100 g", "Fat per 100 g", "Fibre per 100 g", "Portion", "Portion g", "Deleted", "Saved at"] },
  meals: { title: "Kitchen meals", cols: ["id", "name", "items", "gone", "at"], head: ["Id", "Meal", "Foods", "Deleted", "Saved at"] }
};
const kinds = Object.keys(TABS);
const toRow = (kind, x) => TABS[kind].cols.map(c => c === "items" ? JSON.stringify(x.items || []) : c === "gone" ? (x.gone ? "yes" : "") : x[c] ?? "");
const TEXT = new Set(["id", "day", "meal", "name", "src", "food", "por"]);
function fromRow(kind, r) {
  const x = {};
  TABS[kind].cols.forEach((c, i) => {
    const v = r[i];
    if (c === "items") { try { x.items = JSON.parse(v); } catch (_) { x.items = []; } if (!Array.isArray(x.items)) x.items = []; }
    else if (c === "gone") x.gone = v === "yes";
    else if (TEXT.has(c)) x[c] = String(v ?? "");
    else x[c] = v === "" || v == null || !isFinite(+v) ? null : +v;
  });
  return x.id && x.at ? x : null;
}
// newest copy of each id
const merge = (map, items) => { for (const x of items) if (x && (!map[x.id] || x.at >= map[x.id].at)) map[x.id] = x; return map; };

const data = Object.fromEntries(kinds.map(k => [k, get(k, {})]));
const list = kind => Object.values(data[kind]).filter(x => !x.gone);
let onChange = () => {}, state = { code: "" };
const say = (code, msg = "") => { state = { code, msg }; onChange(); };

const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
/* The queue is read again before each change: the app can be open in two windows, and one must not drop the other's items. */
const queue = () => get("queue", []);
function put(kind, item) {
  const old = data[kind][item.id];
  const x = Object.assign({}, item, { id: item.id || newId(), at: Math.max(Date.now(), old ? old.at + 1 : 0) });
  delete x.words;
  const kept = set("queue", queue().concat({ kind, x }));
  data[kind][x.id] = x;
  const all = set(kind, data[kind]);
  if (!kept || !all) say("full"); else onChange();
  sync();
  return x;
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
function signOut() {
  for (const k of Object.keys(localStorage)) if (k.startsWith(PRE)) localStorage.removeItem(k);
  location.reload();
}

async function call(method, url, body) {
  const t = token(); if (!t) throw { code: "auth" };
  let r;
  try { r = await fetch(url, { method, headers: { Authorization: "Bearer " + t, "Content-Type": "application/json" }, body: body && JSON.stringify(body), signal: AbortSignal.timeout(20000) }); }
  catch (_) { throw { code: "offline" }; }
  if (r.status === 401) { del("auth"); throw { code: "auth" }; }
  // a Wi-Fi login page answers with a web page and status 200: that is no signal
  if (!/json/i.test(r.headers.get("content-type") || "")) throw { code: r.ok || r.status >= 500 ? "offline" : "http", msg: "HTTP " + r.status };
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw { code: r.status === 403 || r.status === 404 ? "noaccess" : r.status === 429 || r.status >= 500 ? "busy" : "http", msg: j.error?.message || "HTTP " + r.status };
  return j;
}
const sheetUrl = path => API + "/" + encodeURIComponent(get("sheet")) + path;
const sheetIdOf = v => (String(v || "").match(/\/d\/([-\w]{25,})/) || String(v || "").match(/^\s*([-\w]{25,})\s*$/) || [])[1] || "";
// The gym app's own sheet, when the person uses the gym app in this browser
const gymSheet = () => { try { return JSON.parse(localStorage.getItem("gl.settings")).sheetId || ""; } catch (_) { return ""; } };

// Our tabs keep a fixed number inside the file, so a tab the person renamed is still found.
const tabNo = k => 710000000 + kinds.indexOf(k), titles = {};
const at = (kind, cells) => `'${titles[kind].replace(/'/g, "''")}'!${cells}`;
let ready = "";   // the sheet id whose tabs were checked since the app opened
async function openTabs() {
  const id = get("sheet"); if (ready === id) return;
  const have = (await call("GET", sheetUrl("?fields=sheets.properties(title,sheetId)"))).sheets.map(s => s.properties);
  for (const k of kinds) titles[k] = (have.find(s => s.sheetId === tabNo(k)) || {}).title || TABS[k].title;
  const add = kinds.filter(k => !have.some(s => s.title === titles[k]));
  // tabs and their headers go in one request, so a tab can never be left without its header
  if (add.length) {
    await call("POST", sheetUrl(":batchUpdate"), { requests: add.flatMap(k => { const sheetId = tabNo(k); return [
      { addSheet: { properties: { sheetId, title: TABS[k].title, gridProperties: { rowCount: 1000, columnCount: TABS[k].cols.length, frozenRowCount: 1 } } } },
      { updateCells: { start: { sheetId, rowIndex: 0, columnIndex: 0 }, fields: "userEnteredValue", rows: [{ values: TABS[k].head.map(h => ({ userEnteredValue: { stringValue: h } })) }] } }]; }) });
  }
  ready = id;
}
async function load() {
  const q = kinds.map(k => "ranges=" + encodeURIComponent(at(k, "A1:" + String.fromCharCode(64 + TABS[k].cols.length)))).join("&");
  const got = (await call("GET", sheetUrl("/values:batchGet?valueRenderOption=UNFORMATTED_VALUE&" + q))).valueRanges;
  kinds.forEach((k, i) => {
    const rows = got[i].values || [];
    if (TABS[k].head.some((h, c) => (rows[0] || [])[c] !== h)) throw { code: "http", msg: `The headings of the "${titles[k]}" tab were changed. Put them back with File, Version history in Google Sheets.` };
    merge(data[k], rows.slice(1).map(r => fromRow(k, r)));
    set(k, data[k]);
  });
}
async function send() {
  for (const kind of kinds) {
    const mine = queue().filter(q => q.kind === kind); if (!mine.length) continue;
    await call("POST", sheetUrl(`/values/${encodeURIComponent(at(kind, "A1"))}:append?valueInputOption=RAW&insertDataOption=INSERT_ROWS`), { values: mine.map(q => toRow(kind, q.x)) });
    const sent = new Set(mine.map(q => q.x.id + "|" + q.x.at));
    set("queue", queue().filter(q => !sent.has(q.x.id + "|" + q.x.at)));
  }
}
let busy = null, again = false, tries = 0, timer = null;
function sync(read) {
  if (!get("sheet")) return Promise.resolve(false);
  if (busy) { again = read ? "read" : again || "send"; return busy; }
  clearTimeout(timer);
  busy = (async () => {
    try {
      await openTabs();
      if (read) await load();
      await send();
      tries = 0; if (state.code !== "full") say("");
      return true;
    } catch (e) {
      if (!e || !e.code) throw e;
      say(e.code, e.msg);
      if (e.code === "busy" || (e.code === "offline" && navigator.onLine)) timer = setTimeout(() => sync(read), Math.min(64000, 1000 * 2 ** Math.min(tries++, 6)));
      again = false;
      return false;
    }
  })().finally(() => { busy = null; const next = again; again = false; if (next === "read" || (next && queue().length)) sync(next === "read"); });
  return busy;
}
async function useSheet(id) {
  const was = get("sheet"), kept = {};
  if (was && was !== id) {
    if (!await sync()) return false;   // changes that wait for the old sheet go there first
    for (const k of kinds) { kept[k] = Object.assign({}, data[k]); for (const x of Object.keys(data[k])) delete data[k][x]; }
  }
  set("sheet", id); ready = "";
  const ok = await sync(true);
  if (!ok) { if (was) set("sheet", was); else del("sheet"); ready = ""; for (const k in kept) { Object.assign(data[k], kept[k]); set(k, data[k]); } }
  return ok;
}
async function newSheet() {
  try { const j = await call("POST", API, { properties: { title: CFG.name } }); return useSheet(j.spreadsheetId); }
  catch (e) { say(e.code || "http", e.msg); return false; }
}
addEventListener("online", () => sync(true));
addEventListener("storage", e => { const k = (e.key || "").slice(PRE.length); if (e.key && e.key.startsWith(PRE) && kinds.includes(k)) { merge(data[k], Object.values(get(k, {}))); onChange(); } });

globalThis.Store = { get, set, del, data, list, put, queue, token, signIn, signOut, readRedirect, sheetIdOf, gymSheet, useSheet, newSheet, sync, TABS, toRow, fromRow, merge,
  get state() { return state; }, set onChange(f) { onChange = f; } };
})();
