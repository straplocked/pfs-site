// Makes the before/after clips: plays the parts, runs them through the real plugins, matches the loudness and writes
// lossless files to src/media/ab and their data to clips.json. See the README. Give plugin ids to redo only those.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { clips } from './clips.mjs';
import { LENGTH, parts } from './parts.mjs';
import { RATE, db, source } from './source.mjs';
import { render } from '../plugin.mjs';
import { write } from '../wav.mjs';

const only = process.argv.slice(2);
const dir = mkdtempSync(join(tmpdir(), 'clips-')), at = (f) => join(dir, f);
const ffmpeg = (...args) => execFileSync('ffmpeg', ['-nostdin', '-hide_banner', '-y', ...args], { stdio: ['ignore', 'ignore', 'pipe'] });

// Integrated loudness and true peak, measured over the loop played twice.
function loudness(sound) {
  write(at('twice.wav'), { ...sound, channels: sound.channels.map((c) => { const two = new Float32Array(c.length * 2); two.set(c); two.set(c, c.length); return two; }) });
  const said = execFileSync('sh', ['-c', `ffmpeg -nostdin -hide_banner -i "${at('twice.wav')}" -af ebur128=peak=true:framelog=quiet -f null - 2>&1`], { encoding: 'utf8' });
  return { lufs: +said.match(/I:\s+(-?[\d.]+) LUFS/)[1], peak: +said.match(/Peak:\s+(-?[\d.]+) dBFS/)[1] };
}

const outline = (sound) => { const n = 400, step = sound.channels[0].length / n; return Array.from({ length: n }, (_, k) => { let top = 0; for (let i = Math.floor(k * step); i < (k + 1) * step; i++) for (const c of sound.channels) top = Math.max(top, Math.abs(c[i])); return Math.round(top * 999); }); };

function save(name, sound, gain) {
  const loud = { rate: RATE, channels: sound.channels.map((c) => c.map((v) => v * db(gain))) };
  write(at('out.wav'), loud);
  ffmpeg('-i', at('out.wav'), '-af', 'aresample=osf=s16:dither_method=triangular', '-c:a', 'flac', '-compression_level', '12', '-map_metadata', '-1', `src/media/ab/${name}.flac`);
  return outline(loud);
}

const tidy = (text) => text.replace(/^-?\d+\.\d{3,}$/, (t) => String(+(+t).toFixed(2))).replace(/(\.\d*?)0+(?=\D|$)/, '$1').replace(/\.(?=\D|$)/, '').replace(/^-/, '−');
// The settings that differ from the defaults, as the plugin writes them. With several bands: one entry per band.
const listed = (all, units = {}) => {
  const plain = all.filter(([name]) => !/^Band \d+ (Used|Active)$/.test(name)), withUnit = (name, text) => tidy(text) + (/^[-\d.]+$/.test(text) ? units[name] || '' : '');
  if (new Set(plain.map(([name]) => name.match(/^Band \d+/)?.[0]).filter(Boolean)).size < 2) return plain.map(([name, text]) => [name.replace(/^Band 1 /, ''), withUnit(name.replace(/^Band 1 /, ''), text)]);
  const bands = {};
  for (const [name, text] of plain) { const [, band, what] = name.match(/^(Band \d+) (.*)/) || [0, name, '']; (bands[band] ||= []).push(what === 'Q' ? `Q ${tidy(text)}` : (what === 'Gain' && +text > 0 ? '+' : '') + withUnit(what, text)); }
  return Object.entries(bands).map(([band, parts]) => [band, parts.join(', ')]);
};

mkdirSync('src/media/ab', { recursive: true });
const data = existsSync('clips.json') ? JSON.parse(readFileSync('clips.json', 'utf8')) : {};
for (const [id, clip] of Object.entries(clips)) {
  if (only.length && !only.includes(id)) continue;
  const takes = [];
  if (clip.patches) for (const p of clip.patches) { const { report, ...sound } = render(id, null, { length: LENGTH, passes: 2, ...p.settings }, parts[p.part].notes.map(([t, d, k, v]) => [t, d, k + (p.up || 0), p.velocity ?? v / 127])); takes.push({ key: p.key, label: p.label, sound, report }); }
  else { const dry = source(clip), { report, ...wet } = render(id, dry, { passes: 2, ...clip.settings }); takes.push({ key: 'off', label: 'Bypassed', sound: dry }, { key: 'on', label: 'Plugin on', sound: wet, report }); }
  for (const t of takes) Object.assign(t, loudness(t.sound));
  const level = Math.min(-16, ...takes.map((t) => t.lufs - t.peak - 1)); // as loud as fits under -1 dBTP, the same for all
  data[id] = {
    from: clip.from, listen: clip.listen, lufs: +level.toFixed(1), rate: RATE,
    settings: takes.at(-1).report && !clip.patches ? listed(Object.values(takes.at(-1).report.settings), clip.units) : [],
    takes: takes.map((t) => ({ key: t.key, label: t.label, was: t.lufs, peaks: save(`${id}-${t.key}`, t.sound, level - t.lufs) })),
  };
  console.log(id, takes.map((t) => `${t.key}: ${t.lufs} LUFS, peak ${t.peak}`).join(' | '), `-> ${level.toFixed(1)}`);
}
writeFileSync('clips.json', `${JSON.stringify(data).replace(/("[a-z-]+":\{"from)/g, '\n$1')}\n`);
rmSync(dir, { recursive: true, force: true });
