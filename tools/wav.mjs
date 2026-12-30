// Reads and writes 32-bit float WAV files. A sound is { rate, channels: [Float32Array, ...] }.
import { readFileSync, writeFileSync } from 'node:fs';

export function read(path) {
  const b = readFileSync(path); let at = 12, format, data;
  while (at + 8 <= b.length) { const id = b.toString('latin1', at, at + 4), size = b.readUInt32LE(at + 4); if (id === 'fmt ') format = at + 8; if (id === 'data') { data = [at + 8, Math.min(size, b.length - at - 8)]; break; } at += 8 + size + (size & 1); }
  const count = b.readUInt16LE(format + 2), rate = b.readUInt32LE(format + 4), n = Math.floor(data[1] / 4 / count);
  if (b.readUInt16LE(format + 14) !== 32) throw new Error(`${path} is not 32-bit float`);
  const all = new Float32Array(b.buffer.slice(b.byteOffset + data[0], b.byteOffset + data[0] + n * count * 4));
  return { rate, channels: Array.from({ length: count }, (_, c) => Float32Array.from({ length: n }, (_, i) => all[i * count + c])) };
}

export function write(path, { rate, channels }) {
  const count = channels.length, n = channels[0].length, h = Buffer.alloc(44), all = new Float32Array(n * count);
  for (let c = 0; c < count; c++) for (let i = 0; i < n; i++) all[i * count + c] = channels[c][i];
  h.write('RIFF', 0); h.writeUInt32LE(36 + all.byteLength, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(3, 20); h.writeUInt16LE(count, 22);
  h.writeUInt32LE(rate, 24); h.writeUInt32LE(rate * count * 4, 28); h.writeUInt16LE(count * 4, 32); h.writeUInt16LE(32, 34); h.write('data', 36); h.writeUInt32LE(all.byteLength, 40);
  writeFileSync(path, Buffer.concat([h, Buffer.from(all.buffer)]));
}
