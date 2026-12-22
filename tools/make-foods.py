"""Build foods.json from USDA FoodData Central, SR Legacy (public domain, CC0).

python3 tools/make-foods.py <FoodData_Central_sr_legacy_food_json_*.json>

Row: [fdcId, name, kcal, protein, carbs, fat, fibre, portion name, portion g, everyday food], per 100 g.
USDA counts fibre inside carbs. UK labels do not, so fibre is taken off here and every list in the app means the same thing.
"""
import json, re, sys

SKIP = {"Baby Foods", "American Indian/Alaska Native Foods", "Restaurant Foods", "Fast Foods"}
BRAND = re.compile(r"\b[A-Z][A-Z'&.]{3,}\b")
IDS = {1008: "kcal", 1003: "p", 1005: "c", 1004: "f", 1079: "fib"}

# Everyday foods get the name a person in the UK uses. The app lists these first.
COMMON = {
    173904: "Porridge oats, dry", 168878: "White rice, cooked", 169704: "Brown rice, cooked", 171077: "Chicken breast, no skin, raw", 171477: "Chicken breast, no skin, roasted",
    172388: "Chicken thigh, no skin, roasted", 171790: "Beef mince, 5% fat, raw", 175167: "Salmon, raw", 175168: "Salmon, cooked", 171986: "Tuna, tinned in water, drained", 171955: "Cod, raw", 171956: "Cod, cooked",
    168928: "Pasta, cooked", 170093: "Baked potato, with skin", 168483: "Sweet potato, baked", 174924: "White bread", 172688: "Wholemeal bread", 171287: "Egg, raw", 173424: "Egg, boiled", 173423: "Egg, fried",
    172187: "Egg, scrambled", 172186: "Egg, poached", 171265: "Whole milk", 171269: "Skimmed milk", 171267: "Semi-skimmed milk, 2% fat", 174832: "Almond milk, unsweetened", 171304: "Greek yoghurt, whole milk", 170903: "Greek yoghurt, low fat", 172179: "Cottage cheese",
    173410: "Butter, salted", 171413: "Olive oil", 172470: "Peanut butter, smooth", 170567: "Almonds", 171689: "Apple, no skin", 171688: "Apple, with skin", 169097: "Orange", 171711: "Blueberries", 167762: "Strawberries",
    173944: "Banana", 170379: "Broccoli, raw", 169967: "Broccoli, boiled", 170393: "Carrot, raw", 170017: "Peas, frozen, boiled", 168462: "Spinach, raw", 170457: "Tomato", 168409: "Cucumber", 172421: "Lentils, boiled",
    173757: "Chickpeas, boiled", 175194: "Kidney beans, boiled", 172475: "Tofu, firm", 171705: "Avocado", 169640: "Honey", 174683: "Grapes", 170000: "Onion, raw", 170108: "Red pepper, raw", 174289: "Hummus",
    171971: "Prawns, cooked", 169655: "Sugar", 169248: "Iceberg lettuce", 169251: "Mushrooms, raw",
}
rows = []
for food in json.load(open(sys.argv[1]))["SRLegacyFoods"]:
    usda = re.sub(r"\s+", " ", food["description"]).strip()
    name = COMMON.get(food["fdcId"], usda.replace("Chicken, broilers or fryers, ", "Chicken, "))
    if food["fdcId"] in COMMON:
        print(f"{usda}  ->  {name}")
    if food["foodCategory"]["description"] in SKIP or BRAND.search(name):
        continue
    n = {IDS[x["nutrient"]["id"]]: x.get("amount", 0) for x in food["foodNutrients"] if x["nutrient"]["id"] in IDS}
    if not {"kcal", "p", "c", "f"} <= n.keys():
        continue
    fib = n.get("fib")
    # cups and ounces mean little in a UK kitchen, so only pieces are kept: "1 medium", "1 slice", "1 large"
    pieces = [q for q in food.get("foodPortions", []) if 5 <= q.get("gramWeight", 0) <= 400 and q.get("amount", 1) == 1
              and re.search(r"medium|large|slice|small|piece|fillet|egg|fruit|breast|tbsp", q.get("modifier", "")) and "cup" not in q.get("modifier", "")]
    portion = min(pieces, key=lambda q: ("medium" not in q["modifier"], "tbsp" in q["modifier"], q.get("sequenceNumber", 99)), default=None)
    label, grams = "", 0
    if portion:
        amount = portion.get("amount", 1)
        label = f"{amount:g} {portion.get('modifier', '')}".strip()
        grams = round(portion["gramWeight"], 1)
    rows.append([food["fdcId"], name, round(n["kcal"]), round(n["p"], 1), round(max(0, n["c"] - (fib or 0)), 1),
                 round(n["f"], 1), None if fib is None else round(fib, 1), label, grams, int(food["fdcId"] in COMMON)])
rows.sort(key=lambda r: r[1].lower())
json.dump(rows, open("foods.json", "w"), separators=(",", ":"), ensure_ascii=False)
missing = COMMON.keys() - {r[0] for r in rows}
print(len(rows), "foods")
assert not missing, missing
