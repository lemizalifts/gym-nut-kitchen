/* The app opens from one complete copy on the device, so it opens at once, also with no signal, and never mixes files of two
   versions. A new version is downloaded in the background and shows the next time the app opens.
   BUILD is made from the files (node tools/stamp.js). The download is kept only when it matches, so a Wi-Fi login page or a
   half-finished release is never installed. */
const BUILD = "545f0006a94d";
const CACHE = "kitchen-" + BUILD;
const PICS = "kitchen-pics-2112ae96a4e3";   // the food photos seen on this device, also made by stamp.js: a changed photo starts a new cache
const SHELL = ["index.html", "privacy.html", "app.css", "config.js", "off/fixes.js", "food.js", "pics.js", "link.js", "store.js", "share.js", "brand.js", "plan.js", "home.js", "fx.js", "onboard.js", "onboard.css", "app.js", "vendor/zxing.min.js", "foods.json", "micro.json", "manifest.webmanifest",
  "icons/mark.svg", "icons/lockup.svg", "icons/training.svg", "icons/icon-192.png", "icons/favicon-32.png", "icons/apple-touch-icon.png",
  "fonts/barlow-condensed-latin-600-normal.woff2", "fonts/barlow-condensed-latin-700-normal.woff2", "fonts/dela-gothic-one-latin-400-normal.woff2",
  "fonts/inter-latin-400-normal.woff2", "fonts/inter-latin-500-normal.woff2", "fonts/inter-latin-600-normal.woff2"];
const full = u => new URL(u, self.location.href).href;
const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, "0")).join("");
async function fill() {
  const got = await Promise.all(SHELL.map(u => fetch(new Request(full(u), { cache: "reload" }))));
  const sums = await Promise.all(got.map(async r => hex(await crypto.subtle.digest("SHA-256", await r.clone().arrayBuffer()))));
  const build = hex(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(sums.join("")))).slice(0, 12);
  if (build !== BUILD) throw new Error("The files are not the ones of build " + BUILD);
  const c = await caches.open(CACHE);
  await Promise.all(SHELL.map((u, i) => c.put(full(u), got[i])));
}
self.addEventListener("install", e => e.waitUntil(fill().then(() => self.skipWaiting())));
// The gym app is on the same address and keeps its own copies: only old copies of this app are removed.
self.addEventListener("activate", e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith("kitchen-") && k !== CACHE && k !== PICS) await caches.delete(k);
  await self.clients.claim();
})()));
// A photo is kept when it is first shown. An answer that is not a picture, such as a Wi-Fi login page, is not kept.
async function photo(e, url) {
  const c = await caches.open(PICS).catch(() => null), kept = c && await c.match(url).catch(() => null); if (kept) return kept;
  const r = await fetch(e.request, { cache: "no-cache" }); if (c && r.ok && /^image\//.test(r.headers.get("content-type"))) e.waitUntil(c.put(url, r.clone()).catch(() => {}));
  return r;
}
self.addEventListener("fetch", e => {
  const url = e.request.url.split(/[?#]/)[0], page = e.request.mode === "navigate";
  if (e.request.method === "GET" && !page && url.startsWith(full("pics/"))) return e.respondWith(photo(e, url));
  if (e.request.method !== "GET" || !(page || SHELL.some(u => full(u) === url))) return;
  const kept = caches.open(CACHE).then(c => c.match(page && url !== full("privacy.html") ? full("index.html") : url));
  e.respondWith(kept.then(r => r || fetch(e.request)));
  // an update of the gym app, or a phone that is low on space, can remove the copy: make it again
  if (page) e.waitUntil(kept.then(r => r || fill()).catch(() => {}));
});
