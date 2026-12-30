// The pinned scenes under the carousel on the home page. Each .pin is a tall section whose inside stays put while you scroll through it.
// The page scrolls normally; a scene only reads how far you are.
{
// Calm instead of pinned: reduced motion, and phones held sideways, where a scene does not fit.
const E = globalThis.CORE, { st, clamp, FMT } = E, still = E.still || innerHeight < 480, root = document.documentElement, { abs, min, max, round } = Math;
const all = (s, el = document) => [...el.querySelectorAll(s)], ease = (u) => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); }, span = (p, a, b) => clamp((p - a) / (b - a), 0, 1), mixv = (a, b, u) => a + (b - a) * u;
const roomy = matchMedia('(min-width:861px) and (min-height:600px)'), pins = [];
root.classList.add(still ? 'calm' : 'pins');
// draw(p, dt, near) gets the progress from 0 to 1, a little smoothed
const pin = (el, draw) => { if (!el) return; const q = { el, box: el.firstElementChild, draw, p: 0, near: false, on: true }; pins.push(q); new IntersectionObserver(([e]) => { q.near = e.isIntersecting; }, { rootMargin: '30% 0px' }).observe(el); return q; };
const where = (q) => { const r = q.el.getBoundingClientRect(), top = q.top ||= parseFloat(getComputedStyle(q.box).top) || 0; return clamp((top - r.top) / max(1, r.height - q.box.offsetHeight), 0, 1); };

// ---- the controls belong to the carousel; a scene borrows them and puts them back ----
const PARTS = ['eq', 'comp', 'mb', 'limit', 'on', 'syn', ...Object.keys(E.more || {})], LONE = ['cut', 'res', 'tune'], copy = (v) => JSON.parse(JSON.stringify(v)), give = (a, b) => { for (const k in b) if (b[k] && typeof b[k] === 'object') give(a[k], b[k]); else a[k] = b[k]; }; let kept = null;
const borrow = (id) => { if (E.scene === id) return; if (!E.scene) { kept = {}; for (const k of PARTS) kept[k] = copy(st[k]); for (const k of LONE) kept[k] = st[k]; kept.notes = st.notes; kept.moved = st.notes?.map((n) => n.user); } else { for (const k of PARTS) give(st[k], kept[k]); for (const k of LONE) st[k] = kept[k]; if (st.notes === kept.notes) st.notes?.forEach((n, i) => { n.user = kept.moved[i]; }); } E.scene = id; if (id) { for (const k of E.IDS) E.zero(k); if (id === 'ride') E.real[rider].start?.(); st.synth = 0; st.vox = E.song.voice; st.mix.fill(1); E.auto = []; E.held.clear(); } E.touch(); };
const holds = (q) => { const r = q.el.getBoundingClientRect(); return r.top < innerHeight * 0.35 && r.bottom > innerHeight * 0.5; };

// Things that follow each other: number i rises into place, and leans back when the next one comes.
const deal = (x, i, n) => ({ come: i ? ease(span(x - i, -0.24, 0.12)) : 1, gone: i < n - 1 ? min(2, ease(span(x - i, 0.78, 1.12)) + (i < n - 2 ? ease(span(x - i, 1.78, 2.12)) : 0)) : 0 });
const stack = (css, { come, gone }, H, z) => { css.visibility = come < 0.01 ? 'hidden' : ''; css.zIndex = z; css.setProperty('--shade', (gone * 0.42).toFixed(3)); css.transform = `translate(-50%,-50%) translate3d(0,${((1 - come) * H * 0.95 - gone * H * 0.075).toFixed(1)}px,${(-gone * 130 + (1 - come) * 160).toFixed(1)}px) rotateX(${((1 - come) * -52 + gone * 5).toFixed(2)}deg)`; };

// ---- 1. the scroll turns the knobs. On the home page of three plugins, on a plugin's page of that one ----
// Each turn gets how far its step is, from 0 to 1, sets the sound, and returns what the display says.
const pickBand = (i) => { const S = E.real.mb; if (E.scene === 'ride' && S.sel !== i) S.hand[7 + i].down(); };
const TURN = {
  eq(u) { const a = ease(span(u, 0, 0.55)), b = ease(span(u, 0.45, 1)), e = st.eq; e.f[0] = 95; e.g[0] = 6 * b; e.f[1] = mixv(900, 330, b); e.g[1] = -7 * b; e.q[1] = 1.3; e.f[2] = mixv(1500, 3200, b); e.g[2] = 5 * b; e.f[3] = mixv(500, 9000, a); e.g[3] = mixv(-20, 6, a); return `${FMT.db(e.g[3])} at ${FMT.hz(e.f[3])}`; },
  open(u) { const a = ease(u), e = st.eq; e.f[3] = mixv(500, 9000, a); e.g[3] = mixv(-20, 5, a); return `${FMT.db(e.g[3])} at ${FMT.hz(e.f[3])}`; },
  scoop(u) { const e = st.eq; e.q[1] = 1.5; e.f[1] = 1400 * (300 / 1400) ** ease(u); e.g[1] = -11 * ease(span(u, 0, 0.4)); return `${FMT.db(e.g[1])} at ${FMT.hz(e.f[1])}`; },
  lift(u) { const a = ease(u), e = st.eq; e.f[0] = 95; e.g[0] = 6 * a; e.f[2] = mixv(1800, 3400, a); e.g[2] = 7 * a; return `${FMT.db(e.g[2])} at ${FMT.hz(e.f[2])}`; },
  comp(u) { st.comp.thr = -34 * ease(u); st.comp.ratio = mixv(2, 6, u); st.comp.make = 7 * ease(u); return `Threshold ${FMT.db(st.comp.thr)}`; },
  threshold(u) { st.comp.thr = -30 * ease(u); st.comp.make = 5 * ease(u); return `Threshold ${FMT.db(st.comp.thr)}`; },
  ratio(u) { st.comp.ratio = 2 * 6 ** ease(u); return `Ratio ${FMT.ratio(st.comp.ratio)}`; },
  blend(u) { st.comp.mix = mixv(1, 0.4, ease(u)); return `Mix ${FMT.pct(st.comp.mix)}`; },
  limit(u) { st.limit.gain = 13 * ease(u); return `Gain ${FMT.db(st.limit.gain)}`; },
  ceiling(u) { st.limit.ceil = mixv(-1, -8, ease(u)); return `Ceiling ${FMT.db(st.limit.ceil)}`; },
  low(u, on) { if (on) pickBand(0); st.mb.range.fill(-18); st.mb.ratio = 5; st.mb.thr[0] = mixv(-8, -48, ease(u)); return `Low band ${FMT.db(st.mb.thr[0])}`; },
  top(u, on) { if (on) pickBand(3); st.mb.thr[3] = mixv(-10, -64, ease(u)); return `Top band ${FMT.db(st.mb.thr[3])}`; },
  cutoff(u) { st.cut = 180 * (6500 / 180) ** ease(u); return `Cutoff ${FMT.hz(st.cut)}`; },
  res(u) { st.res = mixv(0.15, 0.86, ease(u)); if (u > 0) st.cut = 6500 * (900 / 6500) ** ease(u); return `Resonance ${st.res.toFixed(2)}`; },
  grit(u) { st.syn.drive = mixv(1, 4.6, ease(u)); st.syn.fine = mixv(8, 34, ease(u)); return `Drive ${st.syn.drive.toFixed(2)}`; },
  tune(u) { st.tune = ease(u); return `Strength ${FMT.pct(st.tune)}`; },
  move(u) { const n = st.notes || [], k = n.length; n.forEach((q, i) => { if (i >= k - 3) q.user = round(700 * ease(span(u, (i - k + 3) * 0.2, 0.6 + (i - k + 3) * 0.2))); }); return `Last notes +${(7 * ease(u)).toFixed(1)} st`; },
};
const chain = document.querySelector('.ride'); let ride, rider = null;
if (chain && !still) {
  const steps = JSON.parse(chain.querySelector('script').textContent), n = steps.length, ids = [...new Set(steps.map((s) => s.w))], stage = chain.querySelector('.deckwin'), says = all('.say', chain), outs = all('output', chain), wins = ids.map((k) => { const w = E.window(stage, k); w.el.inert = true; return w; });
  rider = ids[0];
  ride = pin(chain, (p, dt) => {
    if (!E.chain) return;
    const x = p * n, H = stage.offsetHeight, W = stage.offsetWidth, lead = min(n - 1, Math.floor(x + 0.12));
    if (E.scene === 'ride') steps.forEach((s, i) => { outs[i].textContent = TURN[s.turn](span(x - i, i ? 0.14 : 0.04, 0.8), i === lead); });
    says.forEach((s, i) => s.classList.toggle('on', i === lead));
    if (!E.sees(E.stage)) for (const w of wins) w.S.tick(dt);
    wins.forEach((w, i) => {
      const d = wins.length > 1 ? deal(x, i, n) : { come: 1, gone: 0 }; w.el.style.width = `${min(W, H * w.S.w / w.S.h * 0.9)}px`; stack(w.el.style, d, H, i); if (d.come < 0.01) return;
      if (wins.length < 2) w.el.style.transform += ` rotateY(${((0.5 - p) * 16).toFixed(2)}deg) rotateX(${(ease(span(p, 0, 0.12)) * -10 + 10).toFixed(2)}deg)`;
      if (d.gone < 0.98 || w.n % 8 === 0) w.draw(d.gone > 0.5 ? 0.6 : 1); w.n = (w.n || 0) + 1;
    });
  });
  E.watch(chain);
  E.before.push(() => { if (E.scene !== 'ride') return; const keys = rider === 'synth', sing = rider === 'tune'; st.synth += ((keys ? 1 : 0) - st.synth) * 0.07; st.vox += ((sing ? 1 : E.song.voice) - st.vox) * 0.07; st.mix[3] += ((sing ? 0.25 : keys ? 0.35 : 1) - st.mix[3]) * 0.07; E.auto = keys ? [E.song.arp[[0, 2, 4, 3, 5, 3, 4, 2][Math.floor(E.st16 || 0) % 8]]] : []; });
}

// ---- a tour of one picture: the camera moves from detail to detail ----
const tour = document.querySelector('.tour');
if (tour && !still) {
  const steps = JSON.parse(tour.querySelector('script').textContent), n = steps.length, frame = tour.querySelector('.frame'), img = frame.querySelector('img'), says = all('.say', tour), asp = img.width / img.height;
  const stops = [[0.5, 0.5, 1], ...steps]; // the whole window first
  pin(tour, (p) => {
    const x = p * (n + 0.25) - 0.25, i = clamp(Math.floor(x + 0.4), -1, n - 1), go = ease(span(x - i, -0.4, 0.05)), a = stops[max(0, i)], b = stops[i + 1], z = a[2] * (b[2] / a[2]) ** go * (1 - 0.13 * Math.sin(Math.PI * go) * (i > 0)), box = frame.parentElement, w = min(box.offsetWidth, box.offsetHeight * 0.94 * asp), h = w / asp;
    const cx = clamp(mixv(a[0], b[0], go), 0.5 / z, 1 - 0.5 / z), cy = clamp(mixv(a[1], b[1], go), 0.5 / z, 1 - 0.5 / z); frame.style.width = `${w}px`; frame.style.height = `${h}px`; img.style.transform = `translate(${((0.5 - cx * z) * w).toFixed(1)}px,${((0.5 - cy * z) * h).toFixed(1)}px) scale(${z.toFixed(4)})`;
    frame.style.transform = `translate(-50%,-50%) rotateX(${(8 * (1 - ease(span(p, 0, 0.1)))).toFixed(2)}deg) rotateY(${((0.5 - p) * 9).toFixed(2)}deg)`; const lead = clamp(Math.floor(x + 0.25), 0, n - 1); says.forEach((s, k) => s.classList.toggle('on', k === lead));
  });
}

// ---- the features of a plugin follow each other, on a screen with room for it ----
const feats = document.querySelector('.feats');
if (feats) {
  const list = all('.feature', feats), n = list.length, q = pin(feats, (p) => {
    if (!q.on) return; const x = p * n, lead = min(n - 1, Math.floor(x + 0.12)), H = q.box.offsetHeight;
    list.forEach((f, i) => { const d = deal(x, i, n), m = f.lastElementChild, v = m.querySelector?.('video'); f.classList.toggle('on', i === lead); f.style.zIndex = i; stack(m.style, d, H, i); m.inert = i !== lead; if (v && f.was !== (i === lead)) { f.was = i === lead; if (!f.was) v.pause(); else if (!v.dataset.stopped) v.play().catch(() => {}); } });
  });
  const set = () => { q.on = roomy.matches && !still && n > 1; q.top = 0; feats.classList.toggle('swaps', q.on); feats.style.setProperty('--n', n); if (!q.on) for (const f of list) { f.lastElementChild.style = ''; f.lastElementChild.inert = false; } }; set(); roomy.addEventListener('change', set);
}

// A headline that wraps would leave its strip too long on the right: cut it to the longest line.
const cut = () => { for (const h of all('.hd h2')) { h.style.width = ''; if (!h.offsetWidth) continue; const r = document.createRange(), c = getComputedStyle(h); r.selectNodeContents(h.firstElementChild); const w = Math.ceil(r.getBoundingClientRect().width + parseFloat(c.paddingLeft) + parseFloat(c.paddingRight)) + 1; if (w < h.offsetWidth) h.style.width = `${w}px`; } };
cut(); addEventListener('resize', cut); document.fonts?.ready.then(cut);

// ---- measured charts: the scroll draws the lines, and on a screen with room the cases follow each other ----
const proof = document.querySelector('.proof');
if (proof) {
  const list = all('.case', proof), n = list.length, q = pin(proof, (p) => {
    if (!q.on) return; const x = p * (n - 0.15), lead = min(n - 1, Math.floor(x));
    list.forEach((c, i) => { c.classList.toggle('on', i === lead); c.inert = i !== lead; c.style.setProperty('--u', (still ? 1 : ease(span(x - i, i ? 0.05 : -0.05, 0.62))).toFixed(4)); });
  });
  const set = () => { q.on = roomy.matches && !still; q.top = 0; proof.classList.toggle('runs', q.on); if (!q.on) for (const c of list) { c.inert = false; c.style.setProperty('--u', 1); } }; set(); roomy.addEventListener('change', set);
  if (location.hash === '#measured' && q.on) requestAnimationFrame(() => scrollTo({ top: proof.getBoundingClientRect().top + scrollY + innerHeight * 0.5, behavior: 'instant' }));
}

// ---- the measurements on the home page: set and get, or the scroll as pressure ----
const follow = (p, list, tail) => { const x = p * (list.length - tail), lead = min(list.length - 1, Math.floor(x)); list.forEach((c, i) => { c.classList.toggle('on', i === lead); c.inert = i !== lead; }); list[lead].closest('.pin').style.setProperty('--hc', list[lead].style.getPropertyValue('--c')); return (i) => x - i; };
const setgot = document.querySelector('.setgot');
if (setgot) { const list = all('.show', setgot); pin(setgot, (p) => { const at = follow(p, list, 0.15); list.forEach((c, i) => { const u = still ? 1 : ease(span(at(i), 0.02, 0.55)); c.style.setProperty('--u', u.toFixed(4)); c.classList.toggle('landed', u > 0.97); }); }); }
const push = document.querySelector('.push');
if (push) {
  const sgn = (v, d, unit) => `${v > 0 ? '+' : ''}${(abs(v) < 0.5 * 10 ** -d ? 0 : v).toFixed(d)} ${unit}`.replace('-', '−'), hz = (f) => (f < 1000 ? `${round(f)} Hz` : `${(f / 1000).toFixed(f < 9950 ? 2 : 1)} kHz`);
  const read = (l, v) => { const p = l.points; let i = p.findIndex((q) => q[0] >= v); if (i < 0) i = p.length - 1; if (!i) return p[0][1]; const [a, b] = [p[i - 1], p[i]]; return mixv(a[1], b[1], (v - a[0]) / (b[0] - a[0] || 1)); };
  const list = all('.show', push).map((el) => { const d = JSON.parse(el.querySelector('script').textContent), line = (r) => d.lines.find((l) => l.role === r), curs = all('svg', el).map((svg) => { const { width: w, height: h } = svg.viewBox.baseVal, g = document.createElementNS('http://www.w3.org/2000/svg', 'g'); g.setAttribute('class', 'cursor'); g.innerHTML = `<path d="M0 24V${h - 48}"/><circle r="8"/>`; svg.append(g); return { g, w, h }; }); const lad = el.querySelector('.ladder'); lad.innerHTML = '<i></i>'.repeat(32); return { el, d, main: line('measured'), ref: line('reference'), curs, leds: [...lad.children], out: all('.duo b', el) }; });
  const say = {
    peak: (v, o) => [sgn(v, 1, 'dB'), sgn(read(o.main, v), 1, 'dBTP')], ess: (v, o) => [sgn(v, 0, 'dB'), sgn(read(o.main, v), 1, 'dB')], mb: (v, o) => [hz(v), sgn(read(o.main, v), 2, 'dB')],
    eq: (v, o) => { const i = o.main.points.findIndex((q) => q[0] >= v), k = i < 0 ? o.main.points.length - 1 : i; return [hz(v), `${abs(o.main.points[k][1] - o.ref.points[k][1]).toFixed(2)} dB`]; },
  };
  const Y = { peak: [-3, 1], ess: [-10, 2], eq: [-12, 12], mb: [-15, 3] };
  pin(push, (p) => { const at = follow(p, list.map((o) => o.el), 0.1); list.forEach((o) => { const i = list.indexOf(o), u = still ? 1 : span(at(i), 0.06, 0.74), { min: a, max: b, log } = o.d.x, k = o.el.dataset.kind, v = log ? a * (b / a) ** u : mixv(a, b, u), [lo, hi] = Y[k]; o.el.style.setProperty('--u', u.toFixed(4)); o.el.classList.toggle('landed', u > 0.985);
    const [l, r] = say[k](v, o); if (o.out[0].textContent !== l) o.out[0].textContent = l; if (o.out[1].textContent !== r) o.out[1].textContent = r; for (const { g, w, h } of o.curs) { g.setAttribute('transform', `translate(${(56 + u * (w - 80)).toFixed(1)} 0)`); g.lastChild.setAttribute('cy', (h - 48 - clamp((read(o.main, v) - lo) / (hi - lo), 0, 1) * (h - 72)).toFixed(1)); } const n = round(u * 32); if (o.n !== n) { o.n = n; o.leds.forEach((e, j) => e.classList.toggle('lit', j < n)); } }); });
}
for (const wall of all('.evidence')) { const mods = all('.mods button', wall), shows = all('.show', wall); mods.forEach((b, i) => b.addEventListener('click', () => { wall.style.setProperty('--hc', b.style.getPropertyValue('--c')); mods.forEach((m, j) => m.setAttribute('aria-pressed', i === j)); shows.forEach((s, j) => { s.classList.toggle('on', i === j); }); })); }

// ---- 2. a window comes apart into its layers ----
const open = document.querySelector('.apart'); let apart;
// Its source code flies past behind it: every line is painted once and then only moved. The scroll and a slow drift bring them closer.
const flight = (cv, lines) => {
  const c = cv.getContext('2d'), F = 26, ink = (w) => (/^(const|auto|float|double|int|bool|return|static|constexpr|static_cast|size_t|true|false|nullptr|std)$/.test(w) ? '#ff7ab8' : /^[\d.]+f?$/.test(w) ? '#ffc83a' : /^[A-Za-z_]/.test(w) ? '#d9e6e0' : '#6fe39a');
  const make = (t, i) => { const e = document.createElement('canvas'), q = e.getContext('2d'), font = `500 ${F}px "JetBrains Mono",monospace`; q.font = font; e.width = Math.ceil(q.measureText(t).width) + 4; e.height = F * 1.5; q.font = font; q.textBaseline = 'middle'; let x = 2; for (const w of t.match(/\w+|\s+|[^\w\s]+/g)) { q.fillStyle = ink(w); q.fillText(w, x, e.height / 2); x += q.measureText(w).width; } const a = i * 2.39996, r = 0.5 + ((i * 0.7549) % 1) * 1.1; return { e, x: Math.cos(a) * r * 1.25, y: Math.sin(a) * r, z: (i * 0.4142) % 1 }; };
  let set = null, busy = false;
  return (p, t, u) => {
    if (!set) { if (!busy) { busy = true; (document.fonts?.load(`500 ${F}px "JetBrains Mono"`) || Promise.resolve()).finally(() => { set = lines.map(make); }); } return; }
    const k = min(1.5, devicePixelRatio || 1), W = cv.clientWidth, H = cv.clientHeight; if (cv.width !== round(W * k) || cv.height !== round(H * k)) { cv.width = round(W * k); cv.height = round(H * k); } c.setTransform(k, 0, 0, k, 0, 0); c.clearRect(0, 0, W, H); const small = W < 861, cx = W * (small ? 0.5 : 0.62), cy = H * (small ? 0.66 : 0.5);
    const at = set.map((q) => [q, (q.z + p * 1.5 + t * 0.022) % 1]).sort((a, b) => a[1] - b[1]);
    for (const [q, z] of at) { const s = 0.24 / (1.1 - z), k = (0.36 + 0.55 * s) * (small ? 0.6 : 1), w = q.e.width * k, h = q.e.height * k, x = cx + q.x * W * 0.95 * s, y = cy + q.y * H * 1.15 * s; if (x - w / 2 > W || x + w / 2 < 0 || y > H + h || y < -h) continue; c.globalAlpha = clamp(z * 5, 0, 1) * clamp((1 - z) * 6, 0, 1) * (0.34 + 0.6 * z) * (0.35 + 0.65 * u); c.drawImage(q.e, x - w / 2, y - h / 2, w, h); }
    c.globalAlpha = 1;
  };
};
if (open) {
  const id = 'mb', S = E.real[id], rig = open.querySelector('.rig'), parts = all('.parts li', open), w = E.window(rig, id, { layers: [['grid'], ['signal'], ['front'], ['ctl']] }), Z = { grid: 95, signal: 200, front: 300, ctl: 405 }, z = [[w.el.querySelector('.skin'), 0]]; w.el.inert = true;
  for (const { cv, what: [k] } of w.cvs) { if (k !== 'ctl') { const g = document.createElement('div'), [x, y, W, H] = S.rect; g.className = 'glass'; Object.assign(g.style, { left: `${x / S.w * 100}%`, top: `${y / S.h * 100}%`, width: `${W / S.w * 100}%`, height: `${H / S.h * 100}%` }); w.el.insertBefore(g, cv); z.push([g, Z[k] - 1]); } z.push([cv, Z[k]]); }
  const fly = flight(open.querySelector('.fly'), JSON.parse(open.querySelector('.held + script').textContent));
  apart = pin(open, (p, dt) => {
    fly(p, still ? 0 : performance.now() / 1000, still ? 0.8 : ease(span(p, 0, 0.35)));
    if (!E.chain) return;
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
let last = 0;
const loop = (ms) => {
  requestAnimationFrame(loop); const dt = min(0.05, (ms - last) / 1000 || 0.016); last = ms; if (document.hidden) return;
  if (E.chain) borrow(ride?.near && holds(ride) ? 'ride' : apart?.near && !still && holds(apart) ? 'apart' : null);
  for (const q of pins) if (q.near) { if (still && (q.n = (q.n || 0) + 1) > 90) continue; const to = where(q); q.p = q.seen ? q.p + (to - q.p) * min(1, dt * 11) : to; if (abs(to - q.p) < 0.0004) q.p = to; q.seen = true; q.draw(q.p, dt); } else { q.seen = false; q.n = 0; }
};
requestAnimationFrame(loop);
}
