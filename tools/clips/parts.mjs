// The four bars that every before/after clip is made from: 120 BPM in A minor, played by FluidR3 GM (MIT license).
const S = 0.125; // a sixteenth note in seconds
export const LENGTH = 8;

const drums = [], bass = [], keys = [], lead = [], snare = [], guitar = [];
const hit = (part, bar, step, key, vel, len = 1) => part.push([(bar * 16 + step) * S, len * S, key, vel]);
const roots = [33, 29, 36, 31], chords = [[57, 60, 64, 71], [53, 57, 60, 67], [60, 64, 67, 71], [55, 59, 62, 69]];

for (let bar = 0; bar < 4; bar++) {
  for (const step of [0, 7, 10]) hit(drums, bar, step, 36, step ? 96 : 118);
  for (const part of [drums, snare]) { hit(part, bar, 4, 38, 112); hit(part, bar, 12, 38, 118); }
  hit(drums, bar, bar % 2 ? 15 : 9, 38, 34);
  for (let step = 0; step < 16; step += 2) hit(drums, bar, step, step === 14 ? 46 : 42, step % 4 ? 66 : 90);
  if (!bar) hit(drums, bar, 0, 49, 100, 8);
  for (const [step, up, vel, len] of [[0, 0, 112, 3], [3, 0, 84, 2], [6, 12, 96, 2], [8, 0, 104, 2], [10, 7, 92, 2], [13, 10, 88, 1], [14, 12, 100, 2]]) hit(bass, bar, step, roots[bar] + up, vel, len);
  for (const key of chords[bar]) hit(keys, bar, 0, key, 74, 15);
  [0, 2, 1, 3, 2, 1, 3, 2].forEach((n, i) => hit(guitar, bar, i * 2, chords[bar][n] + (i > 3 ? 12 : 0), i % 2 ? 70 : 88, 3));
}
for (const [bar, step, key] of [[0, 0, 76], [0, 3, 79], [0, 6, 81], [2, 0, 84], [2, 3, 83], [2, 6, 79]]) hit(lead, bar, step, key, 100, 2);

// program, midi channel, notes. Channel 9 is the drum kit.
export const parts = {
  drums: { channel: 9, program: 8, notes: drums },
  snare: { channel: 9, program: 8, notes: snare },
  bass: { channel: 0, program: 34, notes: bass },
  keys: { channel: 1, program: 4, notes: keys },
  guitar: { channel: 2, program: 25, notes: guitar },
  lead: { channel: 3, program: 27, notes: lead },
};
