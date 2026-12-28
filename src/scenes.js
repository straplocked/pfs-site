// The pinned scenes under the carousel on the home page. Each .pin is a tall section whose inside stays put while you scroll through it.
// The page scrolls normally; a scene only reads how far you are.
{
const E = globalThis.CORE, { st, still, clamp, FMT } = E, root = document.documentElement, { abs, min, max, round } = Math;
const all = (s, el = document) => [...el.querySelectorAll(s)], ease = (u) => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); }, span = (p, a, b) => clamp((p - a) / (b - a), 0, 1), mixv = (a, b, u) => a + (b - a) * u;
const roomy = matchMedia('(min-width:861px) and (min-height:600px)'), pins = [];
root.classList.add(still ? 'calm' : 'pins');
// draw(p, dt, near) gets the progress from 0 to 1, a little smoothed
const pin = (el, draw) => { if (!el) return; const q = { el, box: el.firstElementChild, draw, p: 0, near: false, on: true }; pins.push(q); new IntersectionObserver(([e]) => { q.near = e.isIntersecting; }, { rootMargin: '30% 0px' }).observe(el); return q; };
const where = (q) => { const r = q.el.getBoundingClientRect(), top = q.top ||= parseFloat(getComputedStyle(q.box).top) || 0; return clamp((top - r.top) / max(1, r.height - q.box.offsetHeight), 0, 1); };

// ---- the controls belong to the carousel; a scene borrows them and puts them back ----
const PARTS = ['eq', 'comp', 'mb', 'limit', 'on'], copy = (v) => JSON.parse(JSON.stringify(v)), give = (a, b) => { for (const k in b) if (b[k] && typeof b[k] === 'object') give(a[k], b[k]); else a[k] = b[k]; }; let kept = null;
const borrow = (id) => { if (E.scene === id) return; if (!E.scene) { kept = {}; for (const k of PARTS) kept[k] = copy(st[k]); } else for (const k of PARTS) give(st[k], kept[k]); E.scene = id; if (id) { for (const k of ['eq', 'comp', 'mb', 'limit']) E.zero(k); st.synth = 0; st.vox = E.song.voice; st.mix.fill(1); E.auto = []; E.held.clear(); } E.touch(); };
const holds = (q) => { const r = q.el.getBoundingClientRect(); return r.top < innerHeight * 0.35 && r.bottom > innerHeight * 0.5; };

// ---- 1. the scroll turns the knobs: EQ, compressor, limiter ----
const chain = document.querySelector('.ride'); let ride;
if (chain && !still) {
  const IDS = ['eq', 'comp', 'limit'], stage = chain.querySelector('.deckwin'), says = all('.say', chain), outs = all('output', chain), wins = IDS.map((k) => { const w = E.window(stage, k); w.el.inert = true; return w; });
  const TURN = {
    eq(u) { const a = ease(span(u, 0, 0.55)), b = ease(span(u, 0.45, 1)), e = st.eq; e.f[0] = 95; e.g[0] = 6 * b; e.f[1] = mixv(900, 330, b); e.g[1] = -7 * b; e.q[1] = 1.3; e.f[2] = mixv(1500, 3200, b); e.g[2] = mixv(0, 5, b); e.f[3] = mixv(500, 9000, a); e.g[3] = u <= 0 ? -20 : mixv(-20, 6, a); return `${FMT.db(e.g[3])} at ${FMT.hz(e.f[3])}`; },
    comp(u) { st.comp.thr = -34 * ease(u); st.comp.ratio = mixv(2, 6, u); st.comp.make = 7 * ease(u); return `Threshold ${FMT.db(st.comp.thr)}`; },
    limit(u) { st.limit.gain = 13 * ease(u); return `Gain ${FMT.db(st.limit.gain)}`; },
  };
  ride = pin(chain, (p, dt) => {
    const n = IDS.length, x = p * n, H = stage.offsetHeight, W = stage.offsetWidth, lead = min(n - 1, Math.floor(x + 0.12));
    if (E.scene === 'ride') IDS.forEach((k, i) => { outs[i].textContent = TURN[k](span(x - i, i ? 0.14 : 0.04, 0.8)); });
    says.forEach((s, i) => s.classList.toggle('on', i === lead));
    if (!E.sees(E.stage)) for (const w of wins) w.S.tick(dt);
    wins.forEach((w, i) => {
      const S = w.S, asp = S.w / S.h, ww = min(W, H * asp * 0.9), d = x - i, come = i ? ease(span(d, -0.24, 0.12)) : 1, gone = i < n - 1 ? ease(span(d, 0.78, 1.12)) + (i < n - 2 ? ease(span(d, 1.78, 2.12)) : 0) : 0, css = w.el.style;
      css.visibility = come < 0.01 ? 'hidden' : ''; if (come < 0.01) return; css.width = `${ww}px`; css.setProperty('--shade', (gone * 0.42).toFixed(3)); css.zIndex = i;
      css.transform = `translate(-50%,-50%) translate3d(0,${((1 - come) * H * 0.95 - gone * H * 0.075).toFixed(1)}px,${(-gone * 130 + (1 - come) * 160).toFixed(1)}px) rotateX(${((1 - come) * -52 + gone * 5).toFixed(2)}deg)`;
      if (gone < 0.98 || w.n % 8 === 0) w.draw(gone > 0.5 ? 0.6 : 1); w.n = (w.n || 0) + 1;
    });
  });
  E.watch(chain);
}

// ---- 2. a window comes apart into its layers ----
const open = document.querySelector('.apart'); let apart;
if (open) {
  const id = 'mb', S = E.real[id], rig = open.querySelector('.rig'), parts = all('.parts li', open), w = E.window(rig, id, { layers: [['grid'], ['signal'], ['front'], ['ctl']] }), Z = { grid: 95, signal: 200, front: 300, ctl: 405 }, z = [[w.el.querySelector('.skin'), 0]]; w.el.inert = true;
  for (const { cv, what: [k] } of w.cvs) { if (k !== 'ctl') { const g = document.createElement('div'), [x, y, W, H] = S.rect; g.className = 'glass'; Object.assign(g.style, { left: `${x / S.w * 100}%`, top: `${y / S.h * 100}%`, width: `${W / S.w * 100}%`, height: `${H / S.h * 100}%` }); w.el.insertBefore(g, cv); z.push([g, Z[k] - 1]); } z.push([cv, Z[k]]); }
  apart = pin(open, (p, dt) => {
    const u = still ? 0.85 : ease(span(p, 0.08, 0.62)), W = rig.offsetWidth, ww = min(W * 0.86, rig.offsetHeight * 0.86 * S.w / S.h), turn = still ? 0 : (p - 0.5) * 26, k = u * ww / 800; w.el.style.width = `${ww}px`;
    w.el.style.transform = `translate(-50%,-50%) translate3d(${(-u * ww * 0.1).toFixed(1)}px,${(u * ww * 0.03).toFixed(1)}px,${(-u * ww * 0.36).toFixed(1)}px) rotateX(${(u * 17).toFixed(2)}deg) rotateY(${(u * (-34 - turn)).toFixed(2)}deg)`;
    for (const [el, d] of z) el.style.transform = `translateZ(${(d * k + d * 0.004).toFixed(1)}px)`; parts.forEach((l, i) => l.classList.toggle('on', u > 0.06 + i * 0.19));
    if (E.scene === 'apart' && !still) S.demo(E.T); S.tick(dt); w.draw(1);
  });
  E.watch(open);
}

// ---- 3. the plugins roll past ----
const line = document.querySelector('.line'), row = line?.querySelector('.rack'), units = line ? all('.unit', row) : [], fill = line?.querySelector('.run i');
const lane = row?.parentElement, pad = () => parseFloat(getComputedStyle(lane).paddingLeft), room = () => row.offsetWidth - lane.clientWidth + 2 * pad();
const roll = pin(line, (p) => {
  if (!roll.on) return; const left = pad(), x = p * room(), mid = innerWidth / 2; row.style.transform = `translate3d(${-x.toFixed(1)}px,0,0)`; fill.style.transform = `scaleX(${p.toFixed(4)})`;
  for (const u of units) { const d = clamp((u.offsetLeft + u.offsetWidth / 2 + left - x - mid) / mid, -1.6, 1.6), a = max(0, abs(d) - 0.42); u.style.transform = `perspective(1300px) rotateY(${(-Math.sign(d) * a * 34).toFixed(2)}deg) translateZ(${(-a * 130).toFixed(1)}px)`; }
});
if (roll) {
  const set = () => { roll.on = roomy.matches && !still; line.classList.toggle('rolls', roll.on); for (const p of pins) p.top = 0; if (!roll.on) { row.style.transform = ''; for (const u of units) u.style.transform = ''; } }; set(); roomy.addEventListener('change', set); addEventListener('resize', () => { for (const p of pins) p.top = 0; });
  // the Tab key brings a plugin into view
  row.addEventListener('focusin', (e) => { if (!roll.on) return; const u = e.target.closest('.unit'), want = clamp((u.offsetLeft + u.offsetWidth / 2 + pad() - innerWidth / 2) / room(), 0, 1); lane.scrollLeft = 0; if (e.target.matches(':focus-visible')) scrollTo({ top: line.getBoundingClientRect().top + scrollY - (parseFloat(getComputedStyle(roll.box).top) || 0) + want * (line.offsetHeight - roll.box.offsetHeight), behavior: 'instant' }); });
}

// ---- 4. the preset counter ----
const count = document.querySelector('.count');
if (count) { const num = count.querySelector('b'), total = +num.textContent, bars = all('.bars li', count); pin(count, (p) => { const u = still ? 1 : ease(span(p, 0.04, 0.8)); count.style.setProperty('--u', u.toFixed(4)); num.textContent = round(total * u); bars.forEach((b, i) => b.style.setProperty('--g', still ? 1 : ease(span(p, 0.04 + i * 0.045, 0.32 + i * 0.045)).toFixed(3))); }); }

// ---- the clock of the scenes ----
for (const b of all('.hear')) { b.addEventListener('click', () => E.toggle()); }
E.states.push((s) => { for (const b of all('.hear')) b.textContent = s === 'stopped' ? 'Hear it' : s === 'loading' ? 'Loading' : s === 'stopping' ? 'Stopping' : 'Stop the music'; });
let last = 0, held = 0;
const loop = (ms) => {
  requestAnimationFrame(loop); const dt = min(0.05, (ms - last) / 1000 || 0.016); last = ms; if (document.hidden || !E.chain) return; if (still && held > 90) return; held++;
  borrow(ride?.near && holds(ride) ? 'ride' : apart?.near && !still && holds(apart) ? 'apart' : null);
  for (const q of pins) if (q.near) { const to = where(q); q.p = q.seen ? q.p + (to - q.p) * min(1, dt * 11) : to; if (abs(to - q.p) < 0.0004) q.p = to; q.seen = true; q.draw(q.p, dt); } else q.seen = false;
};
requestAnimationFrame(loop);
}
