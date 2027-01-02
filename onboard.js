/* The first questions of a new person. Kyle picked each part (codes OB1 to OB65). The screens stand in a shadow root, so the rules of app.css and onboard.css never meet.
   S holds the answers. V[k](S) gives a screen as [body, foot] and reads only S and net. Nothing goes to the app before the end: app.done(S) saves it, see app.js. */
(() => {
"use strict";
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])), fmt = n => Math.round(n).toLocaleString("en-GB");
const I = d => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`, TICK = I('<path d="m5 12.500 4.500 4.500L19 7.500"/>'), TK = `<i class="tk">${TICK}</i>`, INFO = I('<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8v.01"/>');
const src = p => (/^[hj]-/.test(p) ? "onboard/" : "pics/") + p + ".webp", pic = p => `<img src="${src(p)}" alt="" draggable="false">`, photo = p => `<i class="pic">${pic(p)}</i>`, why = t => `<p class="why">${INFO}<span>${t}</span></p>`, h = (t, l) => `<h2 tabindex="-1">${t}</h2>${l ? `<p class="lead">${l}</p>` : ""}`;

/* name, photo, and the words of LEAVE that this way of eating leaves out */
const DIETS = { all: ["Everything", "h-chicken", ""], pesc: ["Fish, no meat", "h-salmon", "meat"], veg: ["Vegetarian", "h-egg", "meat fish shell"], vegan: ["Vegan", "h-tofu", "meat fish shell egg milk"] };
const LEAVE = [["milk", "Milk", "latte"], ["egg", "Eggs", "egg-raw"], ["fish", "Fish", "salmon"], ["shell", "Shellfish", "prawns"], ["wheat", "Wheat", "bread-roll"], ["nut", "Tree nuts", "cashews"], ["peanut", "Peanuts", "peanuts"], ["soya", "Soya", "tofu"], ["pork", "Pork", ""], ["beef", "Beef", ""], ["alcohol", "Alcohol", "beer"], ["mushroom", "Mushrooms", "mushroom"], ["olive", "Olives", "olives"], ["tomato", "Tomatoes", "tomato"], ["coconut", "Coconut", "coconut"], ["chilli", "Chilli", "chilli"], ["onion", "Onion", "onion"], ["aubergine", "Aubergine", "aubergine"]];
const JOBS = { protein: ["Eat enough protein", "j-protein"], goal: ["Eat for my goal", "j-goal"], batch: ["Cook once, eat for days", "j-batch"], plan: ["Plan the week", "j-week"], money: ["Spend less on food", "j-money"], fibre: ["Eat more plants", "j-plants"], vit: ["Get my vitamins", "j-vit"], diary: ["Keep a food diary", "j-diary"] };
const NOT_TEEN = ["goal", "vit"];
const GOALS = [["lose", "Lose fat", "Eat less than you burn", '<path d="M4 6l7 7 3-3 6 8M20 12v6h-6"/>'], ["gain", "Build muscle", "Eat a little more", '<path d="M4 18l7-7 3 3 6-8M20 12V6h-6"/>'], ["stay", "Stay at my weight", "Eat what you burn", '<path d="M4 9h16M4 15h16"/>'], ["recomp", "Lose fat and build muscle", "Eat a little less, and lift", '<path d="M7 5v14M3 15l4 4 4-4M17 19V5M13 9l4-4 4 4"/>']];
const DAY = [["desk", "Mostly sitting", "Desk, driving, studying"], ["some", "On my feet some of the day", "Teaching, part-time shop work"], ["most", "On my feet most of the day", "Nursing, waiting tables, retail"], ["hard", "Hard physical work", "Building, farming, removals"]];
const WHERE = { shop: ["Packets from the shop", "The scanner stands first when you add food", "biscuits"], cook: ["I cook most days", "Recipes with steps and timers", "bolognese"], batch: ["I cook once for days", "A fridge list with portions left", "chicken-curry"], prep: ["Meal boxes to my door", "Save each box once, then add it with one tap", "noodles"], out: ["Takeaway and eating out", "Name it later, when you have time", "pizza"] };
/* the five parts of the box: id, name, photo, screens */
const CH = [["you", "You", "h-straw", ["gym", "age", "link", "back", "kitchen"]], ["body", "Body", "h-carrot", ["target", "body"]], ["day", "Week", "h-rice", ["week"]], ["food", "Food", "h-pepper", ["food", "where"]], ["ready", "Ready", "h-orange", ["plan", "phone"]]];
const ALL = ["hello", "home", "gym", "age", "link", "back", "kitchen", "target", "body", "week", "food", "where", "plan", "phone", "done"], MON = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

let app = null, root = null, ph = null, hd, bd, ft, S = null, cur = "hello", ret = false, edit = false, moving = 0, last = null, keepT = 0;
/* the Google sheet: say = the last thing that went wrong, list = sheets to choose from */
let net = { busy: false, say: "", list: null };
const $ = (s, r = root) => r.querySelector(s);
const blank = () => ({ name: "", y: 0, m: 5, d: 15, jobs: [], leave: [], where: [], hu: "cm", wu: "kg", cm: 170, kg: 72, mins: 60, brands: "later", touch: {}, have: [] });

/* ---- what follows from the answers ---- */
const dobOf = S => `${S.y}-${String(S.m).padStart(2, "0")}-${String(Math.min(S.d, new Date(S.y, S.m, 0).getDate())).padStart(2, "0")}`, ageOf = S => Food.ageOn(dobOf(S), Food.iso(new Date())) ?? 0;
const teen = S => !!S.touch.dob && ageOf(S) < 18, target = S => !teen(S) && S.numbers === "target", numbers = S => !teen(S) && ["target", "plain"].includes(S.numbers);
const knows = (S, ...ks) => ks.every(k => S.have.includes(k));   // answers that came from the Training app
function route(S) {
  if (edit) return ["food"]; if (S.back) return ["hello", "age", "back"];
  const gym = S.gym === "yes", cut = new Set(gym ? ["back"] : ["age", "link", "back"]); if (!app.safari) cut.add("home");
  if (gym && (!target(S) || knows(S, "sex", "cm", "kg"))) cut.add("body"); if (gym && knows(S, "act", "lift", "level")) cut.add("week");
  if (!target(S) && S.numbers || teen(S)) ["week", "plan"].forEach(k => cut.add(k)); if (teen(S)) cut.add("target");
  return ALL.filter(k => !cut.has(k));
}
const chapters = S => { const r = route(S); return CH.map(c => ({ c, keys: c[3].filter(k => r.includes(k)) })).filter(x => x.keys.length); };
const banned = S => new Set([...(DIETS[S.diet]?.[2] || "").split(" "), ...S.leave].filter(Boolean));
/* the last box shows only food that this person eats: the first protein that is not left out */
const boxPic = (S, c) => { if (c[0] !== "body") return c[2]; const b = banned(S); return S.diet && [["h-chicken", "meat"], ["h-salmon", "fish"], ["h-egg", "egg"], ["h-tofu", "soya"]].find(x => !b.has(x[1]))?.[0] || "h-pulses"; };
/* this phone already has the kitchen of this person */
const copied = S => !!Store.get("sheet") && !S.unread, home = () => !!Store.get("sheet") || app.kitchen();
const goodAge = S => { const a = ageOf(S); return !!S.touch.dob && a >= 13 && a <= 100 && (a >= 18 || !!S.guard); };
const valid = (k, S) => ({ gym: !!S.gym, age: goodAge(S), link: !!S.linked, back: home(), kitchen: S.jobs.length > 0, target: !!S.numbers && (S.numbers !== "target" || !!S.goal), body: goodAge(S) && (!target(S) || (!!S.sex && !!S.touch.height && !!S.touch.weight)), week: !!S.act && (S.lift === 0 || (S.lift > 0 && !!S.level)), food: !!S.diet, where: S.where.length > 0 }[k] ?? true);
/* the plan as the app saves it, and its number. S.kcal: the person's own; S.log, S.fatPct, S.gymKcal: from the Training app */
const bodyKg = S => Math.round(S.kg * 10) / 10, planOf = S => ({ goal: S.goal || "stay", sex: S.sex || "x", cm: Math.round(S.cm), level: S.level || "new", days: S.lift || 0, mins: S.lift ? S.mins : 0, act: S.act || "desk", ...(S.log ? { log: S.log } : {}), ...(S.fatPct ? { fatPct: S.fatPct } : {}) });
function sums(S) {
  const p = planOf(S), kg = bodyKg(S), g = Plan.guess(p, kg, ageOf(S)), a = Plan.aim(p, kg, ageOf(S), g.burn, true), ten = v => Math.round(v / 10) * 10, first = !a.hold && S.gymKcal >= a.floor && Math.abs(S.gymKcal / a.kcal - 1) < .15 ? Math.round(S.gymKcal) : a.kcal;
  const kcal = S.kcal && S.kcal >= a.floor ? S.kcal : first, rest = ten(g.rmr), day = ten(g.rmr * (Plan.ACTS[p.act][1] - 1)), lift = ten(g.burn) - rest - day; return { a, first, kcal, rest, day, lift, goal: kcal - rest - day - lift, prot: a.prot, ...a.split(kcal) };
}

/* ---- height and weight: a scale to pull. A unit is: from, to, step, pixels for a step, steps between two big marks, text of a mark, text of the value, to kilos or centimetres ---- */
const UN = {
  cm: [100, 230, 1, 11, 10, v => v, v => `${v} <small>cm</small>`, 1], ftin: [40, 90, 1, 20, 12, v => v / 12 + " ft", v => `${Math.floor(v / 12)}<small> ft </small>${v % 12}<small> in</small>`, 2.54],
  kg: [30, 250, .5, 9, 10, v => v, v => `${v.toFixed(1)} <small>kg</small>`, 1], lb: [66, 550, 1, 9, 10, v => v, v => `${v} <small>lb</small>`, .45359237], st: [66, 550, 1, 9, 14, v => v / 14 + " st", v => `${Math.floor(v / 14)}<small> st </small>${v % 14}<small> lb</small>`, .45359237]
}, UNAME = { kg: "kg", lb: "lb", st: "st, lb", cm: "cm", ftin: "ft, in" };
const uOf = (S, w) => w ? S.wu : S.hu, inU = (S, w) => { const u = UN[uOf(S, w)], v = (w ? S.kg : S.cm) / u[7]; return Math.min(u[1], Math.max(u[0], Math.round(v / u[2]) * u[2])); }, plain = s => s.replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim(), said = (S, w) => plain(UN[uOf(S, w)][6](inU(S, w)));
/* w: 1 = weight, 0 = height */
function scale(S, w) {
  const id = uOf(S, w), [a, b, st, px, ev, mk, tx] = UN[id], v = inU(S, w), first = Math.ceil(a / (ev * st)) * ev * st, off = (first - a) / st * px, marks = [], n = w ? "Weight" : "Height", us = w ? ["kg", "lb", "st"] : ["cm", "ftin"], next = us[(us.indexOf(id) + 1) % us.length];
  for (let x = first; x <= b; x += ev * st) marks.push(`<span style="left:${(x - a) / st * px}px">${mk(x)}</span>`);
  return `<div class="ms" data-w="${w}"><div class="mr"><b>${n}</b><button type="button" data-nudge="-1" aria-label="${n}: less">−</button><output>${tx(v)}</output><button type="button" data-nudge="1" aria-label="${n}: more">+</button><button type="button" class="un" data-unit="${next}" aria-label="${n} in ${UNAME[next]}">${UNAME[next]}</button></div>
    <div class="rul"><div class="pull" data-pull="${id}" data-at="${(v - a) / st * px}" tabindex="0" role="slider" aria-label="${n}" aria-valuemin="${a}" aria-valuemax="${b}" aria-valuenow="${v}" aria-valuetext="${plain(tx(v))}"><div style="width:${(b - a) / st * px}px;--px:${px}px;--ev:${ev};background-position:0 0,${off}px 0">${marks.join("")}</div></div></div></div>`;
}
const wheel = (k, xs, v, n) => `<div data-wheel="${k}" tabindex="0" role="listbox" aria-label="${n}" aria-activedescendant="w${k}${v}" data-i="${Math.max(0, xs.findIndex(x => x[0] === v))}">${xs.map(x => `<span role="option" id="w${k}${x[0]}" aria-selected="${x[0] === v}" data-x="${x[0]}">${x[1]}</span>`).join("")}</div>`, run = (f, t) => Array.from({ length: t - f + 1 }, (_, i) => [f + i, f + i]);
/* "Year" stands between 1995 and 1996 until a year is chosen: a tap or a turn of the other wheels is not a birth date */
const born = S => { const Y = new Date().getFullYear(), ys = run(Y - 95, Y - 8); if (!S.y) ys.splice(ys.findIndex(y => y[0] === 1996), 0, [0, "Year"]); return `<p class="cap2">Birth date</p><div class="whl w3">${wheel("d", run(1, 31), S.d, "Day")}${wheel("m", MON.map((x, i) => [i + 1, x]), S.m, "Month")}${wheel("y", ys, S.y, "Year")}</div><div data-ages>${ages(S)}</div>`; };
const ages = S => { const a = ageOf(S); return !S.touch.dob || a >= 18 ? "" : a < 13 ? `<p class="err" role="alert">The Kitchen is for people aged 13 and over.</p>` : `<label class="tick"><input type="checkbox" data-guard ${S.guard ? "checked" : ""}><span>A parent or guardian says I can use this app</span></label>${why("Under 18, the Kitchen shows food without calorie numbers or a target.")}`; };

/* ---- the screens ---- */
const segs = (g, S, xs, n) => `<div class="seg" role="group" aria-label="${n}">${xs.map(([v, t]) => { const on = String(S[g]) === String(v); return `<button type="button" data-g="${g}" data-v="${v}" class="${on ? "on" : ""}" aria-pressed="${on}">${t}</button>`; }).join("")}</div>`;
const opt = (g, v, S, title, sub, o = {}) => { const on = Array.isArray(S[g]) ? S[g].includes(v) : S[g] === v; return `<button type="button" class="opt ${o.cls || ""} ${on ? "on" : ""}" data-g="${g}" data-v="${v}" aria-pressed="${on}">${o.pre || ""}<span><b>${title}</b>${sub ? `<small>${sub}</small>` : ""}</span>${TK}</button>`; };
const row = (n, t, s, x = "") => `<div class="rw">${n ? `<i class="n">${n}</i>` : ""}<span><b>${t}</b>${s ? `<small>${s}</small>` : ""}</span>${x}</div>`, mark = f => `<i class="pic"><img src="icons/${f}.svg" alt=""></i>`;
const goalName = S => GOALS.find(g => g[0] === S.goal)?.[1] || "", google = t => `<button type="button" class="g-btn" data-sign="1">${t}</button>`;
/* what stands in the place of the Google button while the sheet is found */
const netBox = S => net.busy ? `<div class="cd" role="status"><b>Looking for your sheet…</b></div>` : `${net.say ? `<p class="err" role="alert">${esc(net.say)}</p>` : ""}${net.list ? `<div class="opts">${net.list.map(f => `<button type="button" class="opt" data-sheet="${esc(f.id)}"><span><b>${esc(f.name)}</b><small>Use this sheet</small></span></button>`).join("")}${cur === "phone" ? `<button type="button" class="opt" data-new="1"><span><b>Make a new sheet</b><small>Only for the Kitchen</small></span></button>` : ""}</div>` : google(!Store.token() ? "Sign in with Google" : net.say ? "Try again" : "Use your Google account")}`;
const V = {
  hello: () => [`<div class="hero"><div class="big" aria-hidden="true">${["h-straw", "h-pulses", "h-carrot", "h-pepper", "h-orange"].map(p => `<div>${pic(p)}</div>`).join("")}</div></div><div class="hi"><img class="logo" src="icons/lockup.svg" alt=""><h2 tabindex="-1">Gym Nut<br>Kitchen</h2></div><p class="lead tag">${KITCHEN.tagline}.</p><p class="lead">A few questions, then your plan and your kitchen are ready.</p><p class="lead fine">For people aged 13 and over. <a href="privacy.html">Privacy policy</a></p>`,
    `<button type="button" class="go main has" data-go="1"><span class="ec">Let’s go</span><span class="nx"></span></button><button type="button" class="sk" data-used="1">I’ve used it</button>`],
  home: () => [`${h("Put it on your Home Screen first", "It then opens full screen, and your answers stay in one place.")}<div class="cd">${row(1, "Tap Share", "At the bottom of Safari, or behind the ••• button", I('<path d="M12 15V3M8 7l4-4 4 4M6 11H5v10h14V11h-1"/>'))}${row(2, "Tap Add to Home Screen", "Scroll down in the list to find it", I('<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M12 8v8M8 12h8"/>'))}${row(3, "Open Nut Kitchen from there", "Then tap Let’s go", `<i class="pc"><img src="icons/mark.svg" alt=""></i>`)}</div>${why("An iPhone keeps a Home Screen app apart from Safari. Answers that you give here in Safari would not move with you.")}`, `<button type="button" class="go main alt" data-go="1"><span class="nx">Stay in Safari</span></button>`],
  gym: S => [`${h("Do you use Gym Nut Training?", "Both apps can share your goal, body and training, so you type them once.")}<div class="opts grow" style="--n:2">${opt("gym", "yes", S, "Yes, bring my answers", "Skips your body and your week", { cls: "logo2", pre: mark("training") })}${opt("gym", "no", S, "No, only the Kitchen", "You can link them later on Me", { cls: "logo2", pre: mark("mark") })}</div>`],
  link: S => { if (!S.linked) return [`${h("Bring your answers over", "Sign in with the Google account that you use in the Training app.")}${netBox(S)}<div class="cd">${row(1, "It finds your training sheet", "Only sheets made by the two Gym Nut apps")}${row(2, "It reads your answers", "Goal, body, training days")}${row(3, "Food, weight and water go both ways", "It writes them in the Daily and App settings tabs of that sheet")}</div>`, net.say && !net.busy ? `<button type="button" class="go main alt" data-nogym="1"><span class="nx">Go on without it</span></button>` : ""];
    const all = [["Name", S.name], ["Goal", goalName(S)], ["Height", knows(S, "cm") && said(S, 0)], ["Weight", knows(S, "kg") && (S.wu === "kg" ? `${bodyKg(S).toFixed(1)} kg` : said(S, 1))], ["Lifting", knows(S, "lift") && `${S.lift} days, ${S.mins} min`], ["Your day", knows(S, "act") && DAY.find(d => d[0] === S.act)[1]]].filter(x => x[1] && !(teen(S) && ["Goal", "Weight", "Height"].includes(x[0])));
    return [`${h("We know you already", all.length ? "This came from your Training app." : "Your Training app is linked.")}${all.length ? `<div class="cd kv">${all.map(([a, b]) => `<div><small>${a}</small><b>${esc(b)}</b></div>`).join("")}</div>` : ""}`]; },
  age: S => [`${h("When were you born?", "It stays on this device.")}${born(S)}`],
  back: S => home() ? [`${h("Welcome back", "Your kitchen comes from your sheet. Nothing in it changes.")}`] : [`${h("Welcome back", "Sign in with the Google account that you used before.")}${netBox(S)}`, net.say && !net.busy ? `<button type="button" class="go main alt" data-fresh="1"><span class="nx">Start as a new person</span></button>` : ""],
  kitchen: S => [`${h("Whose kitchen is this?")}<label class="tape tin"><span class="mir" data-mir>${esc(S.name) || "First name"}</span><input data-name type="text" maxlength="16" autocomplete="given-name" autocapitalize="words" enterkeyhint="done" placeholder="First name" aria-label="First name, you can leave it empty" value="${esc(S.name)}"><span>’s kitchen</span></label><p class="cap2">What should it help with? Pick up to 3.</p><div class="opts four jb">${Object.entries(JOBS).filter(([k]) => !(teen(S) && NOT_TEEN.includes(k))).map(([k, [t, p]]) => opt("jobs", k, S, t, "", { cls: "tile", pre: photo(p) })).join("")}</div>`],
  target: S => [`${h("What do you want to see?")}<div class="opts">${opt("numbers", "target", S, "A daily target", "A number made for you", { pre: `<i class="pv"><b>1,240</b> of 2,260<i class="bar"><i style="width:55%"></i></i></i>` })}${opt("numbers", "plain", S, "Numbers, no target", "What you ate, nothing to reach", { pre: `<i class="pv"><b>1,240</b> kcal<br><b>96 g</b> protein</i>` })}${opt("numbers", "none", S, "Food only", "No calories anywhere", { pre: `<i class="pv"><i class="mm"><i>${pic("h-pepper")}</i><i>${pic("noodles")}</i><i>${pic("h-straw")}</i></i></i>` })}</div>${S.numbers === "target" ? `<p class="cap2">What are you eating for?</p><div class="opts two" style="margin-top:0">${GOALS.map(([k, t, s, d]) => opt("goal", k, S, t, s, { cls: "ic", pre: I(d) })).join("")}</div>` : why("Pregnant or breastfeeding? Choose one with no target. You can change this on Me. Under 18, the app shows no numbers.")}`],
  body: S => target(S) ? [`${h("About you")}${born(S)}<p class="cap2">Body for the energy formula</p>${segs("sex", S, [["m", "Male"], ["f", "Female"], ["x", "In between"]], "Body for the energy formula")}${scale(S, 0)}${scale(S, 1)}`] : [`${h("When were you born?")}${born(S)}`],
  week: S => [`${h("Your normal week")}<p class="cap2">Your day, without the gym</p><div class="opts two" style="margin-top:0">${DAY.map(([k, t, s], i) => opt("act", k, S, t, s, { cls: "dy", pre: `<i class="eng" aria-hidden="true">${[0, 1, 2, 3].map(n => `<i class="${n <= i ? "f" : ""}" style="height:${8 + n * 5}px"></i>`).join("")}</i>` })).join("")}</div><p class="cap2">Days you lift</p>${segs("lift", S, run(0, 7), "Days you lift")}${S.lift === 0 ? "" : `<p class="cap2">Time for each session</p>${segs("mins", S, [[30, "30 min"], [45, "45"], [60, "60"], [90, "90+"]], "Time for each session")}<p class="cap2">Time you have lifted</p>${segs("level", S, [["new", "Under 1 year"], ["int", "1 to 3 years"], ["adv", "3 years +"]], "Time you have lifted")}`}`],
  food: S => { const d = (DIETS[S.diet]?.[2] || "").split(" "), all = LEAVE.filter(x => !d.includes(x[0]) && !(d.includes("meat") && ["pork", "beef"].includes(x[0])) && !(teen(S) && x[0] === "alcohol")), list = S.more ? all : all.slice(0, 11);
    return [`${h("How do you eat?")}<div class="opts four">${Object.entries(DIETS).map(([k, [t, p]]) => opt("diet", k, S, t, "", { cls: "tile", pre: photo(p) })).join("")}</div><p class="cap2">Anything you leave out?</p><div class="g4">${list.map(([k, t, p]) => { const on = S.leave.includes(k); return `<button type="button" class="fd ${p ? "" : "nop"} ${on ? "out" : ""}" data-g="leave" data-v="${k}" aria-pressed="${on}">${p ? pic(p) : ""}${on ? `<i class="tk">${I('<path d="M6 6l12 12M18 6 6 18"/>')}</i>` : ""}<b>${t}</b></button>`; }).join("")}${S.more || all.length === list.length ? "" : `<button type="button" class="fd mo" data-more="1"><b>${all.length - list.length} more</b></button>`}</div>${why("This is for ideas only. It is not an allergy check: always read the label.")}`]; },
  where: S => [`${h("Where does your food come from?", "Pick all that fit.")}<div class="opts">${Object.entries(WHERE).map(([k, [t, s, p]]) => opt("where", k, S, t, s, { pre: photo(p) })).join("")}</div>`],
  plan: S => { const x = sums(S), sg = v => (v < 0 ? "−" : "+") + fmt(Math.abs(v)); if (x.a.hold === "bmi") return [`${h("Your kitchen is ready")}<div class="cd"><p>From your height and weight, the app sets no calorie plan for losing fat. You can still log your meals.</p></div><p class="why">${INFO}<span>If food or body weight worries you, <a href="https://www.beateatingdisorders.org.uk" target="_blank" rel="noopener noreferrer">Beat</a> can help.</span></p>`];
    return [`${h(S.name.trim() ? `Your plan, ${esc(S.name.trim())}` : "Your plan")}<div class="cd"><div class="kc"><button type="button" data-kc="-50" aria-label="50 less" ${x.kcal - 50 < x.a.floor ? "disabled" : ""}>−</button><output>${fmt(x.kcal)}<small>kcal a day</small></output><button type="button" data-kc="50" aria-label="50 more" ${x.kcal + 50 > 8000 ? "disabled" : ""}>+</button></div><div class="t3">${[["prot", "protein", 2], ["carb", "carbs", 3], ["fat", "fat", 0]].map(([k, t, c]) => `<div style="background:var(--c${c})"><b>${x[k]} g</b><span>${t}</span></div>`).join("")}</div></div>
      <div class="cd">${[["Your body at rest", fmt(x.rest)], ["Your day", sg(x.day)], [S.log ? "Your training" : "Your lifting", sg(x.lift)], [x.kcal !== x.a.kcal ? "Goal and your change" : goalName(S), x.goal ? sg(x.goal) : "0"]].map(([t, v]) => `<div class="rw"><span>${t}</span><strong>${v}</strong></div>`).join("")}</div>
      ${why(x.a.hold ? "From 60, eating less than you burn can cost muscle and bone. This plan keeps you at your present weight." : x.a.little ? `The app never goes under ${fmt(x.a.floor)} kcal for you. That is close to what you burn, so expect slow or no fat loss from food alone.` : "This is a first guess and can be 10% off. After 28 days, your own meals and weigh-ins replace it.")}`]; },
  phone: S => [`${h("Set up this phone")}${S.gym === "yes" ? "" : `<div class="cd">${row("", "Keep a copy that is yours", "It goes in your own Google Drive. The app opens only Gym Nut files, and there is no Gym Nut server.")}${copied(S) ? `<div class="rw ok">${TICK}<b>Signed in. Your copy is ${Store.gym ? "in the sheet of your Training app" : "on"}.</b></div>` : netBox(S)}</div>`}<div class="cd">${row("", "Food packets, for search and scanning", "1.5 million packets, about 50 MB. They then work with no signal.")}${segs("brands", S, [["now", "Get them now"], ["later", "Later, on Me"]], "Food packets")}</div><div class="cd">${row("", "Your country", "Its packets come first", `<strong>${esc(S.land || "")}</strong>`)}</div><div class="cd">${row("", "Light or dark", "")}${segs("theme", { theme: app.dark() ? "dark" : "light" }, [["light", "Light"], ["dark", "Dark"]], "Light or dark")}</div>`],
  done: S => { const t = target(S), x = t && sums(S), day = t && x.a.hold !== "bmi";
    const L = { you: [S.name.trim() || "You", S.jobs.length ? JOBS[S.jobs[0]][0] : ""], body: day ? [`${fmt(x.kcal)} kcal`, goalName(S)] : [numbers(S) ? "Numbers on" : "Food only", "No target"], day: t ? [S.lift ? `${S.lift} days` : "No lifting", S.lift ? "of lifting" : ""] : [{ shop: "Packets", cook: "Recipes", batch: "Fridge list", prep: "Meal boxes", out: "Name it later" }[S.where[0]] || "", "comes first"], food: [DIETS[S.diet]?.[0] || "", S.leave.length ? `${S.leave.length} left out` : ""], ready: copied(S) ? ["Saved", "in your Drive"] : ["On this phone", "no copy yet"] }, r = route(S), to = { you: "kitchen", body: r.includes("target") ? "target" : r.includes("body") ? "body" : "link", day: r.includes("week") ? "week" : "where", food: "food", ready: "phone" };
    return [`${h("Your box is packed", "Tap a part to change it.")}<div class="lid"><span class="tape">${S.name.trim() ? `${esc(S.name.trim())}’s kitchen` : "My kitchen"}</span></div><div class="big end">${CH.map(c => `<button type="button" data-jump="${to[c[0]]}">${pic(boxPic(S, c))}<span class="lb"><b>${esc(L[c[0]][0])}</b>${esc(L[c[0]][1])}</span></button>`).join("")}</div>`, `<button type="button" class="go main has" data-end="1"><span class="ec">Open Today</span><span class="nx"></span></button>`]; }
};
/* what the button repeats back */
const count = (a, one, many) => a.length ? `${a.length} ${a.length === 1 ? one : many}` : "";
const ECHO = { gym: S => S.gym === "yes" ? "Both apps" : "Only the Kitchen", age: S => ageOf(S) + " years old", link: () => "Next", back: () => "Open Today", kitchen: S => S.name.trim() || count(S.jobs, "pick", "picks"), target: S => ({ target: goalName(S), plain: "Numbers only", none: "Food only" })[S.numbers], body: S => target(S) ? `${ageOf(S)}, ${said(S, 0)}, ${said(S, 1)}` : ageOf(S) + " years old", week: S => S.lift ? `${S.lift} × ${S.mins} min` : "No lifting", food: S => edit ? "Save" : DIETS[S.diet][0] + (S.leave.length ? `, ${S.leave.length} out` : ""), where: S => count(S.where, "place", "places"), plan: S => { const x = sums(S); return x.a.hold === "bmi" ? "Next" : fmt(x.kcal) + " kcal"; }, phone: () => "Finish" };
/* the first thing that is still open, so that a joined page never leaves you guessing */
const agePart = S => S.touch.dob && ageOf(S) < 13 ? "13 and over only" : S.touch.dob ? "Tick the box" : "Turn to your birthday";
const NEED = { age: agePart, link: () => "Sign in first", back: () => "Sign in first", kitchen: () => "Pick at least 1", target: S => S.numbers ? "Pick your goal" : "Pick one", body: S => !goodAge(S) ? agePart(S) : !S.sex ? "Pick the body" : !S.touch.height ? "Set your height" : "Set your weight", week: S => !S.act ? "Pick your day" : S.lift == null ? "Pick your days" : "Pick your time lifted", food: () => "Pick how you eat", where: () => "Pick at least 1" };
function screen(k, S) {
  const [body, foot] = V[k](S), ok = !!valid(k, S), e = ok && ECHO[k] ? ECHO[k](S) : "", cs = chapters(S), at = cs.findIndex(x => x.keys.includes(k)), fill = x => { const i = cs.indexOf(x); return i < at ? 1 : i > at ? 0 : x.keys.indexOf(k) / x.keys.length; };
  const main = k === "gym" && !ok ? "" : `<button type="button" class="go main ${e ? "has" : ""}" data-go="1" ${ok ? "" : "disabled"}><span class="ec">${esc(e)}</span><span class="nx">${ok ? "" : NEED[k](S)}</span></button>`;
  return { hd: k === "hello" ? "" : `<button type="button" class="bk" data-back="1" aria-label="Back">${I('<path d="m15 5-7 7 7 7"/>')}</button>${at < 0 ? "" : `<div class="cap">${cs[at].c[1]}<small>${cs[at].keys.indexOf(k) + 1} of ${cs[at].keys.length}</small></div><div class="seg5" role="img" aria-label="Part ${at + 1} of ${cs.length}">${cs.map((x, i) => `<i style="--f:${fill(x)};--c:var(--c${i % 4})"></i>`).join("")}</div>`}`, bd: body, ft: foot ?? main };
}

/* ---- motion. Transforms are added together (composite "add"), so two on one element both run ---- */
const EASE = "cubic-bezier(.22,1,.36,1)", BACK = "cubic-bezier(.34,1.7,.5,1)", calm = () => app.calm(), gone = (el, a) => a.finished.then(() => el.remove(), () => el.remove());
const move = (el, from, o = {}) => el?.animate([].concat(from).map(t => ({ transform: t })).concat({ transform: "none" }), { duration: 420, easing: EASE, fill: "backwards", composite: "add", ...o }), fade = (el, o = {}) => el?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 220, fill: "backwards", ...o });
const M = {
  page() { if (!calm()) [...bd.children].flatMap(e => e.matches(".opts,.g4,.cd") ? [...e.children] : [e]).slice(0, 18).forEach((e, i) => { move(e, "translateY(34px)", { delay: i * 32 }); fade(e, { delay: i * 32 }); }); },
  /* the photo of the answer flies to its part of the colour line. was = the fill of each part before */
  line(was, i, img, from) {
    const bar = $(".seg5", hd); if (calm() || !bar) return; [...bar.children].forEach((p, n) => { const a = was[n] ?? 0, z = +p.style.getPropertyValue("--f"); if (z > a) p.animate([{ "--f": a }, { "--f": z }], { duration: 460, easing: "steps(1,end)" }); });
    const to = bar.children[i]; if (!from || !to) return; const P = ph.getBoundingClientRect(), t = to.getBoundingClientRect(), f = document.createElement("i"), x = from.x - P.x - 29, y = from.y - P.y - 29, X = t.x + t.width / 2 - P.x - 29, Y = t.y + t.height / 2 - P.y - 29;
    f.className = "fly"; f.innerHTML = `<img src="${img}" alt="">`; ph.append(f); gone(f, f.animate([{ transform: `translate(${x}px,${y}px) scale(.5)` }, { transform: `translate(${(x + X) / 2 + 40}px,${(y + Y) / 2}px) scale(1.15)`, offset: .5 }, { transform: `translate(${X}px,${Y}px) scale(.45)` }], { duration: 480, easing: "cubic-bezier(.5,.1,.4,1)" }));
    move(to, "scale(1.18)", { delay: 460, duration: 300, easing: BACK, fill: "none" });
  },
  tap(el) { if (!el || calm()) return; move(el, ["scale(1)", "scale(.93)", "scale(1.035)"], { duration: 340 }); if (!el.matches(".on")) return; const t = $(".tk", el); move(t, "scale(2.8) rotate(-28deg)", { duration: 260, easing: "cubic-bezier(.5,0,.8,.4)" }); fade(t, { duration: 120 }); move(el, ["none", "translateY(3px)"], { delay: 230, duration: 160, fill: "none" }); },
  ready() { const g = main(); if (!g || calm()) return; const s = document.createElement("i"); s.className = "shine"; g.append(s); gone(s, s.animate([{ transform: "translateX(-60%)" }, { transform: "translateX(130%)" }], { duration: 700, delay: 120, easing: "ease-in-out", fill: "both" })); },
  plan(rest, kcal) {
    const o = $(".kc output", bd); if (!o || calm()) return; const n = o.firstChild, t0 = performance.now(), step = t => { if (!o.isConnected) return; const p = Math.min(1, Math.max(0, (t - t0) / 1100)); n.data = p < 1 ? fmt(Math.round((rest + (kcal - rest) * (1 - (1 - p) ** 3)) / 10) * 10) : fmt(kcal); if (p < 1) requestAnimationFrame(step); };
    n.data = fmt(rest); requestAnimationFrame(step); bd.querySelectorAll(".cd:nth-of-type(2) .rw").forEach((r, i) => { move(r, "translateX(-46px)", { delay: 150 + i * 190 }); fade(r, { delay: 150 + i * 190 }); }); bd.querySelectorAll(".t3 div").forEach((d, i) => { d.style.transformOrigin = "50% 100%"; move(d, "scaleY(.05)", { delay: 200 + i * 130, duration: 520, easing: BACK }); });
  },
  done() { if (calm()) return; [...$(".big", bd).children].forEach((c, i) => move(c, ["translateY(-420px)", "translateY(0) scale(1.03,.95)"], { delay: i * 130, duration: 480, easing: "ease-in" })); $(".tape", bd).animate([{ clipPath: "inset(0 100% 0 0)" }, { clipPath: "inset(0 0 0 0)" }], { duration: 620, delay: 900, easing: "steps(14)", fill: "backwards" }); }
};

/* ---- drawing and steps ---- */
const main = () => $(".go.main:not(:disabled):not(.alt)", ft), keepNow = () => { clearTimeout(keepT); if (!edit && S && cur !== "hello") Store.set("onboard", { S, cur, ret }); }, keep = () => { clearTimeout(keepT); keepT = setTimeout(keepNow, 150); };
function settle() { bd.querySelectorAll("[data-pull]").forEach(p => { p.scrollLeft = +p.dataset.at; }); bd.querySelectorAll("[data-wheel]").forEach(w => { w.scrollTop = +w.dataset.i * 36; }); }
/* all: also the body of the page. The foot alone while a scale moves or a name is typed */
function put(all) { const was = !!main(), x = screen(cur, S), sc = bd.scrollTop; Object.assign(ph.parentNode.dataset, { t: app.dark() ? "dark" : "light", contrast: document.documentElement.dataset.contrast }); hd.innerHTML = x.hd; hd.hidden = !x.hd; ft.innerHTML = x.ft; ft.hidden = !x.ft; if (all) { bd.innerHTML = x.bd; settle(); bd.scrollTop = sc; } keep(); return !was && !!main(); }
function foot() { if (put(false)) M.ready(); }
/* draws the page again after an answer, and keeps the focus */
function again(sel, tapped) { const ready = put(true), el = sel && $(sel, bd); if (el) { el.focus({ preventScroll: true }); if (tapped) M.tap(el); } if (ready) M.ready(); }
function show(k, dir = 1, from) {
  clearTimeout(moving); moving = 0; const bar = $(".seg5", hd), was = bar ? [...bar.children].map(i => +i.style.getPropertyValue("--f")) : [], chap = chapters(S).findIndex(x => x.keys.includes(cur)), img = last || src(CH.find(c => c[3].includes(cur))?.[2] || "h-straw"), held = root.activeElement; cur = k; last = null; net = { busy: false, say: "", list: null };   // an answer of Google for the page before comes too late
  if (teen(S)) { S.jobs = S.jobs.filter(x => !NOT_TEEN.includes(x)); S.leave = S.leave.filter(x => x !== "alcohol"); }
  bd.scrollTop = 0; put(true);
  M.page(); if (dir > 0 && was.length) M.line(was, chap, img, from); if (k === "plan") { const s = sums(S); M.plan(s.rest, s.kcal); } if (k === "done") M.done(); if (held || from) $("h2", bd)?.focus({ preventScroll: true });
  if (k === "phone" && !S.land) app.country().then(t => { S.land = t; if (cur === "phone") put(true); }); if (["link", "back", "phone"].includes(k)) findSheet();
}
/* after a change from the last page, Next goes back there, or to the first page that is still open */
function step(n, from) {
  if (n > 0 && (edit || S.back && cur === "back")) return finish(); if (n < 0 && edit) return finish(true); if (n > 0 && !S.back && app.kitchen()) { S.back = true; return show(cur !== "hello" && goodAge(S) ? "back" : "age", 1, from); }
  const r = route(S), at = ALL.indexOf(cur); let k = n > 0 ? r.find(x => ALL.indexOf(x) > at) : r.findLast(x => ALL.indexOf(x) < at);   // the page itself can have left the route
  if (n > 0 && ret) k = r.find(x => !valid(x, S)) || "done"; if (k === "done" || n < 0) ret = false; if (n < 0 && k === "hello") S.back = false; if (k) show(k, n, from);
}
function finish(cancel) { clearTimeout(keepT); clearTimeout(moving); const s = S; if (!edit && app.kitchen()) s.back = true; S = null; root = null; if (cancel) app.cancel(); else { const x = !s.back && !edit && target(s) && sums(s); app.done(Object.assign(s, { dob: dobOf(s), teen: teen(s), kgNow: x ? bodyKg(s) : null, plan: x && x.a.hold !== "bmi" ? Object.assign(planOf(s), { kcal: x.kcal }) : null, own: !!x && x.kcal !== x.first }), edit); } }
function toast(t) { $(".toast", ph)?.remove(); const d = document.createElement("div"); d.className = "toast"; d.setAttribute("role", "status"); d.textContent = t; ph.append(d); setTimeout(() => d.remove(), 2600); }

/* ---- the Google sheet. The sign-in leaves the page: the draft brings the person back to the same screen, and this goes on ---- */
const WAITING = { offline: "No signal. Try again when you are online.", busy: "Google is busy. Try again in a minute.", auth: "The sign-in did not finish. Try again.", noaccess: "The app cannot open that sheet." };
const fault = () => WAITING[Store.state.code] || Store.state.msg || "Google did not answer. Try again.";
/* Each search has its own net: show() makes a new one, so an answer that comes after the person left the page does nothing. S.asked: on the last question, a sheet is only made after a tap there. S.unread: a sheet was picked, but its plan did not arrive yet. S.wrong: the sheet that was not from the Training app */
async function findSheet() {
  const at = cur, have = Store.get("sheet"); if (net.busy || !Store.token() || (at === "link" ? S.linked : at === "phone" ? S.gym === "yes" || (have ? !S.unread : !S.asked) : home())) return; if (have && (at === "phone" || at === "link" && have !== S.wrong)) return useSheet(have);
  const mine = net = { busy: true, say: "", list: null }; put(true); let list = null, say = "";
  try { list = await Store.mySheets(); } catch (e) { if (!e || !e.code) throw e; say = WAITING[e.code] || WAITING.busy; }
  if (net !== mine || !S) return; const gym = Store.gymSheet(); net.busy = false; if (at === "link") list = list?.filter(f => f.id !== S.wrong);
  if (at === "link" && list?.some(f => f.id === gym)) return useSheet(gym); if (list?.length === 1 && at !== "phone") return useSheet(list[0].id);
  if (list && !list.length && at === "phone") return useSheet(""); net.say = say || (list.length ? "" : at === "link" ? "This Google account has no sheet of the Training app." : "This Google account has no Gym Nut sheet."); net.list = list?.length ? list : null; put(true);
}
/* id: "" makes a new sheet */
async function useSheet(id) {
  if (net.busy) return; const s = S, at = cur, list = net.list, mine = net = { busy: true, say: "", list }; s.unread = true; put(true);
  let ok = await (id ? Store.get("sheet") === id ? Store.sync(true) : Store.useSheet(id) : Store.newSheet()); if (ok) s.unread = false; if (net !== mine || !S) return;
  if (ok && at === "link" && Store.gym) { ok = await Store.link(true); if (net !== mine || !S) return; }
  net.busy = false; if (ok && app.kitchen()) { S.back = true; return show("back", 1); }   // the person had the Kitchen before: their plan stays, and no question is left
  if (ok && at === "link" && !Store.gym) { S.wrong = id; net.say = "That sheet is not from the Training app."; net.list = list?.filter(f => f.id !== id) || null; if (net.list && !net.list.length) net.list = null; }
  else if (!ok) net.say = fault(); else { net.list = null; if (at === "link") take(app.known()); }
  put(true); if (ok && at !== "phone") { M.page(); $("h2", bd)?.focus({ preventScroll: true }); }
}
/* "No, only the Kitchen" after a yes: the link goes off, and its numbers no longer count */
function unlink() { S.gym = "no"; Store.link(false); S.linked = false; S.have = []; S.log = null; S.gymKcal = 0; S.fatPct = null; }
/* the answers of the Training app */
function take(k) {
  S.linked = true; S.have = Object.keys(k).filter(x => k[x] != null && k[x] !== ""); for (const x of S.have) if (x !== "dob") S[x] = k[x];
  if (k.cm) S.touch.height = 1; if (k.kg) S.touch.weight = 1;
}
const setDob = d => { [S.y, S.m, S.d] = d.split("-").map(Number); S.touch.dob = 1; };

/* ---- taps ---- */
function click(e) {
  const o = e.target.closest("[data-x]"); if (o) o.parentNode.scrollTo({ top: [...o.parentNode.children].indexOf(o) * 36, behavior: calm() ? "auto" : "smooth" });
  const b = e.target.closest("button"); if (!b || !S) return; const d = b.dataset, r = b.getBoundingClientRect(), from = e.clientX || e.clientY ? { x: e.clientX, y: e.clientY } : { x: r.x + r.width / 2, y: r.y + r.height / 2 }; if (moving && !d.back) return;
  if (d.g === "theme") { app.look(d.v); return again(`[data-g=theme][data-v=${d.v}]`); }
  if (d.g) { const v = d.v; if (Array.isArray(S[d.g])) { const a = S[d.g]; if (a.includes(v)) a.splice(a.indexOf(v), 1); else if (d.g === "jobs" && a.length === 3) return toast("3 at most. Tap one to take it out."); else a.push(v); } else S[d.g] = ["lift", "mins"].includes(d.g) ? +v : v;
    if (d.g === "diet") { const out = DIETS[v][2].split(" "); if (out.includes("meat")) out.push("pork", "beef"); S.leave = S.leave.filter(x => !out.includes(x)); }
    if (["goal", "sex", "act", "level", "lift", "mins"].includes(d.g)) { S.kcal = 0; S.gymKcal = 0; } const im = $("img", b)?.getAttribute("src"); again(`[data-g="${d.g}"][data-v="${v}"]`, true); last = im && !/^icons/.test(im) ? im : null;
    if (d.g === "gym" && v === "no") unlink();
    if (cur === "gym") moving = setTimeout(() => step(1, from), 430); return; }
  if (d.go) return step(1, from); if (d.back) return step(-1); if (d.end) return finish();
  if (d.used) { if (S.gym === "no") Store.set("link", null); S.gym = ""; S.back = true; return show("age", 1); } if (d.sign) { S.asked = cur === "phone"; return Store.token() ? findSheet() : sign(); }
  if (d.nogym || d.fresh) { S.back = false; if (d.nogym) unlink(); return show(d.nogym ? "kitchen" : app.safari ? "home" : "gym", 1); } if (d.sheet) return useSheet(d.sheet); if (d.new) return useSheet("");
  const w = +(b.closest("[data-w]")?.dataset.w ?? 0);
  if (d.unit) { S[w ? "wu" : "hu"] = d.unit; return again(`[data-w="${w}"] .un`); }
  if (d.nudge) { const u = UN[uOf(S, w)], v = Math.min(u[1], Math.max(u[0], inU(S, w) + d.nudge * u[2])); setM(w, v); $("[data-pull]", b.closest(".ms")).scrollLeft = (v - u[0]) / u[2] * u[3]; return; }
  if (d.more) { S.more = true; return again(".g4 .fd:nth-child(12)"); } if (d.kc) { const s = sums(S); S.kcal = Math.min(8000, Math.max(s.a.floor, s.kcal + +d.kc)); return again(`[data-kc="${d.kc}"]`); } if (d.jump) { ret = true; show(d.jump, -1); ret = true; }
}
function sign() { keepNow(); if (Store.signIn()) { net.say = app.noRoom; put(true); } }
/* sets height (0) or weight (1) from a value in the unit on the screen */
function setM(w, v) { const u = UN[uOf(S, w)], b = $(`.ms[data-w="${w}"]`, bd); S.touch[w ? "weight" : "height"] = 1; S[w ? "kg" : "cm"] = v * u[7]; S.kcal = 0; S.gymKcal = 0; if (b) { const p = $("[data-pull]", b); $("output", b).innerHTML = u[6](v); p.setAttribute("aria-valuenow", v); p.setAttribute("aria-valuetext", plain(u[6](v))); } foot(); }
/* the age decides which other questions stand on this page */
let bornT = 0; function setBorn() { const was = !!$("[data-g=sex]", bd); S.touch.dob = S.y ? 1 : 0; S.kcal = 0; $("[data-ages]", bd).innerHTML = ages(S); foot(); if (cur === "body" && was !== target(S)) { clearTimeout(bornT); bornT = setTimeout(() => { if (!S || cur !== "body") return; const k = root.activeElement?.dataset.wheel; again(k && `[data-wheel=${k}]`); }, 700); } }
function scroll(e) {
  const t = e.target, d = t.dataset || {}; if (!S || !t.isConnected) return;
  if (d.pull) { const w = +t.closest(".ms").dataset.w, u = UN[d.pull], v = Math.min(u[1], Math.max(u[0], u[0] + Math.round(t.scrollLeft / u[3]) * u[2])); if (v !== inU(S, w)) setM(w, v); }
  if (d.wheel) { const i = Math.min(t.children.length - 1, Math.max(0, Math.round(t.scrollTop / 36))), v = +t.children[i].dataset.x; if (v === S[d.wheel]) return; S[d.wheel] = v; $("[aria-selected=true]", t)?.setAttribute("aria-selected", false); t.children[i].setAttribute("aria-selected", true); t.setAttribute("aria-activedescendant", t.children[i].id); setBorn(); }
}
let grab = null;   // a mouse can pull the scale too
function listen() {
  ph.addEventListener("click", click); ph.addEventListener("scroll", scroll, true);
  ph.addEventListener("pointerdown", e => { const p = e.target.closest("[data-pull]"); if (!p) return; const f = +p.closest(".ms").dataset.w ? "weight" : "height"; if (e.pointerType === "mouse") grab = [p, e.clientX, p.scrollLeft]; if (!S.touch[f]) { S.touch[f] = 1; foot(); } });
  ph.addEventListener("pointermove", e => { if (grab) grab[0].scrollLeft = grab[2] + grab[1] - e.clientX; });
  ph.addEventListener("keydown", e => { const t = e.target, d = t.dataset || {}; if (d.pull && /^Arrow/.test(e.key)) { e.preventDefault(); $(`[data-nudge="${/Right|Up/.test(e.key) ? 1 : -1}"]`, t.closest(".ms")).click(); } if (d.wheel && /^Arrow(Up|Down)$/.test(e.key)) { e.preventDefault(); t.scrollTop = Math.round(t.scrollTop / 36) * 36 + (e.key === "ArrowDown" ? 36 : -36); } if (e.key === "Enter" && t.matches("[data-name]")) t.blur(); });
  ph.addEventListener("input", e => { if (e.target.matches("[data-name]")) { S.name = e.target.value; $("[data-mir]", bd).textContent = S.name || "First name"; foot(); } });
  ph.addEventListener("change", e => { if (e.target.matches("[data-guard]")) { S.guard = e.target.checked; foot(); } });
}
addEventListener("pointerup", () => { grab = null; });
addEventListener("pagehide", () => { if (root && S && Store.get("onboard", null)) keepNow(); });   // no draft: another tab finished or signed out

/* host: an empty element. only: answers that the person changes later: just the food page */
function open(host, api, only) {
  app = api; edit = !!only; const kept = edit ? null : Store.get("onboard", null); S = Object.assign(blank(), kept?.S, only); cur = edit ? "food" : kept?.cur || "hello"; ret = !!kept?.ret; net = { busy: false, say: "", list: null };
  if (!kept && !edit) { const k = app.known(); S.wu = k.wu; if (k.dob) setDob(k.dob); }
  root = host.attachShadow({ mode: "open" }); root.innerHTML = `<link rel="stylesheet" href="onboard.css"><div class="fr" hidden><div class="ph"><div class="hd"></div><div class="bd"></div><div class="ft"></div></div></div>`; ph = $(".ph"); hd = $(".hd"); bd = $(".bd"); ft = $(".ft"); listen();
  const mine = S, start = () => { if (S !== mine) return; $(".fr").hidden = false; try { show(cur, 1); } catch (_) { S = blank(); show("hello", 1); } if (Store.refused && ["link", "back", "phone"].includes(cur) && !Store.token()) { net.say = "Google did not give access."; put(true); } }, css = $("link"); css.onload = css.onerror = start;
}
globalThis.Onboard = { open, DIETS, LEAVE, banned };
})();
