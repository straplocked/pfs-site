// The sound of the demos. Loaded twice: by the page (to draw) and as an AudioWorklet (to play),
// so what you see is computed by the same code as what you hear. This is not the plugins' own code.
{
const SR = 44100, TAU = Math.PI * 2, BPM = 104, STEPS = 64;
const STEP = Math.round(SR * 60 / BPM / 4), LEN = STEP * STEPS;
const db = (x) => 20 * Math.log10(Math.max(x, 1e-6)), lin = (d) => 10 ** (d / 20), hz = (m) => 440 * 2 ** ((m - 69) / 12);
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));

class Biquad {
  constructor() { this.b0 = 1; this.b1 = this.b2 = this.a1 = this.a2 = 0; this.z = [0, 0, 0, 0]; }
  set(type, f, g = 0, q = 1) {
    const w = TAU * clamp(f, 10, SR * 0.48) / SR, c = Math.cos(w), s = Math.sin(w), al = s / (2 * q), A = 10 ** (g / 40), r = 2 * Math.sqrt(A) * al;
    let b0, b1, b2, a0, a1, a2;
    if (type === 'bell') { b0 = 1 + al * A; b1 = -2 * c; b2 = 1 - al * A; a0 = 1 + al / A; a1 = b1; a2 = 1 - al / A; }
    else if (type === 'low') { b1 = 1 - c; b0 = b2 = b1 / 2; a0 = 1 + al; a1 = -2 * c; a2 = 1 - al; }
    else if (type === 'high') { b1 = -1 - c; b0 = b2 = -b1 / 2; a0 = 1 + al; a1 = -2 * c; a2 = 1 - al; }
    else if (type === 'band') { b0 = al; b1 = 0; b2 = -al; a0 = 1 + al; a1 = -2 * c; a2 = 1 - al; }
    else { // shelves
      const k = type === 'loshelf' ? 1 : -1;
      b0 = A * (A + 1 - k * (A - 1) * c + r); b1 = 2 * k * A * (A - 1 - k * (A + 1) * c); b2 = A * (A + 1 - k * (A - 1) * c - r);
      a0 = A + 1 + k * (A - 1) * c + r; a1 = -2 * k * (A - 1 + k * (A + 1) * c); a2 = A + 1 + k * (A - 1) * c - r;
    }
    this.b0 = b0 / a0; this.b1 = b1 / a0; this.b2 = b2 / a0; this.a1 = a1 / a0; this.a2 = a2 / a0;
    return this;
  }
  run(x, ch = 0) {
    const z = this.z, i = ch * 2, y = this.b0 * x + z[i];
    z[i] = this.b1 * x - this.a1 * y + z[i + 1]; z[i + 1] = this.b2 * x - this.a2 * y;
    return y;
  }
  gain(f) { // response in dB, for the drawing
    const w = TAU * f / SR, c = Math.cos(w), s = Math.sin(w), c2 = Math.cos(2 * w), s2 = Math.sin(2 * w);
    const n = (this.b0 + this.b1 * c + this.b2 * c2) ** 2 + (this.b1 * s + this.b2 * s2) ** 2;
    const d = (1 + this.a1 * c + this.a2 * c2) ** 2 + (this.a1 * s + this.a2 * s2) ** 2;
    return 10 * Math.log10(n / d);
  }
}

// ---------- the jam: four bars, Em7 to A7, made from scratch ----------
function makeJam() {
  let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1;
  const stem = () => [new Float32Array(LEN), new Float32Array(LEN)];
  const drums = stem(), bass = stem(), keys = stem(), guitar = stem();
  const put = (st, i, v, pan = 0) => { i = ((i % LEN) + LEN) % LEN; st[0][i] += v * Math.min(1, 1 - pan); st[1][i] += v * Math.min(1, 1 + pan); };
  const at = (s) => Math.round(s * STEP + (s % 2 === 1 ? STEP * 0.16 : 0)); // a little swing

  const kick = (s, v) => { let p = 0; for (let i = 0, o = at(s); i < SR * 0.32; i++) { const t = i / SR; p += (46 + 150 * Math.exp(-t * 38)) / SR; put(drums, o + i, v * (Math.sin(TAU * p) * Math.exp(-t * 11) + rnd() * 0.25 * Math.exp(-t * 400))); } };
  const snare = (s, v) => { const f = new Biquad().set('band', 2600, 0, 0.5), h = new Biquad().set('high', 900); for (let i = 0, o = at(s); i < SR * 0.3; i++) { const t = i / SR; put(drums, o + i, v * (Math.sin(TAU * 188 * t) * Math.exp(-t * 26) * 0.6 + h.run(f.run(rnd())) * 1.15 * Math.exp(-t * 15)), 0.05); } };
  const hat = (s, v, len = 0.05) => { const f = new Biquad().set('high', 7800, 0, 0.8); for (let i = 0, o = at(s); i < SR * len * 5; i++) put(drums, o + i, v * f.run(rnd()) * Math.exp(-i / SR / len), 0.35); };
  for (let b = 0; b < 4; b++) {
    const o = b * 16;
    for (const [s, v] of [[0, 1], [7, 0.75], [10, 0.95]]) kick(o + s, v * 0.85);
    if (b === 3) kick(o + 13, 0.7);
    snare(o + 4, 0.8); snare(o + 12, 0.85); snare(o + 9, 0.14); if (b % 2) snare(o + 15, 0.22);
    for (let s = 0; s < 16; s++) if (s !== 14) hat(o + s, s % 4 === 2 ? 0.34 : s % 2 ? 0.12 : 0.24);
    hat(o + 14, 0.3, 0.2);
  }

  const bassNote = (s, l, m, v = 1) => { const f = new Biquad(), n = l * STEP; let p = 0; for (let i = 0, o = at(s); i < n + 900; i++) { const t = i / SR; if (i % 32 === 0) f.set('low', 170 + 900 * Math.exp(-t * 9), 0, 1.5); p = (p + hz(m) / SR) % 1; const e = Math.min(1, i / 120) * Math.exp(-t * 1.5) * (i < n ? 1 : Math.exp(-(i - n) / 200)); put(bass, o + i, v * e * (f.run(2 * p - 1) * 0.5 + Math.sin(TAU * p) * 0.36)); } };
  for (const [o, r] of [[0, 28], [16, 28], [32, 33], [48, 33]]) for (const [s, l, d, v] of [[0, 3, 0, 1], [3, 1, 12, 0.6], [6, 2, 7, 0.8], [8, 1.5, 10, 0.85], [10, 2.5, 0, 1], [14, 1, 7, 0.7], [15, 1, 10, 0.65]]) bassNote(o + s, l, r + d, v);

  const ep = (s, l, ms, v) => ms.forEach((m, k) => { const f = hz(m), n = l * STEP; for (let i = 0, o = at(s) + k * 90; i < n + 4000; i++) { const t = i / SR, e = Math.min(1, i / 60) * Math.exp(-t * 1.7) * (i < n ? 1 : Math.exp(-(i - n) / 900)); const x = Math.sin(TAU * f * t + (1.5 * Math.exp(-t * 5) + 0.35) * Math.sin(TAU * f * t) + 0.35 * Math.exp(-t * 22) * Math.sin(TAU * f * 14 * t)); put(keys, o + i, v * e * x * 0.21, 0.45 * Math.sin(TAU * 4.6 * t)); } });
  const em = [55, 59, 62, 66], a7 = [55, 59, 61, 66];
  for (const [o, c] of [[0, em], [16, em], [32, a7], [48, a7]]) { ep(o, 5, c, 1); ep(o + 7, 1.2, c, 0.75); ep(o + 11, 3.5, c, 0.85); }

  const pluck = (s, l, m, v = 1, bend = 0) => { // Karplus-Strong string into a soft overdrive
    const n = l * STEP, size = 1024, buf = new Float32Array(size); let per = SR / hz(m), w = 0, lp = 0, last = 0; const tone = new Biquad().set('low', 3400, 0, 0.8);
    for (let i = 0, o = at(s); i < n + 2500; i++) {
      const pp = per / 2 ** (bend * clamp(i / 3500, 0, 1) / 12), r = (w - pp + size * 4) % size, a = r | 0, y = buf[a] + (buf[(a + 1) % size] - buf[a]) * (r - a);
      const x = i < per ? rnd() * 0.8 : 0; lp += 0.62 * (y - lp); buf[w] = x + lp * (i < n ? 0.996 : 0.96); w = (w + 1) % size;
      const d = Math.tanh(4.2 * buf[(w + size - 1) % size]); last = tone.run(d); put(guitar, o + i, v * last * 0.34 * Math.min(1, i / 40), -0.35);
    }
  };
  for (const [s, l, m, v, b] of [[0, 2, 64, 1], [2, 1, 67, 0.8], [3, 3, 69, 1, 0], [6, 2, 71, 1], [8, 4, 74, 1, 0], [12, 1.5, 71, 0.8], [14, 2, 69, 0.9], [18, 2, 67, 0.9], [20, 2, 69, 0.8], [22, 4, 69, 1, 2], [27, 1, 67, 0.7], [28, 3, 64, 0.9], [32, 2, 69, 1], [34, 1, 71, 0.8], [35, 3, 73, 1], [38, 2, 76, 1], [40, 5, 74, 1, 2], [46, 1.5, 73, 0.8], [48, 2, 71, 0.9], [50, 2, 69, 0.8], [52, 3, 67, 0.9], [56, 1, 64, 0.8], [57, 1, 67, 0.8], [58, 5, 69, 1, 0]]) pluck(s, l, m, v, b || 0);

  const room = (st, wet) => { // small stereo room, run round the loop twice so the tail wraps
    for (const ch of [0, 1]) {
      const src = st[ch], out = new Float32Array(LEN), ds = [1687, 1601, 2053, 2251].map((d) => d + ch * 37), bs = ds.map((d) => new Float32Array(d)), lp = [0, 0, 0, 0];
      for (let i = 0; i < LEN * 2; i++) { const x = src[i % LEN]; let y = 0; for (let k = 0; k < 4; k++) { const b = bs[k], j = i % ds[k], v = b[j]; y += v; lp[k] += 0.45 * (v - lp[k]); b[j] = x + lp[k] * 0.74; } if (i >= LEN) out[i - LEN] = y * wet * 0.25; }
      for (let i = 0; i < LEN; i++) src[i] += out[i];
    }
  };
  room(drums, 0.22); room(keys, 0.5); room(guitar, 0.6);
  return [drums, bass, keys, guitar];
}

// ---------- effects and voices, one sample at a time ----------
const NEUTRAL = { eq: [0, 0, 0, 0], thr: 0, drive: 0, mb: [0, 0, 0, 0], solo: -1, clash: 0, vox: 0, synth: 0, mix: [1, 1, 1, 1] };
const XF = [160, 900, 4200];
class Chain {
  constructor(jam) {
    this.jam = jam; this.pos = 0; this.p = null; this.s = { eq: [0, 0, 0, 0], thr: 0, drive: 0, mb: [0, 0, 0, 0], on: [1, 1, 1, 1], clash: 0, vox: 0, synth: 0, mix: [1, 1, 1, 1], f: [60, 320, 1800, 9000], cut: 1200, res: 0.3 };
    const mk = (n) => Array.from({ length: n }, () => new Biquad());
    this.eq = mk(4); this.xo = mk(3); this.keyCut = mk(3); this.gtrCut = mk(3); this.form = mk(4);
    this.env = 0; this.gr = 0; this.menv = [0, 0, 0, 0]; this.mgr = [0, 0, 0, 0]; this.lg = 1; this.lgr = 0;
    this.dl = [new Float32Array(128), new Float32Array(128)]; this.di = 0; this.hold = 0; this.peak = 0;
    this.voices = []; this.vp = 0; this.vf = 200; this.va = 0; this.noise = 1; this.tick = 0;
    this.lvl = { in: 0, out: 0, band: [0, 0, 0, 0], bandOut: [0, 0, 0, 0], over: 0 };
  }
  set(p) { this.p = p; }
  glide() { // every 32 samples: move towards the targets, so nothing clicks
    const s = this.s, p = this.p || NEUTRAL, k = 0.06, to = (a, b) => a + (b - a) * k;
    for (let i = 0; i < 4; i++) {
      s.eq[i] = to(s.eq[i], p.eq[i]); s.mb[i] = to(s.mb[i], p.mb[i]); s.mix[i] = to(s.mix[i], p.mix[i]);
      s.on[i] = to(s.on[i], p.solo < 0 || p.solo === i ? 1 : 0);
      if (p.f) s.f[i] = s.f[i] * (p.f[i] / s.f[i]) ** 0.12;
      this.eq[i].set(['loshelf', 'bell', 'bell', 'hishelf'][i], s.f[i], s.eq[i], i % 3 ? 0.9 : 0.7);
    }
    for (const q of ['thr', 'drive', 'clash', 'vox', 'synth']) s[q] = to(s[q], p[q] || 0);
    if (p.cut) { s.cut = s.cut * (p.cut / s.cut) ** 0.12; s.res = to(s.res, p.res); }
    XF.forEach((f, i) => this.xo[i].set('low', f, 0, 0.7));
    [420, 1050, 2600].forEach((f, i) => this.keyCut[i].set('bell', f, -17 * s.clash, 1.3));
    [240, 680, 1650].forEach((f, i) => this.gtrCut[i].set('bell', f, -17 * s.clash, 1.5));
    this.sync();
  }
  sync() {
    const want = this.p?.keys || [];
    for (const v of this.voices) if (v.on && !want.includes(v.m)) v.on = false;
    for (const m of want) if (!this.voices.some((v) => v.on && v.m === m)) { if (this.voices.length > 7) this.voices.shift(); this.voices.push({ m, on: true, a: 0, e: 1, p1: 0, p2: 0.4, p3: 0, i1: 0, i2: 0 }); }
    this.voices = this.voices.filter((v) => v.on || v.a > 0.001);
  }
  voice() {
    const s = this.s; let out = 0;
    for (const v of this.voices) {
      v.a += v.on ? (1 - v.a) * 0.004 : -v.a * 0.00022; v.e *= 0.99988;
      const f = hz(v.m) / SR; const saw = (p, d) => { let y = 2 * p - 1; if (p < d) { const t = p / d; y -= t + t - t * t - 1; } else if (p > 1 - d) { const t = (p - 1) / d; y -= t * t + t + t + 1; } return y; };
      v.p1 = (v.p1 + f * 1.004) % 1; v.p2 = (v.p2 + f * 0.996) % 1; v.p3 = (v.p3 + f / 2) % 1;
      const x = Math.tanh((saw(v.p1, f) + saw(v.p2, f) + Math.sin(TAU * v.p3) * 0.9) * 0.6);
      const g = Math.tan(Math.PI * clamp(s.cut * (1 + 3 * v.e * v.e), 40, 15000) / SR), R = 1.9 - 1.72 * s.res, h = 1 / (1 + R * g + g * g);
      const hp = (x - (R + g) * v.i1 - v.i2) * h, bp = g * hp + v.i1, lp = g * bp + v.i2; v.i1 = Math.tanh((g * hp + bp) * 0.5) * 2; v.i2 = g * bp + lp;
      out += lp * v.a;
    }
    return out * 0.3;
  }
  sing(pos) { // a simple "ah", so there is something to tune
    const notes = this.p?.notes; if (!notes) return 0;
    const st = pos / STEP; let n = null; for (const k of notes) if (st >= k.s && st < k.s + k.l) n = k;
    this.va += ((n && st < n.s + n.l - 0.35 ? 1 : 0) - this.va) * 0.0009;
    if (n) { const t = (st - n.s) * STEP / SR, m = n.m + n.off / 100 + Math.sin(TAU * 5.4 * t) * 0.22 * clamp(t * 3 - 0.5, 0, 1); this.vf += (hz(m) - this.vf) * 0.0022; }
    this.vp = (this.vp + this.vf / SR) % 1; this.noise = (this.noise * 16807) % 2147483647;
    const x = (2 * this.vp - 1) * 0.8 + (this.noise / 1073741824 - 1) * 0.04, F = this.form;
    return this.va * (F[0].run(x) * 1.5 + F[1].run(x) * 0.95 + F[2].run(x) * 0.5 + F[3].run(x) * 0.35);
  }
  run(L, R, n) {
    const s = this.s, J = this.jam, lv = this.lvl; lv.in = lv.out = lv.over = 0; lv.band.fill(0); lv.bandOut.fill(0);
    if (!this.tuned) { [[720, 6], [1180, 8], [2750, 11], [3600, 12]].forEach(([f, q], i) => this.form[i].set('band', f, 0, q)); this.tuned = 1; }
    for (let i = 0; i < n; i++) {
      if (this.tick++ % 32 === 0) this.glide();
      const p = this.pos; let l = 0, r = 0;
      for (let k = 0; k < 4; k++) {
        let a = J[k][0][p] * s.mix[k], b = J[k][1][p] * s.mix[k];
        if (k > 1) for (const q of k === 2 ? this.keyCut : this.gtrCut) { a = q.run(a, 0); b = q.run(b, 1); }
        l += a; r += b;
      }
      if (s.vox > 0.002) { const v = this.sing(p) * s.vox; l += v; r += v; }
      if (this.voices.length) { const v = this.voice() * s.synth; l += v; r += v; }
      for (const q of this.eq) { l = q.run(l, 0); r = q.run(r, 1); }
      l *= 0.62; r *= 0.62;
      let pk = Math.max(Math.abs(l), Math.abs(r)); if (pk > lv.in) lv.in = pk;
      // compressor
      this.env += (pk - this.env) * (pk > this.env ? 0.006 : 0.00022);
      const over = db(this.env) + 4 - s.thr, want = s.thr < -0.3 && over > 0 ? over * 0.8 : 0;
      this.gr += (want - this.gr) * (want > this.gr ? 0.02 : 0.0006);
      if (this.gr > 0.01 || s.thr < -0.3) { const g = lin(-this.gr - s.thr * 0.52); l *= g; r *= g; }
      // four bands; they always add up to the input when nothing is held down
      let a = l, b = r, ol = 0, or = 0;
      for (let k = 0; k < 4; k++) {
        const x = k < 3 ? this.xo[k].run(a, 0) : a, y = k < 3 ? this.xo[k].run(b, 1) : b; a -= x; b -= y;
        const m = Math.max(Math.abs(x), Math.abs(y)); this.menv[k] += (m - this.menv[k]) * (m > this.menv[k] ? 0.01 : 0.0003); if (m > lv.band[k]) lv.band[k] = m;
        const ov = db(this.menv[k]) - s.mb[k], w = s.mb[k] < -0.3 && ov > 0 ? ov : 0; this.mgr[k] += (w - this.mgr[k]) * (w > this.mgr[k] ? 0.01 : 0.0004);
        const g = (this.mgr[k] > 0.01 ? lin(-this.mgr[k]) : 1) * s.on[k]; ol += x * g; or += y * g; if (m * g > lv.bandOut[k]) lv.bandOut[k] = m * g;
      }
      // limiter, always there as a safety net
      const d = lin(s.drive); l = ol * d; r = or * d; pk = Math.max(Math.abs(l), Math.abs(r)); if (pk > lv.over) lv.over = pk;
      const need = pk > 0.89 ? 0.89 / pk : 1; if (need < this.hold || this.hc-- <= 0 || !this.hold) { this.hold = need; this.hc = 128; }
      this.lg += (this.hold - this.lg) * (this.hold < this.lg ? 0.05 : 0.0007);
      const D = this.dl, j = this.di; const x = D[0][j] * this.lg, y = D[1][j] * this.lg; D[0][j] = l; D[1][j] = r; this.di = (j + 1) % 128;
      L[i] = clamp(x, -0.89, 0.89); R[i] = clamp(y, -0.89, 0.89); const o = Math.max(Math.abs(L[i]), Math.abs(R[i])); if (o > lv.out) lv.out = o;
      this.pos = p + 1 >= LEN ? 0 : p + 1;
    }
    this.lgr = -db(this.lg);
  }
}

globalThis.DSP = { SR, STEP, LEN, STEPS, BPM, XF, NEUTRAL, Biquad, Chain, makeJam, db, lin, hz, clamp };

// In a worker: make the jam without holding up the page.
if (typeof importScripts === 'function') onmessage = () => { const j = makeJam(); postMessage(j, j.flat().map((a) => a.buffer)); };

if (typeof registerProcessor === 'function') {
  registerProcessor('jam', class extends AudioWorkletProcessor {
    constructor() {
      super(); this.vol = 0; this.to = 0;
      this.port.onmessage = ({ data: m }) => {
        if (m.jam) this.chain = new Chain(m.jam);
        if (!this.chain) return;
        if (m.params) this.chain.set(m.params);
        if (m.pos !== undefined) this.chain.pos = m.pos;
        if (m.play !== undefined) this.to = m.play ? 1 : 0;
      };
    }
    process(_, [out]) {
      const c = this.chain; if (!c || (!this.to && this.vol < 0.001)) return true;
      if (this.n = (this.n || 0) + 1, this.n % 64 === 1) this.port.postMessage({ pos: c.pos, time: currentTime });
      const L = out[0], R = out[1] || (this.spare ||= new Float32Array(128)); c.run(L, R, L.length);
      for (let i = 0; i < L.length; i++) { this.vol += (this.to - this.vol) * 0.0008; L[i] *= this.vol; R[i] *= this.vol; }
      return true;
    }
  });
}
}
