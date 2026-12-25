/* What can you make from the food you have at home?
   A kind joins foods that do the same job in a meal: a packet "Tilda basmati rice" and the plain "White rice, cooked" are both rice. */
(() => {
"use strict";
/* [kind, name for the person, food in foods.json, grams on one plate, words, grams when the packet is dry]. The first 11 win over the rest, because their names hold another kind: egg noodles, coconut milk. */
const KINDS = [
  ["tofu", "Tofu", "uk:13-570", 150, /\btofu\b/], ["pbutter", "Peanut butter", "uk:14-892", 30, /peanut butter/], ["coco", "Coconut milk", "uk:14-889", 100, /coconut (milk|cream)/], ["yogurt", "Yogurt", "uk:12-184", 150, /\b(yogh?urts?|skyr)\b/], ["sweetp", "Sweet potato", "uk:13-672", 200, /sweet potato(es)?/],
  ["noodles", "Noodles", "uk:11-941", 180, /\b((egg|rice) )?noodles?\b/, 60], ["chickpeas", "Chickpeas", "uk:13-670", 120, /chick ?peas?\b/, 50], ["baked", "Baked beans", "uk:13-532", 200, /baked beans|beanz/],
  ["tinned", "Tinned tomatoes", "uk:13-530", 200, /^tomatoes.*\b(canned|tinned|chopped)|\b(canned|tinned|chopped|plum)( (?!in )\w+)? tomato(es)?\b|\btins? of (\w+ )?tomatoes|passata/], ["mince", "Beef mince", "uk:18-470", 125, /\b(beef (steak )?)?mince\b|\bminced (beef|lamb|pork|turkey)/], ["sausages", "Sausages", "uk:19-655", 110, /\b(pork )?sausages?\b/],
  ["chicken", "Chicken", "uk:18-323", 150, /\bchicken\b/], ["steak", "Steak", "uk:18-474", 180, /\b(rump|sirloin|ribeye|rib-eye|fillet|beef)\b.*\bsteaks?\b/], ["bacon", "Bacon", "uk:19-501", 50, /\bbacon\b/], ["ham", "Ham", "uk:19-496", 45, /\bham\b/],
  ["salmon", "Salmon", "uk:16-359", 130, /\bsalmon\b/], ["fish", "White fish", "uk:16-373", 150, /\b(cod|haddock|pollock|basa|sea bass)\b/], ["tuna", "Tuna", "uk:16-416", 100, /\btuna\b/], ["prawns", "Prawns", "uk:16-384", 120, /\bprawns?\b/],
  ["eggs", "Eggs", "uk:12-940", 100, /\beggs?\b/], ["cheese", "Cheese", "uk:12-346", 30, /\b(cheese|cheddar|mozzarella|red leicester|parmesan|feta)\b/], ["milk", "Milk", "uk:12-314", 200, /\bmilk\b/],
  ["rice", "Rice", "uk:11-862", 180, /\brice\b/, 65], ["pasta", "Pasta", "uk:11-1129", 200, /\b((dried )?pasta|spaghetti|penne|fusilli|macaroni|tagliatelle|linguine)\b/, 75], ["potatoes", "Potatoes", "uk:13-490", 220, /\bpotato(es)?\b/], ["bread", "Bread", "uk:11-980", 80, /\b(bread|toast|loaf|bloomer)\b/],
  ["wraps", "Tortilla wraps", "uk:11-925", 65, /\b(tortillas?|wraps?)\b/], ["oats", "Oats", "uk:11-788", 50, /\b(oats|porridge)\b/], ["kidney", "Kidney beans", "uk:13-659", 100, /\bkidney beans\b/, 40], ["lentils", "Lentils", "uk:13-661", 150, /\blentils?\b/, 60],
  ["tomatoes", "Tomatoes", "uk:13-517", 80, /\btomato(es)?\b/], ["onion", "Onion", "uk:13-499", 60, /\bonions?\b/], ["pepper", "Peppers", "uk:13-318", 80, /\b((red|green|yellow|orange|sweet|mixed|bell) peppers?|peppers|capsicum)\b/], ["mushrooms", "Mushrooms", "uk:13-505", 80, /\bmushrooms?\b/],
  ["broccoli", "Broccoli", "uk:13-503", 80, /\bbroccoli\b/], ["carrots", "Carrots", "uk:13-497", 80, /\bcarrots?\b/], ["peas", "Peas", "uk:13-536", 80, /\bpeas\b/], ["corn", "Sweetcorn", "uk:13-529", 80, /\bsweetcorn\b/], ["lettuce", "Lettuce", "uk:13-520", 40, /\b(lettuce|salad leaves|rocket)\b/], ["cucumber", "Cucumber", "uk:13-523", 60, /\bcucumber\b/],
  ["avocado", "Avocado", "uk:14-386", 80, /\bavocados?\b/], ["banana", "Banana", "uk:14-318", 118, /\bbananas?\b/], ["berries", "Berries", "uk:14-325", 80, /\b(blueberr|strawberr|raspberr|mixed berr|berr)(y|ies)\b/], ["mayo", "Mayonnaise", "uk:17-654", 15, /\bmayo(nnaise)?\b/]
].map(([id, label, food, g, re, dry], i) => ({ id, label, food, g, re, dry, first: i < 11 }));
/* A name with one of these words is a dish, a snack or a drink, or another food that only sounds the same: oat milk, vegan sausages, rice vinegar. */
const OTHER = /\b(vegan|vegetarian|veggie|quorn|meatless|plant|alternative|substitute|(?<!fat[- ])free(?![- ]range)|gluten|lactose|eggs? whites?|(chick ?pea|lentil) pasta|(oat|rice) (milk|drink|yogh?urt)|almond|cashew|hazelnut|hemp|soya?|flour(?! tortillas?)|vinegar|wine|seasoning|rub|sun-?dried|cling|foil|paper|dogs?|cats?|pets?|puppy|kitten|baby (food|milk|rice)|shampoo|soap)\b/;
const DISH = /\b(pies?|past(y|ies)|soups?|curry|sandwich(es)?|baguettes?|pizzas?|burgers?|crisps|chips|cakes?|biscuits?|cookies?|bars?|stock|gravy|ready meal|salad(?! leaves)|casserole|stew|lasagne|flavou?r(ed)?|nuggets?|kievs?|rolls?|spread|puddings?|drinks?|shake|powder|juice|puree|ketchup|chutney|relish|pickle[sd]?|pickled|bhajis?|biryani|risotto|pilau|crackers?|stuffed|homemade|takeaway|chocolate|creme|sauce|oil|rings|krispies|fingers|in batter|sushi|quiche|omelette)\b/;
const kindOf = name => {
  const n = String(name).toLowerCase().replace(/\bin (\w+ )?(oil|juice|brine|water)\b/, ""), same = KINDS.find(k => k.label.toLowerCase() === n); if (same) return same;
  const one = KINDS.find(k => k.first && k.re.test(n)), plain = !DISH.test(n) && !OTHER.test(n);
  if (one) return plain || (one.id === "tofu" || /^(baked|tinned|pbutter)$/.test(one.id) && !OTHER.test(n)) && !/\b(sandwich|bars?|biscuits?|cookies?|soup|cakes?|chocolate|pizza|homemade)\b/.test(n) ? one : null;
  const hits = plain ? KINDS.filter(k => k.re.test(n)) : []; return hits.length === 1 ? hits[0] : null;   // chicken and wrap in one name is a meal
};
/* A name that a person typed, such as "Milk". It gets a food only when each other word is harmless, so a special product never gets the numbers of a plain one: light mayonnaise has less than half the calories. */
const SAFE = /\b(\d+\w*|x|of|a|the|some|fresh|frozen|free|range|extra|large|medium|small|semi|skimmed|whole|white|brown|wholemeal|sliced|slices?|block|basmati|jasmine|microwave|long|grain|red|yellow|green|cherry|vine|ripe|baby|lean|raw|cooked|smoked|skinless|boneless|breasts?|fillets?|steaks?|diced|grated|mature|greek|style|natural|plain|baking|new|pints?|litres?|packs?|packets?|bags?|box|boxes|tins?|cans?|tinned|canned|jars?|loaf|bunch|dozen|multipack|rolled|jumbo|quick|back|streaky|unsmoked|rashers?|chunks|in|brine|water|juice|oil|sunflower|olive|spring|king|jumbo|peeled|firm|chestnut|button|closed|cup|garden|petits?|pois|organic|british|sourdough|seeded|granary|toastie|crunchy|smooth|sweet|bell|tenderstem|iceberg|romaine|little|gem|maris|piper|edward|jacket|heinz|cumberland|lincolnshire)\b/g, FAT = /\b(low|reduced|half|full)[- ]fat\b|\bfat[- ]free\b/;
const typed = name => { const k = kindOf(name); return k && !String(name).toLowerCase().replace(RegExp(k.re, "g"), " ").replace(/^(milk|yogurt|mince)$/.test(k.id) ? FAT : "", " ").replace(SAFE, " ").match(/[a-z]{2,}/) || k && k.label.toLowerCase() === String(name).trim().toLowerCase() ? k : null; };
/* "Tomatoes, canned, whole contents" is "Tinned tomatoes": the part before the comma, unless that part is another food. */
const label = name => { const part = String(name).split(",")[0], k = kindOf(name); return k && kindOf(part) !== k ? k.label : part; };
/* Oil, salt and spices are not in these lists, and the window says so. */
const COMMON = [
  ["Chicken, rice and broccoli", "chicken rice broccoli"], ["Chicken stir-fry", "chicken noodles pepper carrots"], ["Chicken curry with rice", "chicken rice onion coco"], ["Chicken fajitas", "chicken wraps pepper onion"], ["Chicken salad wrap", "chicken wraps lettuce tomatoes"], ["Chicken and tomato pasta", "chicken pasta tinned"], ["Chicken salad", "chicken lettuce tomatoes cucumber"],
  ["Spaghetti bolognese", "mince pasta tinned onion"], ["Chilli con carne", "mince rice kidney tinned onion"], ["Cottage pie", "mince potatoes carrots onion"], ["Steak, potatoes and peas", "steak potatoes peas"], ["Sausage and mash", "sausages potatoes peas"], ["Sausage pasta", "sausages pasta tinned"],
  ["Bacon sandwich", "bacon bread"], ["Bacon and eggs", "bacon eggs"], ["Carbonara", "pasta bacon eggs cheese"], ["Ham and cheese sandwich", "ham cheese bread"], ["Cheese on toast", "cheese bread"], ["Scrambled eggs on toast", "eggs bread"], ["Cheese and mushroom omelette", "eggs cheese mushrooms"], ["Egg fried rice", "eggs rice peas"],
  ["Beans on toast", "baked bread"], ["Potato with beans and cheese", "potatoes baked cheese"], ["Potato with tuna mayonnaise", "potatoes tuna mayo"], ["Sweet potato with chickpeas", "sweetp chickpeas yogurt"], ["Tuna sandwich", "tuna bread mayo"], ["Tuna pasta", "tuna pasta corn mayo"],
  ["Salmon, potatoes and broccoli", "salmon potatoes broccoli"], ["Salmon and rice", "salmon rice cucumber"], ["Fish, potatoes and peas", "fish potatoes peas"], ["Prawn stir-fry", "prawns noodles pepper"], ["Tofu stir-fry", "tofu noodles pepper"], ["Tomato and cheese pasta", "pasta tinned cheese"], ["Macaroni cheese", "pasta cheese milk"],
  ["Lentil dal with rice", "lentils rice tinned onion"], ["Chickpea curry with rice", "chickpeas rice coco onion"], ["Eggs and avocado on toast", "eggs avocado bread"], ["Porridge with banana", "oats milk banana"], ["Yogurt with berries and oats", "yogurt berries oats"], ["Peanut butter and banana toast", "pbutter banana bread"]
].map(([name, ks]) => ({ name, kinds: ks.split(" ").map(id => KINDS.find(k => k.id === id)) }));
/* The food at home for an item of a meal: the same food, or else one of the same kind. The one with the nearest date goes first, because home is in that order. */
const homeFor = (home, food, name, kind = kindOf(name)) => (food && home.find(x => x.id === food)) || home.find(x => x.name.toLowerCase() === String(name).toLowerCase()) || (kind && home.find(x => kindOf(x.name) === kind)) || null;
/* All meals with one or more foods at home, the most complete first. The person's own meals go before the common ones. */
function canMake(home, saved) {
  const of = (parts, x) => { const miss = parts.filter(p => !p.at); return Object.assign(x, { parts, miss, n: parts.length }); };
  const mine = saved.filter(m => m.items.length).map(m => of(m.items.map(i => ({ label: label(i.name), at: homeFor(home, i.food, i.name) })), { name: m.name, m })), names = new Set(mine.map(x => x.name.toLowerCase()));
  const common = COMMON.map((c, i) => of(c.kinds.map(k => ({ label: k.label, kind: k, at: homeFor(home, "", k.label, k) })), { name: c.name, i })).filter(x => !names.has(x.name.toLowerCase()));
  return mine.concat(common).filter(x => x.miss.length < x.n).sort((a, b) => a.miss.length / a.n - b.miss.length / b.n || !b.m - !a.m || b.n - a.n);
}
const plate = (kind, f) => kind.dry && f.kcal > 250 ? kind.dry : kind.g;   // a packet of dry rice has 350 kcal for 100 g, and cooked rice 130
globalThis.Home = { KINDS, COMMON, kindOf, typed, label, homeFor, canMake, plate };
})();
