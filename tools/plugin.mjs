// Runs a sound through a plugin with tools/render. PLUGINS is the folder with the built render programs, named by plugin id.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { read, write } from './wav.mjs';

const folder = process.env.PLUGINS || 'tools/render/bin';

export function render(id, sound, settings = {}, notes = []) {
  const dir = mkdtempSync(join(tmpdir(), 'render-')), at = (f) => join(dir, f);
  try {
    if (sound) write(at('in.wav'), sound);
    writeFileSync(at('settings.txt'), [...Object.entries(settings).map(([k, v]) => `${k}=${v}`), ...notes.map((n) => `note=${n.join(',')}`)].join('\n'));
    const report = JSON.parse(execFileSync(join(folder, id), [sound ? at('in.wav') : '-', at('out.wav'), at('settings.txt')], { encoding: 'utf8', maxBuffer: 1e8 }));
    return { ...read(at('out.wav')), report };
  } finally { rmSync(dir, { recursive: true, force: true }); }
}
