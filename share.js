/* One list of food at home and one shopping list for two people or more.
   Both lists are in a small Google Sheet of their own. One person makes it and shares it, the other opens it once in Google's file window.
   Each row is one change ("150 g less"), not a new total, so two phones that change the same food at the same time do not undo each other.
   Google's row order decides what came first. A row that is sent twice counts once, because its id is known.
   shortcut: all rows are read each time. Join old rows when a sheet passes about 20,000. */
(() => {
"use strict";
const CFG = globalThis.KITCHEN, TAB = "Shared kitchen", HEAD = ["Id", "Saved at", "List", "Key", "Food", "Change", "Grams", "Date", "Details"];
const RANGE = `'${TAB}'!A1:I`, NUMS = ["kcal", "p", "c", "f", "fib", "porG"], TEXTS = ["src", "code", "por"], LISTS = ["home", "shop", "plan"], MOST = 50000, TIMED = "-t";   // TIMED ends the id of a "use" row that has the time of the log. Before 0.28.1 it was the time of sending.
const text = (v, n) => [...String(v ?? "")].slice(0, n).join("").replace(/[\ud800-\udfff]/gu, "").trim(), num = v => v === "" || v == null || !isFinite(+v) ? null : +v, isDay = d => /^\d{4}-\d\d-\d\d$/.test(d);
const nil = () => ({ home: {}, shop: {}, plan: {}, used: {}, last: {}, since: {} }), live = x => !!x && !x.out && (x.g == null || x.g > 0), bornAt = id => parseInt(String(id).slice(0, 8), 36) || 0;

/* What a row says about a food: its numbers and its label, nothing about the person. tick: it came in by a tick in Shop. */
const plain = f => Object.assign({ id: text(f.id, 300), tick: f.tick === true || f.prev === null }, ...TEXTS.map(k => ({ [k]: text(f[k], 200) || null })), ...NUMS.map(k => { const n = num(f[k]); return { [k]: n != null && n >= 0 && n <= 5000 ? n : null }; }));
/* A tick on a food for planned meals names the plans that it covers. So each phone can work out what is left to buy when the plans change.
   got is the tick, next is what the tick will be when somebody buys the amount that the row shows. */
const tickOf = t => t && Array.isArray(t.ids) ? { ids: t.ids.slice(-200).map(x => text(x, 64)), spare: Object.fromEntries(Object.entries(t.spare || {}).slice(0, 50).filter(([k, n]) => /^[\w-]{1,64}$/.test(k) && n > 0 && n < 1000).sort()), day: isDay(t.day) ? t.day : "" } : null;
const covers = (t, ids) => !!t && ids.every(x => t.ids.includes(x)), joined = (a, b) => !a || covers(b, a.ids) ? b : tickOf(Object.assign({}, a, { ids: [...new Set([...a.ids, ...b.ids])] })), same = (a, b) => JSON.stringify(tickOf(a)) === JSON.stringify(tickOf(b));
/* ---- the rows ---- */
const toRow = e => [e.id, e.at, e.list, e.key, e.name || "", e.op, e.g ?? "", e.day || "", e.food || e.got || e.next ? JSON.stringify(Object.assign({}, e.food, e.got && { got: e.got }, e.next && { next: e.next })) : e.log || ""];
/* Each person with the sheet can type anything in it, so a row that is not right is left out. */
function fromRow(r) {
  const e = { id: text(r[0], 64), at: num(r[1]) || 0, list: r[2], key: text(r[3], 300), name: text(r[4], 200), op: r[5], g: num(r[6]), day: isDay(r[7]) ? r[7] : "" };
  if (!/^[\w-]+$/.test(e.id) || !LISTS.includes(e.list) || !e.key || !["put", "add", "set", "day", "out", "back", "use", "join", "leave"].includes(e.op) || Math.abs(e.g) > MOST) return null;
  if (e.op === "put" && !e.name) return null;
  if (/^(use|join|leave)$/.test(e.op)) e.log = text(r[8], 64); else if (e.op === "put" || r[8]) { let f = {}; try { f = JSON.parse(r[8]) || {}; } catch (_) { } if (e.op === "put") e.food = plain(f); if (e.list === "plan") { e.got = tickOf(f.got); e.next = tickOf(f.next); } }
  return e;
}
/* What the lists are after these changes. "$" keeps a food called "__proto__" harmless. */
function fold(events, S = nil()) {
  S = Object.assign(nil(), JSON.parse(JSON.stringify(S))); const seen = new Set();
  for (const e of events) {
    if (!e || seen.has(e.id)) continue; seen.add(e.id);
    const L = S[e.list], k = "$" + e.key, x = L[k], on = live(x);
    if (e.op === "put" && e.list === "plan") L[k] = { name: e.name, food: e.food || {}, g: e.g, next: e.next, got: on && x.got && e.got ? joined(x.got, e.got) : on && x.got || e.got || null, day: on && x.day || e.day };
    else if (e.op === "put") L[k] = { name: e.name, food: Object.assign({}, e.food, { tick: !on && e.food.tick }), put: on ? x.put : e.at, day: e.list === "home" && on ? [x.day, e.day].filter(Boolean).sort()[0] || "" : e.day, g: !on ? e.g : e.list === "home" ? (e.g == null || x.g == null ? null : x.g + e.g) : (x.g || 0) + (e.g || 0) || null };
    else if (e.op === "use") {
      const l = "$" + e.log, timed = e.id.endsWith(TIMED), w = S.last[l] || { key: e.key, at: 0 }, less = (x, g) => { if (x && !x.out && x.g != null) x.g -= g; };
      if (timed && (e.at < w.at || (e.at === w.at && !e.g && e.key !== w.key))) continue;   // from an older copy of the log, or the "0" for the food before, sent again
      // A log counts on one food, so the food before it gets its grams back. What was counted before 0.28.1 adds up as it did then, because a person can have corrected that amount by hand.
      less(!timed || !w.at || w.key === e.key ? x : L["$" + w.key], -(S.used[l] || 0)); less(x, e.g); S.used[l] = e.g; S.last[l] = { key: e.key, at: timed ? e.at : 0 };
    }
    else if (e.op === "join") { if (!S.since[k]?.on.length) S.since[k] = { at: e.at, on: [] }; S.since[k].on.push(e.log); }   // when this person came in, and with which devices
    else if (e.op === "leave") { if (S.since[k]) S.since[k].on = S.since[k].on.filter(d => d !== e.log); }
    else if (e.op === "back") { if (x) delete x.out; }
    else if (x && e.list === "plan" && e.op === "day") Object.assign(x, e.day && e.got ? { got: joined(x.got, e.got), day: covers(e.got, x.next?.ids || []) ? e.day : x.day } : { got: e.got || null, day: "" });   // two people can buy at the same time, and the amount can be more than what was bought
    else if (!x || x.out) continue;
    else if (e.op === "add") { if (x.g != null) x.g += e.g; }
    else if (e.list === "plan" && e.op === "set") Object.assign(x, { g: e.g, day: e.day, next: e.next || x.next });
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
    if ((a.day || "") !== (b.day || "")) out.push(Object.assign({}, at, { op: "day", day: b.day || "" }, list === "plan" && { got: b.day ? Object.assign({}, b.next, { day: b.day }) : covers(b.got, b.next?.ids || []) ? null : b.got })); }
  for (const key of A.keys()) if (!B.has(key)) out.push({ list, key, op: "out" });
  return out;
}

/* ---- this device ----
   kept: { id: the sheet, me, S: the lists as Google has them, out: changes that wait, plan: the foods for this person's planned meals at the last look, dev: this device, live: when it first saw each food at home, made: the logs made on it }.
   It is read again for each step, so two open windows do not write over each other. */
const kept = () => Store.get("share", null), newId = () => Date.now().toString(36) + [...crypto.getRandomValues(new Uint32Array(2))].map(n => n.toString(36)).join("");
let hooks = { changed() {}, plan: () => [], got: () => ({}), take() {}, log() {} }, error = "", lost = false, busy = null, again = false, due = false, timer = 0, seenS = "", view = nil();
/* The lists with the waiting changes on top. */
function now() { const c = kept(); if (!c) return nil(); const k = JSON.stringify([c.S, c.out]); if (k !== seenS) { seenS = k; view = fold(c.out, c.S); } return view; }
const rows = (list, f = () => true) => Object.entries(now()[list]).filter(([k, x]) => (list === "shop" ? !x.out : live(x)) && f(k.slice(1))).map(([k, x]) => ({ key: k.slice(1), name: x.name, food: x.food || {}, g: x.g, day: x.day, got: x.got, next: x.next }));
function add(events) {
  const c = kept(); if (!c || !events.length) return; const at = Date.now();
  // A row that no phone would read is not sent.
  c.out.push(...events.map(e => Object.assign({ id: newId(), at }, e, e.g > MOST ? { g: MOST } : e.g < -MOST ? { g: -MOST } : {})).filter(e => fromRow(toRow(e)))); lost = !Store.set("share", c); if (lost) return hooks.changed(); mark(); soon();
}
/* Changes a list and gives the way back. A food that was taken out comes back as it was, with what was used from it. */
const change = (list, was, next) => { add(diff(list, was, next)); return () => { const v = now()[list]; add(diff(list, next, was).map(e => e.op === "put" && v["$" + e.key]?.out ? { list, key: e.key, op: "back" } : e)); }; };
/* When this device first saw each food at home. The sheet cannot say that, because others can edit it. */
function mark() {
  const c = kept(), v = now().home, was = c.live || {}; c.live = {}; for (const k in v) if (live(v[k])) c.live[k] = was[k] || Date.now(); Store.set("share", c);
}
/* A food that a person logs comes off the list. Only a log that was made on this device, while the food was on the list, goes in the sheet: all others stay private.
   Another device of the same person decides about its own logs, because it can have an old copy of the list. A log that is counted already can be corrected from each device, but only by a newer copy of the log: a device can have an old one. So a "use" row has the time of the log.
   It waits for a look at the sheet: an old copy can show a food that is used up. made: ids of the logs that this device made just now. */
function eaten(log, isPlan, dayOf, made = []) {
  const c = kept(); if (!c) return; if (made.some(id => !c.made?.includes(id))) { c.made = [...new Set([...(c.made || []), ...made])].slice(-500); Store.set("share", c); }
  if (busy) { due = true; return; } const v = now(), old = Date.now() - 60 * 864e5, out = [], own = new Set(c.made);
  for (const x of log) {
    const id = "$" + x.id, used = v.used[id], last = v.last[id] || { key: x.food, at: 0 }, h = x.food && v.home["$" + x.food], born = bornAt(x.id); if (born < old || (used != null && !(x.at > last.at || (x.at === last.at && last.key !== x.food)))) continue;
    const fits = h => { if (!h || h.out) return false; const put = dayOf(new Date(h.put)); return x.day >= put && (used == null || x.day !== put || born > h.put); }, row = (key, g) => out.push({ id: newId() + TIMED, list: "home", key, op: "use", g, log: x.id, at: x.at });
    const known = used != null && (last.key === x.food || !last.at), moved = used > 0 && !known; if (moved) { if (!fits(v.home["$" + last.key])) continue; row(last.key, 0); }   // the entry has another food now, or no food
    const g = x.gone || isPlan(x) ? 0 : Math.round(x.g); if (fits(h) && (known || (own.has(x.id) && born > c.live?.["$" + x.food])) && (known ? used : 0) !== g) row(x.food, g);
  }
  add(out);
}
/* The foods for this person's planned meals are on the shared list too, under the person's own key.
   The ticks come from the sheet. The amounts come from the plan, and a person's second device can have an old plan. So a device writes an amount only when it changed here since the last look (c.plan).
   An amount of 0 says that nobody needs the food. A food that somebody took off comes back only for a meal that was planned after that. */
function takeTicks() {
  const c = kept(), v = now().plan, had = hooks.got(), set = {}, up = [];
  for (const k in v) { const key = k.slice(c.me.length + 2), a = Object.hasOwn(had, key) && had[key], { got } = v[k]; if (!k.startsWith(`$${c.me}:`) || same(a, got)) continue;
    if (!c.plan && a && !covers(got, a.ids)) up.push({ list: "plan", key: k.slice(1), op: "day", day: a.day, got: tickOf(a) });   // a tick from before this device joined
    else set[key] = got || undefined; }
  add(up); if (Object.keys(set).length) hooks.take(set); return Object.keys(set).length > 0;
}
function putPlan() {
  const c = kept(), v = now().plan, first = !c.plan, was = new Map((c.plan || []).map(x => [x.key, x.at])), out = [], plan = [];
  for (const x of hooks.plan()) {
    const key = text(`${c.me}:${x.key}`, 300), y = v["$" + key], g = Math.round(x.g), day = x.has ? hooks.today() : "", next = tickOf(x.next), at = JSON.stringify([g, !!x.has, x.ids, next.spare]); plan.push({ key, at });
    if (!y || (y.out ? !covers(y.next, x.ids) : !y.g)) out.push({ list: "plan", key, op: "put", name: x.name, food: plain({ id: x.key }), g, day, next, got: tickOf(hooks.got()[x.key]) });
    else if (!y.out && was.get(key) !== at && (y.g !== g || !y.day === !!x.has || !covers(y.next, x.ids) || JSON.stringify(y.next.spare) !== JSON.stringify(next.spare))) out.push({ list: "plan", key, op: "set", g, day, next });
  }
  for (const k in v) if (k.startsWith(`$${c.me}:`) && !v[k].out && v[k].g && !plan.some(x => "$" + x.key === k) && (first || was.has(k.slice(1)))) out.push({ list: "plan", key: k.slice(1), op: "set", g: 0 });
  c.plan = plan; Store.set("share", c); add(out);
}
/* The person ticks a food for a planned meal, or takes the tick off. */
function tick(key, got) {
  const c = kept(), y = c && now().plan[`$${c.me}:${key}`]; if (!c?.plan) return soon();   // the first look sends it
  if (y && (y.out || y.g)) add([{ list: "plan", key: `${c.me}:${key}`, op: "day", day: covers(got, y.next?.ids || []) ? got.day : "", got: tickOf(got) }]); else putPlan();
}

/* ---- Google ---- */
const API = "https://sheets.googleapis.com/v4/spreadsheets", FILES = "https://www.googleapis.com/drive/v3/files", at = id => `${API}/${encodeURIComponent(id)}/values/${encodeURIComponent(RANGE)}`;
async function read(id) {
  const v = (await Store.call("GET", at(id) + "?valueRenderOption=UNFORMATTED_VALUE")).values || [];
  if (HEAD.some((h, i) => v[0]?.[i] !== h)) throw { code: "heads" }; return v.slice(1).map(r => { try { return fromRow(r); } catch (_) { return null; } }).filter(Boolean);
}
const write = (id, events) => Store.call("POST", at(id) + ":append?valueInputOption=RAW&insertDataOption=INSERT_ROWS", { values: events.map(toRow) });
const soon = (ms = 1200) => { clearTimeout(timer); timer = setTimeout(sync, ms); };
function sync() {
  if (busy) { again = true; return busy; } clearTimeout(timer); timer = 0; if (!kept() || !Store.token()) return Promise.resolve(false);
  busy = (async () => {
    const id = kept().id;
    try {
      const got = await read(id), c = kept(); if (!c || c.id !== id) return false;   // the person left meanwhile
      const have = new Set(got.map(e => e.id)), was = JSON.stringify(now()), S = fold(got), old = Date.now() - 60 * 864e5; for (const k in S.used) if (bornAt(k.slice(1)) < old) { delete S.used[k]; delete S.last[k]; }
      c.S = S; c.out = c.out.filter(e => !have.has(e.id)); Store.set("share", c); mark(); const ticks = takeTicks(), bad = error; putPlan(); error = ""; if (ticks || bad || JSON.stringify(now()) !== was) hooks.changed();
      clearTimeout(timer); timer = 0; const out = kept().out.filter(e => !have.has(e.id)).slice(0, 500); if (out.length) { await write(id, out); again = true; }   // the next read shows that they arrived
      return true;
    } catch (e) { if (!e || !e.code) throw e; const was = error; error = e.code === "http" ? "heads" : e.code; if (error !== was) hooks.changed(); if (e.code === "busy") soon(30000); return false; }
  })().finally(() => { busy = null; if (due) { due = false; hooks.log(); } if (again) { again = false; soon(); } });
  return busy;
}
/* Starts to use a shared sheet. What this phone has and the sheet does not have goes in. A food that both have keeps the amount in the sheet. */
async function join(id, mine) {
  const S = fold(await read(id)), main = Store.get("sheet") || newId(), me = [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode("kitchen " + main)))].slice(0, 6).map(b => b.toString(16).padStart(2, "0")).join("");
  if (!Store.set("share", { id, me, S, out: [], plan: null, live: {}, dev: newId() })) throw { code: "full" }; error = "";
  for (const list of ["home", "shop"]) add(diff(list, [], mine[list].filter(x => { const y = S[list]["$" + x.key]; return !(list === "home" ? live(y) : y && !y.out); })));
  add([{ list: "plan", key: me, op: "join", log: kept().dev }]); hooks.changed(); return sync();
}
async function create(mine) {
  const room = Store.set("room", [mine, "x".repeat(2000)]); Store.set("room", null); if (!room) throw { code: "full" };   // before a file is made that this device cannot keep
  const j = await Store.call("POST", API, { properties: { title: `${CFG.name} shared` }, sheets: [{ properties: { title: TAB, gridProperties: { frozenRowCount: 1, columnCount: HEAD.length } }, data: [{ rowData: [{ values: HEAD.map(h => ({ userEnteredValue: { stringValue: h } })) }] }] }] });
  await join(j.spreadsheetId, mine); return j.spreadsheetId;
}
const perms = (id = "", q = "") => `${FILES}/${encodeURIComponent(kept().id)}/permissions${id && "/" + encodeURIComponent(id)}${q}`;
const people = async () => ((await Store.call("GET", perms("", "?fields=permissions(id,type,role,emailAddress,displayName)"))).permissions || []).map(p => ({ id: String(p.id), owner: p.role === "owner", name: text(p.type === "anyone" ? "Anyone with the link" : p.emailAddress || p.displayName || "Google account", 120) }));
const invite = emailAddress => Store.call("POST", perms(), { role: "writer", type: "user", emailAddress });
/* Google answers a removal with an empty page, which Store.call reads as no signal. So the list of people says if it worked. */
async function remove(id) { try { await Store.call("DELETE", perms(id)); } catch (e) { if (e?.code !== "offline") throw e; } if ((await people()).some(p => p.id === id)) throw { code: "offline" }; }
/* Files on this Google account that this app made or opened before: a second phone of the maker finds the kitchen here. */
const mine = async () => ((await Store.call("GET", `${FILES}?orderBy=modifiedTime%20desc&pageSize=20&fields=files(id,name)&q=` + encodeURIComponent("mimeType='application/vnd.google-apps.spreadsheet' and trashed=false and name contains 'kitchen shared'"))).files || []).filter(f => /kitchen shared$/i.test(f.name)).slice(0, 3);
/* Stops on this device and gives the lists back, so that they stay here. With the person's last device, the foods for their own meals leave the shared list. */
async function leave() {
  if (busy) await busy; if (!/noaccess|heads/.test(error)) {
    const c = kept(), last = !now().since["$" + c.me]?.on.some(d => d !== c.dev); add([...(last ? rows("plan", k => k.startsWith(c.me + ":")).map(x => ({ list: "plan", key: x.key, op: "set", g: 0 })) : []), { list: "plan", key: c.me, op: "leave", log: c.dev }]); clearTimeout(timer); timer = 0;
    try { await write(c.id, kept().out); } catch (e) { const d = kept(); d.out = c.out; Store.set("share", d); if (!/noaccess|http/.test(e?.code)) throw e; }   // no access any more: this device still can stop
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
globalThis.Share = { fold, diff, fromRow, toRow, HEAD, rows, change, eaten, tick, sync, join, create, people, invite, remove, leave, mine, pick,
  get on() { return !!kept(); }, get id() { return kept()?.id || ""; }, get me() { return kept()?.me || ""; }, get error() { return error; }, get lost() { return lost; }, soon, get waiting() { return kept()?.out.length || 0; }, get working() { return !!busy || !!timer; }, set hooks(h) { hooks = h; } };
})();
