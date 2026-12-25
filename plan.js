/* The calorie plan: a first guess from body and training, then what the person really burns, worked out from their own food
   and weight. No screen and no storage code. The idea of the check-in (food eaten, less the change in weight at 7,700 kcal
   a kilo, with a limit on each step) comes from openCalory, MIT, see THIRD_PARTY_NOTICES.md. The limits are from the Gym Nut
   books, and the first guess and the goals are those of nutriPlan() in gym-log: the two apps must not give different numbers. */
(() => {
"use strict";
const GOALS = { lose: "Lose fat", recomp: "Lose fat and build muscle", stay: "Stay at my weight", gain: "Build muscle" };
const LEVELS = { new: "Under a year", int: "1 to 3 years", adv: "3 years or more" };
const ACTS = { desk: ["Mostly sitting", 1.25], some: ["On my feet some of the day", 1.4], most: ["On my feet most of the day", 1.55], hard: ["Hard physical work", 1.75] };
const SEXES = { m: 1, f: 0, x: .5 };
const KG = [25, 350], CM = [100, 250], KCAL_KG = 7700, SPAN = 28, FOOD_DAYS = 23, WEIGH_INS = 12, STEP = 200, EVERY = 28, LAG = 14, PRIOR = .06;
const has = Object.hasOwn, inside = (v, [a, b]) => typeof v === "number" && v >= a && v <= b;
const ok = p => !!p && has(GOALS, p.goal) && has(SEXES, p.sex) && has(LEVELS, p.level) && has(ACTS, p.act) && inside(p.cm, CM) && inside(p.days, [0, 7]) && inside(p.mins, [0, 300]) && (p.burn == null || inside(p.burn, [800, 10000]));
const ten = v => Math.round(v / 10) * 10;

/* Resting burn: Mifflin-St Jeor with no training, Ten Haaf 2014 at the 9.1 hours a week that its athletes trained, and in between
   in step with the hours (our own line between two studies). A jump at the third session gave one short session 220 kcal a day.
   Cardio hours do not count for this, so the training app and this one agree. Those athletes had more muscle for their weight. A heavy beginner does not have it yet, so from BMI 25 to 30 the extra goes away in
   the first year of lifting, and half of it in the first three (also our own line).
   Normal lifting burns 2.5 kcal more than rest for each kilo and hour (2024 Compendium, code 02054), and 75% of it counts (Fuel 3.5). */
const haaf = (p, kg, age) => 11.936 * kg + 587.728 * p.cm / 100 - 8.129 * age + 191.027 * SEXES[p.sex] + 29.279, mifflin = (p, kg, age) => 9.99 * kg + 6.25 * p.cm - 4.92 * age + 166 * SEXES[p.sex] - 161;
/* EFFORTS: MET above rest, 75% counts (Conditioning 11). STEPS: thousands a day that the answer about the day holds already, our own guess;
   1,000 steps are 0.35 kcal a kilo, 75% counts (Conditioning 12.6). */
const EFFORTS = { easy: ["Easy, I can talk", 3], mod: ["Medium, short sentences", 5], hard: ["Hard, a few words", 7] }, STEPS = { desk: 4, some: 8, most: 12, hard: 12 };
const MORE = { steps: [0, 60000], cardio: [0, 2000], fat: [3, 65], hold: [1000, 8000] };
const NO_MUSCLE = { new: 1, int: .5, adv: 0 }, muscle = (p, kg) => 1 - NO_MUSCLE[p.level] * Math.max(0, Math.min(1, (kg / (p.cm / 100) ** 2 - 25) / 5));
/* p.lean: kilos without fat, from a scan: then Cunningham. p.log: [minutes a week, MET above rest] of the cardio logged in the training app, for a person who typed no cardio here. */
function guess(p, kg, age) {
  const [min, met] = p.cardio == null && p.log || [p.cardio || 0, EFFORTS[p.effort || "mod"][1]], lift = p.days * p.mins / 60, cardio = min / 60, low = mifflin(p, kg, age);
  const rmr = p.lean ? 500 + 22 * p.lean : low + muscle(p, kg) * Math.min(1, lift / 9.1) * (haaf(p, kg, age) - low);
  return { rmr, burn: rmr * ACTS[p.act][1] + .75 * kg * ((2.5 * lift + met * cardio) / 7 + (p.steps == null ? 0 : .35 * (p.steps / 1000 - STEPS[p.act]))) };
}
// The guesses of version 0.2.1, and of 0.2.0 and before. They were too high.
const guess1 = (p, kg, age) => { const h = p.days * p.mins / 60, m = mifflin(p, kg, age); return (m + Math.min(1, h / 9.1) * (haaf(p, kg, age) - m)) * ACTS[p.act][1] + .75 * 2.5 * kg * h / 7; };
const guess0 = (p, kg, age) => { const rmr = (p.days >= 3 ? haaf : mifflin)(p, kg, age), all = rmr * ACTS[p.act][1] + 3 * kg * p.days * p.mins / 60 / 7; return p.days >= 3 ? Math.max(all, 1.4 * rmr) : all; };
/* The calories for a goal, from what the person burns. first: the burn is only the formula's. It can be 10% too high (Fuel Part 1),
   so a goal with fat loss then starts at least 10% under it: a start that is too high makes the person gain. band: the change in body weight that fits, in % a week.
   hold: the app sets no deficit (Fuel 2.10: a BMI under 18.5, or from 60 with no extra weight). */
function aim(p, kg, age, burn, first) {
  const bmi = kg / (p.cm / 100) ** 2, cut = p.goal === "lose" || p.goal === "recomp", grow = p.goal === "gain" || p.goal === "recomp", { rmr } = guess(p, kg, age);
  // over 20% / 30% body fat (Fuel 2.2). Without a scan, BMI stands in for it.
  const fat = p.lean ? 100 - 100 * p.lean / kg : null, high = from => fat == null ? bmi >= from : fat > 30 - 10 * SEXES[p.sex];
  const kind = p.goal === "recomp" ? p.level === "new" ? high(25) ? "recomp-new" : "recomp-lean" : high(30) ? "recomp-loss" : "stay" : p.goal === "gain" && high(30) ? "stay" : p.goal;
  const hold = !cut ? "" : bmi < 18.5 ? "bmi" : age >= 60 && bmi < 25 ? "age60" : "";
  const adj = hold ? 0 : { lose: -.15, "recomp-new": -.15, "recomp-lean": -.05, "recomp-loss": -.1, stay: 0, gain: { new: .1, int: .075, adv: .05 }[p.level] }[kind];
  // 1500 for everyone: Kyle's rule, 23 Dec. For a small body it can be near the burn or over it, and then `little` says so.
  const floor = Math.max(rmr, 1500, hold ? burn : age >= 60 && cut ? burn - kg * .0075 * 1100 : 0);
  const low = ten(floor), cutBy = first && cut && !hold ? Math.max(.1, -adj) : -adj, want = grow && burn * cutBy > 500 ? burn - 500 : burn * (1 - cutBy), kcal = Math.max(low, ten(want));
  const per = { new: 1.6, int: 1.8, adv: 2 }[p.level], prot = Math.round((fat != null && !high() ? kg : Math.min(kg, 27.5 * (p.cm / 100) ** 2)) * per);
  // split: fat and carbs for the calories that the plan really has. A person's own number can be far from kcal here.
  const split = k => { const f = Math.round(Math.max(kg * (adj < 0 ? .5 : .6), k * (p.fatPct ? p.fatPct / 100 : adj < 0 ? .25 : .3) / 9)); return { fat: f, carb: Math.max(0, Math.round((k - prot * 4 - f * 9) / 4)) }; };
  const band = hold || kind === "stay" ? [-.15, .15] : kind === "recomp-lean" ? [-.3, 0] : kind === "gain" ? [10 / kg, 25 / kg] : [high(30) ? -1 : -.7, -.5];
  return { kcal, floor: low, little: cut && !hold && low > want && kcal > burn * .95, hold, band, prot, ...split(kcal), split };
}

const nos = new Map(), dayNo = d => { let n = nos.get(d); if (n === undefined) nos.set(d, n = Math.round(Date.parse(d + "T00:00Z") / 864e5)); return n; };
/* weights: { day: kg }. The mean of the 7 days up to the newest one. */
function kgNow(weights, today) {
  const t = dayNo(today), w = Object.entries(weights).map(([d, kg]) => [dayNo(d), kg]).filter(([d, kg]) => d <= t && inside(kg, KG)); if (!w.length) return null;
  const last = Math.max(...w.map(x => x[0])), xs = w.filter(x => x[0] > last - 7); return Math.round(xs.reduce((a, x) => a + x[1], 0) / xs.length * 10) / 10;
}
/* What the person burned: mean food of the 28 days before today, less the trend in weight (a straight line, so one odd
   morning moves it little). food: { day: kcal }, only days the person logged in full. A day far under resting burn was not
   logged in full. One morning's weight moves by half a kilo from water, so less than 28 days gives a number that is not of use. */
function measureOnce(weights, food, today, rmr) {
  const t = dayNo(today), eaten = Object.entries(food).filter(([d, k]) => dayNo(d) >= t - SPAN && dayNo(d) < t && k >= rmr / 2).map(x => x[1]);
  let w = Object.entries(weights).map(([d, kg]) => [dayNo(d) - t, kg]).filter(([d, kg]) => d > -SPAN && d <= 0 && inside(kg, KG));
  const mid = w.map(x => x[1]).sort((a, b) => a - b)[w.length >> 1]; w = w.filter(x => Math.abs(x[1] / mid - 1) < .06);   // a typing error
  const weeks = [0, 1, 2, 3].filter(i => w.filter(([d]) => d <= -7 * i && d > -7 * (i + 1)).length < 2).length;
  const out = { food: eaten.length, weighed: w.length, ready: eaten.length >= FOOD_DAYS && w.length >= WEIGH_INS && !weeks };
  if (!out.ready) return out;
  const n = w.length, mx = w.reduce((a, x) => a + x[0], 0) / n, my = w.reduce((a, x) => a + x[1], 0) / n, sxx = w.reduce((a, x) => a + (x[0] - mx) ** 2, 0);
  const slope = w.reduce((a, x) => a + (x[0] - mx) * (x[1] - my), 0) / sxx, res = Math.max(.3, Math.sqrt(w.reduce((a, x) => a + (x[1] - my - slope * (x[0] - mx)) ** 2, 0) / (n - 2)));
  const m = eaten.length, mean = eaten.reduce((a, k) => a + k, 0) / m, sd = Math.sqrt(eaten.reduce((a, k) => a + (k - mean) ** 2, 0) / (m - 1));
  const burn = mean - slope * KCAL_KG, off = 2 * Math.hypot(1.6 * KCAL_KG * res / Math.sqrt(sxx),   // 1.6: water stays for some days, so mornings are not independent
     sd * Math.sqrt((1 - m / SPAN) / m));
  return Object.assign(out, { mean: ten(mean), week: slope * 7, pct: slope * 700 / my, burn: ten(burn), off: Math.max(100, Math.ceil(off / 50) * 50), odd: burn < .7 * rmr || burn > 3.5 * rmr });
}
/* The mean with the 28 days that ended 14 days before, when they are complete too: a monthly water cycle is then at its
   opposite point, so most of it goes away. In simulated people this took a third off the error.
   prior: the burn known until now. A noisy month moves it only a part of the way: in simulated people that halves the changes the wrong way. */
function measure(weights, food, today, rmr, prior) {
  const m = measureTwice(weights, food, today, rmr); if (!m.ready || m.odd || !prior) return m;
  const a = (PRIOR * prior) ** 2, b = (m.off / 2) ** 2;
  return Object.assign(m, { burn: ten((m.burn * a + prior * b) / (a + b)), off: Math.max(100, Math.ceil(2 * Math.sqrt(a * b / (a + b)) / 50) * 50) });
}
function measureTwice(weights, food, today, rmr) {
  const m = measureOnce(weights, food, today, rmr); if (!m.ready) return m;
  const b = measureOnce(weights, food, new Date((dayNo(today) - LAG) * 864e5).toISOString().slice(0, 10), rmr); if (!b.ready || b.odd) return m;
  return Object.assign(m, { burn: ten((m.burn + b.burn) / 2), week: (m.week + b.week) / 2, pct: (m.pct + b.pct) / 2, off: Math.max(100, Math.ceil(Math.hypot(m.off, b.off) / 2 / 50) * 50) });
}
/* A start from what the person eats now, before the 28 days for a measured burn are there: 14 days with 80% logged (Fuel 1.4,
   1.8). Not when the weight moves the wrong way for it: down fast, or up while the formula gives less. guess0: the formula's number.
   People log less than they eat, so a target must be in logged calories (Fuel 1.4). */
const START_DAYS = 14;
function eatingNow(weights, food, today, rmr, guess0) {
  const t = dayNo(today), xs = Object.entries(food).filter(([d, k]) => dayNo(d) >= t - START_DAYS && dayNo(d) < t && k >= rmr / 2).map(x => x[1]); if (xs.length < START_DAYS * .8) return null;
  const w = Object.entries(weights).map(([d, kg]) => [dayNo(d) - t, kg]).filter(([d, kg]) => d > -SPAN && d <= 0 && inside(kg, KG)); if (w.length < 5) return null;
  const n = w.length, mx = w.reduce((a, x) => a + x[0], 0) / n, my = w.reduce((a, x) => a + x[1], 0) / n, sxx = w.reduce((a, x) => a + (x[0] - mx) ** 2, 0);
  const pct = sxx ? w.reduce((a, x) => a + (x[0] - mx) * (x[1] - my), 0) / sxx * 700 / my : null, kcal = ten(xs.reduce((a, k) => a + k, 0) / xs.length);
  return pct === null || pct < -1 || (pct > .5 && kcal > guess0) ? null : { kcal, days: xs.length };
}
/* The number to offer at a check-in. Nothing changes while the weight moves as the goal asks, and one step is at most 200 kcal.
   More only when the weight goes down too fast, less only when it goes up too fast: a person who eats over the plan and does not lose got a higher plan.
   A number under the floor goes up to it at once: the floors, also the one from 60, are there for safety. */
function next(p, now, kg, age, m) {
  const a = aim(p, kg, age, m.burn), up = m.pct < a.band[0] - .1, down = m.pct > a.band[1] + .1;
  const kcal = Math.max(a.floor, ten(Math.min(up ? now + STEP : now, Math.max(down ? now - STEP : now, a.kcal))));
  return { hold: a.hold, floor: a.floor, fits: !up && !down, lowest: down && now < a.floor + 50, kcal: now >= a.floor && Math.abs(kcal - now) < 50 ? now : kcal };
}

/* "82,5", "180 lb", "12 st 7": in kilos. "178", "1.78 m", "5'11": in centimetres. */
function weightIn(text) {
  const s = String(text ?? "").toLowerCase().replace(",", ".").trim(), st = /^(\d+(?:\.\d+)?) ?(?:st|stone)\.?(?: ?(\d+(?:\.\d+)?) ?(?:lbs?|pounds?)?)?$/.exec(s), one = /^(\d+(?:\.\d+)?) ?(kgs?|lbs?|pounds?)?$/.exec(s);
  const kg = st ? (st[1] * 14 + +(st[2] || 0)) * .45359237 : one ? one[1] * (/^[lp]/.test(one[2] || "") ? .45359237 : 1) : null;
  return inside(kg, KG) ? st || /^[lp]/.test(one[2] || "") ? Math.round(kg * 100) / 100 : Math.round(kg * 10) / 10 : null;
}
function heightIn(text) {
  const s = String(text ?? "").toLowerCase().replace(",", ".").trim(), ft = /^(\d) ?(?:'|’|ft|foot|feet) ?(?:(\d+(?:\.\d+)?) ?(?:"|”|''|in|ins|inches)?)?$/.exec(s), one = /^(\d+(?:\.\d+)?) ?(cm|m)?$/.exec(s);
  const cm = ft ? (ft[1] * 12 + +(ft[2] || 0)) * 2.54 : one ? one[1] < 3 && one[2] !== "cm" ? one[1] * 100 : +one[1] : null;
  return inside(cm, CM) ? Math.round(cm) : null;
}
globalThis.Plan = { guess0, guess1, EFFORTS, MORE, GOALS, LEVELS, ACTS, SEXES, KG, SPAN, FOOD_DAYS, WEIGH_INS, EVERY, ok, guess, aim, kgNow, measure, eatingNow, next, weightIn, heightIn };
})();
