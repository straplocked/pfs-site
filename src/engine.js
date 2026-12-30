// The running song, the sound on and off, the clock that draws every frame, the big knobs, the song picker and the piano.
{
const D = globalThis.SOUND, { SR, SONGS, clamp, db } = D, N = 256, FMIN = 32, FMAX = 17000, FN = 4096;
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const xf = (f) => Math.log(f / FMIN) / Math.log(FMAX / FMIN), fx = (u) => FMIN * (FMAX / FMIN) ** u;
const re = new Float32Array(FN), im = new Float32Array(FN), win = Float32Array.from({ length: FN }, (_, i) => 0.5 - 0.5 * Math.cos(2 * Math.PI * i / FN)), cs = Float32Array.from({ length: FN / 2 }, (_, i) => Math.cos(2 * Math.PI * i / FN)), sn = Float32Array.from({ length: FN / 2 }, (_, i) => -Math.sin(2 * Math.PI * i / FN));
function fft() {
  for (let i = 1, j = 0; i < FN; i++) { let b = FN >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; } }
  for (let s = 2; s <= FN; s <<= 1) for (let i = 0, h = s >> 1, q = FN / s; i < FN; i += s) for (let k = 0; k < h; k++) { const c = cs[k * q], w = sn[k * q], a = i + k, b = a + h, x = re[b] * c - im[b] * w, y = re[b] * w + im[b] * c; re[b] = re[a] - x; im[b] = im[a] - y; re[a] += x; im[a] += y; }
}
function spectrum(read, into, fall = 0.86) {
  for (let i = 0; i < FN; i++) { re[i] = read(i) * win[i]; im[i] = 0; } fft(); for (let k = 0; k < FN / 2; k++) BIN[k] = 10 * Math.log10((re[k] ** 2 + im[k] ** 2) * 16 / FN / FN + 1e-13);
  for (let k = 0; k < N; k++) { const f = fx(k / (N - 1)), a = f * 0.985 * FN / SR, b = f * 1.03 * FN / SR; let m = 0; for (let q = Math.floor(a); q <= Math.ceil(b); q++) { const w = q < a ? 1 - (a - q) : q > b ? 1 - (q - b) : 1; m = Math.max(m, w * (re[q] ** 2 + im[q] ** 2)); } into[k] = Math.max(clamp((10 * Math.log10(m + 1e-9) - 3 + 4 * Math.log2(f / 1000)) / 58, 0, 1), into[k] * fall); }
}
const BIN = new Float32Array(FN / 2).fill(-120);
const signed = (v, d = 1) => `${v > 0.04 ? '+' : v < -0.04 ? '−' : ''}${Math.abs(v).toFixed(d)}`;
const FMT = { db: (v) => `${signed(v)} dB`, hz: (f) => (f < 1000 ? `${Math.round(f)} Hz` : `${(f / 1000).toFixed(1)} kHz`), ms: (v) => `${v < 10 ? v.toFixed(1) : Math.round(v)} ms`, ratio: (v) => `${v.toFixed(1)}:1`, pct: (v) => `${Math.round(v * 100)}%`, q: (v) => v.toFixed(2) };

const saved = () => { if (!document.querySelector('.deck')) return 0; try { return clamp(Math.round(+sessionStorage.getItem('song')) || 0, 0, SONGS.length - 1); } catch { return 0; } };
const st = D.defaults(); // everything the visitor can change
const E = globalThis.CORE = { D, N, xf, fx, still, FMT, signed, st, clamp, db, T: 0, playing: false, state: 'stopped', song: SONGS[saved()], songI: saved(), chain: null, stems: null, spec: new Float32Array(N), bin: BIN, ring: new Float32Array(FN), rp: 0, beat: 0, dirty: true, touched: false, before: [], draws: [], onsong: [], states: [], scene: null, subs: [], held: new Map(), bypass: false };
E.touch = () => { E.dirty = true; if (!E.touched) { E.touched = true; document.documentElement.classList.add('touched'); } };
// What is on the screen. The clock only runs while something that moves with it is.
const seen = new Set(), eye = new IntersectionObserver((list) => { for (const e of list) seen[e.isIntersecting ? 'add' : 'delete'](e.target); E.away = !seen.size; });
E.watch = (el) => eye.observe(el); E.sees = (el) => seen.has(el);
E.quiet = !document.querySelector('.deck'); // no player on the page: the windows move, but nothing is heard
E.changed = () => { E.dirty = true; };

// ---- songs ----
const cache = new Map(); let worker, pend = new Map();
const bake = (i) => { if (cache.has(i)) return Promise.resolve(cache.get(i)); if (pend.has(i)) return pend.get(i).p; let ok; const p = new Promise((r) => { ok = r; }), done = (s) => { if (cache.has(i)) return; if (cache.size > 2) for (const k of cache.keys()) if (k !== E.songI) { cache.delete(k); break; } cache.set(i, s); pend.delete(i); ok(s); }; pend.set(i, { p, done });
  const here = () => setTimeout(() => done(D.makeSong(i)), 60); try { worker ||= (() => { const w = new Worker('sound.js'); w.onmessage = (e) => pend.get(e.data.i)?.done(e.data.st); return w; })(); worker.onerror = () => { worker = { postMessage() {} }; for (const k of pend.keys()) setTimeout(() => pend.get(k)?.done(D.makeSong(k)), 60); }; worker.postMessage(i); setTimeout(() => { if (!cache.has(i) && pend.has(i)) here(); }, 12000); } catch { here(); } return p; };
E.pick = async (i) => {
  E.songI = i; try { sessionStorage.setItem('song', i); } catch {} document.documentElement.classList.add('baking'); tell(); for (const b of document.querySelectorAll('[data-song]')) b.setAttribute('aria-checked', +b.dataset.song === i);
  const s = await bake(i); if (E.songI !== i) return; E.song = SONGS[i]; E.stems = s; st.notes = E.song.notes = E.song.notes.map((n) => ({ ...n, user: 0 })); E.chain = new D.Chain(E.song, s); E.chain.set(st); sync = null;
  node?.port.postMessage({ i, st: s, pos: 0 }); document.documentElement.classList.remove('baking'); document.documentElement.classList.add('ready'); if (!E.live) { st.vox = E.song.voice; node?.port.postMessage({ params: st }); } tell(); document.documentElement.dataset.mood = E.song.id; for (const f of E.onsong) f(E.song, i); E.dirty = true;
};
E.picker = (box) => {
  box.setAttribute('role', 'radiogroup'); box.setAttribute('aria-label', 'Song');
  SONGS.forEach((s, i) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'song'; b.dataset.song = i; b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', i === E.songI); b.innerHTML = `<i class="art ${s.id}"></i><span><b>${s.kind}</b><small>${s.bpm} BPM</small></span>`; b.addEventListener('click', () => { if (i !== E.songI || !E.stems) E.pick(i); E.sound(true); }); box.append(b); });
};

// ---- sound ----
// Four states: stopped, loading, playing, stopping (the music fades out for a second). player.js shows them.
const LEVEL = 0.85, FADE = 1.1;
let ctx, gain, node, sync, sent = 0, want = false, ending = 0;
const tell = () => { E.state = ending ? 'stopping' : want && (!E.playing || document.documentElement.classList.contains('baking')) ? 'loading' : E.playing ? 'playing' : 'stopped'; document.documentElement.dataset.sound = E.state; for (const f of E.states) f(E.state); };
E.toggle = () => E.sound(!want);
E.stop = (at = FADE) => {
  want = false; if (!E.playing || ending) return tell(); const t = ctx.currentTime; gain.gain.cancelScheduledValues(t); gain.gain.setValueAtTime(gain.gain.value, t); gain.gain.setTargetAtTime(0, t, at / 4.5);
  ending = setTimeout(() => { ending = 0; node.port.postMessage({ play: false }); if (sync && E.chain && E.away) E.chain.pos = sync.pos; E.playing = false; sync = null; E.dirty = true; tell(); }, at * 1000); tell();
};
E.sound = async (on) => {
  if (E.quiet) return; if (!on) return E.stop(); want = true; if (ending) { clearTimeout(ending); ending = 0; } if (gain) { gain.gain.cancelScheduledValues(ctx.currentTime); gain.gain.setTargetAtTime(LEVEL, ctx.currentTime, 0.04); } if (E.playing) return tell(); tell();
  if (on && !ctx) {
    ctx = new (window.AudioContext || window.webkitAudioContext)({ sampleRate: SR, latencyHint: 'interactive' }); gain = ctx.createGain(); gain.gain.value = LEVEL; E.meter = ctx.createAnalyser(); E.meter.fftSize = 2048; E.meter.smoothingTimeConstant = 0.6; E.meter.minDecibels = -72; E.meter.maxDecibels = -18; gain.connect(E.meter); E.meter.connect(ctx.destination); ctx.resume();
    try {
      try { await ctx.audioWorklet.addModule('sound.js'); } catch { const t = await (await fetch('sound.js')).text(); await ctx.audioWorklet.addModule(URL.createObjectURL(new Blob([t], { type: 'text/javascript' }))); }
      node = new AudioWorkletNode(ctx, 'song', { numberOfInputs: 0, outputChannelCount: [2] }); node.port.onmessage = ({ data }) => { if (data.song === E.song.id) sync = data; }; node.connect(gain);
    } catch {
      let ch = null, go = 0; const sp = ctx.createScriptProcessor(2048, 0, 2); sp.onaudioprocess = (e) => { const a = e.outputBuffer.getChannelData(0), b = e.outputBuffer.getChannelData(1); if (!go || !ch) { a.fill(0); b.fill(0); return; } sync = { pos: ch.pos, time: e.playbackTime || ctx.currentTime }; ch.run(a, b, a.length); }; sp.connect(gain); E.sp = sp;
      let last = st; node = { port: { postMessage(m) { if (m.st) { ch = new D.Chain(SONGS[m.i], m.st); ch.set(last); ch.pos = m.pos || 0; } if (m.params) { last = m.params; ch?.set(m.params); } if (m.pos !== undefined && ch) ch.pos = m.pos; if (m.play !== undefined) go = m.play; } } };
    }
    if (E.stems) node.port.postMessage({ i: SONGS.indexOf(E.song), st: E.stems, pos: E.chain.pos });
  }
  if (!node) return; await ctx.resume(); if (!want || E.playing) return tell(); sync = null; E.dirty = true; node.port.postMessage({ ...(E.chain ? { pos: E.chain.pos } : {}), ...(E.live ? {} : { params: st }), play: true }); E.playing = true; tell();
};
document.addEventListener('visibilitychange', () => { if (document.hidden && E.playing) E.stop(0.2); });

// ---- the clock ----
const L = new Float32Array(8192), R = new Float32Array(8192); let last = 0;
function frame(ms) {
  requestAnimationFrame(frame); const dt = Math.min(0.1, (ms - last) / 1000 || 0.016); last = ms; if (!E.chain || document.hidden || E.away) return; if (still && !E.playing && !E.dirty && E.T > 1.5) return; E.T += dt;
  const c = E.chain; for (const f of E.before) f(E.T, dt); st.keys = [...new Set([...(E.auto || []), ...E.held.values()])];
  const p = E.bypass ? { ...st, on: { eq: 0, comp: 0, mb: 0, limit: 0 }, tune: 0 } : st; c.set(p);
  if (node && ms - sent > 15) { node.port.postMessage({ params: p }); sent = ms; } E.dirty = false; let n = Math.round(dt * SR);
  if (E.playing && sync) { const len = E.song.len, want = sync.pos + (ctx.currentTime - (ctx.outputLatency || 0.02) - sync.time) * SR, d = ((want - c.pos) % len + len * 1.5) % len - len / 2; if (Math.abs(d) > 12000) c.pos = ((Math.round(want) % len) + len) % len; else n = Math.round(clamp(n + d * 0.15, 0, 8192)); }
  n = Math.min(n, 8192); if (E.T < 0.05) n = 8192; c.run(L, R, n); for (let i = 0; i < n; i++) { E.ring[E.rp] = (L[i] + R[i]) / 2; E.rp = (E.rp + 1) % FN; }
  E.st16 = c.pos / E.song.step; E.beat = Math.exp(-(E.st16 % 4) * 0.9); spectrum((i) => E.ring[(E.rp + i) % FN], E.spec, Math.exp(-dt * 9)); for (const f of E.draws) f(E.T, dt); for (const f of E.subs) f();
}
E.start = (i = 0) => { E.live = true; E.pick(i); requestAnimationFrame(frame); };

// ---- a knob you can really turn ----
E.knob = ({ label, min, max, get, set, fmt = FMT.db, log = false, def, big = false, color }) => {
  const el = document.createElement('div'); el.className = `knob${big ? ' big' : ''}`; if (color) el.style.setProperty('--k', color); el.innerHTML = `<div class="dial" role="slider" tabindex="0" aria-label="${label}" aria-valuemin="${min}" aria-valuemax="${max}"><i></i></div><b>${label}</b><output></output>`;
  const dial = el.firstChild, out = el.lastChild, d0 = def ?? get(), to = (v) => (log ? Math.log(v / min) / Math.log(max / min) : (v - min) / (max - min)), from = (u) => (log ? min * (max / min) ** u : min + u * (max - min)); let u = 0, y = 0, x = 0, shown;
  const put = (v) => { E.touch(); set(from(clamp(v, 0, 1))); };
  dial.addEventListener('pointerdown', (e) => { e.preventDefault(); dial.focus({ preventScroll: true }); dial.setPointerCapture(e.pointerId); u = to(get()); x = e.clientX; y = e.clientY; el.classList.add('on'); });
  dial.addEventListener('pointermove', (e) => { if (!el.classList.contains('on')) return; const k = e.shiftKey ? 900 : 170; u = clamp(u + (y - e.clientY + (e.clientX - x) * 0.6) / k, 0, 1); x = e.clientX; y = e.clientY; put(u); }); for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) dial.addEventListener(t, () => el.classList.remove('on'));
  dial.addEventListener('dblclick', () => { E.touch(); set(d0); });
  dial.addEventListener('keydown', (e) => { const k = { ArrowUp: 0.02, ArrowRight: 0.02, ArrowDown: -0.02, ArrowLeft: -0.02, PageUp: 0.1, PageDown: -0.1 }[e.key]; if (k) { e.preventDefault(); e.stopPropagation(); put(to(get()) + k); } });
  E.subs.push(() => { const v = get(); if (v === shown) return; shown = v; dial.style.setProperty('--u', to(v).toFixed(4)); out.textContent = fmt(v); dial.setAttribute('aria-valuenow', v.toFixed(2)); dial.setAttribute('aria-valuetext', fmt(v)); }); return el;
};
// ---- a small piano ----
const white = [0, 2, 4, 5, 7, 9, 11], names = ['C', 'C sharp', 'D', 'D sharp', 'E', 'F', 'F sharp', 'G', 'G sharp', 'A', 'A sharp', 'B'];
E.piano = (box, lo = 48, hi = 76) => {
  const els = {}, W = []; for (let m = lo; m <= hi; m++) if (white.includes(m % 12)) W.push(m);
  for (let m = lo; m <= hi; m++) { const b = document.createElement('button'), wh = white.includes(m % 12), i = W.filter((x) => x < m).length; b.type = 'button'; b.dataset.m = m; b.className = wh ? 'w' : 'b'; b.setAttribute('aria-label', `${names[m % 12]} ${Math.floor(m / 12) - 1}`); b.style.left = `${(wh ? i : i - 0.31) / W.length * 100}%`; b.style.width = `${(wh ? 1 : 0.62) / W.length * 100}%`; els[m] = b; box.append(b); }
  const on = (id, m) => { if (E.held.get(id) === m) return; m ? (E.touch(), E.played = true, E.held.set(id, m)) : E.held.delete(id); E.dirty = true; }, under = (e) => { const t = document.elementFromPoint(e.clientX, e.clientY); return box.contains(t) ? +t.dataset.m || 0 : 0; };
  box.addEventListener('pointerdown', (e) => { e.stopPropagation(); e.target.releasePointerCapture?.(e.pointerId); on(e.pointerId, under(e)); if (!E.playing) E.sound(true); }); box.addEventListener('pointermove', (e) => { if (E.held.has(e.pointerId)) { const m = under(e); if (m) on(e.pointerId, m); } }); for (const t of ['pointerup', 'pointercancel']) addEventListener(t, (e) => on(e.pointerId, 0));
  box.addEventListener('keydown', (e) => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) { e.preventDefault(); on('focus', +e.target.dataset.m); } }); box.addEventListener('keyup', () => on('focus', 0)); box.addEventListener('focusout', () => on('focus', 0));
  const pc = 'awsedftgyhujkolp'; addEventListener('keydown', (e) => { const i = pc.indexOf(e.key.toLowerCase()); if (E.pianoOn?.() && i >= 0 && !e.repeat && !e.metaKey && !e.ctrlKey && !e.altKey) on(e.key.toLowerCase(), 60 + i); }); addEventListener('keyup', (e) => on(e.key.toLowerCase(), 0)); addEventListener('blur', () => E.held.clear());
  E.subs.push(() => { for (const m in els) els[m].classList.toggle('lit', st.keys.includes(+m)); });
};
}
