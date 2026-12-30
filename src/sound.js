// Songs and effects for the demos. The page loads it to draw, an AudioWorklet loads it to play, a Worker loads it to
// make the songs. Everything is synthesized here: no samples. It shows the ideas of the plugins, not their exact sound.
{
const SR = 44100, TAU = Math.PI * 2;
const db = (x) => 20 * Math.log10(Math.max(x, 1e-6)), lin = (d) => 10 ** (d / 20), hz = (m) => 440 * 2 ** ((m - 69) / 12);
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));

class Biquad {
  constructor(...a) { this.b0 = 1; this.b1 = this.b2 = this.a1 = this.a2 = 0; this.z = [0, 0, 0, 0]; if (a.length) this.set(...a); }
  set(type, f, g = 0, q = 0.7) {
    const w = TAU * clamp(f, 10, SR * 0.48) / SR, c = Math.cos(w), s = Math.sin(w), al = s / (2 * q), A = 10 ** (g / 40), r = 2 * Math.sqrt(A) * al;
    let b0, b1, b2, a0, a1, a2;
    if (type === 'bell') { b0 = 1 + al * A; b1 = -2 * c; b2 = 1 - al * A; a0 = 1 + al / A; a1 = b1; a2 = 1 - al / A; }
    else if (type === 'low') { b1 = 1 - c; b0 = b2 = b1 / 2; a0 = 1 + al; a1 = -2 * c; a2 = 1 - al; }
    else if (type === 'high') { b1 = -1 - c; b0 = b2 = -b1 / 2; a0 = 1 + al; a1 = -2 * c; a2 = 1 - al; }
    else if (type === 'band') { b0 = al; b1 = 0; b2 = -al; a0 = 1 + al; a1 = -2 * c; a2 = 1 - al; }
    else { const k = type === 'loshelf' ? 1 : -1;
      b0 = A * (A + 1 - k * (A - 1) * c + r); b1 = 2 * k * A * (A - 1 - k * (A + 1) * c); b2 = A * (A + 1 - k * (A - 1) * c - r);
      a0 = A + 1 + k * (A - 1) * c + r; a1 = -2 * k * (A - 1 + k * (A + 1) * c); a2 = A + 1 + k * (A - 1) * c - r; }
    this.b0 = b0 / a0; this.b1 = b1 / a0; this.b2 = b2 / a0; this.a1 = a1 / a0; this.a2 = a2 / a0; return this;
  }
  run(x, ch = 0) { const z = this.z, i = ch * 2, y = this.b0 * x + z[i]; z[i] = this.b1 * x - this.a1 * y + z[i + 1]; z[i + 1] = this.b2 * x - this.a2 * y; return y; }
  gain(f) {
    const w = TAU * f / SR, c = Math.cos(w), s = Math.sin(w), c2 = Math.cos(2 * w), s2 = Math.sin(2 * w);
    return 10 * Math.log10(((this.b0 + this.b1 * c + this.b2 * c2) ** 2 + (this.b1 * s + this.b2 * s2) ** 2) / ((1 + this.a1 * c + this.a2 * c2) ** 2 + (this.a1 * s + this.a2 * s2) ** 2));
  }
}
const saw = (p, d) => { let y = 2 * p - 1; if (p < d) { const t = p / d; y -= t + t - t * t - 1; } else if (p > 1 - d) { const t = (p - 1) / d; y -= t * t + t + t + 1; } return y; };

// ================= a small studio =================
class Studio {
  constructor(bpm, bars) { this.step = Math.round(SR * 60 / bpm / 4); this.steps = bars * 16; this.len = this.step * this.steps; this.seed = 11; }
  rnd() { return ((this.seed = (this.seed * 16807) % 2147483647) / 2147483647) * 2 - 1; }
  stem() { return [new Float32Array(this.len), new Float32Array(this.len)]; }
  put(st, i, v, pan = 0) { i = ((i % this.len) + this.len) % this.len; st[0][i] += v * Math.min(1, 1 - pan); st[1][i] += v * Math.min(1, 1 + pan); }
  at(s, loose = 0) { return Math.round(s * this.step + this.rnd() * loose * SR); }
  kick(st, s, v, { f = 48, top = 150, dec = 10, click = 0.25, len = 0.4, snap = 36 } = {}) { let p = 0; const hp = new Biquad('high', 1800); for (let i = 0, o = this.at(s); i < SR * len; i++) { const t = i / SR; p += (f + top * Math.exp(-t * snap)) / SR; this.put(st, o + i, v * (Math.sin(TAU * p) * Math.exp(-t * dec) + click * hp.run(this.rnd()) * Math.exp(-t * 260) * 2)); } }
  snare(st, s, v, { f = 185, body = 0.55, dec = 15, bright = 2600, ring = 24, pan = 0.04, len = 0.35 } = {}) { const b = new Biquad('band', bright, 0, 0.45), h = new Biquad('high', 700); for (let i = 0, o = this.at(s); i < SR * len; i++) { const t = i / SR; this.put(st, o + i, v * ((Math.sin(TAU * f * t * (1 + 0.3 * Math.exp(-t * 60))) + 0.5 * Math.sin(TAU * f * 1.72 * t)) * Math.exp(-t * ring) * body + h.run(b.run(this.rnd())) * 1.3 * Math.exp(-t * dec)), pan); } }
  hat(st, s, v, { len = 0.04, f = 7600, pan = 0.35 } = {}) { const h = new Biquad('high', f, 0, 0.9), l = new Biquad('low', 13500); for (let i = 0, o = this.at(s); i < SR * len * 5; i++) this.put(st, o + i, v * l.run(h.run(this.rnd())) * Math.exp(-i / SR / len), pan); }
  cymbal(st, s, v, { len = 1.4, pan = -0.4, f = 3200, trash = 0 } = {}) { // six clashing squares plus noise
    const h = new Biquad('high', f), l = new Biquad('low', 11500), fs = [2.0, 3.0, 4.16, 5.43, 6.79, 8.21].map((k) => k * (trash ? 187 : 243)); const p = fs.map(() => 0);
    for (let i = 0, o = this.at(s); i < SR * len * 2; i++) { let x = this.rnd() * 0.9; for (let k = 0; k < 6; k++) { p[k] = (p[k] + fs[k] / SR) % 1; x += (p[k] < 0.5 ? 0.22 : -0.22); } const t = i / SR; this.put(st, o + i, v * l.run(h.run(x)) * (Math.exp(-t / len * 2.4) * 0.6 + Math.exp(-t * 18) * 0.5) * Math.min(1, i / 60), pan + 0.1 * Math.sin(t * 5)); }
  }
  tom(st, s, v, f, pan = 0, dec = 7) { let p = 0; const b = new Biquad('low', 900); for (let i = 0, o = this.at(s); i < SR * 0.7; i++) { const t = i / SR; p += f * (1 + 0.7 * Math.exp(-t * 22)) / SR; this.put(st, o + i, v * (Math.sin(TAU * p) * Math.exp(-t * dec) + b.run(this.rnd()) * 0.7 * Math.exp(-t * 45)), pan); } }
  // a subtractive voice: `n` detuned saws (or a pulse) into a low-pass with an envelope
  synth(st, s, l, m, v, { n = 2, det = 0.1, pw = 0, sub = 0, cut = 900, env = 2000, dec = 6, q = 1, a = 0.004, d = 0.6, sus = 1, r = 0.12, wide = 0, pan = 0, vib = 0, rise = 0, glide = 0 } = {}) {
    const len = Math.round(l * this.step), tail = Math.round(r * 5 * SR), F = [new Biquad(), new Biquad()], ph = Array.from({ length: n }, () => (this.rnd() + 1) / 2), o = this.at(s), ratio = ph.map((_, k) => 2 ** ((n > 1 ? (k / (n - 1) * 2 - 1) * det : 0) / 12)); let sp = 0, amp = 0;
    for (let i = 0; i < len + tail; i++) {
      const t = i / SR; if (i % 32 === 0) { const c = rise ? cut + env * Math.min(1, t / rise) : cut + env * Math.exp(-t * dec); F[0].set('low', c, 0, q); F[1].set('low', c, 0, q); }
      const bend = vib * Math.sin(TAU * 5.2 * t) * clamp(t * 3 - 0.6, 0, 1) + glide * Math.exp(-t * 22), f = hz(m + bend) / SR; let L = 0, R = 0;
      for (let k = 0; k < n; k++) { const w = f * ratio[k]; ph[k] = (ph[k] + w) % 1; let x = saw(ph[k], w); if (pw) x -= saw((ph[k] + pw) % 1, w); const pn = n > 1 ? wide * (k % 2 ? 1 : -1) * (0.4 + 0.6 * k / n) : 0; L += x * (1 - pn); R += x * (1 + pn); }
      sp = (sp + f / 2) % 1; const sb = sub * Math.sin(TAU * sp) * n;
      const e = i < len ? Math.min(1, t / a) * (sus + (1 - sus) * Math.exp(-t / d)) : amp * Math.exp(-(i - len) / SR / r); if (i < len) amp = e;
      const g = v * e / n; let j = (o + i) % this.len; st[0][j] += g * F[0].run(L + sb) * Math.min(1, 1 - pan); st[1][j] += g * F[1].run(R + sb) * Math.min(1, 1 + pan);
    }
  }
  // a plucked string (Karplus-Strong)
  string(st, s, l, m, v, { bright = 0.6, keep = 0.9965, pick = 0.16, pan = 0, off = 0, end = 0.95, vib = 0, bend = 0 } = {}) {
    const size = 2048, buf = new Float32Array(size), per = SR / hz(m), n = Math.round(l * this.step), o = this.at(s) + off, fdb = keep ** (110 / hz(m) * 0.5 + 0.5); let w = 0, lp = 0, nz = 0; const la = 0.35 + 0.5 * bright, dly = (1 - la) / la; const ex = new Float32Array(Math.ceil(per)); for (let i = 0; i < ex.length; i++) { nz += bright * (this.rnd() - nz); ex[i] = nz; }
    for (let i = 0; i < n + 5000; i++) {
      const t = i / SR, pp = per / 2 ** ((bend * clamp(t * 7, 0, 1) + vib * Math.sin(TAU * 5.4 * t) * clamp(t * 4 - 1, 0, 1)) / 12), rd = (w - pp + dly + size * 4) % size, a = rd | 0, y = buf[a] + (buf[(a + 1) % size] - buf[a]) * (rd - a);
      let x = i < ex.length ? ex[i] : 0; const k = Math.round(per * pick); if (i >= k && i - k < ex.length) x -= ex[i - k];
      lp += la * (y - lp); const z = x + lp * (i < n ? fdb : end); buf[w] = z; w = (w + 1) % size; this.put(st, o + i, v * z, pan);
    }
  }
  each(st, make) { for (const ch of [0, 1]) { const f = make(ch), x = st[ch]; for (let i = 0; i < this.len; i++) f(x[i], i); for (let i = 0; i < this.len; i++) x[i] = f(x[i], i); } return st; } // twice round, so the loop has no seam
  eq(st, ...bands) { return this.each(st, () => { const q = bands.map((b) => new Biquad(...b)); return (x) => { for (const f of q) x = f.run(x); return x; }; }); }
  amp(st, gain, { tight = 110, dark = 4600, mid = 3 } = {}) { // high-gain amplifier and speaker, 2x oversampled
    return this.each(st, () => { const hp = new Biquad('high', tight, 0, 0.8), pre = new Biquad('bell', 900, 5, 0.6), a = new Biquad('low', 9000), b = new Biquad('high', 75), c = [new Biquad('low', dark, 0, 0.9), new Biquad('low', dark * 1.25, 0, 0.7), new Biquad('bell', 2700, mid, 0.9), new Biquad('bell', 430, -4, 0.9), new Biquad('bell', 120, 3, 1)]; let last = 0;
      const sh = (x) => Math.tanh(1.6 * Math.tanh(gain * x + 0.12)) ; return (x) => { x = pre.run(hp.run(x)); const y = (sh((x + last) / 2) + sh(x)) / 2; last = x; let z = b.run(a.run(y)); for (const q of c) z = q.run(z); return z; }; });
  }
  verb(st, wet, { time = 0.8, damp = 0.4, pre = 0.01, low = 180 } = {}) { // eight-line reverb
    const ds = [1423, 1637, 1811, 1979, 2213, 2423, 2633, 2851], fb = ds.map((d) => 10 ** (-3 * d / SR / time)), bs = ds.map((d) => new Float32Array(d)), lp = new Float32Array(8), P = Math.round(pre * SR), [A, B] = st, OL = new Float32Array(this.len), OR = new Float32Array(this.len), hl = new Biquad('high', low), hr = new Biquad('high', low);
    for (let i = 0; i < this.len * 2; i++) { const j = (i - P + this.len) % this.len, l = hl.run(A[j]), r = hr.run(B[j]); let sum = 0; const v = this._v ||= new Float32Array(8); for (let k = 0; k < 8; k++) { v[k] = bs[k][i % ds[k]]; sum += v[k]; } sum *= 0.25; let a = 0, b = 0; for (let k = 0; k < 8; k++) { if (k & 1) b += v[k]; else a += v[k]; lp[k] += (1 - damp) * ((v[k] - sum) - lp[k]); bs[k][i % ds[k]] = (k & 1 ? r : l) + lp[k] * fb[k]; } if (i >= this.len) { OL[i - this.len] = a; OR[i - this.len] = b; } }
    for (let i = 0; i < this.len; i++) { A[i] += OL[i] * wet * 0.35; B[i] += OR[i] * wet * 0.35; } return st;
  }
  echo(st, steps, fb, wet) { const d = Math.round(steps * this.step), [A, B] = st, l = this.len, x = new Float32Array(l), y = new Float32Array(l); for (let k = 1, g = wet; k < 6; k++, g *= fb) for (let i = 0; i < l; i++) { const j = (i - d * k + l * 8) % l; (k % 2 ? x : y)[i] += (A[j] + B[j]) * 0.5 * g; } for (let i = 0; i < l; i++) { A[i] += x[i] * 0.75 + y[i] * 0.25; B[i] += y[i] * 0.75 + x[i] * 0.25; } return st; }
  pump(st, depth, every = 4, back = 0.75) { const n = every * this.step; for (const x of st) for (let i = 0; i < this.len; i++) { const t = (i % n) / n; x[i] *= 1 - depth * (1 - clamp(t / back, 0, 1)) ** 1.6; } return st; }
  add(a, b, g = 1) { for (const c of [0, 1]) for (let i = 0; i < this.len; i++) a[c][i] += b[c][i] * g; return a; }
  level(st, rms) { let e = 0; for (const x of st) for (let i = 0; i < x.length; i += 3) e += x[i] ** 2; const g = lin(rms) / Math.sqrt(e / (this.len * 2 / 3) + 1e-12); for (const x of st) for (let i = 0; i < x.length; i++) x[i] *= g; return st; }
  soft(st, k = 1.6) { for (const x of st) for (let i = 0; i < x.length; i++) x[i] = Math.tanh(x[i] * k) / k; return st; }
}

// ================= the songs =================
const SONGS = [
  { id: 'synthwave', name: 'Night drive', kind: 'Synthwave', bpm: 100, bars: 8, parts: ['Drums', 'Bass', 'Pads', 'Lead'], arp: [57, 60, 64, 69, 72, 76], voice: 0, scale: [57, 60, 62, 64, 67, 69, 72, 74, 76, 79, 81],
    sung: [[0, 6, 69], [6, 2, 71], [8, 7, 72], [16, 8, 69], [26, 6, 67], [32, 6, 67], [38, 2, 69], [40, 8, 72], [48, 12, 71], [64, 6, 72], [70, 2, 74], [72, 7, 76], [80, 8, 72], [90, 6, 69], [96, 8, 69], [104, 8, 72], [112, 14, 71]],
    make(S) {
      const dr = S.stem(), sn = S.stem(), ba = S.stem(), pad = S.stem(), arp = S.stem(), ld = S.stem();
      for (let b = 0; b < 8; b++) { const o = b * 16; for (const s of [0, 4, 8, 12]) S.kick(dr, o + s, 0.95, { f: 47, top: 170, dec: 9 }); if (b % 2) S.kick(dr, o + 14, 0.6);
        S.snare(sn, o + 4, 0.8, { f: 170, dec: 12 }); S.snare(sn, o + 12, 0.8, { f: 170, dec: 12 });
        for (let s = 0; s < 16; s++) S.hat(dr, o + s, s % 4 === 2 ? 0.26 : s % 2 ? 0.07 : 0.12, { len: s % 4 === 2 ? 0.09 : 0.03 });
        if (b % 4 === 0) S.cymbal(dr, o, 0.2, { len: 1.8 }); if (b === 3 || b === 7) [[8, 190, -0.5], [9, 190, -0.5], [10, 145, 0], [11, 145, 0], [12, 105, 0.4], [14, 84, 0.5]].forEach(([s, f, p]) => S.tom(dr, o + s, 0.6, f, p)); }
      S.verb(sn, 1.5, { time: 1.6, damp: 0.25, pre: 0.004 }); // the big gated snare
      const hold = 3.1 * S.step; for (const x of sn) for (let i = 0; i < S.len; i++) { const q = (i - 4 * S.step + S.len) % (8 * S.step); if (q > hold) x[i] *= Math.exp(-(q - hold) / 500); } S.add(dr, sn, 0.8);
      const R = [33, 29, 36, 31, 33, 29, 38, 28], C = [[57, 60, 64, 69], [57, 60, 65, 69], [55, 60, 64, 67], [55, 59, 62, 67], [57, 60, 64, 71], [57, 60, 65, 69], [57, 62, 65, 69], [56, 59, 64, 68]];
      R.forEach((r, b) => { for (let s = 0; s < 16; s += 1) if (s % 4) S.synth(ba, b * 16 + s, 0.8, r + (s % 4 === 2 ? 12 : 0), s % 4 === 2 ? 0.8 : 0.62, { n: 2, det: 0.07, sub: 0.6, cut: 220, env: 1500, dec: 22, q: 1.6, r: 0.02 }); S.synth(ba, b * 16, 1, r, 0.5, { cut: 300, env: 900, dec: 20, sub: 0.9 }); });
      C.forEach((c, b) => { for (const m of c) S.synth(pad, b * 16, 15.7, m, 0.3, { n: 6, det: 0.17, cut: 900, env: 1500, rise: 1.6, a: 0.12, r: 0.3, wide: 0.8 }); for (let s = 0; s < 16; s++) S.synth(arp, b * 16 + s, 0.7, c[[0, 2, 1, 3, 2, 1, 3, 2][s % 8]] + (s % 8 > 3 ? 24 : 12), 0.3, { n: 1, pw: 0.3, cut: 700, env: 4200, dec: 16, q: 1.2, r: 0.03, pan: s % 2 ? 0.5 : -0.5 }); });
      S.pump(S.verb(pad, 0.6, { time: 2.4 }), 0.75); S.echo(arp, 3, 0.5, 0.5); S.pump(arp, 0.35); S.level(pad, -20); S.add(pad, S.level(arp, -24));
      const mel = [[0, 6, 76], [6, 2, 74], [8, 4, 72], [12, 4, 69], [16, 8, 72], [24, 2, 69], [26, 2, 72], [28, 4, 77], [32, 6, 76], [38, 2, 74], [40, 6, 72], [46, 2, 74], [48, 12, 74], [60, 2, 71], [62, 2, 74], [64, 6, 76], [70, 2, 77], [72, 4, 79], [76, 4, 81], [80, 8, 81], [88, 4, 79], [92, 4, 77], [96, 6, 77], [102, 2, 76], [104, 6, 74], [110, 2, 76], [112, 12, 76]];
      for (const [s, l, m] of mel) S.synth(ld, s, l - 0.2, m, 0.5, { n: 3, det: 0.1, cut: 1300, env: 3200, dec: 2.2, q: 1.1, a: 0.012, r: 0.12, vib: 0.22, glide: -0.7, wide: 0.3 });
      S.echo(ld, 3, 0.45, 0.4); S.verb(ld, 0.7, { time: 2.2 });
      return [S.level(S.soft(dr), -15.5), S.level(ba, -17.5), S.level(pad, -20), S.level(ld, -20.5)];
    } },
  { id: 'metal', name: 'Load bearing', kind: 'Metal', bpm: 138, bars: 8, parts: ['Drums', 'Bass', 'Rhythm', 'Lead'], arp: [48, 55, 60, 63, 67, 72], voice: 0, scale: [48, 51, 53, 55, 56, 58, 60, 63, 65, 67, 68, 70, 72],
    sung: [[0, 7, 60], [8, 6, 63], [16, 7, 62], [24, 7, 60], [32, 7, 63], [40, 6, 67], [48, 14, 65], [64, 14, 68], [80, 14, 70], [96, 14, 72], [112, 6, 70], [118, 8, 67]],
    make(S) {
      const dr = S.stem(), rm = S.stem(), ba = S.stem(), gl = S.stem(), gr = S.stem(), ld = S.stem();
      // riff: [step, length, root, muted]
      const A = [[0, 1, 36, 1], [1, 1, 36, 1], [2, 1, 36, 1], [4, 1, 36, 1], [5, 1, 36, 1], [6, 1.8, 39, 0], [8, 1, 36, 1], [10, 1, 36, 1], [11, 1, 36, 1], [12, 1.8, 37, 0], [14, 1.8, 42, 0]], B = [[0, 1, 36, 1], [1, 1, 36, 1], [2, 1, 36, 1], [4, 1, 36, 1], [5, 1, 36, 1], [6, 1.8, 43, 0], [8, 1, 36, 1], [9, 1, 36, 1], [10, 1.8, 42, 0], [12, 1.8, 41, 0], [14, 1.8, 39, 0]];
      const riff = [A, B, A, B, 44, 46, 48, 43].flatMap((x, b) => (Array.isArray(x) ? x.map(([s, l, m, p]) => [b * 16 + s, l, m, p]) : [[b * 16, 5.8, x, 0], [b * 16 + 6, 5.8, x, 0], [b * 16 + 12, 3.8, x, 0]])).filter(([s]) => s < 124); riff.push([124, 1, 43, 0], [125, 1, 42, 0], [126, 1, 39, 0], [127, 1, 37, 0]);
      for (const [st, d] of [[gl, 0], [gr, 1]]) for (const [s, l, m, mute] of riff) for (const [k, i] of [[0, 1], [7, 0.9], [12, 0.6]]) { if (mute && k === 12) continue; S.string(st, s, l * (mute ? 0.62 : 0.97), m + k + (d ? 0.04 : -0.04), 0.5 * i, { bright: mute ? 0.42 : 0.72, keep: mute ? 0.972 : 0.9985, pick: mute ? 0.08 : 0.13, end: 0.6, off: Math.round((S.rnd() + d) * 160) }); }
      S.amp(gl, 26, { tight: 120, dark: 4700 }); S.amp(gr, 22, { tight: 105, dark: 5100, mid: 2 }); const gtr = [gl[0], gr[0]].map((x) => new Float32Array(x)); // one player on each side
      for (let i = 0; i < S.len; i++) { const l = gl[0][i], r = gr[1][i]; gtr[0][i] = l + r * 0.12; gtr[1][i] = r + l * 0.12; }
      for (const [s, l, m, mute] of riff) S.string(ba, s, l * (mute ? 0.8 : 0.97), m - 12, 0.9, { bright: 0.6, keep: 0.9975, end: 0.7 }); const grit = [ba[0].slice(), ba[1].slice()]; S.eq(ba, ['low', 320], ['high', 34]); S.level(ba, -19); S.amp(grit, 9, { tight: 300, dark: 3800, mid: 4 }); S.add(ba, S.level(grit, -26));
      const kk = (s, v = 0.95) => S.kick(dr, s, v, { f: 54, top: 190, dec: 15, click: 0.75, len: 0.25, snap: 55 });
      for (let b = 0; b < 8; b++) { const o = b * 16; if (b < 4) { for (const [s, , , p] of (b % 2 ? B : A)) if (p || s === 6 || s === 12) kk(o + s); S.snare(rm, o + 4, 0.9, { f: 205, dec: 17, bright: 3200 }); S.snare(rm, o + 12, 0.95, { f: 205, dec: 17, bright: 3200 }); for (const s of [0, 4, 8, 12]) S.cymbal(dr, o + s, 0.2, { len: 0.35, trash: 1, pan: 0.45, f: 2400 }); }
        else { for (let s = 0; s < 16; s++) if (s !== 8) kk(o + s, s % 2 ? 0.7 : 0.9); S.snare(rm, o + 8, 1, { f: 195, dec: 14, bright: 3000 }); for (const s of [0, 4, 8, 12]) S.cymbal(dr, o + s, 0.16, { len: 0.7, pan: 0.5 }); }
        if (b % 2 === 0 || b > 3) S.cymbal(dr, o, 0.34, { len: 1.5, pan: b % 4 ? 0.4 : -0.45 }); }
      [[56, 200], [57, 200], [58, 160], [59, 160], [60, 120], [61, 120], [62, 92], [63, 92], [120, 200], [121, 160], [122, 120], [123, 92]].forEach(([s, f], i) => S.tom(rm, s, 0.75, f, (i % 8 - 4) / 9, 9)); S.verb(rm, 0.55, { time: 0.9, damp: 0.35 }); S.add(dr, rm);
      const mel = [[0, 6, 72], [6, 2, 75], [8, 8, 74], [16, 6, 72], [22, 2, 70], [24, 8, 67], [32, 6, 72], [38, 2, 75], [40, 8, 79], [48, 8, 78], [56, 8, 77], [64, 6, 80], [70, 4, 79], [74, 6, 75], [80, 6, 82], [86, 4, 80], [90, 6, 77], [96, 8, 84], [104, 2, 82], [106, 2, 79], [108, 2, 75], [110, 2, 72], [112, 8, 79], [120, 4, 78], [124, 4, 77]];
      const third = { 72: 75, 75: 79, 74: 77, 70: 74, 67: 70, 79: 82, 78: 81, 77: 80, 80: 84, 82: 86, 84: 87 };
      const l2 = S.stem(); for (const [s, l, m] of mel) { S.string(ld, s, l * 0.98, m, 0.6, { bright: 0.7, keep: 0.9995, vib: 0.3, end: 0.6 }); if (s >= 64) S.string(l2, s, l * 0.98, third[m] || m + 3, 0.6, { bright: 0.7, keep: 0.9995, vib: 0.3, end: 0.6 }); }
      S.amp(ld, 30, { tight: 220, dark: 4200, mid: 2 }); S.amp(l2, 30, { tight: 220, dark: 4200, mid: 2 }); for (let i = 0; i < S.len; i++) { ld[1][i] = ld[1][i] * 0.8 + l2[1][i]; ld[0][i] = ld[0][i] + l2[0][i] * 0.4; } S.echo(ld, 3, 0.35, 0.25); S.verb(ld, 0.5, { time: 1.6 });
      return [S.level(S.soft(dr, 1.3), -16), S.level(ba, -19), S.level(gtr, -18.5), S.level(ld, -22)];
    } },
  { id: 'cinematic', name: 'The long way down', kind: 'Cinematic', bpm: 84, bars: 8, parts: ['Percussion', 'Low strings', 'Strings', 'Brass'], arp: [50, 57, 62, 65, 69, 74], voice: 0.5, scale: [50, 53, 55, 57, 58, 60, 62, 64, 65, 67, 69, 70, 72, 74],
    sung: [[0, 14, 69], [16, 8, 70], [24, 7, 69], [32, 8, 67], [40, 7, 65], [48, 14, 67], [64, 8, 69], [72, 7, 72], [80, 14, 74], [96, 8, 70], [104, 7, 67], [112, 14, 69]],
    make(S) {
      const dr = S.stem(), lo = S.stem(), os = S.stem(), hi = S.stem(), br = S.stem(), ch = S.stem();
      const taiko = (s, v, f, pan) => { S.tom(dr, s, v, f, pan, 5); S.snare(dr, s, v * 0.16, { f: 90, bright: 900, dec: 28, body: 0.2 }); };
      for (let b = 0; b < 8; b++) { const o = b * 16, big = b > 3; taiko(o, 1, 58, 0); taiko(o + 6, 0.7, 72, -0.3); taiko(o + 10, 0.75, 72, 0.3); if (big) { taiko(o + 3, 0.5, 88, 0.4); taiko(o + 12, 0.8, 62, 0); taiko(o + 14, 0.55, 88, -0.4); taiko(o + 15, 0.6, 88, 0.4); } if (b === 7) for (let s = 8; s < 16; s++) taiko(o + s, 0.35 + (s - 8) * 0.08, 95 - (s % 2) * 18, s % 2 ? 0.4 : -0.4); if (b % 4 === 0) { S.kick(dr, o, 1.1, { f: 33, top: 60, dec: 2.6, len: 1.6, click: 0.1, snap: 12 }); S.cymbal(dr, o, 0.16, { len: 2.6 }); } for (let s = 0; s < 16; s += 2) S.hat(dr, o + s, s % 4 ? 0.035 : 0.06, { len: 0.03, f: 6000 }); }
      S.verb(dr, 0.9, { time: 2.6, damp: 0.5, pre: 0.02, low: 90 });
      const R = [38, 34, 41, 36, 38, 34, 43, 45], C = [[62, 65, 69], [62, 65, 70], [60, 65, 69], [60, 64, 67], [62, 65, 69], [62, 65, 70], [58, 62, 67], [57, 61, 64]];
      const bow = { n: 5, det: 0.13, cut: 1100, env: 1400, dec: 12, r: 0.06, a: 0.012, wide: 0.5 };
      R.forEach((r, b) => { const o = b * 16, c = C[b]; S.synth(lo, o, 15.6, r, 0.55, { n: 4, det: 0.09, sub: 0.7, cut: 420, env: 500, rise: 2, a: 0.09, r: 0.2 }); for (let s = 0; s < 16; s++) S.synth(lo, o + s, 0.7, r + (s % 8 === 6 ? 7 : s % 4 === 3 ? 12 : 0), s % 4 ? 0.26 : 0.46, { ...bow, cut: 700, env: 900 });
        const p = [0, 1, 2, 1, 0, 2, 1, 2]; for (let s = 0; s < 16; s++) S.synth(os, o + s, 0.62, c[p[s % 8]] + (b > 3 && s % 8 > 3 ? 12 : 0), (s % 4 ? 0.3 : 0.5) * (b > 3 ? 1.15 : 0.9), { ...bow, cut: 1500, env: 2400, pan: -0.25 });
        for (const m of [c[0] + 12, c[2] + 12]) S.synth(hi, o, 15.8, m, b > 3 ? 0.42 : 0.26, { n: 7, det: 0.16, cut: 1800, env: 2600, rise: 2.4, a: 0.5, r: 0.6, wide: 0.9, vib: 0.1 }); });
      const horn = [[0, 12, 50], [12, 4, 53], [16, 14, 53], [32, 12, 53], [44, 4, 52], [48, 14, 48], [64, 6, 62], [70, 2, 64], [72, 8, 65], [80, 6, 65], [86, 2, 64], [88, 8, 62], [96, 6, 67], [102, 2, 65], [104, 8, 62], [112, 14, 64]];
      for (const [s, l, m] of horn) { const o = { n: 4, det: 0.07, cut: 350, env: s >= 64 ? 2300 : 1100, rise: l > 6 ? 1.1 : 0.18, a: 0.07, r: 0.18, vib: 0.06, wide: 0.3 }; S.synth(br, s, l - 0.3, m, 0.6, o); if (s >= 64) { S.synth(br, s, l - 0.3, m - 12, 0.5, o); if (l > 5) S.synth(br, s, l - 0.3, C[s >> 4][0] - 12 > 0 ? C[s >> 4][2] - 12 : m, 0.3, o); } }
      S.verb(os, 0.7, { time: 1.9, pre: 0.02 }); S.verb(hi, 1.1, { time: 3.2, damp: 0.5 }); S.verb(lo, 0.4, { time: 1.8 }); S.verb(br, 0.9, { time: 2.8, pre: 0.03 }); S.level(os, -20.5); S.add(os, S.level(hi, -22.5));
      return [S.level(S.soft(dr, 1.1), -17), S.level(lo, -18.5), S.level(os, -19), S.level(br, -20)];
    } },
  { id: 'acoustic', name: 'Porch light', kind: 'Singer-songwriter', bpm: 88, bars: 8, parts: ['Percussion', 'Upright bass', 'Piano', 'Acoustic guitar'], arp: [55, 59, 62, 67, 71, 74], voice: 0.62, scale: [55, 57, 59, 62, 64, 66, 67, 69, 71, 74, 76, 79],
    sung: [[2, 2, 67], [4, 4, 71], [8, 6, 69], [18, 2, 66], [20, 4, 69], [24, 6, 66], [34, 2, 67], [36, 4, 71], [40, 3, 69], [43, 5, 67], [50, 10, 64], [66, 2, 67], [68, 4, 74], [72, 6, 71], [82, 2, 69], [84, 4, 74], [88, 6, 69], [98, 2, 67], [100, 4, 72], [104, 3, 71], [107, 5, 69], [114, 4, 67], [118, 8, 66]],
    make(S) {
      const pc = S.stem(), ba = S.stem(), pn = S.stem(), gt = S.stem(), g2 = S.stem();
      // bass string, alternate bass, then three treble strings: a picking pattern over open chords
      const V = { G: [43, 50, 55, 59, 67], D: [42, 50, 57, 62, 66], E: [40, 47, 55, 59, 64], C: [48, 52, 55, 60, 64], A: [45, 52, 55, 60, 64], T: [50, 45, 57, 62, 66] }, prog = ['G', 'D', 'E', 'C', 'G', 'D', 'C', 'T'], root = { G: 31, D: 30, E: 28, C: 36, A: 33, T: 38 };
      const pat = [[0, 0, 1], [0, 4, 0.7], [2, 3, 0.55], [4, 1, 0.8], [6, 4, 0.75], [7, 2, 0.45], [8, 0, 0.95], [10, 3, 0.65], [11, 4, 0.4], [12, 1, 0.8], [13, 2, 0.4], [14, 4, 0.7]];
      prog.forEach((k, b) => { const o = b * 16, v = V[k]; for (const [s, i, a] of pat) S.string(gt, o + s, i < 2 ? 7.5 : 5.5, v[i], 0.55 * a, { bright: i < 2 ? 0.45 : 0.62, keep: 0.9978, pick: 0.21, pan: -0.32 + i * 0.05, off: Math.round((S.rnd() + 1) * 260) });
        if (b > 3) for (const s of [0, 6, 8, 14]) v.forEach((m, i) => S.string(g2, o + s, 3.5, m + (i > 1 ? 0.03 : 0), (s % 8 ? 0.2 : 0.3), { bright: 0.75, keep: 0.9965, pick: 0.12, pan: 0.45, off: i * (s % 8 ? 190 : 330), end: 0.9 }));
        const r = root[k]; for (const [s, l, m, a] of [[0, 6, r, 1], [6, 2, r, 0.5], [8, 6, r + 7 > 43 ? r - 5 : r + 7, 0.75], [14, 2, r, 0.45]]) S.string(ba, o + s, l, m, 0.9 * a, { bright: 0.22, keep: 0.997, pick: 0.3, end: 0.8 });
        const c = v.slice(2).map((m) => m + (k === 'C' || k === 'A' ? 0 : 12)); if (b % 2 === 0 || b > 3) c.forEach((m, i) => { const f = hz(m); for (const [h, a, d] of [[1, 1, 1.4], [2, 0.42, 2], [3, 0.2, 2.9], [4, 0.1, 4], [5, 0.05, 5]]) for (let j = 0, st = S.at(o) + i * 240, n = 15 * S.step; j < n; j++) { const t = j / SR; S.put(pn, st + j, 0.16 * a * Math.sin(TAU * f * h * (1 + 0.0003 * h * h) * t) * Math.exp(-t * d) * Math.min(1, j / 90) * Math.min(1, (n - j) / 2000), 0.25); } });
        for (let s = 0; s < 16; s++) S.hat(pc, o + s, (s % 4 === 0 ? 0.05 : s % 2 ? 0.028 : 0.075) * (b > 3 ? 1.2 : 0.8), { len: 0.028, f: 5200, pan: 0.3 }); S.kick(pc, o, 0.55, { f: 52, top: 45, dec: 13, click: 0.06 }); S.kick(pc, o + 8, 0.42, { f: 52, top: 45, dec: 13, click: 0.06 }); if (b > 3) S.kick(pc, o + 10, 0.36, { f: 52, top: 45, dec: 13, click: 0.06 }); for (const s of [4, 12]) S.snare(pc, o + s, 0.2, { f: 320, bright: 1900, dec: 32, ring: 50, len: 0.15, pan: -0.1 }); });
      const body = [['bell', 105, 5, 2.2], ['bell', 205, 4, 2.4], ['bell', 420, 2, 1.6], ['bell', 1500, -3, 0.8], ['hishelf', 5200, 4], ['high', 75]]; S.eq(gt, ...body); S.eq(g2, ...body, ['high', 180]); S.add(gt, g2, 0.9); S.verb(gt, 0.35, { time: 1.3, damp: 0.4 }); S.verb(pn, 0.8, { time: 2.2 }); S.verb(pc, 0.35, { time: 0.9 });
      S.eq(ba, ['low', 1100], ['bell', 95, 3, 1], ['high', 36]);
      return [S.level(pc, -23), S.level(ba, -19), S.level(pn, -24), S.level(S.soft(S.level(gt, -14), 1.7), -18)];
    } },
];
const RAW = [38, -64, 52, -45, 71, -58, 33, -80, 60, -36, 47, -70, 55, -41, 66, -52]; // how far off the raw take is, in cents
SONGS.forEach((s) => { s.step = Math.round(SR * 60 / s.bpm / 4); s.steps = s.bars * 16; s.len = s.step * s.steps; s.notes = s.sung.map(([a, l, m], i) => ({ s: a, l, m, raw: RAW[i % 16], user: 0 })); });
function makeSong(i) { const d = SONGS[i], S = new Studio(d.bpm, d.bars), st = d.make(S); let e = 0, n = 0; for (const c of [0, 1]) for (let k = 0; k < S.len; k += 2) { let x = 0; for (const s of st) x += s[c][k]; e += x * x; n++; } const g = lin(-14.5) / Math.sqrt(e / n); for (const s of st) for (const x of s) for (let k = 0; k < x.length; k++) x[k] *= g; return st; }

// ================= the plugins, one sample at a time =================
const defaults = () => ({ order: ['eq', 'comp', 'mb', 'limit'], on: { eq: 1, comp: 1, mb: 1, limit: 1 }, mix: [1, 1, 1, 1],
  eq: { f: [80, 350, 2200, 9000], g: [0, 0, 0, 0], q: [0.7, 1, 1, 0.7] }, comp: { thr: 0, ratio: 4, att: 8, rel: 120, make: 0, mix: 1 }, mb: { thr: [0, 0, 0, 0], ratio: 4, solo: -1, xf: [160, 900, 4200], range: [-60, -60, -60, -60], out: [0, 0, 0, 0], att: 2, rel: 60 }, limit: { gain: 0, ceil: -1, rel: 38 },
  vox: 0, tune: 1, speed: 0.6, notes: null, synth: 0, keys: [], cut: 1200, res: 0.4, syn: { a: 1, b: 1, fine: 14, sub: 0.9, env: 1, drive: 1, att: 6, rel: 126 } });
const XF = [160, 900, 4200], TAPN = 512, TAPD = 48;
class Chain {
  constructor(song, st) {
    this.song = song; this.J = st; this.pos = 0; this.p = defaults(); this.s = defaults(); this.s.fade = [1, 1, 1, 1]; this.w = { eq: 1, comp: 1, mb: 1, limit: 1 };
    const mk = (n) => Array.from({ length: n }, () => new Biquad()); this.eq = mk(4); this.xo = mk(3); this.form = mk(5); this.env = this.gr = 0; this.menv = [0, 0, 0, 0]; this.mgr = [0, 0, 0, 0];
    this.L1 = this.lim(); this.L2 = this.lim(); this.voices = []; this.vp = 0; this.vf = 220; this.va = 0; this.nz = 1; this.tick = 0; this.order = this.p.order.slice(); this.dip = 1;
    this.lvl = { src: 0, in: 0, out: 0, over: 0, lout: 0, band: [0, 0, 0, 0], bandOut: [0, 0, 0, 0], part: [0, 0, 0, 0], vox: 0 };
    this.tap = Array.from({ length: 5 }, () => new Float32Array(TAPN)); this.tm = new Float32Array(5); this.ti = 0; this.tc = 0;
    this.rv = [1557, 1861, 2141, 2473].map((d) => new Float32Array(d)); this.ri = 0; this.rl = [0, 0, 0, 0]; this.send = 0;
    [[700, 6, 1.5], [1150, 8, 1], [2700, 11, 0.55], [3500, 12, 0.4], [250, 2, 0.35]].forEach(([f, q], i) => this.form[i].set('band', f, 0, q));
  }
  lim() { return { g: 1, hold: 1, hc: 0, d: [new Float32Array(128), new Float32Array(128)], i: 0 }; }
  set(p) { this.p = p; }
  glide() {
    const s = this.s, p = this.p, k = 0.07, to = (a, b) => a + (b - a) * k, ex = (a, b) => a * (b / a) ** 0.12;
    for (let i = 0; i < 4; i++) { s.eq.g[i] = to(s.eq.g[i], p.eq.g[i]); s.eq.f[i] = ex(s.eq.f[i], p.eq.f[i]); s.eq.q[i] = to(s.eq.q[i], p.eq.q[i]); s.mix[i] = to(s.mix[i], p.mix[i]); s.mb.thr[i] = to(s.mb.thr[i], p.mb.thr[i]); s.mb.range[i] = to(s.mb.range[i], p.mb.range[i]); s.mb.out[i] = to(s.mb.out[i], p.mb.out[i]); s.fade[i] = to(s.fade[i], p.mb.solo < 0 || p.mb.solo === i ? 1 : 0); this.eq[i].set(['loshelf', 'bell', 'bell', 'hishelf'][i], s.eq.f[i], s.eq.g[i], s.eq.q[i]); }
    for (const q of ['thr', 'ratio', 'att', 'rel', 'make', 'mix']) s.comp[q] = to(s.comp[q], p.comp[q]); s.mb.ratio = to(s.mb.ratio, p.mb.ratio); s.limit.gain = to(s.limit.gain, p.limit.gain); s.limit.ceil = to(s.limit.ceil, p.limit.ceil);
    for (const q of ['vox', 'tune', 'synth', 'res']) s[q] = to(s[q], p[q]); s.cut = ex(s.cut, p.cut); for (const q in this.w) this.w[q] = to(this.w[q], p.on[q] ? 1 : 0);
    if (p.order.join() !== this.order.join()) { this.dip *= 0.8; if (this.dip < 0.03) this.order = p.order.slice(); } else this.dip = to(this.dip, 1);
    this.ca = 1 - Math.exp(-1 / (s.comp.att * 0.001 * SR)); this.cr = 1 - Math.exp(-1 / (s.comp.rel * 0.001 * SR)); for (let i = 0; i < 3; i++) { s.mb.xf[i] = ex(s.mb.xf[i], p.mb.xf[i]); this.xo[i].set('low', s.mb.xf[i], 0, 0.7); } this.ma = 1 - Math.exp(-1 / (p.mb.att * 0.001 * SR)); this.mr = 1 - Math.exp(-1 / (p.mb.rel * 0.001 * SR)); this.rel = 1 - Math.exp(-1 / (p.limit.rel * 0.001 * SR)); for (const q in s.syn) s.syn[q] = to(s.syn[q], p.syn[q]);
    const want = p.keys || []; for (const v of this.voices) if (v.on && !want.includes(v.m)) v.on = false;
    for (const m of want) if (!this.voices.some((v) => v.on && v.m === m)) { if (this.voices.length > 7) this.voices.shift(); this.voices.push({ m, on: true, a: 0, e: 1, p1: 0, p2: 0.4, p3: 0, i1: 0, i2: 0 }); } this.voices = this.voices.filter((v) => v.on || v.a > 0.001);
  }
  voice() { const s = this.s, Y = s.syn, up = 2 ** (Y.fine / 2400), ka = 1000 / (Y.att * SR), kr = 1000 / (Y.rel * SR); let out = 0; for (const v of this.voices) { v.a += v.on ? (1 - v.a) * ka : -v.a * kr; v.e *= 0.99988; const f = hz(v.m) / SR; v.p1 = (v.p1 + f * up) % 1; v.p2 = (v.p2 + f / up) % 1; v.p3 = (v.p3 + f / 2) % 1; const x = Math.tanh((saw(v.p1, f) * Y.a + saw(v.p2, f) * Y.b + Math.sin(TAU * v.p3) * Y.sub) * 0.6 * Y.drive), g = Math.tan(Math.PI * clamp(s.cut * (1 + 3 * Y.env * v.e * v.e), 40, 15000) / SR), R = 1.9 - 1.72 * s.res, h = 1 / (1 + R * g + g * g), hp = (x - (R + g) * v.i1 - v.i2) * h, bp = g * hp + v.i1, lp = g * bp + v.i2; v.i1 = Math.tanh((g * hp + bp) * 0.5) * 2; v.i2 = g * bp + lp; out += lp * v.a; } return out * 0.17; }
  sing(pos) { // a plain "ah", so InKey has something to tune
    const notes = this.p.notes || this.song.notes, st = pos / this.song.step; let n = null; for (const k of notes) if (st >= k.s && st < k.s + k.l) n = k;
    this.va += ((n && st < n.s + n.l - 0.4 ? 1 : 0) - this.va) * 0.0007;
    if (n) { const t = (st - n.s) * this.song.step / SR, m = n.m + (n.raw * (1 - this.s.tune) + n.user) / 100 - 0.9 * Math.exp(-t * 16) * (1 - this.p.speed * this.s.tune) + Math.sin(TAU * 5.3 * t) * 0.2 * clamp(t * 2.5 - 0.6, 0, 1); this.vf += (hz(m) - this.vf) * 0.003; }
    this.vp = (this.vp + this.vf / SR) % 1; this.nz = (this.nz * 16807) % 2147483647; const w = this.vf / SR, x = saw(this.vp, w) * 0.8 + (this.nz / 1073741824 - 1) * 0.05, F = this.form;
    return this.va * (F[0].run(x) * 1.5 + F[1].run(x) + F[2].run(x) * 0.55 + F[3].run(x) * 0.4 + F[4].run(x) * 0.5) * 0.6;
  }
  limit(L, l, r, c) { const pk = Math.max(Math.abs(l), Math.abs(r)), need = pk > c ? c / pk : 1; if (need < L.hold || L.hc-- <= 0) { L.hold = need; L.hc = 128; } L.g += (L.hold - L.g) * (L.hold < L.g ? 0.05 : L === this.L1 ? this.rel : 0.0006); const j = L.i; this.ol = clamp(L.d[0][j] * L.g, -c, c); this.or = clamp(L.d[1][j] * L.g, -c, c); L.d[0][j] = l; L.d[1][j] = r; L.i = (j + 1) % 128; return pk; }
  run(LO, RO, n) {
    const s = this.s, J = this.J, lv = this.lvl, len = this.song.len, tm = this.tm; for (const k in lv) if (Array.isArray(lv[k])) lv[k].fill(0); else lv[k] = 0;
    for (let i = 0; i < n; i++) {
      if (this.tick++ % 32 === 0) this.glide();
      const p = this.pos, w = this.w; let l = 0, r = 0, dry = 0;
      for (let k = 0; k < 4; k++) { const a = J[k][0][p] * s.mix[k], b = J[k][1][p] * s.mix[k], m = Math.abs(a) > Math.abs(b) ? Math.abs(a) : Math.abs(b); if (m > lv.part[k]) lv.part[k] = m; l += a; r += b; }
      if (s.vox > 0.002) { const v = this.sing(p) * s.vox; l += v; r += v; dry += v * 0.5; if (Math.abs(v) > lv.vox) lv.vox = Math.abs(v); }
      if (this.voices.length) { const v = this.voice() * s.synth; l += v; r += v; dry += v * 0.45; }
      { const b = this.rv, j = this.ri++; let sum = 0, a = 0, c = 0; for (let k = 0; k < 4; k++) { const v = b[k][j % b[k].length]; sum += v; k & 1 ? (c += v) : (a += v); this['t' + k] = v; } sum *= 0.5; for (let k = 0; k < 4; k++) { this.rl[k] += 0.55 * (this['t' + k] - sum - this.rl[k]); b[k][j % b[k].length] = dry + this.rl[k] * 0.84; } l += a * 0.3; r += c * 0.3; }
      l *= this.dip; r *= this.dip; let m = Math.abs(l) > Math.abs(r) ? l : r; if (Math.abs(m) > Math.abs(tm[0])) tm[0] = m; if (Math.abs(m) > lv.src) lv.src = Math.abs(m);
      for (let k = 0; k < 4; k++) {
        const o = this.order[k], wt = w[o];
        if (wt > 0.002) {
          const l0 = l, r0 = r;
          if (o === 'eq') for (const q of this.eq) { l = q.run(l, 0); r = q.run(r, 1); }
          else if (o === 'comp') {
            const c = s.comp, pk = Math.max(Math.abs(l), Math.abs(r)); if (pk > lv.in) lv.in = pk; this.env += (pk - this.env) * (pk > this.env ? 0.03 : 0.0006);
            const ov = db(this.env) - c.thr, kn = 6, x = ov < -kn / 2 ? 0 : ov > kn / 2 ? ov : (ov + kn / 2) ** 2 / (2 * kn), want = c.thr > -0.2 ? 0 : x * (1 - 1 / c.ratio); this.gr += (want - this.gr) * (want > this.gr ? this.ca : this.cr);
            const g = lin(c.make - this.gr) * c.mix + (1 - c.mix); l *= g; r *= g;
          } else if (o === 'mb') {
            let a = l, b = r; l = r = 0; for (let q = 0; q < 4; q++) { const x = q < 3 ? this.xo[q].run(a, 0) : a, y = q < 3 ? this.xo[q].run(b, 1) : b; a -= x; b -= y; const e = Math.max(Math.abs(x), Math.abs(y)); if (e > lv.band[q]) lv.band[q] = e; this.menv[q] += (e - this.menv[q]) * (e > this.menv[q] ? 0.012 : 0.0003); const ov = db(this.menv[q]) - s.mb.thr[q], wg = s.mb.thr[q] < -0.3 && ov > 0 ? Math.min(-s.mb.range[q], ov * (1 - 1 / s.mb.ratio)) : 0; this.mgr[q] += (wg - this.mgr[q]) * (wg > this.mgr[q] ? this.ma : this.mr); const mg = s.mb.out[q] - this.mgr[q], g = (Math.abs(mg) > 0.01 ? lin(mg) : 1) * s.fade[q]; l += x * g; r += y * g; if (e * g > lv.bandOut[q]) lv.bandOut[q] = e * g; }
          } else { const g = lin(s.limit.gain); const pk = this.limit(this.L1, l * g, r * g, lin(s.limit.ceil)); if (pk > lv.over) lv.over = pk; l = this.ol; r = this.or; const e = Math.max(Math.abs(l), Math.abs(r)); if (e > lv.lout) lv.lout = e; }
          if (wt < 0.998) { l = l0 + (l - l0) * wt; r = r0 + (r - r0) * wt; }
        }
        m = Math.abs(l) > Math.abs(r) ? l : r; if (Math.abs(m) > Math.abs(tm[k + 1])) tm[k + 1] = m;
      }
      this.limit(this.L2, l, r, 0.93); LO[i] = this.ol; RO[i] = this.or; const o = Math.max(Math.abs(this.ol), Math.abs(this.or)); if (o > lv.out) lv.out = o;
      if (++this.tc >= TAPD) { this.tc = 0; this.ti = (this.ti + 1) % TAPN; for (let k = 0; k < 5; k++) { this.tap[k][this.ti] = tm[k]; tm[k] = 0; } }
      this.pos = p + 1 >= len ? 0 : p + 1;
    }
    this.lgr = -db(this.L1.g);
  }
}
globalThis.SOUND = { SR, SONGS, XF, TAPN, Biquad, Chain, makeSong, defaults, db, lin, hz, clamp };

if (typeof importScripts === 'function') onmessage = ({ data }) => { const j = makeSong(data); postMessage({ i: data, st: j }, j.flat().map((a) => a.buffer)); };
if (typeof registerProcessor === 'function') registerProcessor('song', class extends AudioWorkletProcessor {
  constructor() {
    super(); this.vol = 0; this.to = 0; this.n = 0; this.port.onmessage = ({ data: m }) => {
      if (m.st) this.next = m; if (m.params) { this.params = m.params; this.chain?.set(m.params); } if (m.pos !== undefined && this.chain) this.chain.pos = m.pos; if (m.play !== undefined) this.to = m.play ? 1 : 0; };
  }
  process(_, [out]) {
    if (this.next && (!this.chain || this.vol < 0.01 || !this.to)) { this.chain = new Chain(SONGS[this.next.i], this.next.st); this.chain.pos = this.next.pos || 0; if (this.params) this.chain.set(this.params); this.next = null; this.vol = 0; }
    const c = this.chain, to = this.next ? 0 : this.to; if (!c || (!to && this.vol < 0.001)) return true;
    if (this.n++ % 48 === 0) this.port.postMessage({ pos: c.pos, time: currentTime, song: c.song.id });
    const L = out[0], R = out[1] || (this.spare ||= new Float32Array(128)); c.run(L, R, L.length);
    for (let i = 0; i < L.length; i++) { this.vol += (to - this.vol) * 0.0012; L[i] *= this.vol; R[i] *= this.vol; } return true;
  }
});
}
