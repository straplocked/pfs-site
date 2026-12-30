// Plays the parts of parts.mjs with FluidR3 GM and mixes them.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { midi } from './midi.mjs';
import { LENGTH, parts } from './parts.mjs';
import { render } from '../plugin.mjs';
import { read } from '../wav.mjs';

export const RATE = 48000, db = (v) => 10 ** (v / 20);
const FONT = process.env.SOUNDFONT || '/usr/share/sounds/sf2/FluidR3_GM.sf2', dir = mkdtempSync(join(tmpdir(), 'source-')), at = (f) => join(dir, f);
process.on('exit', () => rmSync(dir, { recursive: true, force: true }));

const played = {};
function part(name) {
  if (played[name]) return played[name];
  writeFileSync(at('part.mid'), midi(parts[name], LENGTH));
  execFileSync('fluidsynth', ['-ni', '-q', '-R', '0', '-C', '0', '-g', '0.6', '-r', String(RATE), '-O', 'float', '-T', 'wav', '-F', at('part.wav'), FONT, at('part.mid')], { stdio: 'ignore' });
  execFileSync('ffmpeg', ['-nostdin', '-loglevel', 'error', '-y', '-i', at('part.wav'), '-c:a', 'pcm_f32le', at('float.wav')]);
  const n = LENGTH * RATE; // the second time around, with the tails of the first
  return (played[name] = read(at('float.wav')).channels.map((c) => c.slice(n, n * 2)));
}

export function source({ source: levels, dull, hiss }) {
  const n = LENGTH * RATE, channels = [new Float32Array(n), new Float32Array(n)];
  for (const [name, level] of Object.entries(levels)) part(name).forEach((c, k) => { for (let i = 0; i < n; i++) channels[k][i] += c[i] * db(level); });
  if (hiss) { let seed = 7; for (const c of channels) for (let i = 0; i < n; i++) { seed = (seed * 16807) % 2147483647; c[i] += (seed / 1073741823.5 - 1) * db(hiss); } }
  let sound = { rate: RATE, channels };
  if (dull) sound = render('advanced-eq', sound, { passes: 2, band_00_active: 1, band_00_type: 2, band_00_freq: 4500, band_00_gain: -9, band_01_active: 1, band_01_type: 0, band_01_freq: 280, band_01_gain: 5, band_01_q: 0.8 });
  return { rate: RATE, channels: sound.channels };
}
