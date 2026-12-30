// Writes notes as a MIDI file, twice in a row: the second time around has the tails of the first, so it loops.
const big = (n, bytes) => Array.from({ length: bytes }, (_, i) => (n >> (8 * (bytes - 1 - i))) & 255);
const delta = (n) => { const out = [n & 127]; while ((n >>= 7)) out.unshift((n & 127) | 128); return out; };

export function midi({ channel, program, notes }, length) {
  const events = [[0, 0xc0 | channel, program]], tick = (t) => Math.round(t * 960); // 480 ticks a beat at 120 BPM
  for (const pass of [0, length]) for (const [at, long, key, velocity] of notes) events.push([tick(pass + at), 0x90 | channel, key, velocity], [tick(pass + at + long), 0x80 | channel, key, 0]);
  events.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const track = [0, 0xff, 0x51, 3, ...big(500000, 3)]; let now = 0;
  for (const [at, ...bytes] of events) { track.push(...delta(at - now), ...bytes); now = at; }
  track.push(...delta(Math.max(0, tick(length * 2) - now)), 0xff, 0x2f, 0);
  return Buffer.from([...Buffer.from('MThd'), ...big(6, 4), 0, 0, 0, 1, ...big(480, 2), ...Buffer.from('MTrk'), ...big(track.length, 4), ...track]);
}
