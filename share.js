/* One list of food at home and one shopping list for two people or more.
   Both lists are in a small Google Sheet of their own. One person makes it and shares it, the other opens it once in Google's file window.
   Each row is one change ("150 g less"), not a new total, so two phones that change the same food at the same time do not undo each other.
   Google's row order decides what came first. A row that is sent twice counts once, because its id is known.
   shortcut: all rows are read each time. Join old rows when a sheet passes about 20,000. */
(() => {
"use strict";
const CFG = globalThis.KITCHEN, TAB = "Shared kitchen", HEAD = ["Id", "Saved at", "List", "Key", "Food", "Change", "Grams", "Date", "Details"];
const RANGE = `'${TAB}'!A1:I`, NUMS = ["kcal", "p", "c", "f", "fib", "porG"], TEXTS = ["src", "code", "por"], LISTS = ["home", "shop", "plan"];
const text = (v, n) => [...String(v ?? "")].slice(0, n).join("").replace(/[\ud800-\udfff]/gu, "").trim(), num = v => v === "" || v == null || !isFinite(+v) ? null : +v, isDay = d => /^\d{4}-\d\d-\d\d$/.test(d);
const nil = () => ({ home: {}, shop: {}, plan: {}, used: {}, since: {} }), live = x => !!x && !x.out && (x.g == null || x.g > 0), bornAt = id => parseInt(String(id).slice(0, 8), 36) || 0;

/* What a row says about a food: its numbers and its label, nothing about the person. */
const plain = f => Object.assign({ id: text(f.id, 300) }, ...TEXTS.map(k => ({ [k]: text(f[k], 200) || null })), ...NUMS.map(k => { const n = num(f[k]); return { [k]: n != null && n >= 0 && n <= 5000 ? n : null }; }));
/* ---- the rows ---- */
const toRow = e => [e.id, e.at, e.list, e.key, e.name || "", e.op, e.g ?? "", e.day || "", e.food ? JSON.stringify(e.food) : e.log || ""];
/* Each person with the sheet can type anything in it, so a row that is not right is left out. */
function fromRow(r) {
  const e = { id: text(r[0], 64), at: num(r[1]) || 0, list: r[2], key: text(r[3], 300), name: text(r[4], 200), op: r[5], g: num(r[6]), day: isDay(r[7]) ? r[7] : "" };
  if (!/^[\w-]+$/.test(e.id) || !LISTS.includes(e.list) || !e.key || !["put", "add", "set", "day", "out", "back", "use", "join", "leave"].includes(e.op) || Math.abs(e.g) > 50000) return null;
  if (e.op === "put" && !e.name) return null;
  if (e.op === "use") e.log = text(r[8], 64); else if (e.op === "put") { let f = {}; try { f = JSON.parse(r[8]) || {}; } catch (_) { } e.food = plain(f); }
  return e;
}
/* What the lists are after these changes. "$" keeps a food called "__proto__" harmless. */
function fold(events, S = nil()) {
  S = JSON.parse(JSON.stringify(S)); const seen = new Set();
  for (const e of events) {
    if (!e || seen.has(e.id)) continue; seen.add(e.id);
    const L = S[e.list], k = "$" + e.key, x = L[k], on = live(x);
    if (e.op === "put") L[k] = { name: e.name, food: e.food, put: on ? x.put : e.at, day: e.list === "home" && on ? [x.day, e.day].filter(Boolean).sort()[0] || "" : e.day, g: !on || e.list === "plan" ? e.g : e.list === "home" ? (e.g == null || x.g == null ? null : x.g + e.g) : (x.g || 0) + (e.g || 0) || null };
    else if (e.op === "use") { const was = S.used["$" + e.log] || 0; S.used["$" + e.log] = e.g; if (x && !x.out && x.g != null) x.g -= e.g - was; }
    else if (e.op === "join") { if (!S.since[k] || S.since[k].left) S.since[k] = { at: e.at }; }   // when this person came in, for all devices of the person
    else if (e.op === "leave") { if (S.since[k]) S.since[k].left = true; }
    else if (e.op === "back") { if (x) delete x.out; }
    else if (!x || x.out) continue;
    else if (e.op === "add") { if (x.g != null) x.g += e.g; }
    else if (e.op === "set") x.g = e.g;
    else if (e.op === "day") x.day = e.day;
    else x.out = true;
  }
  return S;
}
/* The changes that make "was" into "now". Both are lists of { key, name, food, g, day }. */
function diff(list, was, now) {
  const A = new Map(was.map(x => [x.key, x])), B = new Map(now.map(x => [x.key, x])), out = [], g = x => x.g == null ? null : Math.round(x.g);
  for (const [key, b] of B) { const a = A.get(key), at = { list, key };
    if (!a) { out.push(Object.assign(at, { op: "put", name: b.name, food: plain(b.food), g: g(b), day: b.day || "" })); continue; }
    if (g(a) !== g(b)) out.push(Object.assign({}, at, list !== "plan" && g(a) != null && g(b) != null ? { op: "add", g: g(b) - g(a) } : { op: "set", g: g(b) }));
    if ((a.day || "") !== (b.day || "")) out.push(Object.assign({}, at, { op: "day", day: b.day || "" })); }
  for (const key of A.keys()) if (!B.has(key)) out.push({ list, key, op: "out" });
  return out;
}

/* ---- this device ----
   kept: { id: the sheet, me, S: the lists as Google has them, out: changes that wait, plan: what this person's planned meals put on the list }.
   It is read again for each step, so two open windows do not write over each other. */
const kept = () => Store.get("share", null), newId = () => Date.now().toString(36) + [...crypto.getRandomValues(new Uint32Array(2))].map(n => n.toString(36)).join("");
let hooks = { changed() {}, plan: () => [], tick() {} }, error = "", busy = null, again = false, timer = 0, seenS = "", view = nil();
/* The lists with the waiting changes on top. */
function now() { const c = kept(); if (!c) return nil(); const k = JSON.stringify([c.S, c.out]); if (k !== seenS) { seenS = k; view = fold(c.out, c.S); } return view; }
const rows = (list, f = () => true) => Object.entries(now()[list]).filter(([k, x]) => (list === "home" ? live(x) : !x.out) && f(k.slice(1))).map(([k, x]) => ({ key: k.slice(1), name: x.name, food: x.food || {}, g: x.g, day: x.day }));
function add(events) {
  const c = kept(); if (!c || !events.length) return; const at = Date.now();
  c.out.push(...events.map(e => Object.assign({ id: newId(), at }, e))); Store.set("share", c); soon();
}
/* Changes a list and gives the way back. A food that was taken out comes back as it was, with what was used from it. */
const change = (list, was, next) => { add(diff(list, was, next)); return () => { const v = now()[list]; add(diff(list, next, was).map(e => e.op === "put" && v["$" + e.key]?.out ? { list, key: e.key, op: "back" } : e)); }; };
/* A food that a person logs comes off the list, but not what the person logged before joining. The row names the log entry, so a second device of the same person does not take it off again. */
function eaten(log, isPlan, dayOf) {
  const c = kept(); if (!c) return; const v = now(), old = Date.now() - 60 * 864e5, out = [], since = v.since["$" + c.me]?.at || Infinity, planned = new Set(c.planned);
  const plans = log.filter(x => !x.gone && isPlan(x)).map(x => x.id).filter(id => !planned.has(id)); if (plans.length) { c.planned = [...planned, ...plans].slice(-300); Store.set("share", c); }   // a planned food counts on the day it is eaten
  for (const x of log) { const h = x.food && v.home["$" + x.food], born = bornAt(x.id); if (!h || h.out || born < old) continue;
    const g = x.gone || isPlan(x) ? 0 : Math.round(x.g), put = dayOf(new Date(h.put)), was = planned.has(x.id); if ((v.used["$" + x.id] || 0) === g || !(was || born > since) || !(x.day > put || (x.day === put && (was || born > h.put)))) continue;
    out.push({ list: "home", key: x.food, op: "use", g, log: x.id }); }
  add(out);
}
/* The foods for this person's planned meals are on the shared list too, under the person's own key. */
function putPlan() {
  const read = () => hooks.plan().map(x => ({ key: `${c.me}:${x.key}`, name: x.name, food: { id: x.key }, g: x.g, has: !!x.has })), there = rows("plan", k => k.startsWith(kept().me + ":")).map(x => Object.assign(x, { has: !!x.day })), day = hooks.today();
  const c = kept(), was = (c.plan || []).slice(); let mine = read();
  // new on this device, but in the sheet already: another device of the same person put it there, and its tick counts
  for (const x of mine) { const y = !was.some(z => z.key === x.key) && there.find(z => z.key === x.key); if (y) { was.push(y); if (y.has !== x.has) hooks.tick(x.key.slice(c.me.length + 1), y.has); } }
  mine = read();
  const say = xs => xs.map(x => Object.assign({}, x, { day: x.has ? day : "" })); c.plan = mine; Store.set("share", c); add(diff("plan", say(was), say(mine)));
}
function takeTicks() {
  const c = kept(); let on = 0; for (const x of rows("plan", k => k.startsWith(c.me + ":"))) { const p = (c.plan || []).find(y => y.key === x.key); if (p && p.has !== !!x.day) { p.has = !!x.day; on++; hooks.tick(x.key.slice(c.me.length + 1), p.has); } }
  if (on) Store.set("share", c);
}

/* ---- Google ---- */
const API = "https://sheets.googleapis.com/v4/spreadsheets", FILES = "https://www.googleapis.com/drive/v3/files", at = id => `${API}/${encodeURIComponent(id)}/values/${encodeURIComponent(RANGE)}`;
async function read(id) {
  const v = (await Store.call("GET", at(id) + "?valueRenderOption=UNFORMATTED_VALUE")).values || [];
  if (HEAD.some((h, i) => v[0]?.[i] !== h)) throw { code: "heads" }; return v.slice(1).map(fromRow).filter(Boolean);
}
const write = (id, events) => Store.call("POST", at(id) + ":append?valueInputOption=RAW&insertDataOption=INSERT_ROWS", { values: events.map(toRow) });
const soon = (ms = 1200) => { clearTimeout(timer); timer = setTimeout(sync, ms); };
function sync() {
  if (busy) { again = true; return busy; } clearTimeout(timer); timer = 0; if (!kept() || !Store.token()) return Promise.resolve(false);
  busy = (async () => {
    const id = kept().id;
    try {
      putPlan(); clearTimeout(timer); timer = 0; const out = kept().out.slice(0, 500); if (out.length) await write(id, out);
      const got = await read(id), c = kept(); if (!c || c.id !== id) return false;   // the person left meanwhile
      const have = new Set(got.map(e => e.id)), was = JSON.stringify(now()), S = fold(got), old = Date.now() - 60 * 864e5; for (const k in S.used) if (bornAt(k.slice(1)) < old) delete S.used[k];
      c.S = S; c.out = c.out.filter(e => !have.has(e.id)); Store.set("share", c); takeTicks(); const bad = error; error = ""; if (c.out.length) again = true; if (bad || JSON.stringify(now()) !== was) hooks.changed(); return true;
    } catch (e) { if (!e || !e.code) throw e; const was = error; error = e.code === "http" ? "heads" : e.code; if (error !== was) hooks.changed(); if (e.code === "busy") soon(30000); return false; }
  })().finally(() => { busy = null; if (again) { again = false; soon(); } });
  return busy;
}
/* Starts to use a shared sheet. What this phone has and the sheet does not have goes in. A food that both have keeps the amount in the sheet. */
async function join(id, mine) {
  const S = fold(await read(id)), main = Store.get("sheet") || newId(), me = [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode("kitchen " + main)))].slice(0, 6).map(b => b.toString(16).padStart(2, "0")).join("");
  Store.set("share", { id, me, S, out: [], plan: null }); error = "";
  for (const list of ["home", "shop"]) add(diff(list, [], mine[list].filter(x => { const y = S[list]["$" + x.key]; return !(list === "home" ? live(y) : y && !y.out); })));
  add([{ list: "plan", key: me, op: "join" }]); hooks.changed(); return sync();
}
async function create(mine) {
  const j = await Store.call("POST", API, { properties: { title: `${CFG.name} shared` }, sheets: [{ properties: { title: TAB, gridProperties: { frozenRowCount: 1, columnCount: HEAD.length } }, data: [{ rowData: [{ values: HEAD.map(h => ({ userEnteredValue: { stringValue: h } })) }] }] }] });
  await join(j.spreadsheetId, mine); return j.spreadsheetId;
}
const perms = (id = "", q = "") => `${FILES}/${encodeURIComponent(kept().id)}/permissions${id && "/" + encodeURIComponent(id)}${q}`;
const people = async () => ((await Store.call("GET", perms("", "?fields=permissions(id,type,role,emailAddress,displayName)"))).permissions || []).filter(p => p.type === "user").map(p => ({ id: String(p.id), owner: p.role === "owner", name: text(p.emailAddress || p.displayName || "Google account", 120) }));
const invite = emailAddress => Store.call("POST", perms(), { role: "writer", type: "user", emailAddress });
/* Google answers a removal with an empty page, which Store.call reads as no signal. So the list of people says if it worked. */
async function remove(id) { try { await Store.call("DELETE", perms(id)); } catch (e) { if (e?.code !== "offline") throw e; } if ((await people()).some(p => p.id === id)) throw { code: "offline" }; }
/* Files on this Google account that this app made or opened before: a second phone of the maker finds the kitchen here. */
const mine = async () => ((await Store.call("GET", `${FILES}?orderBy=modifiedTime%20desc&pageSize=20&fields=files(id,name)&q=` + encodeURIComponent("mimeType='application/vnd.google-apps.spreadsheet' and trashed=false and name contains 'kitchen shared'"))).files || []).filter(f => /kitchen shared$/i.test(f.name)).slice(0, 3);
/* Stops on this device and gives the lists back, so that they stay here. The foods for this person's own meals leave the shared list. */
async function leave() {
  if (busy) await busy; if (!/noaccess|heads/.test(error)) {
    const c = kept(), keep = c.plan; add([...diff("plan", rows("plan", k => k.startsWith(c.me + ":")), []), { list: "plan", key: c.me, op: "leave" }]); clearTimeout(timer); timer = 0;
    try { await write(c.id, kept().out); } catch (e) { const d = kept(); d.out = c.out; d.plan = keep; Store.set("share", d); if (!/noaccess|http/.test(e?.code)) throw e; }   // no access any more: this device still can stop
  }
   const x = { home: rows("home"), shop: rows("shop") }; Store.set("share", null); clearTimeout(timer); timer = 0; error = ""; return x; }

/* Google's own file window. The app asks only for the files that it made or that the person picks there. */
let api = null;
const loadPicker = () => globalThis.google?.picker ? Promise.resolve() : api ||= new Promise((ok, no) => {
  const s = document.createElement("script"), fail = () => { api = null; s.remove(); no({ code: "offline" }); }; s.src = "https://apis.google.com/js/api.js"; s.onerror = fail; s.onload = () => globalThis.gapi ? gapi.load("picker", { callback: ok, onerror: fail }) : fail(); document.head.append(s);
});
async function pick() {
  await loadPicker(); const P = google.picker, view = new P.DocsView(P.ViewId.SPREADSHEETS).setMode(P.DocsViewMode.LIST).setOwnedByMe(false);
  return new Promise((ok, no) => new P.PickerBuilder().addView(view).setOAuthToken(Store.token()).setDeveloperKey(CFG.pickerKey).setAppId(CFG.clientId.split("-")[0]).setTitle("Pick the shared kitchen").setCallback(d => {
    if (d.action === P.Action.PICKED) ok(d.docs?.[0]?.id || ""); else if (d.action === P.Action.CANCEL) ok(""); else if (d.action === P.Action.ERROR) no({ code: "offline" });
  }).build().setVisible(true));
}
globalThis.Share = { fold, diff, fromRow, toRow, HEAD, rows, change, eaten, sync, join, create, people, invite, remove, leave, mine, pick,
  get on() { return !!kept(); }, get id() { return kept()?.id || ""; }, get me() { return kept()?.me || ""; }, get error() { return error; }, get waiting() { return kept()?.out.length || 0; }, get working() { return !!busy || !!timer; }, set hooks(h) { hooks = h; } };
})();
