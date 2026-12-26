/* Food motion. Fx.calm() is true when the person wants less motion: then nothing here moves. */
globalThis.Fx = (() => {
  const OUT = "cubic-bezier(.2,.8,.2,1)", IN = "cubic-bezier(.5,0,.8,.5)", box = e => e.getBoundingClientRect(), seen = r => r.height > 0 && r.bottom > 0 && r.top < innerHeight;
  const Fx = { calm: () => true };
  const el = (cls, host = document.body) => { const e = document.createElement("div"); e.className = cls; e.setAttribute("aria-hidden", "true"); host.append(e); return e; };
  const gone = (a, e) => a.finished.then(() => e.remove(), () => e.remove());

  /* The amount as a scale that you pull. The browser scrolls it, so it glides as the rest of the phone does. */
  Fx.ruler = (host, max, marks, pull) => {
    /* The names of the sizes, or S M L when they do not fit side by side. When that does not fit either, only the usual one, which is the first. */
    const PX = 6, fits = xs => xs.every((a, i) => xs.every((b, k) => k <= i || Math.abs(a.g - b.g) * PX > 26 + (a.text.length + b.text.length) * (a.text.length > 1 ? 4 : 0))), short = marks.map(m => ({ ...m, text: m.text[0].toUpperCase() }));
    marks = fits(marks) ? marks : marks.every(m => m.size) && fits(short) ? short : marks.slice(0, 1);
    const step = max > 1000 ? 100 : 50; let mine = false;
    host.innerHTML = `<div class="sc" tabindex="-1"><div class="in2"><div class="tk" style="width:${max * PX}px">${Array.from({ length: max / step + 1 }, (_, i) => i * step).filter(g => marks.every(m => Math.abs(g - m.g) * PX > 24 + m.text.length * 4)).map(g => `<b style="left:${g * PX}px">${g}</b>`).join("")}${marks.map(m => `<b class="pot" style="left:${m.g * PX}px"></b>`).join("")}</div></div></div>`;
    host.querySelectorAll(".pot").forEach((e, i) => { e.textContent = marks[i].text; });
    const sc = host.firstElementChild;
    for (const t of ["pointerdown", "touchstart", "wheel"]) sc.addEventListener(t, () => { mine = true; }, { passive: true });
    sc.onscroll = () => { if (mine) pull(Math.max(1, Math.min(max, Math.round(sc.scrollLeft / PX)))); };
    return g => { mine = false; sc.scrollLeft = Math.min(max, g || 0) * PX; };
  };

  /* A food goes into its meal. */
  Fx.fly = (name, from, to) => {
    if (Fx.calm() || !to || !seen(from)) return;
    const f = el("fly"), i = document.createElement("div"); i.className = "flyn"; i.textContent = name; f.append(i);
    const b = box(to), x0 = from.left - 8, x1 = b.left + b.width / 2 - i.offsetWidth / 2, y1 = b.top + b.height / 2 - i.offsetHeight / 2, y0 = Math.min(from.top, innerHeight - 60);
    f.animate([{ transform: `translateX(${x0}px)` }, { transform: `translateX(${x1}px)` }], { duration: 430, easing: "cubic-bezier(.3,.2,.4,1)", fill: "both" });
    gone(i.animate([{ transform: `translateY(${y0}px)` }, { transform: `translateY(${y1 - 26}px) scale(.8)`, offset: .72, easing: IN }, { transform: `translateY(${y1}px) scale(.3)`, opacity: 1, offset: .97 }, { transform: `translateY(${y1}px) scale(.25)`, opacity: 0 }], { duration: 430, easing: "cubic-bezier(.2,.7,.4,1)", fill: "both" }), f);
    to.animate([{ transform: "none" }, { transform: "scale(1.1,.82)", offset: .3 }, { transform: "scale(.96,1.1)", offset: .6 }, { transform: "none" }], { duration: 340, delay: 390, easing: "ease-out" });
  };

  /* The bars of a scanned barcode become the 4 numbers of the food. */
  Fx.bars = (from, dlg) => {
    const ts = [...dlg.querySelectorAll("#sum .tiles div")]; if (Fx.calm() || !ts.length) return;
    dlg.getAnimations({ subtree: true }).forEach(a => a.finish()); dlg.scrollTop = 0;
    const wrap = el("bars", dlg), rs = ts.map(box), BITS = "1101001100101101110010110011101001101011001110010110100110", runs = [...BITS.matchAll(/1+/g)], u = from.width * .6 / BITS.length, h = from.height * .3, per = Math.ceil(runs.length / 4);
    runs.forEach((r, i) => { const q = Math.min(3, Math.floor(i / per)), T = rs[q], w = T.width / Math.min(per, runs.length - q * per), e = document.createElement("i"); wrap.append(e);
      e.animate([{ transform: `translate(${from.left + from.width * .2 + r.index * u}px,${from.top + from.height * .35}px) scale(${r[0].length * u / 10},${h / 10})` }, { transform: `translate(${T.left + (i - q * per) * w}px,${T.top}px) scale(${(w + .6) / 10},${T.height / 10})` }], { duration: 440, delay: i * 7, easing: "cubic-bezier(.45,.05,.2,1)", fill: "both" }); });
    ts.forEach((t, i) => [...t.children].forEach(x => x.animate([{ opacity: 0, transform: "translateY(6px)" }, { opacity: 1, transform: "none" }], { duration: 200, delay: 560 + i * 35, easing: OUT, fill: "backwards" })));
    gone(wrap.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 200, delay: 560, fill: "forwards" }), wrap);
  };

  /* The foods of a meal stack up and go to the Meals tab. */
  Fx.pack = (rows, tab) => {
    const all = rows.map(e => [e, box(e)]).filter(([, r]) => seen(r)).slice(0, 6); if (Fx.calm() || !all.length || !tab) return;
    const T = box(tab), tx = T.left + T.width / 2, ty = T.top + T.height / 2, cy = all.reduce((n, [, r]) => n + r.top + r.height / 2, 0) / all.length;
    all.forEach(([e, r], i) => { const c = el("fly pk"), my = cy - r.height / 2 + (i - 1) * 7, rot = [-3, 2, -1][i % 3], end = `translate(${tx - r.width / 2}px,${ty - r.height / 2}px)`, k = e.cloneNode(true); k.tabIndex = -1; c.style.width = r.width + "px"; c.append(k);
      gone(c.animate([{ transform: `translate(${r.left}px,${r.top}px)` }, { transform: `translate(${r.left}px,${r.top - 6}px) scale(1.02)`, offset: .2 }, { transform: `translate(${r.left}px,${my}px) scale(.72) rotate(${rot}deg)`, offset: .55, easing: "cubic-bezier(.5,0,.7,.4)" }, { transform: `${end} scale(.07) rotate(${rot}deg)`, opacity: 1, offset: .97 }, { transform: `${end} scale(.05)`, opacity: 0 }], { duration: 860, delay: i * 25, easing: "cubic-bezier(.4,0,.3,1)", fill: "both" }), c); });
    tab.animate([{ transform: "none" }, { transform: "scale(1.35,1.1) translateY(2px)", offset: .35 }, { transform: "rotate(18deg)", offset: .65 }, { transform: "none" }], { duration: 420, delay: 830, easing: "ease-out" });
  };

  Fx.roll = (nums, on = () => true) => { if (!Fx.calm()) nums.forEach((e, i) => { if (on(i)) e.animate([{ transform: "translateY(55%)", opacity: 0 }, { transform: "none", opacity: 1 }], { duration: 220, delay: i % 4 * 22, easing: OUT, fill: "backwards" }); }); };
  /* The totals of a day move from what they were to what they are. */
  let was = null;
  Fx.totals = (tot, day) => {
    const nums = [...tot.querySelectorAll("b")], bars = [...tot.querySelectorAll(".mix i")], now = { day, n: nums.map(e => e.textContent), s: bars.map(e => e.style.transform) }, old = was; was = now;
    if (Fx.calm() || !old || old.day !== day) return;
    Fx.roll(nums, i => old.n[i] !== now.n[i]);
    bars.forEach((e, i) => { if (old.s[i] !== now.s[i]) e.animate([{ transform: old.s[i] || "scaleX(0)" }, { transform: now.s[i] }], { duration: 420, easing: "cubic-bezier(.3,1.15,.4,1)" }); });
  };

  /* The water of the day stands inside its number. It rises more slowly with each glass and never reaches the top. A finger tilts it. */
  const WAVE = '<path fill="#8ADADA" d="M0 12q50-12 100 0t100 0 100 0 100 0 100 0 100 0 100 0 100 0v300H0z"/><path fill="#37B6BD" d="M0 20q50 10 100 0t100 0 100 0 100 0 100 0 100 0 100 0 100 0v300H0z"/>';
  let w = null;
  Fx.water = (host, day) => {
    if (!host) return void (w = null);
    const ml = +host.dataset.ml, l = ml / 1000, text = l.toFixed(l < 10 ? 2 : 1) + " L", goal = ml ? 72 - 70 * (1 - 1 / (1 + ml / 1250)) : 120;
    host.innerHTML = `<svg viewBox="0 12 320 92" aria-hidden="true"><defs><clipPath id="nc"><text x="2" y="98">${text}</text></clipPath></defs><text class="nb" x="2" y="98">${text}</text><g clip-path="url(#nc)"><g class="nw">${WAVE}</g></g><text class="no" x="2" y="98">${text}</text></svg>`;
    const nw = host.querySelector(".nw"), more = w && w.day === day ? ml - w.ml : 0;
    if (!w || w.day !== day || Fx.calm()) w = { y: goal, vy: 0, x: 0, e: 0, tilt: 0, vt: 0, aim: 0, turn: 1 };
    const s = w; s.day = day; s.ml = ml;
    const put = () => nw.setAttribute("transform", `translate(${(-200 + Math.sin(s.x) * 60).toFixed(1)} ${s.y.toFixed(1)}) rotate(${s.tilt.toFixed(2)} 360 0) scale(1 ${(.6 + s.e).toFixed(2)})`);
    let id = 0, last = 0;
    const step = now => { id = 0; if (!nw.isConnected) return; const d = last ? Math.min(2.5, (now - last) / 16.67) : 1; last = now;
      s.vy += (goal - s.y) * .04 * d; s.vy *= Math.pow(.86, d); s.y += s.vy * d; s.vt += (s.aim - s.tilt) * .06 * d; s.vt *= Math.pow(.92, d); s.tilt += s.vt * d; s.aim *= Math.pow(.88, d); s.x += (.02 + s.e * .07) * d; s.e *= Math.pow(.98, d); put();
      if (s.e > .02 || Math.abs(goal - s.y) > .3 || Math.abs(s.tilt) > .05 || Math.abs(s.vt) > .01) wake(); else last = 0; };
    const wake = () => { if (!id) id = requestAnimationFrame(step); };
    put(); if (Fx.calm()) return;
    if (more) { s.e = more > 0 ? 1 : .5; s.vt += .7 * (s.turn = -s.turn); }
    wake();
    let x0 = null; host.onpointerdown = e => { x0 = e.clientX; host.setPointerCapture(e.pointerId); }; host.onpointerup = host.onpointercancel = () => { x0 = null; };
    host.onpointermove = e => { if (x0 == null) return; s.aim = Math.max(-14, Math.min(14, s.aim + (e.clientX - x0) * .5)); x0 = e.clientX; s.e = Math.min(1, s.e + .02); wake(); };
  };

  /* A row that does its work when it is pulled to the right. Up and down still scrolls the page. */
  Fx.swipe = (host, sel, done) => {
    let row = null, x0 = 0, y0 = 0, dx = 0, on = false;
    const end = ok => { const e = row, d = dx, was = on; row = null; dx = 0; on = false; if (!e || !was) return; e.style.transform = ""; if (ok && d > 90) return done(); if (!Fx.calm()) e.animate([{ transform: `translateX(${d}px)` }, { transform: "none" }], { duration: 260, easing: OUT }); };
    host.addEventListener("pointerdown", e => { row = e.isPrimary && e.button === 0 ? e.target.closest(sel) : null; x0 = e.clientX; y0 = e.clientY; dx = 0; on = false; });
    host.addEventListener("pointermove", e => { if (!row) return; const x = e.clientX - x0; if (!on) { if (Math.abs(e.clientY - y0) > 10) return void (row = null); if (x < 8) return; on = true; row.setPointerCapture(e.pointerId); } dx = Math.max(0, Math.min(150, x)); row.style.transform = `translateX(${dx}px)`; });
    host.addEventListener("pointerup", () => end(true)); host.addEventListener("pointercancel", () => end(false));
  };

  /* A row that slides to the left. A short slide shows the button behind it, a long slide does the work of that button. */
  Fx.slide = (host, sel, done) => {
    const W = 84; let row = null, was = 0, x0 = 0, y0 = 0, dx = 0, on = false, stop = 0; const shut = keep => { for (const e of host.querySelectorAll(sel)) if (e !== keep && e.dataset.out) back(e); }, back = e => { delete e.dataset.out; e.style.transform = ""; setTimeout(() => { if (!e.dataset.out && e !== row) e.parentNode?.classList.remove("on"); }, 220); };
    const end = ok => { const e = row; row = null; if (!e || !on) return; stop = Date.now(); e.style.transition = ""; const far = e.parentNode.classList.contains("far"); e.parentNode.classList.remove("far"); if (ok && far) { back(e); return done(e); }
      if (ok && dx < -W / 2) { e.dataset.out = 1; e.style.transform = `translateX(-${W}px)`; } else back(e); };
    host.addEventListener("pointerdown", e => { row = e.isPrimary && e.button === 0 ? e.target.closest(sel) : null; if (!e.target.closest(".slb")) shut(row); x0 = e.clientX; y0 = e.clientY; dx = 0; on = false; was = row && row.dataset.out ? W : 0; });
    host.addEventListener("pointermove", e => { if (!row) return; const x = e.clientX - x0; if (!on) { if (Math.abs(e.clientY - y0) > 10) return void (row = null); if (x > -8 && !(was && x > 8)) return; on = true; row.parentNode.classList.add("on"); row.setPointerCapture(e.pointerId); } dx = Math.min(0, x - was); row.style.transition = "none"; row.style.transform = `translateX(${dx}px)`; row.parentNode.classList.toggle("far", dx < -row.offsetWidth * .55); });
    host.addEventListener("pointerup", () => end(true)); host.addEventListener("pointercancel", () => end(false));
    host.addEventListener("click", e => { const r = e.target.closest(sel); if (!r) return; if (Date.now() - stop < 350) e.stopPropagation(); else if (r.dataset.out) { e.stopPropagation(); shut(); } }, true);
  };

  /* A deleted food breaks into crumbs. change() makes the real change at once. With back, the crumbs go together again. */
  const spots = () => new Map([...document.querySelectorAll("#view .f4,#view .nd,#view .notes")].map(e => [e.dataset.id || e.getAttribute("aria-label") || e.className, e]));
  Fx.crumbs = (find, change, back) => {
    const tops = new Map([...spots()].map(([k, e]) => [k, box(e).top])); let row = find(), r = row && box(row); const ghost = !back && row && row.cloneNode(true), bits = !back && row ? parts(row) : null;
    change(); if (Fx.calm()) return; if (back) { row = find(); r = row && box(row); } if (!row || !seen(r)) return;
    const nds = new Map(); for (const [k, e] of spots()) { if (!tops.has(k) || e === row) continue; const p = e.closest(".nd"), d = tops.get(k) - box(e).top - (e !== p && nds.get(p) || 0); if (e === p) nds.set(e, d); if (d) e.animate([{ transform: `translateY(${d}px)` }, { transform: "none" }], { duration: 260, delay: back ? 0 : 160, easing: OUT, fill: "backwards" }); }
    if (back) row.animate([{ opacity: 0 }, { opacity: 0, offset: .8 }, { opacity: 1 }], 640);
    else { const g = el("fly gh"); g.style.cssText = `left:${r.left}px;top:${r.top}px;width:${r.width}px`; ghost.tabIndex = -1; g.append(ghost); gone(g.animate([{ clipPath: "inset(0)" }, { clipPath: "inset(0 0 0 100%)" }], { duration: 220, fill: "forwards" }), g); }
    draw(bits || parts(row), back);
  };
  function parts(row) {
    const r = box(row), P = [], rg = document.createRange();
    for (const e of [row.querySelector("span"), ...row.querySelectorAll("b")]) { rg.selectNodeContents(e); const q = rg.getBoundingClientRect(), n = Math.min(70, q.width * q.height / 34);
      for (let i = 0; i < n; i++) { const x = q.left + Math.random() * q.width; P.push({ x, y: q.top + 2 + Math.random() * Math.max(0, q.height - 4), d: (x - r.left) / r.width * 13, vx: (Math.random() - .35) * 2.2, vy: -Math.random() * 2.4, r: (Math.random() - .5) * .3, s: 2 + Math.random() * 3.6, c: ["#C98B4B", "#8A5A2B", "#E2B877", "#5B3A1B"][i % 4] }); } }
    return P;
  }
  function draw(P, back) {
    const cv = document.createElement("canvas"), g = cv.getContext("2d"), k = Math.min(2, devicePixelRatio || 1), END = 51; cv.className = "fly"; cv.setAttribute("aria-hidden", "true"); cv.width = innerWidth * k; cv.height = innerHeight * k; cv.style.cssText = "width:100vw;height:100vh"; document.body.append(cv); let t0 = 0;
    const tick = now => { t0 ||= now; const T0 = (now - t0) / 16.67; if (T0 > END) return cv.remove(); const T = back ? END - T0 * 1.3 : T0; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cv.width, cv.height); if (T < 0) return cv.remove();
      for (const q of P) { const t = back ? Math.max(0, T - q.d) : T - q.d; if (t < 0 || t > 38) continue; g.globalAlpha = t > 26 ? 1 - (t - 26) / 12 : 1; g.fillStyle = q.c; g.setTransform(k, 0, 0, k, (q.x + q.vx * t) * k, (q.y + q.vy * t + .16 * t * t) * k); g.rotate(q.r * t); g.fillRect(-q.s / 2, -q.s / 2, q.s, q.s * .8); }
      requestAnimationFrame(tick); };
    requestAnimationFrame(tick);
  }
  return Fx;
})();
