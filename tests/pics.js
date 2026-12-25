/* The rules of pics.js and the photos of pics/. node tests/pics.js */
"use strict";
const fs = require("fs"), path = require("path"), ROOT = path.join(__dirname, "..");
require("../food.js"); require("../pics.js");
let bad = 0, n = 0;
const same = (what, got, want) => { n++; if (got !== want) { bad++; console.error(`FAIL ${what}: ${got}, not ${want}`); } };
const foods = JSON.parse(fs.readFileSync(ROOT + "/foods.json", "utf8")).map(Food.fromRow), byName = new Map(foods.map(f => [f.name, f]));
/* Each name is a food of foods.json. "null" is the list of foods that must have no photo. */
const WANT = {
  almonds: ["Almonds"], apple: ["Apple, with skin", "Apples, raw, without skin"], "apple-pie": ["Pie, apple, pastry, double crust, retail"], "apricot-dried": ["Apricots, dried"],
  asparagus: ["Asparagus, steamed"], aubergine: ["Aubergine, raw"], avocado: ["Avocado"], banana: ["Banana", "Bananas, raw"], beer: ["Lager, standard"], beetroot: ["Beetroot, raw"], blueberry: ["Blueberries"],
  bolognese: ["Spaghetti bolognese, homemade"], broccoli: ["Broccoli, raw"], carrot: ["Carrots, raw"], cauliflower: ["Cauliflower, raw"], chilli: ["Peppers, hot chili, red, raw"], "chicken-curry": ["Curry, chicken, average, takeaway"],
  "chicken-roast": ["Chicken, whole, roasted, meat and skin"], chickpeas: ["Beans, chickpeas, Kabuli, whole, dried, raw"], chips: ["Chips, oven-baked", "Potato chips, homemade, fried in sunflower oil"], coffee: ["Coffee, infusion, average"],
  cucumber: ["Cucumber"], "egg-raw": ["Egg, raw"], salmon: ["Salmon, baked"], "pasta-dry": ["Pasta, dry"], "egg-boiled": ["Egg, boiled"], "egg-fried": ["Egg, fried"], grapes: ["Grapes, red"], latte: ["Coffee, cappuccino, latte"],
  lettuce: ["Lettuce, average, raw"], mushroom: ["Mushrooms, white, raw"], naan: ["Bread, naan, retail"], onion: ["Onions, raw"], orange: ["Orange"], "orange-juice": ["Orange juice, chilled"], peanuts: ["Peanuts, all types, raw"],
  pear: ["Pears, raw"], pepper: ["Peppers, sweet, red, raw", "Red pepper, raw"], pizza: ["Pizza, vegetarian, retail and takeaway"], "potato-raw": ["Potatoes, old, raw, flesh only"], prawns: ["Prawns, cooked"], "prawns-raw": ["Crustaceans, shrimp, raw"],
  "rice-white": ["White rice, cooked", "Rice, white, basmati, easy cook, boiled in unsalted water"], spinach: ["Spinach, raw"], steak: ["Beef, fillet steak, grilled, lean"], strawberry: ["Strawberries"], "sweet-potato": ["Sweet potato, raw, flesh only"],
  tea: ["Tea, infusion, average, with semi-skimmed milk"], tomato: ["Tomato"], turkey: ["Turkey, whole, roasted, meat and skin"], watermelon: ["Watermelon, raw"], "white-wine": ["Wine, white, dry"],
  null: ["Egg, scrambled, no milk", "Fish, salmon, Atlantic, wild, raw", "Fish, salmon, chinook, smoked", "Sugar, brown", "Brown rice, cooked", "Rice, egg fried, takeaway", "Sushi, vegetable", "Tomatoes, cherry, raw", "Nuts, almonds, blanched", "Sweetcorn, kernels, boiled 'on the cob' in unsalted water", "Potato chips, thick cut, frozen, fried in corn oil", "Liver, lamb, raw", "Liver, lamb, fried in corn oil", "Apple juice, clear, ambient and chilled", "Apples, eating, dried", "Apples, cooking, stewed with sugar, flesh only", "Pie, apple, one crust, homemade", "Pie fillings, apple, canned", "Croissants, apple",
    "Banana bread, homemade", "Bananas, dehydrated, or banana powder", "Banana split, homemade", "Pepper, banana, raw", "Snacks, banana chips", "Orange peel, raw", "Orange roughy, raw", "Mandarin oranges, canned in juice, whole contents", "Tomatoes, orange, raw",
    "Broccoli, boiled", "Broccoli raab, raw", "Broccoli in cheese sauce, made with whole milk, homemade", "Carrot juice", "Carrots, old, boiled in unsalted water", "Cake, carrot, iced, retail", "Cauliflower cheese, retail", "Cabbage, Chinese, raw", "Cabbage, red, boiled in unsalted water",
    "Potatoes, old, baked, flesh only", "Potatoes, old, mashed with butter", "Potatoes, raw, skin", "Sweet potato leaves, raw", "Sweet potato, baked", "Tomato ketchup", "Tomato puree", "Tomatoes, green, raw", "Mushrooms, shiitake, raw", "Mushrooms, canned, drained solids",
    "Garlic bread, frozen", "Garlic powder", "Ginger, ground", "Biscuits, ginger nuts", "Grape juice, unsweetened", "Grapes, green", "Olive oil", "Onions, dried, raw", "Onions, pickled, drained", "Peanut butter, smooth", "Peanuts, dry roasted", "Coconut milk", "Coconut, desiccated",
    "Almonds, flaked and ground", "Almond milk, unsweetened", "Pumpkin leaves, raw", "Beet greens, raw", "Spinach souffle", "Squash, butternut, raw", "Eggplant, pickled", "Melon seeds", "Melons, honeydew, raw", "Corn snacks", "Plums, yellow, flesh and skin, raw",
    "Rice, white, basmati, raw", "Rice, brown, basmati, boiled in unsalted water", "Rice flour, brown", "Egg, white, raw, fresh", "Egg, duck, whole, fresh, raw", "Omelette, cheese, homemade", "Chicken breast, no skin, raw", "Chicken breast, no skin, grilled", "Chicken, whole, raw, meat and skin",
    "Curry, chickpea, UK type, homemade", "Curry, chicken korma, homemade", "Beef, mince, stewed", "Coffee, powder, instant", "Coffee, Irish", "Tea, green, infusion", "Lemonade, powder, prepared with water", "Pizza base, raw", "Ice creams, chocolate", "Ice cream sandwich", "Lasagne, vegetable, retail",
    "Snacks, potato chips, plain, salted", "Peppers, sweet, green, raw", "Prawn crackers, takeaway", "Prawns, king, raw", "Bread, white, sliced", "Milk, whole, pasteurised, summer and autumn"]
};
for (const [kind, names] of Object.entries(WANT)) for (const name of names) { const f = byName.get(name); same(`${name} is in foods.json`, !!f, true); if (f) same(name, String(Pics.picOf(f)), kind); }
/* Branded and own foods never get a photo, whatever their name is. A food in the log has its food id in "food", and its own row id in "id". */
for (const f of [{ id: "off:5000000000001", name: "Banana" }, { id: "own:1", name: "Banana" }, { name: "Banana" }, { id: "m1", food: "off:1", name: "Apples, raw" }]) same(JSON.stringify(f), Pics.picOf(f), null);
same("a food of the log", Pics.picOf({ id: "m1", food: "usda:1", name: "Bananas, raw" }), "banana");
same("a food with no name", Pics.picOf({ id: "uk:1" }), null);
/* Every food that has a photo. The photo was looked at for each line. After a change of the rules or the photos, look at the new lines, then: node tests/pics.js write */
const list = foods.filter(Pics.picOf).map(f => `${Pics.picOf(f)}\t${f.name}\n`).sort().join(""), kept = __dirname + "/pics.tsv";
if (process.argv[2] === "write") fs.writeFileSync(kept, list);
same("the foods with a photo are the ones in tests/pics.tsv", list.split("\n").filter(l => !fs.readFileSync(kept, "utf8").split("\n").includes(l)).join(" | ") + (list.length - fs.readFileSync(kept, "utf8").length || ""), "");
/* Each kind that a food shows has two files and one source line, and nothing else is in the folder. */
const rows = fs.readFileSync(ROOT + "/tools/pics.tsv", "utf8").trimEnd().split("\n").map(l => l.split("\t")), head = rows.shift();
const kinds = [...new Set(foods.map(Pics.picOf).filter(Boolean))].sort(), dir = ROOT + "/pics";
same("a source line for each kind", rows.map(r => r[0]).sort().join(), kinds.join());
same("one file for each kind, and no other file", fs.readdirSync(dir).sort().join(), kinds.map(k => k + ".webp").sort().join());
const lines = (dir, head, rows, size) => { for (const r of rows) {
  const v = Object.fromEntries(head.map((h, i) => [h, r[i]])), file = v.kind + ".webp", [w, h] = size(v), b = fs.readFileSync(`${dir}/${file}`);
  same(`${v.kind}: the source line is complete`, r.length === head.length && r.every(Boolean) && /^https:\/\/wordpress\.org\/photos\/photo\/\w+\/$/.test(v.page) && v.licence === "CC0 1.0" && /^\d{4}-\d\d-\d\d$/.test(v.read), true);
  same(`${file} is complete`, b.readUInt32LE(4) + 8, b.length); same(`${file} is a ${w} x ${h} WebP`, `${b.toString("latin1", 8, 16)} ${b.readUInt16LE(26) & 16383} x ${b.readUInt16LE(28) & 16383}`, `WEBPVP8  ${w} x ${h}`);
} };
lines(dir, head, rows, () => [360, 256]);
/* The photos of the first questions. */
const first = fs.readFileSync(ROOT + "/tools/onboard-pics.tsv", "utf8").trimEnd().split("\n").map(l => l.split("\t")), firstHead = first.shift(), code = fs.readFileSync(ROOT + "/onboard.js", "utf8");
same("onboard/ has one file for each source line, and no other", fs.readdirSync(ROOT + "/onboard").sort().join(), first.map(r => r[0] + ".webp").sort().join());
same("each photo that onboard.js names is there", [...new Set(code.match(/"[hj]-[a-z]+"/g))].map(x => x.slice(1, -1)).sort().join(), first.map(r => r[0]).sort().join());
lines(ROOT + "/onboard", firstHead, first, v => v.size.split("x").map(Number));
console.log(`${n - bad} of ${n} checks passed: ${Object.values(WANT).flat().length} named foods, ${kinds.length} photos, ${foods.filter(Pics.picOf).length} of ${foods.length} foods have a photo`);
process.exit(bad ? 1 : 0);
