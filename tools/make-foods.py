"""Build foods.json and micro.json from two free food databases.

pip install openpyxl
python3 tools/make-foods.py <cofid.xlsx> <FoodData_Central_sr_legacy_food_json_*.json>

1. CoFID 2021, the UK government's food tables (Open Government Licence v3.0):
   https://www.gov.uk/government/publications/composition-of-foods-integrated-dataset-cofid
2. USDA FoodData Central, SR Legacy (public domain, CC0): https://fdc.nal.usda.gov/download-datasets

foods.json row: [id, name, kcal, protein, carbs, fat, fibre, portion name, portion g, everyday food], per 100 g.
micro.json: {id: [calcium mg, iron mg, magnesium mg, potassium mg, zinc mg, vitamin C mg, vitamin D ug, B12 ug, folate ug, iodine ug, selenium ug]}, null = not known.
A CoFID id is text ("12-596"), a USDA id is a number.

Every list in the app means the same thing by "carbs", and it is what a UK label means:
- USDA counts fibre inside carbs, so fibre is taken off.
- CoFID gives starch and double sugars as the weight they have after digestion (starch x 1.10, sugar x 1.05), so that is taken off.
"""
import json, re, sys

import openpyxl

CA, FE, MG, K, ZN, C, D, B12, FOL, IOD, SE = range(11)

EGG = ("1 medium", 50)  # without the shell

# Everyday foods get the name a person in the UK uses. The app lists these first. A USDA number after the name lends its portion, or the portion is given.
UK = {
    "11-788": ("Porridge oats, dry",), "11-862": ("White rice, cooked",), "11-858": ("Basmati rice, cooked",), "11-869": ("Brown rice, cooked",), "11-1129": ("Pasta, cooked",), "11-716": ("Pasta, dry",), "11-902": ("Couscous, cooked",),
    "18-290": ("Chicken breast, no skin, raw",), "18-323": ("Chicken breast, no skin, grilled",), "18-319": ("Chicken thigh, no skin, cooked",), "18-356": ("Turkey breast, grilled",),
    "18-508": ("Beef mince, 5% fat, raw",), "18-469": ("Beef mince, standard, raw",), "18-474": ("Rump steak, lean, grilled",), "19-500": ("Bacon, back, grilled",), "19-509": ("Pork sausages, grilled",),
    "16-356": ("Salmon, raw",), "16-359": ("Salmon, baked",), "16-416": ("Tuna, tinned in brine, drained",), "16-372": ("Cod, raw",), "16-373": ("Cod, baked",), "16-384": ("Prawns, cooked",), "16-422": ("Sardines, tinned in tomato sauce",),
    "13-491": ("Baked potato, with skin", 170093), "13-490": ("Potatoes, boiled",), "13-672": ("Sweet potato, baked", 168483), "13-532": ("Baked beans in tomato sauce",), "17-671": ("Crisps",), "13-487": ("Chips, oven-baked",),
    "11-1145": ("White bread", "1 medium slice", 40), "11-981": ("Wholemeal bread", "1 medium slice", 40), "11-1001": ("Toast, white", "1 medium slice", 33), "11-982": ("Toast, wholemeal", "1 medium slice", 34), "18-470": ("Beef mince, stewed",), "11-970": ("Bagel, plain",), "11-925": ("Tortilla wrap, wheat",), "11-773": ("Weetabix-type wheat biscuits",), "11-742": ("Cornflakes",),
    "12-937": ("Egg, raw", *EGG), "12-940": ("Egg, boiled", *EGG), "12-944": ("Egg, fried", *EGG), "12-963": ("Egg, scrambled, no milk",), "12-943": ("Egg, poached", *EGG),
    "12-596": ("Whole milk",), "12-313": ("Semi-skimmed milk",), "12-307": ("Skimmed milk",), "12-524": ("Soya milk, unsweetened, fortified",), "12-555": ("Greek-style yoghurt, plain",), "12-379": ("Low-fat yoghurt, plain",),
    "12-539": ("Cottage cheese",), "12-346": ("Cheddar cheese",), "12-360": ("Mozzarella, fresh",), "17-685": ("Butter, salted", 173410), "17-038": ("Olive oil",), "14-892": ("Peanut butter, smooth",), "14-896": ("Almonds",), "17-654": ("Mayonnaise",),
    "14-319": ("Apple, with skin", 171688), "14-327": ("Orange", 169097), "14-318": ("Banana", 173944), "14-325": ("Blueberries",), "14-324": ("Strawberries", 167762), "14-375": ("Raspberries",), "14-350": ("Grapes",), "14-321": ("Pear, with skin",), "14-386": ("Avocado",),
    "13-502": ("Broccoli, raw",), "13-503": ("Broccoli, boiled", 169967), "13-496": ("Carrot, raw", 170393), "13-536": ("Peas, frozen, boiled",), "13-521": ("Spinach, raw",), "13-517": ("Tomato", 170457), "13-523": ("Cucumber",), "13-499": ("Onion, raw", 170000), "13-524": ("Red pepper, raw", 170108), "13-505": ("Mushrooms, raw", 169251), "13-627": ("Courgette, raw",), "13-512": ("Cauliflower, raw",),
    "13-661": ("Lentils, boiled", 172421), "13-659": ("Kidney beans, boiled", 175194), "13-662": ("Chickpeas, boiled",), "13-670": ("Chickpeas, tinned, drained",), "13-556": ("Houmous (hummus)", 174289), "17-050": ("Honey", 169640), "17-063": ("Sugar",), "17-648": ("Chocolate, milk",), "17-247": ("Spirits, 40% (gin, vodka, rum, whisky, brandy)",),
}
# No good match in CoFID.
US = {171304: "Greek yoghurt, strained, whole milk", 170903: "Greek yoghurt, strained, low fat", 174832: "Almond milk, unsweetened", 172475: "Tofu, firm", 169248: "Iceberg lettuce", 171477: "Chicken breast, no skin, roasted"}


ADDED = re.compile(r"\badded[^,]*(vitamin|calcium|nutrient|ascorbic|thiamin)|vitamins? [^,]*added|fortified|enhanced|high vitamin|with vitamin|with calcium, sacch|with added [^,]*, vitamin|soymilk|(almond|rice|coconut) milk, |rice milk|almond milk|energy drink|instant breakfast|phosphorus, potassium, sodium, vitamin")
NOT_ADDED = re.compile(r"without added vitamins?[^,(]*|not fortified[^,]*|unfortified")


def tidy(v, d):
    return None if v is None else round(v, d)


def usda(path):
    """USDA foods, and the portion of every food (CoFID has none).

    US makers add other vitamins than UK makers. An added amount is left out (null), so the app never shows a US vitamin a UK shopper did not eat:
    - folate is the natural part only ("Folate, food")
    - a food with folic acid, or "enriched", has US flour or rice: no iron
    - a food with added vitamins or minerals in its name, a plant milk, an energy drink, or a breakfast cereal with folic acid: no calcium, iron, zinc, vitamin C, D or B12
    - plain milk "with added vitamin D": no vitamin D only
    """
    skip = {"Baby Foods", "American Indian/Alaska Native Foods", "Restaurant Foods", "Fast Foods"}
    brand = re.compile(r"\b[A-Z][A-Z'&.]{3,}\b")
    ids = [1087, 1089, 1090, 1092, 1095, 1162, 1114, 1178, 1187, None, 1103]
    rows, micro, portion = [], {}, {}
    for food in json.load(open(path))["SRLegacyFoods"]:
        key, group = food["fdcId"], food["foodCategory"]["description"]
        # cups and ounces mean little in a UK kitchen, so only pieces are kept: "1 medium", "1 slice", "1 large"
        pieces = [q for q in food.get("foodPortions", []) if 5 <= q.get("gramWeight", 0) <= 400 and q.get("amount", 1) == 1
                  and re.search(r"medium|large|slice|small|piece|fillet|egg|fruit|breast|tbsp", q.get("modifier", "")) and "cup" not in q.get("modifier", "")]
        best = min(pieces, key=lambda q: ("medium" not in q["modifier"], "tbsp" in q["modifier"], q.get("sequenceNumber", 99)), default=None)
        portion[key] = [re.sub(r"\s*\(.*|,? [\d/-]+\".*", "", f"{best.get('amount', 1):g} {best.get('modifier', '')}").strip(), round(best["gramWeight"], 1)] if best else ["", 0]
        text = re.sub(r"\s+", " ", food["description"]).strip()
        name = US.get(key, text.replace("Chicken, broilers or fryers, ", "Chicken, "))
        n = {x["nutrient"]["id"]: x.get("amount") for x in food["foodNutrients"]}
        if group in skip or brand.search(name) or not {1008, 1003, 1005, 1004} <= n.keys():
            continue
        fib = n.get(1079)
        rows.append([key, name, round(n[1008] or 0), round(n[1003] or 0, 1), round(max(0, (n[1005] or 0) - (fib or 0)), 1), round(n[1004] or 0, 1), tidy(fib, 1), *portion[key], int(key in US)])
        row, low = [n.get(i) for i in ids], text.lower()
        if (n.get(1186) or 0) > 0 or "enriched" in low.replace("unenriched", ""):
            row[FE] = None
        if ADDED.search(NOT_ADDED.sub("", low)) or (group == "Breakfast Cereals" and (n.get(1186) or 0) > 0):
            for i in ([D] if low.startswith("milk,") and "calcium" not in low else [CA, FE, ZN, C, D, B12]):
                row[i] = None
        if group == "Dairy and Egg Products" and re.search(r"^(milk|yogurt|beverage)", low) and (row[D] or 0) > 0.3:
            row[D] = None
        micro[key] = row
    return rows, micro, portion


def cofid(path, portion):
    """UK foods. "Tr" is a trace: 0. "N" is in the food, but the amount is not known: null."""
    book = openpyxl.load_workbook(path, read_only=True)

    def table(sheet):
        head, _, _, *rest = book[sheet].iter_rows(values_only=True)
        return {str(r[0]).strip(): dict(zip(head, r)) for r in rest if r[0]}

    def num(v):
        v = str(v).strip() if v is not None else ""
        return 0.0 if v == "Tr" else None if v in ("", "N") else float(v)

    main, minerals, vitamins = table("1.3 Proximates"), table("1.4 Inorganics"), table("1.5 Vitamins")
    rows, micro = [], {}
    for key, r in main.items():
        text = re.sub(r"\s+", " ", r["Food Name"]).strip().replace("chick pea", "chickpea")
        kcal, p, c, f = (num(r[x]) for x in ("Energy (kcal) (kcal)", "Protein (g)", "Carbohydrate (g)", "Fat (g)"))
        # "weighed with bone" or "weighed whole" counts grams nobody eats, and the food is also there without it
        if None in (kcal, p, c, f) or re.search(r"weighed (?:with|whole|as whole)|\binfant\b|\bhuman\b", text):
            continue
        starch, sugars = num(r["Starch (g)"]), num(r["Total sugars (g)"])
        if starch is None:
            starch = max(0, c - sugars) if sugars is not None else 0
        double = sum(num(r[x]) or 0 for x in ("Sucrose (g)", "Maltose (g)", "Lactose (g)"))
        c = max(0, c - starch * (1 - 1 / 1.10) - double * (1 - 1 / 1.05))
        # NSP, the older measure, is lower than the fibre on a label, so it only counts when it says "none"
        fib = num(r["AOAC fibre (g)"])
        if fib is None and num(r["NSP (g)"]) == 0:
            fib = 0
        name, *lend = UK.get(key, (text,))
        rows.append([key, name, round(kcal), round(p, 1), round(c, 1), round(f, 1), tidy(fib, 1), *(["", 0] if not lend else lend if len(lend) == 2 else portion[lend[0]]), int(key in UK)])
        m, v = minerals[key], vitamins[key]
        micro[key] = [num(m[x]) for x in ("Calcium (mg)", "Iron (mg)", "Magnesium (mg)", "Potassium (mg)", "Zinc (mg)")] + [num(v[x]) for x in ("Vitamin C (mg)", "Vitamin D (µg)", "Vitamin B12 (µg)", "Folate (µg)")] + [num(m["Iodine (µg)"]), num(m["Selenium (µg)"])]
    return rows, micro


us, us_micro, portions = usda(sys.argv[2])
uk, uk_micro = cofid(sys.argv[1], portions)
short = lambda v: None if v is None else int(v) if v == int(v) else float(f"{v:.3g}")
# the same name twice helps nobody: the UK food stays
taken = {r[1].lower() for r in uk}
us = [r for r in us if r[1].lower() not in taken]
rows = sorted(uk + us, key=lambda r: r[1].lower())
json.dump(rows, open("foods.json", "w"), separators=(",", ":"), ensure_ascii=False)
json.dump({k: [short(v) for v in r] for k, r in {**uk_micro, **{r[0]: us_micro[r[0]] for r in us}}.items()}, open("micro.json", "w"), separators=(",", ":"))
print(len(uk), "UK foods,", len(us), "USDA foods")
missing = (UK.keys() | US.keys()) - {r[0] for r in rows}
assert not missing, missing
