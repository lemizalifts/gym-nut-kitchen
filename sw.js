// Network first, so an update shows at once. The copy on the phone is used with no signal, or after 2.5 seconds.
const CACHE = "kitchen-1";
const SHELL = ["./", "index.html", "app.css", "config.js", "food.js", "store.js", "app.js", "foods.json", "manifest.webmanifest",
  "icons/mark.svg", "icons/lockup.svg", "icons/icon-192.png", "icons/favicon-32.png", "icons/apple-touch-icon.png",
  "fonts/barlow-condensed-latin-600-normal.woff2", "fonts/barlow-condensed-latin-700-normal.woff2", "fonts/dela-gothic-one-latin-400-normal.woff2",
  "fonts/inter-latin-400-normal.woff2", "fonts/inter-latin-500-normal.woff2", "fonts/inter-latin-600-normal.woff2"];
// A Wi-Fi login page can answer any file with a web page. It is never kept in place of an app file.
const ours = async (url, r) => {
  if (!r.ok || r.redirected) return false;
  const html = /text\/html/.test(r.headers.get("content-type") || "");
  return /\/$|\.html$/.test(new URL(url).pathname) ? html && /src="store\.js"/.test(await r.clone().text()) : !html;
};
self.addEventListener("install", e => e.waitUntil((async () => {
  const c = await caches.open(CACHE);
  await Promise.all(SHELL.map(async u => { const url = new URL(u, location.href).href, r = await fetch(new Request(url, { cache: "reload" })); if (!await ours(url, r)) throw new Error("not an app file: " + u); await c.put(url, r); }));
  await self.skipWaiting();
})()));
// The gym app is on the same address and keeps its own copies: only old copies of this app are removed.
self.addEventListener("activate", e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith("kitchen-") && k !== CACHE) await caches.delete(k);
  await self.clients.claim();
})()));
self.addEventListener("fetch", e => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin) return;
  const copy = async () => { const c = await caches.open(CACHE); return await c.match(e.request) || (e.request.mode === "navigate" ? c.match(new URL("index.html", location.href).href) : undefined); };
  const net = fetch(e.request.url, { cache: "no-cache", credentials: "same-origin" }).then(async r => { if (!await ours(url.href, r)) return await copy() || r; const c = await caches.open(CACHE); await c.put(e.request, r.clone()); return r; });
  e.waitUntil(net.catch(() => {}));
  e.respondWith(new Promise(done => {
    const t = setTimeout(async () => { const r = await copy(); if (r) done(r); }, 2500);
    net.then(r => { clearTimeout(t); done(r); }, async () => { clearTimeout(t); done(await copy() || Response.error()); });
  }));
});
