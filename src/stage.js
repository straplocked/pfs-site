// Runs the demos: one shared jam, one scene on screen at a time, optional sound.
{
const D = globalThis.DSP, { SR, LEN, clamp } = D, N = 256, FMIN = 32, FMAX = 17000;
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const xf = (f) => Math.log(f / FMIN) / Math.log(FMAX / FMIN), fx = (u) => FMIN * (FMAX / FMIN) ** u;

// ---- spectrum ----
const FN = 4096, re = new Float32Array(FN), im = new Float32Array(FN), win = Float32Array.from({ length: FN }, (_, i) => 0.5 - 0.5 * Math.cos(2 * Math.PI * i / FN));
const cs = Float32Array.from({ length: FN / 2 }, (_, i) => Math.cos(2 * Math.PI * i / FN)), sn = Float32Array.from({ length: FN / 2 }, (_, i) => -Math.sin(2 * Math.PI * i / FN));
function fft() {
  for (let i = 1, j = 0; i < FN; i++) { let b = FN >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; } }
  for (let s = 2; s <= FN; s <<= 1) for (let i = 0, h = s >> 1, q = FN / s; i < FN; i += s) for (let k = 0; k < h; k++) {
    const c = cs[k * q], w = sn[k * q], a = i + k, b = a + h, x = re[b] * c - im[b] * w, y = re[b] * w + im[b] * c;
    re[b] = re[a] - x; im[b] = im[a] - y; re[a] += x; im[a] += y;
  }
}
// 0..1 for each of N columns, low to high, tilted so music looks level. `read(i)` gives sample i of FN.
function spectrum(read, into, fall = 0.82, shape) {
  for (let i = 0; i < FN; i++) { re[i] = read(i) * win[i]; im[i] = 0; } fft();
  for (let k = 0; k < N; k++) {
    const f = fx(k / (N - 1)), a = f * 0.985 * FN / SR, b = f * 1.03 * FN / SR; let m = 0;
    for (let q = Math.floor(a); q <= Math.ceil(b); q++) { const w = q < a ? 1 - (a - q) : q > b ? 1 - (q - b) : 1; m = Math.max(m, w * (re[q] ** 2 + im[q] ** 2)); }
    const v = clamp((10 * Math.log10(m + 1e-9) - 60 + 4 * Math.log2(f / 1000) + 52 + (shape ? shape[k] : 0)) / 58, 0, 1);
    into[k] = Math.max(v, into[k] * fall);
  }
  return into;
}

// ---- engine ----
const E = globalThis.STAGE = { D, N, xf, fx, still, spectrum, scenes: [], T: 0, playing: false, bypass: false, chain: null, spec: new Float32Array(N), ring: new Float32Array(FN), rp: 0, beat: 0 };
let ctx, node, sync, active = null, jamData, dirty = true, last = 0, sent = 0;
const L = new Float32Array(8192), R = new Float32Array(8192);

E.canvas = (cv, scale = 1.5) => {
  const c = cv.getContext('2d'), o = { c, w: 0, h: 0 };
  o.fit = () => { const r = cv.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, scale); if (o.w !== r.width || o.h !== r.height) { o.w = r.width; o.h = r.height; cv.width = Math.round(o.w * d); cv.height = Math.round(o.h * d); } c.setTransform(d, 0, 0, d, 0, 0); c.clearRect(0, 0, o.w, o.h); };
  return o;
};
// A handle: a real slider element laid over the picture, so touch, mouse and keyboard all work.
E.grip = (sc, { label, at, move, key, text, cls = '' }) => {
  const b = document.createElement('div'); b.className = `grip ${cls}`; b.tabIndex = 0; b.setAttribute('role', 'slider'); b.setAttribute('aria-label', label); b.setAttribute('aria-valuenow', '0');
  const tip = document.createElement('span'); b.append(tip); sc.el.append(b);
  let dx = 0, dy = 0;
  b.addEventListener('pointerdown', (e) => { const r = sc.el.getBoundingClientRect(), [x, y] = at(); b.setPointerCapture(e.pointerId); dx = x - (e.clientX - r.left); dy = y - (e.clientY - r.top); b.classList.add('on'); sc.touch(); });
  b.addEventListener('pointermove', (e) => { if (!b.classList.contains('on')) return; const r = sc.el.getBoundingClientRect(); move(e.clientX - r.left + dx, e.clientY - r.top + dy); dirty = true; });
  for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(t, () => b.classList.remove('on'));
  b.addEventListener('keydown', (e) => { const k = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key]; if (k) { e.preventDefault(); sc.touch(); key(...k); dirty = true; } });
  const g = { el: b, place() { const [x, y] = at(); b.style.transform = `translate(${x}px,${y}px)`; const t = text(); if (tip.textContent !== t) { tip.textContent = t; b.setAttribute('aria-valuetext', t); } } };
  sc.grips.push(g); return g;
};
E.scene = (name, make) => {
  for (const el of document.querySelectorAll(`[data-scene="${name}"]`)) {
    const sc = { name, el, grips: [], touched: false, seen: 0, touch() { sc.touched = true; el.classList.add('touched'); dirty = true; } };
    Object.assign(sc, make(sc)); E.scenes.push(sc);
  }
};
E.poke = () => { dirty = true; };

async function sound(on) {
  if (!jamData) return;
  if (on && !ctx) {
    ctx = new (window.AudioContext || window.webkitAudioContext)({ sampleRate: SR, latencyHint: 'interactive' });
    const gain = ctx.createGain(); gain.gain.value = 0.8; gain.connect(ctx.destination); ctx.resume();
    try {
      try { await ctx.audioWorklet.addModule('dsp.js'); }
      catch { const t = await (await fetch('dsp.js')).text(); await ctx.audioWorklet.addModule(URL.createObjectURL(new Blob([t], { type: 'text/javascript' }))); }
      node = new AudioWorkletNode(ctx, 'jam', { numberOfInputs: 0, outputChannelCount: [2] });
      node.port.onmessage = ({ data }) => { sync = data; };
      node.connect(gain);
    } catch { // no worklet here: the same code on the main thread
      const ch = new D.Chain(jamData), sp = ctx.createScriptProcessor(2048, 0, 2); let go = 0;
      sp.onaudioprocess = (e) => { const a = e.outputBuffer.getChannelData(0), b = e.outputBuffer.getChannelData(1); if (!go) { a.fill(0); b.fill(0); return; } sync = { pos: ch.pos, time: e.playbackTime || ctx.currentTime }; ch.run(a, b, a.length); };
      sp.connect(gain); E.sp = sp;
      node = { port: { postMessage(m) { if (m.params) ch.set(m.params); if (m.pos !== undefined) ch.pos = m.pos; if (m.play !== undefined) go = m.play; } } };
    }
    node.port.postMessage({ jam: jamData });
  }
  if (!ctx) return;
  if (on) await ctx.resume();
  sync = null; dirty = true;
  node.port.postMessage(on ? { pos: E.chain.pos, play: true } : { play: false });
  E.playing = on;
  for (const b of document.querySelectorAll('[data-play]')) { b.setAttribute('aria-pressed', on); b.querySelector('span').textContent = on ? 'Stop the sound' : b.dataset.play; }
  document.documentElement.classList.toggle('playing', on);
}

function frame(ms) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (ms - last) / 1000 || 0.016); last = ms;
  if (!E.chain || !active || document.hidden) return;
  if (still && !E.playing && !dirty && E.T > 1.5) return;
  E.T += dt;
  const c = E.chain;
  const p = { ...D.NEUTRAL, ...active.params(E.T, dt) };
  if (E.bypass) Object.assign(p, active.off || { eq: [0, 0, 0, 0], thr: 0, drive: 0, mb: [0, 0, 0, 0], solo: -1, clash: 0 });
  c.set(p);
  if (node && (dirty || !active.touched || active.live) && ms - sent > 15) { node.port.postMessage({ params: p }); sent = ms; }
  dirty = false;
  let n = Math.round(dt * SR);
  if (E.playing && sync) {
    const want = sync.pos + (ctx.currentTime - (ctx.outputLatency || 0.02) - sync.time) * SR, d = ((want - c.pos) % LEN + LEN * 1.5) % LEN - LEN / 2;
    if (Math.abs(d) > 12000) c.pos = ((Math.round(want) % LEN) + LEN) % LEN; else n = Math.round(clamp(n + d * 0.15, 0, 8192));
  }
  n = Math.min(n, 8192); if (E.T < 0.05) n = 8192;
  c.run(L, R, n);
  for (let i = 0; i < n; i++) { E.ring[E.rp] = (L[i] + R[i]) / 2; E.rp = (E.rp + 1) % FN; }
  const st = (c.pos / D.STEP) % 4; E.beat = Math.exp(-st * 0.9);
  if (!active.ownSpec) spectrum((i) => E.ring[(E.rp + i) % FN], E.spec, 0.86);
  active.draw(E.T, dt, n);
  for (const g of active.grips) g.place();
  const m = document.getElementById('meter'); if (m) m.style.setProperty('--l', clamp((D.db(c.lvl.out) + 40) / 40, 0, 1).toFixed(2));
}

E.start = () => {
  const vis = new Map(), io = new IntersectionObserver((es) => {
    for (const e of es) vis.set(e.target, e.intersectionRect.height);
    let best = null, h = 0; for (const s of E.scenes) if ((vis.get(s.el) || 0) > h) { h = vis.get(s.el); best = s; }
    if (best !== active) { active?.leave?.(); active = best; E.active = best; E.bypass = false; paint(); }
    if (!best && E.playing) sound(false);
    document.body.classList.toggle('on-stage', !!best); dirty = true;
  }, { threshold: Array.from({ length: 21 }, (_, i) => i / 20) });
  E.scenes.forEach((s) => io.observe(s.el));
  const by = document.getElementById('bypass'), paint = () => { if (by) { by.setAttribute('aria-pressed', E.bypass); by.hidden = !active || !!active.noBypass; } };
  by?.addEventListener('click', () => { E.bypass = !E.bypass; dirty = true; paint(); });
  for (const b of document.querySelectorAll('[data-play]')) b.addEventListener('click', () => sound(!E.playing));
  document.addEventListener('visibilitychange', () => { if (document.hidden && E.playing) sound(false); });
  addEventListener('resize', () => { dirty = true; });
  const ready = (j) => { if (jamData) return; jamData = j; E.jam = j; E.chain = new D.Chain(j); document.documentElement.classList.add('ready'); };
  const here = () => setTimeout(() => ready(D.makeJam()), 60);
  try { const w = new Worker('dsp.js'); w.onmessage = (e) => { ready(e.data); w.terminate(); }; w.onerror = here; w.postMessage(1); setTimeout(() => { if (!jamData) here(); }, 4000); } catch { here(); }
  requestAnimationFrame(frame);
};
}
