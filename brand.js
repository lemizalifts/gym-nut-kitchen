/* Branded foods from Open Food Facts, and the barcode reader. */
(() => {
"use strict";
const OFF = "https://world.openfoodfacts.org", SRC = "Open Food Facts", FIELDS = "code,product_name,product_name_en,brands,nutriments,serving_quantity,serving_quantity_unit,categories_tags";
/* The digits of a real barcode, or "". The last digit checks the others, so a wrong read or a typing slip is caught.
   A 12-digit US code is the same product as the 13-digit code with a 0 in front, and so is a 14-digit code that starts with 0. */
const checks = s => (10 - [...s.slice(0, -1)].reverse().reduce((a, d, i) => a + d * (i % 2 ? 1 : 3), 0) % 10) % 10 === +s.at(-1);
function codeOf(text, short) {
  const s = String(text ?? "").replace(/[\s-]/g, ""); if (!/^(\d{8}|\d{12,14})$/.test(s)) return "";
  if (s.length === 8 && (short || !checks(s))) {   // the short US code (UPC-E) leaves zeros out of the 12-digit one
    const [n, a, b, c, d, e, z, k] = s, long = n + (z < 3 ? a + b + z + "0000" + c + d + e : z == 3 ? a + b + c + "00000" + d + e : z == 4 ? a + b + c + d + "00000" + e : a + b + c + d + e + "0000" + z) + k;
    return n < 2 && checks(long) ? "0" + long : "";
  }
  return !checks(s) ? "" : s.length === 12 ? "0" + s : s.length === 14 && s[0] === "0" ? s.slice(1) : s;
}
const num = v => (typeof v === "number" || (typeof v === "string" && v.trim())) && isFinite(+v) && +v >= 0 ? +v : null;
const one = v => v == null ? null : Math.round(v * 10) / 10;
function fromOff(p) {
  const n = p.nutriments || {}, code = codeOf(p.code), kj = num(n["energy-kj_100g"]), kcal = num(n["energy-kcal_100g"]) ?? (kj == null ? null : kj / 4.184);
  // "Mars Wrigley UK Ltd" is a company, not a name on the packet
  const brand = String(p.brands || "").split(",").map(b => b.replace(/^xx:/, "").trim()).find(b => b && !/\b(ltd|limited|plc|inc|llc|gmbh|services|s\.?a\.?|b\.?v|uk)\b/i.test(b)) || "", title = Food.spell(String(p.product_name_en || p.product_name || "").trim());
  if (!code || !title) return null;
  const food = { code, src: SRC, name: (brand && !title.toLowerCase().includes(brand.toLowerCase()) ? brand + " " : "") + title, kcal: kcal == null ? null : Math.round(kcal),
    p: one(num(n.proteins_100g)), c: one(num(n.carbohydrates_100g)), f: one(num(n.fat_100g)), fib: one(num(n.fiber_100g)) };
  food.name = [...food.name].slice(0, 80).join("");   // by whole characters: half an emoji can stop a save
  const g = num(p.serving_quantity);   // 100 is mostly a filler: a Twix has it too
  if (g >= 1 && g <= 1000 && g !== 100 && /^(g|ml|)$/i.test(p.serving_quantity_unit || "")) { food.por = "1 serving"; food.porG = one(g); }
  return dryFix(food, String(p.categories_tags || ""));
}
/* Some volunteers type the numbers of one serving in the place of the 100 g numbers. Crisps, biscuits, nuts and powders are almost dry, so
   100 g of them holds far more than 50 g of protein, carbs, fat and fibre. With less, the numbers are worked out again from the grams of
   the serving. When those grams do not fit, the numbers stay empty: no guess. */
const SNACK = /\b(crisps|quavers|wotsits|kit ?kat|pretzels?|popcorn|biscuits|cookies|crackers|whey protein|doritos|pringles|(salted|mixed|roasted) (nuts|cashews|almonds)|peanuts)\b/i;
const DRY = /\b(tortilla chips|corn chips|biscuit|cookie|oatcakes|(rice|corn) cakes|granola|muesli|corn ?flakes|almonds|cashews|pistachios|walnuts|pecans|hazelnuts|peanut butter|flapjacks?|wafers|chocolate|protein powder|whey|shortbread|digestives?|squares)\b/i;
const KIND = /en:(crisps|potato-crisps|corn-chips|tortilla-chips|popcorn|biscuits|crackers|chocolates|mueslis|granolas|breakfast-cereals|peanuts|almonds|cashew-nuts|protein-powders|puffed-rice-cakes|pretzels|cereal-bars|chocolate-candies|candies)(,|$)/;
const WET = /\bice|icecream|juice|\blolly|glac|gela[td]|helad|sorvete|\beis\b|pudim|tarta|hot ?cake|freeze|dazs|frozen|yog|skyr|kvarg|dessert|mousse|pudding|custard|cream|shake|smoothie|drink|\bmilk$|coffee|latte|cocoa|syrup|salsa|dip\b|sauce|soup|salad|hummus|mustard|curry|korma|chicken|chick.n|\bham\b|turkey|bacon|salmon|sweet ?corn|magnum|ganache|nugget|beef|pork|fish|cod\b|king prawn|shrimp|scampi|tuna|noodle|mac and|cheesecake|cake\b|gateau|roll\b|dough|bread|crumpet|porridge|overnight|bircher|pot\b|filling|apple|carrot|shot|balls|bar\b|mochi|konjac|seeds|quiche|swirl|nut roast|cauliflower popcorn|sober|mix$/i;
const solids = f => f.p + f.c + f.f + (f.fib || 0);
const per100 = f => Object.assign({}, f, { kcal: Math.round(f.kcal * 100 / f.porG) }, Object.fromEntries(["p", "c", "f", "fib"].map(k => [k, f[k] == null ? null : one(f[k] * 100 / f.porG)])));
function dryFix(f, tags) {
  if ([f.kcal, f.p, f.c, f.f].some(v => v == null) || f.kcal < 20 || solids(f) >= 50 || WET.test(f.name) && !/\b(crisps|pringles|cream crackers)\b/i.test(f.name)) return f;
  if (f.porG <= 50 && (SNACK.test(f.name) || DRY.test(f.name) || KIND.test(tags))) { const x = per100(f), s = solids(x); if (s >= 78 && s <= 106 && x.kcal > 280 && x.kcal <= 720) return x; }
  return SNACK.test(f.name) && !(f.porG > 100) ? Object.assign(f, { kcal: null, p: null, c: null, f: null, fib: null }) : f;
}
/* Volunteers type this data in, so some of it is wrong. Protein and carbs give about 4 kcal a gram, fat 9 and fibre 2:
   when that is far from the calories, the person is asked to look at the label. Alcohol and sweeteners also differ. */
function odd(f) {
  if ([f.kcal, f.p, f.c, f.f].some(v => v == null)) return "missing";
  if (f.kcal > 900 || f.p + f.c + f.f > 101) return "odd";
  const made = 4 * f.p + 4 * f.c + 9 * f.f + 2 * (f.fib || 0); return Math.abs(made - f.kcal) > Math.max(40, f.kcal * .25) ? "odd" : "";
}
async function ask(path, tries = 1) {
  let r; try { r = await fetch(OFF + path, { credentials: "omit", referrerPolicy: "no-referrer", signal: AbortSignal.timeout(15000) }); } catch (_) { throw { code: "offline" }; }
  if (r.status === 404) return {};
  // its search says "busy" about half the time, and mostly answers a moment later
  if (r.status >= 500 && tries > 1) { await new Promise(ok => setTimeout(ok, 1500)); return ask(path, tries - 1); }
  if (!r.ok) throw { code: "busy" };
  try { return await r.json(); } catch (_) { throw { code: r.headers.get("content-type")?.includes("json") ? "busy" : "offline" }; }
}
const byCode = async code => { const j = await ask(`/api/v2/product/${code}.json?fields=${FIELDS}`, 2); return j.product ? fromOff(Object.assign({}, j.product, { code })) : null; };
// Open Food Facts allows 10 searches a minute, so this runs on a tap and never while a person types.
const byName = async text => { const j = await ask("/cgi/search.pl?" + new URLSearchParams({ search_terms: text, search_simple: 1, action: "process", json: 1, page_size: 24, fields: FIELDS }), 3);
  const seen = new Set(); return (Array.isArray(j.products) ? j.products : []).slice(0, 24).map(p => { try { return fromOff(p); } catch (_) { return null; } }).filter(f => f && f.kcal != null && !seen.has(f.code) && seen.add(f.code)); };

/* ---- camera ---- */
const FORMATS = ["ean_13", "ean_8", "upc_a", "upc_e", "qr_code"];
/* A QR code counts only when it holds a recipe of this app. */
const seenAs = (text, short) => codeOf(text, short) || (/#got\/[\w-]+$/.exec(text) || [""])[0];
let lib = null;
const loadLib = () => lib || (lib = new Promise((ok, no) => { const s = document.createElement("script"); s.src = "vendor/zxing.min.js"; s.onload = () => ok(globalThis.ZXing); s.onerror = () => { lib = null; no({ code: "reader" }); }; document.head.append(s); }));
// iPhone browsers and Firefox have no reader of their own. ZXing cannot read the short US code (UPC-E): the person types it.
async function reader() {
  try { if ("BarcodeDetector" in globalThis && (await BarcodeDetector.getSupportedFormats()).includes("ean_13")) {
    const can = await BarcodeDetector.getSupportedFormats(), d = new BarcodeDetector({ formats: FORMATS.filter(f => can.includes(f)) }); let other = null;
    return async canvas => { if (other) return other(canvas); try { const r = (await d.detect(canvas))[0]; return r && seenAs(r.rawValue, r.format === "upc_e"); } catch (_) { other = await zxing(); } };   // some phones list a reader that does not work
  } } catch (_) {}
  return zxing();
}
async function zxing() {
  const Z = await loadLib(), F = Z.BarcodeFormat, r = new Z.MultiFormatReader();
  r.setHints(new Map([[Z.DecodeHintType.POSSIBLE_FORMATS, [F.EAN_13, F.EAN_8, F.UPC_A, F.QR_CODE]], [Z.DecodeHintType.TRY_HARDER, true]]));
  return async canvas => { try { return seenAs(r.decodeWithState(new Z.BinaryBitmap(new Z.HybridBinarizer(new Z.HTMLCanvasElementLuminanceSource(canvas)))).getText()); } catch (_) { return ""; } };
}
/* Reads from the camera until found(code) is called once. Gives back a function that stops it. */
function scan(video, found, failed) {
  let stream = null, off = false;
  const stop = () => { off = true; stream?.getTracks().forEach(t => t.stop()); video.srcObject = null; };
  (async () => {
    if (!navigator.mediaDevices?.getUserMedia) throw { name: "NotFoundError" };
    const read = await reader();
    if (off) return;
    stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment", width: { ideal: 1280 } }, audio: false });
    if (off) return stop();
    const lost = () => { if (!off) { stop(); failed("The camera stopped. Open this window again, or type the number."); } };
    stream.getTracks()[0].addEventListener("ended", lost); video.srcObject = stream; await video.play();
    const canvas = document.createElement("canvas"), g = canvas.getContext("2d", { willReadFrequently: true });
    let last = "", turn = 0;
    while (!off) {
      const w = video.videoWidth, h = video.videoHeight;
      if (w) {   // the middle of the picture is enough, and faster
        // each third look takes a square for a recipe code, in another size each time: one size alone can miss a code that another size reads
        const sq = ++turn % 3 === 0, side = Math.min(w, h), cw = sq ? side : Math.round(w * .9), ch = sq ? side : Math.round(h * .5), k = Math.min(1, (sq ? [720, 560, 640, 480][turn / 3 % 4] : 900) / cw); canvas.width = cw * k; canvas.height = ch * k; g.drawImage(video, (w - cw) / 2, (h - ch) / 2, cw, ch, 0, 0, canvas.width, canvas.height);
        const code = await read(canvas);
        if (code && (code === last || code[0] === "#") && !off) { stop(); return found(code); }   // two reads of a barcode must agree
        if (code || !sq) last = code;
      }
      await new Promise(ok => setTimeout(ok, 120));
    }
  })().catch(e => { if (off) return; stop(); failed(e && e.name === "NotAllowedError" ? "The app has no permission to use the camera. Allow it in your browser settings, or type the number." : e && e.code === "reader" ? "The barcode reader did not load. Type the number." : e && e.name === "NotReadableError" ? "Another app is using the camera. Close it, or type the number." : "No camera was found. Type the number."); });
  return stop;
}
/* The dark squares of a QR code, as one SVG path with a border of 3 squares. reads = in how many of 3 sizes the app reads its own code:
   about 1 code in 25 has a pattern that ZXing takes for a corner, and no camera angle helps then. */
async function qr(text) {
  const Z = await loadLib(), T = Z.EncodeHintType, m = new Z.QRCodeWriter().encode(text, Z.BarcodeFormat.QR_CODE, 0, 0, new Map([[T.MARGIN, 3], [T.ERROR_CORRECTION, Z.QRCodeDecoderErrorCorrectionLevel.L]])), n = m.getWidth(); let d = "";
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (m.get(x, y)) { const from = x; while (x < n && m.get(x, y)) x++; d += `M${from} ${y}h${x - from}v1h${from - x}z`; }
  const reads = [4, 5.3, 6.1].filter(k => {
    const w = Math.ceil(n * k), l = new Uint8ClampedArray(w * w); for (let i = 0; i < l.length; i++) l[i] = m.get(Math.floor(i % w / k), Math.floor(Math.floor(i / w) / k)) ? 40 : 210;
    try { return new Z.QRCodeReader().decode(new Z.BinaryBitmap(new Z.HybridBinarizer(new Z.RGBLuminanceSource(l, w, w)))).getText() === text; } catch (_) { return false; }
  }).length;
  return { n, d, reads };
}
globalThis.Brand = { qr, SRC, codeOf, fromOff, per100, dryFix, odd, byCode, byName, scan };
})();
