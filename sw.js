/* The app opens from one complete copy on the device, so it opens at once, also with no signal, and never mixes files of two
   versions. A new version is downloaded in the background and shows the next time the app opens.
   BUILD is made from the files (node tools/stamp.js). The download is kept only when it matches, so a Wi-Fi login page or a
   half-finished release is never installed. */
const BUILD = "715e1c108c47";
const CACHE = "kitchen-" + BUILD;
const SHELL = ["index.html", "app.css", "config.js", "food.js", "store.js", "brand.js", "plan.js", "app.js", "vendor/zxing.min.js", "foods.json", "micro.json", "manifest.webmanifest",
  "icons/mark.svg", "icons/lockup.svg", "icons/icon-192.png", "icons/favicon-32.png", "icons/apple-touch-icon.png",
  "fonts/barlow-condensed-latin-600-normal.woff2", "fonts/barlow-condensed-latin-700-normal.woff2", "fonts/dela-gothic-one-latin-400-normal.woff2",
  "fonts/inter-latin-400-normal.woff2", "fonts/inter-latin-500-normal.woff2", "fonts/inter-latin-600-normal.woff2"];
const full = u => new URL(u, self.location.href).href;
const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, "0")).join("");
self.addEventListener("install", e => e.waitUntil((async () => {
  const got = await Promise.all(SHELL.map(u => fetch(new Request(full(u), { cache: "reload" }))));
  const sums = await Promise.all(got.map(async r => hex(await crypto.subtle.digest("SHA-256", await r.clone().arrayBuffer()))));
  const build = hex(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(sums.join("")))).slice(0, 12);
  if (build !== BUILD) throw new Error("The files are not the ones of build " + BUILD);
  const c = await caches.open(CACHE);
  await Promise.all(SHELL.map((u, i) => c.put(full(u), got[i])));
  await self.skipWaiting();
})()));
// The gym app is on the same address and keeps its own copies: only old copies of this app are removed.
self.addEventListener("activate", e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith("kitchen-") && k !== CACHE) await caches.delete(k);
  await self.clients.claim();
})()));
self.addEventListener("fetch", e => {
  const url = e.request.url.split(/[?#]/)[0], page = e.request.mode === "navigate";
  if (e.request.method !== "GET" || !(page || SHELL.some(u => full(u) === url))) return;
  e.respondWith((async () => await (await caches.open(CACHE)).match(page ? full("index.html") : url) || fetch(e.request))());
});
