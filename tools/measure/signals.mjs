// Test signals and the arithmetic to read them back.
export const RATE = 48000;
const TAU = Math.PI * 2;
export const db = (v) => 20 * Math.log10(Math.max(Math.abs(v), 1e-15)), lin = (d) => 10 ** (d / 20);
export const stereo = (seconds, f, rate = RATE) => { const c = Float32Array.from({ length: Math.round(seconds * rate) }, (_, i) => f(i / rate, i)); return { rate, channels: [c, c.slice()] }; };
export const sine = (seconds, hz, level, rate = RATE) => stereo(seconds, (t) => lin(level) * Math.sin(TAU * hz * t), rate);
export const click = (seconds, level = 0, rate = RATE) => stereo(seconds, (t, i) => (i === 4800 ? lin(level) : 0), rate);
export const noise = (seconds, level, seed = 11) => { let s = seed; return stereo(seconds, () => { s = (s * 16807) % 2147483647; return (s / 1073741823.5 - 1) * lin(level); }); };
export const rms = (c, a = 0, b = c.length) => { let e = 0; for (let i = a; i < b; i++) e += c[i] ** 2; return Math.sqrt(e / (b - a)); };
export const peak = (c, a = 0, b = c.length) => { let m = 0; for (let i = a; i < b; i++) m = Math.max(m, Math.abs(c[i])); return m; };
// How far two sounds are apart, in dBFS: -300 means that every sample is the same.
export const apart = (a, b) => { let m = 0; a.channels.forEach((c, k) => { for (let i = 0; i < c.length; i++) m = Math.max(m, Math.abs(c[i] - b.channels[k][i])); }); return db(m); };

export function fft(re, im = new Float64Array(re.length)) {
  const n = re.length; re = Float64Array.from(re);
  for (let i = 1, j = 0; i < n; i++) { let b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; } }
  for (let s = 2; s <= n; s <<= 1) { const h = s >> 1; for (let k = 0; k < h; k++) { const c = Math.cos(-TAU * k / s), w = Math.sin(-TAU * k / s); for (let i = k; i < n; i += s) { const j = i + h, x = re[j] * c - im[j] * w, y = re[j] * w + im[j] * c; re[j] = re[i] - x; im[j] = im[i] - y; re[i] += x; im[i] += y; } } }
  return { re, im };
}
// The level at each frequency of `at`, in dB, of a click that went through a plugin.
export function response(c, at, rate = RATE, size = 65536) { const { re, im } = fft(Float64Array.from({ length: size }, (_, i) => c[i] || 0)); return at.map((f) => { const x = f / rate * size, k = Math.floor(x), q = x - k, m = (i) => Math.hypot(re[i], im[i]); return db(m(k) * (1 - q) + m(k + 1) * q); }); }
// A spectrum for looking at tones: Blackman-Harris window, a full-scale sine reads 0 dB.
export function spectrum(c, from = 0, size = 32768) { const w = (i) => { const x = TAU * i / size; return 0.35875 - 0.48829 * Math.cos(x) + 0.14128 * Math.cos(2 * x) - 0.01168 * Math.cos(3 * x); }, { re, im } = fft(Float64Array.from({ length: size }, (_, i) => (c[from + i] || 0) * w(i))); return Float64Array.from({ length: size / 2 }, (_, k) => db(Math.hypot(re[k], im[k]) * 2 / size / 0.35875)); }
export const logs = (from, to, n) => Array.from({ length: n }, (_, i) => from * (to / from) ** (i / (n - 1)));
export const round = (v, d = 2) => +v.toFixed(d);
// The level of one frequency, exactly, over a whole number of its periods.
export function tone(c, hz, from, n, rate = RATE) { let a = 0, b = 0; for (let i = 0; i < n; i++) { a += c[from + i] * Math.cos(TAU * hz * i / rate); b += c[from + i] * Math.sin(TAU * hz * i / rate); } return db(2 * Math.hypot(a, b) / n); }
