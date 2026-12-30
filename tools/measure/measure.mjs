// Measures the real plugins and writes what the site draws to proof.json. Give plugin ids to redo only those. See the README.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { clips } from '../clips/clips.mjs';
import { source } from '../clips/source.mjs';
import { render } from '../plugin.mjs';
import { write } from '../wav.mjs';
import { RATE, apart, click, db, lin, logs, noise, peak, response, rms, round, sine, spectrum, stereo, tone } from './signals.mjs';

const dir = mkdtempSync(join(tmpdir(), 'measure-')), only = process.argv.slice(2), minus = (v, d = 1) => v.toFixed(d).replace('-', '−');
const HZ = { log: true, min: 20, max: 20000, ticks: [[50, '50'], [100, '100'], [200, '200'], [500, '500'], [1000, '1k'], [2000, '2k'], [5000, '5k'], [10000, '10k'], [20000, '20k Hz']] };
const steps = (min, max, by, unit) => ({ min, max, ticks: Array.from({ length: Math.round((max - min) / by) + 1 }, (_, i) => [min + i * by, `${minus(min + i * by, 0)}${i * by + min === max ? ` ${unit}` : ''}`]) });
const line = (name, role, xs, ys, digits = 2) => ({ name, role, points: xs.map((x, i) => [round(x, 1 + (x < 100) * 2), round(ys[i], digits)]) });
// A square wave has the same level at every moment, so a level detector has nothing to interpret.
const steady = (seconds, level) => stereo(seconds, (t, i) => lin(typeof level === 'function' ? level(t) : level) * (i % 48 < 24 ? 1 : -1));
const level = (o, a, b) => db(rms(o.channels[0], Math.round(a * RATE), Math.round(b * RATE)));
const truePeak = (sound) => { const f = join(dir, 'peak.wav'); write(f, sound); return +execFileSync('sh', ['-c', `ffmpeg -nostdin -hide_banner -i "${f}" -af ebur128=peak=true:framelog=quiet -f null - 2>&1`], { encoding: 'utf8' }).match(/Peak:\s+(-?[\d.]+)/)[1]; };

// One octave around a frequency, as decay times are usually measured.
const octave = (c, hz) => { const w = 2 * Math.PI * hz / RATE, al = Math.sin(w) / 2.82, cos = Math.cos(w); let x = Float64Array.from(c); for (let k = 0; k < 3; k++) { let x1 = 0, x2 = 0, y1 = 0, y2 = 0; x = x.map((v) => { const y = (al * v - al * x2 + 2 * cos * y1 - (1 - al) * y2) / (1 + al); x2 = x1; x1 = v; y2 = y1; y1 = y; return y; }); } return x; };
// Bypassed, the plugin has to hand back exactly what it got, at the latency that it reports.
function bypass(id) {
  const input = noise(3, -9), out = render(id, input, { bypass: 1 }), off = apart(input, out);
  return [off < -290 ? '0 samples changed' : `${minus(off, 0)} dB`, 'in bypass, against the input'];
}
const latency = (r) => (r.report.latency ? `${r.report.latency} samples` : 'Zero');

const tests = {
  'advanced-eq'(id) {
    const at = logs(20, 20000, 220), bells = [[60, 6], [250, -9], [1000, 6], [4000, -9], [16000, 9]], q = 1.4, settings = Object.fromEntries(bells.flatMap(([f, g], i) => Object.entries({ active: 1, type: 0, freq: f, gain: g, q }).map(([k, v]) => [`band_0${i}_${k}`, v])));
    // an analog bell: H(s) = (s^2 + s A/Q + 1) / (s^2 + s / (A Q) + 1)
    const analog = (f) => bells.reduce((sum, [hz, g]) => { const a = 10 ** (g / 40), w = f / hz, r = 1 - w * w; return sum + 10 * Math.log10((r * r + (w * a / q) ** 2) / (r * r + (w / a / q) ** 2)); }, 0);
    const o = render(id, click(2, -12), settings), got = response(o.channels[0], at).map((v) => v + 12), want = at.map(analog), off = Math.max(...got.map((v, i) => Math.abs(v - want[i]))), low = Math.max(...got.map((v, i) => (at[i] <= 10000 ? Math.abs(v - want[i]) : 0)));
    return { h: 'Analog shapes, up to the top', p: 'Five bells at a sample rate of 48 kHz. Many digital EQs squeeze the bell at 16 kHz. The gray line is the analog math, the colored line is the plugin.',
      chart: { x: HZ, y: { min: -12, max: 12, ticks: [[-12, '−12'], [-6, '−6'], [0, '0'], [6, '+6'], [12, '+12 dB']] }, lines: [line('Analog math', 'reference', at, want), line('Measured', 'measured', at, got)] },
      numbers: [[`${low.toFixed(2)} dB`, 'furthest off, up to 10 kHz'], [`${off.toFixed(2)} dB`, 'furthest off, up to 20 kHz'], [latency(o), 'latency in this mode'], bypass(id)] };
  },
  'advanced-deesser'(id) {
    // Something like a voice: half-second words, an S (noise above 5 kHz) and then a vowel (harmonics of a note with formants).
    const hiss = noise(6, 0).channels[0], slow = [0, 0], c = Math.exp(-2 * Math.PI * 5500 / RATE), fade = (t, a, b) => Math.max(0, Math.min(1, (t - a) / 0.012, (b - t) / 0.012));
    const voice = stereo(6, (t, i) => { let v = hiss[i]; for (let k = 0; k < 2; k++) { slow[k] = c * slow[k] + (1 - c) * v; v -= slow[k]; } const w = t % 0.5; let sum = 0.35 * v * fade(w, 0, 0.12); for (let h = 1; h < 20; h++) { const f = 160 * h; sum += 0.25 * fade(w, 0.16, 0.44) * Math.sin(2 * Math.PI * f * t) * (Math.exp(-(((f - 600) / 350) ** 2)) + 0.5 * Math.exp(-(((f - 1200) / 400) ** 2)) + 0.25 * Math.exp(-(((f - 2700) / 500) ** 2)) + 0.05); } return sum; });
    const over = (s, a, b) => { let e = 0; for (let k = 4; k < 12; k++) e += rms(s.channels[0], Math.round((k * 0.5 + a) * RATE), Math.round((k * 0.5 + b) * RATE)) ** 2; return db(Math.sqrt(e / 8)); }, xs = Array.from({ length: 11 }, (_, i) => -40 + i * 4), ess = [], vowel = [];
    for (const x of xs) { const input = { rate: RATE, channels: voice.channels.map((k) => k.map((v) => v * lin(x))) }, o = render(id, input, { range: 8, threshold: -60 }); ess.push(over(o, 0.03, 0.1) - over(input, 0.03, 0.1)); vowel.push(over(o, 0.2, 0.4) - over(input, 0.2, 0.4)); }
    return { h: 'A quiet S is still an S', p: 'A test voice at levels 40 dB apart, with the threshold all the way down and nothing else changed but the range. The S goes down by the same amount every time, and the vowels stay put.',
      chart: { x: steps(-40, 0, 10, 'dB voice level'), y: { min: -10, max: 2, ticks: [[-10, '−10'], [-8, '−8'], [-6, '−6'], [-4, '−4'], [-2, '−2'], [0, '0'], [2, '+2 dB change']] }, lines: [line('Vowels', 'other', xs, vowel), line('S sounds', 'measured', xs, ess)] },
      numbers: [[minus(Math.min(...ess)) === minus(Math.max(...ess)) ? `${minus(Math.min(...ess))} dB` : `${minus(Math.min(...ess))} to ${minus(Math.max(...ess))} dB`, 'change of the S, at every level, Range at 8 dB'], [`${Math.max(...vowel.map(Math.abs)).toFixed(2)} dB`, 'most that a vowel changes'], bypass(id)] };
  },
  'advanced-compressor'(id) {
    const xs = Array.from({ length: 31 }, (_, i) => -60 + i * 2), curve = (ratio) => xs.map((x) => level(render(id, steady(1, x), { threshold: -30, knee: 0, ratio }), 0.8, 1));
    const ideal = (ratio) => xs.map((x) => (x > -30 ? -30 + (x + 30) / ratio : x)), two = curve(2), four = curve(4), wall = curve(100);
    const step = render(id, steady(2, (t) => (t < 1 ? -40 : -10)), { threshold: -30, knee: 0, ratio: 4, attack: 10 }).channels[0], end = db(step[95000]); let k = RATE; while (db(step[k]) > -10 + (end + 10) * 0.632) k++;
    const off = Math.max(...[[2, two], [4, four], [100, wall]].flatMap(([r, c]) => c.map((v, i) => Math.abs(v - ideal(r)[i]))));
    return { h: 'The ratio is the ratio', p: 'Steady levels go in, and what comes out is plotted. The gray lines are the textbook, the colored ones are the plugin.',
      chart: { x: { ...steps(-60, 0, 10, 'dB in') }, y: steps(-60, 0, 10, 'dB out'), lines: [line('Textbook', 'reference', xs, ideal(2)), line('', 'reference', xs, ideal(4)), line('', 'reference', xs, ideal(100)), line('2:1', 'measured', xs, two), line('4:1', 'measured', xs, four), line('100:1', 'measured', xs, wall)] },
      numbers: [[`${off.toFixed(2)} dB`, 'furthest from the textbook'], [`${((k - RATE) / 48).toFixed(1)} ms`, 'attack, set to 10 ms'], bypass(id)] };
  },
  'advanced-mb'(id) {
    const edges = [20, 120, 1000, 6000, 20000], four = Object.fromEntries([0, 1, 2, 3].flatMap((i) => Object.entries({ used: 1, lo_freq: edges[i], hi_freq: edges[i + 1], threshold: 0, knee: 0 }).map(([k, v]) => [`band${i}_${k}`, v])));
    const wide = logs(20, 20000, 220), idle = [0, 1, 2].map((process_mode) => { const got = response(render(id, click(3, -12), { ...four, process_mode }).channels[0], wide, RATE, 131072).map((v) => v + 12); return Math.max(...got.map(Math.abs)); });
    const at = logs(20, 20000, 61), through = at.map((f) => { const o = render(id, sine(1.2, f, -10), { ...four, band0_threshold: -50, band0_ratio: 100, band0_range: -12, band0_attack: 20, band0_release: 200 }); return level(o, 0.7, 1.2) - (-10 - 3.01); });
    return { h: 'One band moves, the rest stand still', p: 'Four bands next to each other, and only the lowest one compresses, by 12 dB at most. A tone at each frequency shows what gets through.',
      chart: { x: HZ, y: { min: -15, max: 3, ticks: [[-15, '−15'], [-12, '−12'], [-9, '−9'], [-6, '−6'], [-3, '−3'], [0, '0'], [3, '+3 dB']] }, lines: [line('Range of the low band', 'reference', [20, 120], [-12, -12]), line('Measured', 'measured', at, through)] },
      numbers: [[`${Math.max(...through.filter((_, i) => at[i] > 500).map(Math.abs)).toFixed(2)} dB`, 'most that anything above 500 Hz changes'], [`${Math.max(...idle).toFixed(2)} dB`, 'off flat with idle bands, in all three phase modes'], bypass(id)] };
  },
  'advanced-saturator'(id) {
    const f = 5000, run = (quality) => render(id, sine(2, f, -6), { b1_style: 6, b1_drive: 60, quality }), show = (o) => spectrum(o.channels[0], 24000), one = run(0), eight = run(3), a = show(one), b = show(eight), hz = (k) => k * RATE / 32768;
    const worst = (s) => { let m = -300; for (let k = 20; hz(k) < 20000; k++) if (Math.abs(hz(k) - Math.round(hz(k) / f) * f) > 40) m = Math.max(m, s[k]); return m - s[Math.round(f / RATE * 32768)]; };
    const edges = logs(500, 20000, 260), ground = (s) => edges.slice(0, -1).map((e, i) => { let m = -160; for (let k = Math.floor(e / RATE * 32768); k <= Math.ceil(edges[i + 1] / RATE * 32768); k++) m = Math.max(m, s[k]); return m; }), xs = edges.slice(0, -1);
    return { h: 'Harmonics, not aliasing', p: 'A 5 kHz tone into Warm Tube at 60% drive. Everything between the harmonics is aliasing, and oversampling pushes it out of reach.',
      chart: { x: { log: true, min: 500, max: 20000, ticks: HZ.ticks.slice(3) }, y: steps(-160, 0, 40, 'dB'), lines: [line('Off', 'other', xs, ground(a), 1), line('8x', 'measured', xs, ground(b), 1)] },
      numbers: [[`${minus(worst(b), 0)} dB`, 'loudest alias at 8x, against the tone'], [`${minus(worst(a), 0)} dB`, 'with oversampling off'], bypass(id)] };
  },
  'advanced-limiter'(id) {
    const song = source({ source: clips['advanced-limiter'].source }), xs = Array.from({ length: 13 }, (_, i) => i * 2), run = (true_peak) => xs.map((input_gain) => truePeak(render(id, song, { input_gain, output_level: -1, true_peak }))), on = run(1), off = run(0);
    const rough = truePeak(render(id, noise(3, 0), { input_gain: 12, output_level: -1 })), clean = render(id, sine(2, 997, -6), {});
    return { h: 'The ceiling holds', p: 'A mix pushed harder and harder into a ceiling of −1 dB. The line is the true peak of what comes out, between the samples too.',
      chart: { x: { min: 0, max: 24, ticks: [0, 6, 12, 18, 24].map((v) => [v, v === 24 ? '+24 dB gain' : v ? `+${v}` : "0"]) }, y: { min: -3, max: 1, ticks: [[-3, '−3'], [-2, '−2'], [-1, '−1'], [0, '0'], [1, '+1 dBTP']] }, lines: [line('Ceiling', 'reference', [0, 24], [-1, -1]), line('True Peak off', 'other', xs, off), line('True Peak on', 'measured', xs, on)] },
      numbers: [[`${minus(Math.max(...on))} dBTP`, 'highest true peak, ceiling at −1'], [`${minus(rough)} dBTP`, 'the same with white noise, a hard case'], [`${minus(apart(sine(2, 997, -6), clean), 0)} dB`, 'change below the ceiling'], bypass(id)] };
  },
  'advanced-reverb'(id) {
    const burst = (d) => { const s = noise(d * 1.3 + 1, -6); for (const c of s.channels) c.fill(0, RATE / 2); return s; }; // half a second of noise, then nothing
    const fall = (mode, decay) => { const c = octave(render(id, burst(decay), { mode, decay, mix: 100 }).channels[0], 1000), e = new Float64Array(c.length + 1); for (let i = c.length - 1; i >= 0; i--) e[i] = e[i + 1] + c[i] ** 2; return (t) => 10 * Math.log10(e[Math.min(c.length - 1, Math.round((t + 0.55) * RATE))] / e[Math.round(0.55 * RATE)] + 1e-12); };
    const time = (g) => { let a, b; for (let t = 0; b === undefined && t < 9; t += 0.001) { const v = g(t); if (a === undefined && v <= -5) a = t; if (v <= -35) b = t; } return (b - a) * 2; };
    const set = [1, 2, 4], curves = set.map((d) => fall(3, d)), times = curves.map(time), rest = [0, 1, 2].flatMap((mode) => set.map((d) => time(fall(mode, d)) / d - 1)), off = Math.max(...rest.map(Math.abs), ...times.map((t, i) => Math.abs(t / set[i] - 1)));
    return { h: 'Two seconds means two seconds', p: 'A burst of noise into the plate, and how its tail fades around 1 kHz. The gray lines are 60 dB in exactly the time on the knob.',
      chart: { x: { min: 0, max: 4, ticks: [[0, '0'], [1, '1'], [2, '2'], [3, '3'], [4, '4 s']] }, y: steps(-60, 0, 10, 'dB'), lines: [...set.map((d, i) => line(i ? '' : 'Exact', 'reference', [0, d], [0, -60])), ...set.map((d, i) => { const xs = Array.from({ length: 41 }, (_, k) => k / 40 * d * 0.92); return line(`${d} s`, 'measured', xs, xs.map(curves[i])); })] },
      numbers: [[times.map((t) => `${t.toFixed(2)} s`).join(', '), 'measured decay, set to 1, 2 and 4 s'], [`${(off * 100).toFixed(0)}%`, 'furthest off, over Room, Chamber, Hall and Plate'], bypass(id)] };
  },
  'advanced-delay'(id) {
    const o = render(id, click(4, -6), { sync: 0, link: 1, time_l: 250, time_r: 250, feedback: 60, mix: 100 }), c = o.channels[0], found = [];
    for (let k = 1; k <= 12; k++) { const mid = 4800 + k * 12000; let at = mid; for (let i = mid - 600; i < mid + 600; i++) if (Math.abs(c[i]) > Math.abs(c[at])) at = i; found.push({ late: at - mid, level: db(peak(c, mid - 600, mid + 600)) }); }
    const xs = found.map((_, i) => i + 1), first = found[0].level;
    return { h: 'Every echo on time', p: 'One click, 250 ms, 60% feedback. Each echo sits on the level that 60% should give.',
      chart: { x: { min: 1, max: 12, ticks: [[1, '1'], [3, '3'], [6, '6'], [9, '9'], [12, '12th echo']] }, y: steps(-60, 0, 10, 'dB'), lines: [line('60% each time', 'reference', xs, xs.map((n) => (n - 1) * db(0.6))), line('Measured', 'measured', xs, found.map((v) => v.level - first))] },
      numbers: [[`${Math.max(...found.map((v) => Math.abs(v.late)))} samples`, 'furthest off the beat, over 12 echoes'], [`${Math.max(...found.map((v, i) => Math.abs(v.level - first - i * db(0.6)))).toFixed(2)} dB`, 'furthest from 60% feedback'], bypass(id)] };
  },
  'advanced-gate'(id) {
    const T = 20, sweep = steady(T, (t) => (t < T / 2 ? -60 + t * 6 : 0 - (t - T / 2) * 6)), o = render(id, sweep, { threshold: -30, ratio: 100, range: 60, knee: 0, attack: 0.05, release: 10, hold: 0, hysteresis: 6 }), xs = Array.from({ length: 119 }, (_, i) => -59.5 + i * 0.5), read = (t) => Math.max(-90, level(o, t - 0.005, t + 0.005)), up = xs.map((x) => read((x + 60) / 6)), down = xs.map((x) => read(T - (x + 60) / 6));
    const flip = (ys) => xs[ys.findIndex((y, i) => xs[i] - y < 3)];
    return { h: 'Opens here, closes there', p: 'A level sweeps up and back down. With 6 dB of hysteresis the gate opens at −30 dB and only closes at −36, so a fading note does not make it chatter.',
      chart: { x: steps(-60, 0, 10, 'dB in'), y: { min: -90, max: 0, ticks: [[-90, '−90'], [-60, '−60'], [-30, '−30'], [0, '0 dB out']] }, lines: [line('Level rising', 'measured', xs, up, 1), line('Level falling', 'other', xs, down, 1)] },
      numbers: [[`${minus(flip(up))} dB`, 'opens, set to −30'], [`${minus(flip(down))} dB`, 'closes, set to 6 dB lower'], bypass(id)] };
  },
  'analog-synth'(id) {
    const keys = Array.from({ length: 13 }, (_, i) => 36 + i * 6), plain = { length: 2, global_slop: 0, lpf_cutoff: 20000, lpf_envAmount: 0, ampEnv_sustain: 1 }, cents = [];
    for (const k of keys) { const f = 440 * 2 ** ((k - 69) / 12), s = spectrum(render(id, null, plain, [[0, 1.95, k, 1]]).channels[0], 28000, 65536), at = Math.round(f / RATE * 65536); let b = at; for (let i = at - 8; i <= at + 8; i++) if (s[i] > s[b]) b = i; const d = (s[b - 1] - s[b + 1]) / 2 / (s[b - 1] - 2 * s[b] + s[b + 1]); cents.push(1200 * Math.log2((b + d) * RATE / 65536 / f)); }
    const s = spectrum(render(id, null, plain, [[0, 1.95, 72, 1]]).channels[0], 28000), f = 523.251; let alias = -300; for (let k = 20; k * RATE / 32768 < 20000; k++) { const hz = k * RATE / 32768; if (Math.abs(hz - Math.round(hz / f) * f) > 40) alias = Math.max(alias, s[k]); }
    return { h: 'In tune across the keys', p: 'One saw oscillator, seven octaves, with Slop at zero. Slop is the knob that lets it drift like old hardware.',
      chart: { x: { min: 36, max: 108, ticks: [[36, 'C2'], [48, 'C3'], [60, 'C4'], [72, 'C5'], [84, 'C6'], [96, 'C7'], [108, 'C8']] }, y: { min: -5, max: 5, ticks: [[-5, '−5'], [0, '0'], [5, '+5 cents']] }, lines: [line('Perfect', 'reference', [36, 108], [0, 0]), line('Measured', 'measured', keys, cents)] },
      numbers: [[`${Math.max(...cents.map(Math.abs)).toFixed(2)} cents`, 'furthest from the note'], [`${minus(alias - s[Math.round(f / RATE * 32768)], 0)} dB`, 'loudest alias of a saw at C5, against the note']] };
  },
};

const data = existsSync('proof.json') ? JSON.parse(readFileSync('proof.json', 'utf8')) : {};
for (const [id, test] of Object.entries(tests)) { if (only.length && !only.includes(id)) continue; data[id] = test(id); console.log(id, data[id].numbers.map((n) => n.join(' ')).join(' | ')); }
writeFileSync('proof.json', `${JSON.stringify(data).replace(/("[a-z-]+":\{"h")/g, '\n$1')}\n`);
rmSync(dir, { recursive: true, force: true });
