/* node tools/live-check.js   Checks the live app after a release (.github/workflows/live-check.yml). Exit 1 = the live app is not right.
   1. Waits until every file on the site equals the newest commit on main. Without BEFORE (the commit before the release),
      off/ (121 MB) is left out; with it, the off/ files that the release changed are compared too.
   2. Opens the app as a new person on a phone and a computer, then once more with no signal. */
const { chromium } = require("playwright"), { execFileSync } = require("child_process"), { createHash } = require("crypto"), path = require("path");
const SITE = process.env.SITE || "https://lemizalifts.github.io/gym-nut-kitchen/", MAIN = process.env.MAIN || "origin/main";
const LIMIT = +process.env.LIMIT || 660;   // seconds: GitHub lets a cache keep an old file for 600
const raw = (...a) => execFileSync("git", ["-c", "core.quotePath=false", ...a], { cwd: path.join(__dirname, ".."), maxBuffer: 1 << 28 });
const git = (...a) => raw(...a).toString().split("\n").filter(Boolean), wait = s => new Promise(ok => setTimeout(ok, s * 1000));
const version = b => (/^  version: "([\d.]+)"/m.exec(b) || [])[1];
const get = async f => { const r = await fetch(SITE + encodeURI(f) + "?live=" + Date.now(), { signal: AbortSignal.timeout(20000) }); if (!r.ok) throw new Error(`${f} answers ${r.status}`); return Buffer.from(await r.arrayBuffer()); };
const blob = b => createHash("sha1").update(`blob ${b.length}\0`).update(b).digest("hex");   // the id that git gives a file
const changed = tip => /^[0-9a-f]*[1-9a-f][0-9a-f]*$/.test(process.env.BEFORE || "") ? git("diff", "--name-only", "--diff-filter=d", process.env.BEFORE, tip, "--", "off") : [];

async function released() {
  let tip, from, files, why;
  for (;; await wait(5)) {
    if (MAIN.startsWith("origin/")) try { raw("fetch", "-q", "origin", MAIN.slice(7)); } catch (e) { console.log("git fetch failed, the next round tries again"); }
    const now = git("rev-parse", MAIN)[0];
    if (now !== tip) { tip = now; from = Date.now(); const off = changed(tip); files = git("ls-tree", "-r", tip).map(l => l.split(/[ \t]/)).map(([, , id, ...f]) => [f.join(" "), id]).filter(([f]) => !/^\.|^off\//.test(f) || off.includes(f)); }
    const want = version(raw("show", tip + ":config.js")), s = Math.round((Date.now() - from) / 1000);
    try {
      const live = version(await get("config.js"));
      if (live !== want) why = `the live version is ${live}, main has ${want}`;
      else {
        const old = [], todo = [...files];
        await Promise.all(Array.from({ length: 16 }, async () => { for (let x; (x = todo.pop());) if (blob(await get(x[0])) !== x[1]) old.push(x[0]); }));
        if (!old.length) { console.log(`PASS version ${want} is live after ${s} s: ${files.length} files equal ${tip.slice(0, 7)}`); return want; }
        why = `version ${want} is live, but ${old.length} files differ from ${tip.slice(0, 7)}: ${old.slice(0, 8).join(", ")}`;
      }
    } catch (e) { why = String(e.message).split("\n")[0]; }
    if (s > LIMIT) { console.log(`FAIL not live after ${s} s: ${why}`); return ""; }
  }
}

async function opens(b, name, viewport, want) {
  const ctx = await b.newContext({ viewport }), page = await ctx.newPage(), bad = [];
  page.on("pageerror", e => bad.push(String(e)));
  const look = async when => {
    const v = await page.evaluate(() => KITCHEN.version), first = await page.waitForFunction(() => document.querySelector("#ob")?.shadowRoot?.querySelector("h2")?.getBoundingClientRect().height, null, { timeout: 15000 }).catch(() => null);
    if (v !== want) bad.push(`${when}: version ${v}`); if (!first) bad.push(`${when}: the first question does not show`);
  };
  try {
    await page.goto(SITE, { timeout: 60000 }); await look("open");
    await page.waitForFunction(() => navigator.serviceWorker.controller, null, { timeout: 60000 });   // the offline copy installs only when its files match
    await ctx.setOffline(true); await page.reload(); await look("no signal");
  } catch (e) { bad.push(String(e.message).split("\n")[0]); }
  console.log(`${bad.length ? "FAIL" : "PASS"} ${name}: opens, and opens with no signal${bad.length ? "  " + bad.join(" | ") : ""}`);
  await ctx.close(); return !bad.length;
}

(async () => {
  const want = await released(); if (!want) process.exit(1);
  const b = await chromium.launch(), ok = [await opens(b, "phone", { width: 390, height: 844 }, want), await opens(b, "computer", { width: 1366, height: 768 }, want)];
  await b.close(); process.exit(ok.every(Boolean) ? 0 : 1);
})();
