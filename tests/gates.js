/* Every saved setting and every window of the app, for the test group "gates" in run.js. The test reads the code and fails when one has no line here. Pages need no line: the test finds and opens them itself.
   A setting names the needs in NEED (app.js) that it opens or closes, or "app" (it lets the person in), or "look" (it closes no need), or "data" (the app keeps it, it is not a choice). The test checks that the line is there and that its needs exist, not that the word is right.
   Not found by the test: a choice saved in a plan row or straight in localStorage, a new row in LOOK, a setting saved without Store.set(), a window made without open() or inside a function that is already here, and a second state of a page or window that the test does not open. */
exports.SETTINGS = {
  numbers: ["numbers", "plan", "vitamins", "target"], dob: ["adult", "numbers", "plan", "vitamins", "target"], sheet: ["linked"], link: ["linked"], guardian: "app",
  "look.": "look", "look.theme": "look", unit: "look", pics: "look", protein: "look",
  answers: "data", onboard: "data", out: "data", ate: "data", auth: "data", authstate: "data", drafts: "data", email: "data", fbdraft: "data", gymans: "data", gymgood: "data", gymin: "data", gymkcal: "data", gymkg: "data", gymlog: "data", gymrests: "data", gymsaw: "data", gymweek: "data", later: "data", linked: "data", mins: "data", news: "data", nobrands: "data", nomeal: "data", notes: "data", newplan: "data", ownplan: "data", pots: "data", home: "data", shop: "data", trip: "data"
};
exports.NOT_SAVED = ["uk"];   // needs that no saved setting opens: the time zone of the phone
/* The function that makes the window: [how the test opens it (a list for two ways), its need, the data-act of its button if a page has one: the test then checks that the button goes too]. With no need, all people can open it. */
const food = `{ id: "x", name: "Rice", src: "UK", kcal: 130, p: 3, c: 28, f: 1, fib: 1 }`, meal = `Store.list("meals").find(x => !x.serves)`, recipe = `Store.list("meals").find(x => x.serves)`;
exports.WINDOWS = {
  tell: ["tell()"], saveout: ["saveout()"], erase: ["erase()"], birth: ["birth()"], hand: ["hand()"], quick: [`quick(Store.list("log").find(x => x.src === QUICK))`], scan: ["scan()"], copyTo: [`copyTo(Store.list("log").find(x => x.food).id)`], lookUp: [`lookUp("5000157024671")`], bowl: ["bowl()"],
  photo: [`photo("x", "Rice", () => {})`], amount: [[`amount(${food})`, `editEntry(Store.list("log").find(x => x.food).id)`]], editFood: ["editFood()"], pickFood: [`pickFood("Food", "Choose one.", () => recent(), () => {}, "")`], saveMeal: [`saveMeal("Lunch")`], useMeal: [`useMeal(${meal}.id)`], buildMeal: ["buildMeal()"], fuel: ["fuel()"],
  recipe: [`recipe(${recipe}.id)`], shareRecipe: [`shareRecipe(${recipe})`], got: [`packRecipe(${recipe}).then(got)`], cook: [`cook(${recipe}.id)`], together: [`together("Dinner", ${recipe}.items)`], pot: [`pot(${recipe}.id)`], homeEdit: [`homeEdit(${food}, true)`], make: [[`idea(0)`, `make("Meal", "", [{ f: ${food}, g: 100, on: true, note: "" }])`]], shareHome: ["shareHome()", "adult", "sharehome"], toShop: [`toShop(${meal})`], planAhead: [`planAhead(${recipe})`], editRecipe: [`editRecipe(${recipe})`],
  fibre: ["fibre()", "numbers", "fibre"], prices: ["prices()", "numbers", "prices"], findPrice: ["findPrice()", "numbers"], editPrice: [`editPrice({ id: "p-1", name: "Rice", food: "x", p: 3, kcal: 100 })`, "numbers"], compare: [`compare([${food}, ${food}])`, "numbers", "compare"],
  editPlan: ["editPlan()", "plan", "planedit"], weigh: ["weigh()", "plan", "weigh"], desk: [`desk("Bowl", ${meal}.items, "Lunch", day)`, "plan"], micro: ["micro()", "vitamins", "micro"], matchFood: [`matchFood({ food: "x", name: "Rice", g: 100, kcal: 200 })`, "vitamins"],
  fit: ["fit()", "target", "fit"], checkIn: ["checkIn()", "target", "checkin"], ownSay: ["ownSay()", "target", "ownsay"]
};
/* What the code has and the lists do not, and the other way round. */
exports.gaps = (app, store) => {
  const saved = new Set([...app.matchAll(/\bStore\.[gs]et\(\s*(?:"([^"]+)"|([^,)]+))/g), ...store.matchAll(/(?<![.\w])[gs]et\(\s*"([^"]+)"/g)].map(m => m[1] || m[2])), made = new Set(); let at = "";
  for (const l of app.split("\n")) { at = (/^(?:async )?function (\w+)|^(?:const|let) (\w+) =/.exec(l) || []).slice(1).find(Boolean) || at; if (/(?<![.\w])open\((?!\))/.test(l)) made.add(at); }
  const less = (a, b) => [...a].filter(x => !b.has(x)), S = new Set(Object.keys(exports.SETTINGS)), W = new Set(Object.keys(exports.WINDOWS));
  return [...less(saved, S).map(x => `the setting ${x} has no line`), ...less(made, W).map(x => `the window ${x} has no line`), ...less(S, saved).map(x => `the setting ${x} is not in the code`), ...less(W, made).map(x => `the window ${x} is not in the code`)];
};
