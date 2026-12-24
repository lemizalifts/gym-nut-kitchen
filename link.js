/* The two apps share one sheet, and one cell for each value: the training app's "Daily" tab. Both apps read and write that
   cell. The "Kitchen days" tab keeps what the cells held when the Kitchen last looked, so a different value now is one the
   person typed in the training app. That value always wins over an older one here. Google Sheets cannot refuse a write when a
   cell has just changed, so a value typed there in the same second can still be lost. No screen and no storage code. */
(() => {
"use strict";
const FOOD = ["kcal", "p", "c", "f", "fib"];
// The heading of each column in Daily, and the values that make sense. Another heading: that value is not shared.
const COLS = { kg: [/^BW morning/i, 25, 350], kcal: [/^Calories kcal/i, 0, 20000], p: [/^Protein g/i, 0, 2000], c: [/^Carbs g/i, 0, 3000], f: [/^Fat g/i, 0, 2000], fib: [/^Fibre g/i, 0, 500], water: [/^Water L/i, 0, 30] };
const KEYS = Object.keys(COLS), id = d => "d-" + d;
const same = (a, b) => (a ?? null) === null || (b ?? null) === null ? (a ?? null) === (b ?? null) : Math.abs(a - b) < .051;
const typedOf = r => new Set(r && r.typed ? r.typed.split(",") : []);

/* The rows of Daily: where each day is, and its cells. A cell with words in it is left alone (undefined). */
function read(rows, dayOf) {
  const top = rows.findIndex(r => r[0] === "Date" && r.some(h => COLS.kg[0].test(h))); if (top < 0) return null;
  const at = {}; for (const k of KEYS) { const i = rows[top].findIndex(h => COLS[k][0].test(h)); if (i >= 0) at[k] = i; }
  const days = new Map();
  rows.slice(top + 1).forEach((r, i) => { const d = dayOf(r[0] ?? ""); if (!/^\d{4}-\d\d-\d\d$/.test(d) || days.has(d)) return;
    const cell = {}; for (const k in at) { const v = r[at[k]] ?? "", n = typeof v === "number" ? v : v === "" ? null : /^\s*\d+([.,]\d+)?\s*$/.test(v) ? +String(v).replace(",", ".") : NaN; if (n === null || (n >= COLS[k][1] && n <= COLS[k][2])) cell[k] = n; }
    days.set(d, { row: top + 1 + i, cell }); });
  return { at, days, start: [...days.keys()][0] || "" };
}
/* What a day shows. A total typed in the training app counts until the meals here add up to more, with one added after it. */
function dayTotal(have, r) {
  const typed = typedOf(r), food = have && have.food, out = {}, from = new Set();
  for (const k of FOOD) { const mine = food ? food[k] ?? null : null, t = typed.has(k) ? r[k] ?? null : null;
    if (t !== null && !(mine !== null && mine > t + .05 && have.foodAt > (r.since || 0))) { out[k] = t; from.add(k); } else out[k] = mine; }
  return { total: out, from };
}
/* One look at the sheet. have(d) = { food, foodAt, water, kg } from the Kitchen's own lists.
   writes: cells to change. recs: what the cells hold after that. adopt: values to take over into the Kitchen first. */
function plan(sheet, recOf, have, today, now) {
  const writes = [], recs = [], adopt = [];
  // a block can start again on the same date: then all of Daily is empty at once
  const past = [...sheet.days].filter(([d]) => d <= today), emptied = past.every(([, { cell }]) => KEYS.every(k => cell[k] == null)) && past.filter(([d]) => { const o = recOf(d); return o && KEYS.some(k => o[k] != null); }).length > 1;
  for (const [d, { row, cell }] of past) {
    const old = recOf(d), h = have(d), typed = typedOf(old), r = Object.assign({ id: id(d), day: d }, Object.fromEntries(KEYS.map(k => [k, old ? old[k] ?? null : null])), { since: old ? old.since || 0 : 0 });
    const moved = old && (emptied || old.start !== sheet.start);   // a new training block empties Daily: an empty cell is then no change by the person
    let kept = false; const write = (k, v) => { writes.push({ row, col: sheet.at[k], v }); r[k] = v; typed.delete(k); };
    for (const k of KEYS) { const c = cell[k]; if (c === undefined) continue;
      const news = !same(c, r[k]);
      if (FOOD.includes(k)) { if (news && c === null && moved) kept = true; else if (news) { r[k] = c; if (c === null) typed.delete(k); else { typed.add(k); r.since = now; } } continue; }
      const mine = h[k] ?? null;
      if (news && (c !== null || !moved)) { if (!same(c, mine) && (k === "water" || mine !== null)) adopt.push({ day: d, k, v: c }); r[k] = c; if (c === null) typed.delete(k); else typed.add(k); }
      else if (!same(c, mine) && (mine !== null || !typed.has(k))) write(k, mine);
      else if (news) kept = true;
    }
    const t = dayTotal(h, Object.assign({}, r, { typed: [...typed].join() }));
    for (const k of FOOD) if (cell[k] !== undefined && !t.from.has(k)) { if (!same(t.total[k], cell[k])) write(k, t.total[k]); else typed.delete(k); }
    r.typed = KEYS.filter(k => typed.has(k)).join(); r.start = kept ? emptied ? "-" : old.start : sheet.start;
    if (!old ? KEYS.some(k => r[k] !== null) : KEYS.some(k => !same(r[k], old[k])) || r.typed !== (old.typed || "") || (r.start !== old.start && KEYS.some(k => r[k] !== null))) recs.push(r);
  }
  return { writes, recs, adopt };
}
/* ---- the same answers in both apps: the training app's settings, kept in its "App settings" tab ---- */
const GOAL = g => g.includes("fatloss") ? g.includes("muscle") ? "recomp" : "lose" : g.includes("muscle") ? "gain" : "stay";
const EXP = { start: "new", lt1: "new", "1to3": "int", "3plus": "adv" }, SEX = { male: "m", female: "f" }, ACT = ["desk", "some", "most", "hard"], KEY = { goal: "goals", sex: "gender", cm: "height", level: "exp", act: "activity", days: "days", mins: "mins" };
/* s: the training app's settings. Only the answers it really has. */
function fromGym(s, heightIn) {
  const out = {}, n = v => +v > 0 && isFinite(v) ? +v : null; if (!s || typeof s !== "object") return out;
  if (Array.isArray(s.goals)) out.goal = GOAL(s.goals);
  if (typeof s.gender === "string" && s.gender) out.sex = SEX[s.gender] || "x";
  const cm = heightIn(s.height); if (cm) out.cm = cm;
  if (Object.hasOwn(EXP, s.exp)) out.level = EXP[s.exp];
  if (ACT.includes(s.activity)) out.act = s.activity;
  if (n(s.days)) out.days = Math.min(7, n(s.days), n(s.planDays) || +(/\d$/.exec(s.split) || [6])[0]);   // the sessions in the plan, not the days the person has free
  if (n(s.mins)) out.mins = Math.min(300, n(s.mins));
  return out;
}
/* The days when the training app stops a deficit: [first day, last day] of Hold progress (no end until it is off), of a maintenance week it offered, and of the days before a race (its raceMaint()). */
function rests(s, addDays) {
  const day = d => /^\d{4}-\d\d-\d\d$/.test(d), w = s.maintWk, r = s.ttIron && s.ttIron.race, out = [];
  if (day(s.hold)) out.push([s.hold, "9999-12-31"]);
  if (w && day(w.from) && day(w.to)) out.push([w.from, w.to]);
  if (r && day(r.d) && Array.isArray(s.styles) && s.styles.includes("iron")) out.push([addDays(r.d, 1 - ({ half: 28, mar: 28, hyrox: 14 }[r.dist] || 7)), r.d]);
  return out;
}
/* The "Program" tab: the session of each weekday (Monday = 0), such as { 0: "Lower A" }. null when the plan does not name a different weekday for each session. */
function sessions(rows) {
  const code = {}, out = {};
  for (const [c, wd, name] of rows) { if (!/^D[1-6]$/.test(String(c ?? "").trim()) || code[c]) continue; code[c] = 1;
    const i = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"].indexOf(String(wd ?? "").trim().slice(0, 3).toLowerCase()); if (i < 0 || out[i] != null) return null; out[i] = String(name ?? "").split(" - ")[0].trim(); }
  return Object.keys(out).length ? out : null;
}
/* The "Cardio" tab of the last 28 days: [minutes a week, mean MET above rest]. The MET table is that of the training app. */
const MET = { Run: [6, 7, 9], "Stair climber": [4, 6, 8], "Cross-trainer": [3, 5, 8] };
function cardio(rows, dayOf, from, today) {
  let min = 0, sum = 0;
  for (const [d, type, m, effort] of rows) { const day = dayOf(d ?? ""), n = +String(m ?? "").replace(",", "."); if (!(day >= from && day <= today && n > 0 && n <= 1440)) continue;
    min += n; sum += n * (Object.hasOwn(MET, type) ? MET[type] : [3, 5, 7])[Math.max(0, ["easy", "mod", "hard"].indexOf(effort))]; }
  return min ? [Math.round(min / 4), Math.round(sum / min * 10) / 10] : null;
}
/* One answer of the Kitchen, as the training app writes it. Its other goals stay. */
function toGym(k, v, now) {
  if (k === "goal") return (Array.isArray(now) ? now : []).filter(g => g !== "fatloss" && g !== "muscle").concat({ lose: ["fatloss"], recomp: ["fatloss", "muscle"], gain: ["muscle"], stay: [] }[v]);
  return k === "sex" ? { m: "male", f: "female", x: "na" }[v] : k === "level" ? { new: "lt1", int: "1to3", adv: "3plus" }[v] : k === "cm" ? String(v) : v;
}
/* seen: the training app's answers when the Kitchen last looked. An answer that is new there wins; else the Kitchen's goes there.
   At the first look the newest change wins. The number of sessions and minutes is only read: there it builds the training plan. */
function answers(p, gym, seen, newer = () => true) {
  const adopt = {}, send = [];
  for (const k of Object.keys(KEY)) { const g = gym[k], mine = p[k]; if (g === mine) continue;
    if (g !== undefined && (seen ? g !== seen[k] : newer(k))) adopt[k] = g; else if (k !== "days" && k !== "mins") send.push(k); }
  return { adopt, send };
}
/* The "Log" tab: for each day with a session, 1 when every planned set has at least the lowest planned reps, else 0. Daily says on which date a session was done. */
function goodDays(daily, log, dayOf) {
  const head = log.findIndex(r => r[0] === "Week" && r[2] === "Exercise"), top = daily.findIndex(r => r[0] === "Date" && /^Session done/i.test(r[6])), all = {}, out = {}; if (head < 0 || top < 0) return out;
  for (const r of log.slice(head + 1)) { const n = Math.min(5, Math.floor(+r[3])), low = +(/\d+/.exec(r[4] ?? "") || [1])[0]; if (!r[2] || !(n > 0)) continue;
    const s = all[r[0] + "|" + r[1]] ||= { some: false, good: true }; for (let k = 0; k < 5; k++) { const did = /\d+/.exec(r[8 + 2 * k] ?? ""); if (did) s.some = true; if (k < n && !(did && +did[0] >= low)) s.good = false; } }
  for (const r of daily.slice(top + 1)) { const d = dayOf(r[0] ?? ""), s = r[6] && all[r[2] + "|" + r[6]]; if (s && s.some && /^\d{4}-\d\d-\d\d$/.test(d)) out[d] = s.good ? 1 : 0; }
  return out;
}
globalThis.Link = { goodDays, sessions, KEY, rests, cardio, fromGym, toGym, answers, FOOD, KEYS, id, read, dayTotal, plan, typedOf };
})();
