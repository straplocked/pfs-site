// The player in the menu bar: a small live meter that opens the song list. Its colour and its shape both show the state.
{
const E = globalThis.CORE, D = E.D, root = document.documentElement, box = document.querySelector('.deck'), $ = (s) => box.querySelector(s);
const button = $('.open'), menu = $('.tracks'), stop = $('.stop'), face = $('canvas'), g = face.getContext('2d'), { min, max, PI, sin, cos, abs } = Math;
const COLOR = { stopped: '#8b9097', loading: '#ffb020', playing: '#3df07c', stopping: '#ff4a3a' }, SAY = { stopped: 'Stopped', loading: 'Loading', playing: 'Playing', stopping: 'Stopping' };
const W = 60, H = 34, wave = new Uint8Array(256), bins = new Uint8Array(1024), bars = new Float32Array(6); let vu = 0, t = 0, last = 0, busy = false;
face.width = W * 3; face.height = H * 3;

// ---- the faces, one for each look of the site ----
const lit = (on, c) => { g.globalAlpha = on ? 1 : 0.17; g.fillStyle = c; g.shadowColor = c; g.shadowBlur = on ? 12 : 0; }, plain = () => { g.globalAlpha = 1; g.shadowBlur = 0; };
const triangle = (x, y, r) => { g.beginPath(); g.moveTo(x - r * 0.75, y - r); g.lineTo(x + r, y); g.lineTo(x - r * 0.75, y + r); g.fill(); };
const FACE = {
  leds(c, s) { // a ladder of lights for every part of the sound
    for (let i = 0; i < 6; i++) for (let k = 0; k < 6; k++) { const on = s === 'stopped' ? k === 0 : s === 'loading' ? Math.floor(t * 9) % 6 === i : bars[i] * 6 > k + 0.3; lit(on, s === 'playing' && k > 4 ? '#ff4a3a' : s === 'playing' && k > 3 ? '#ffd23a' : c); g.fillRect(6 + i * 8.3, H - 8 - k * 4.4, 6.6, 3); }
  },
  lamp(c, s) { // a lit push button
    const l = s === 'stopped' ? 0.16 : s === 'loading' ? 0.35 + 0.4 * abs(sin(t * 5)) : 0.62 + 0.38 * vu; g.fillStyle = c; g.globalAlpha = l; g.shadowColor = c; g.shadowBlur = s === 'stopped' ? 0 : 20; g.beginPath(); g.roundRect(4, 4, W - 8, H - 8, 3); g.fill(); plain();
    g.fillStyle = s === 'stopped' ? '#f2f4f5' : '#0c1014'; if (s === 'stopped') triangle(W / 2, H / 2, 6.5); else for (let i = 0; i < 6; i++) { const h = s === 'loading' ? 4 + 10 * abs(sin(t * 5 + i * 0.6)) : 3 + 17 * bars[i]; g.fillRect(W / 2 - 17 + i * 6, H / 2 - h / 2, 3.6, h); }
  },
  needle(c, s) { // a needle meter with a lamp behind it
    const glow = s === 'stopped' ? 0.3 : s === 'loading' ? 0.5 + 0.3 * sin(t * 6) : 1, r = g.createRadialGradient(W / 2, H, 2, W / 2, H, 46); r.addColorStop(0, '#fff0c4'); r.addColorStop(1, '#e8a13c'); g.globalAlpha = glow; g.fillStyle = r; g.fillRect(3, 3, W - 6, H - 6); plain();
    const cx = W / 2, cy = H + 8, a = (u) => -PI / 2 + (u - 0.5) * 1.5, arc = (u, v, w, q) => { g.strokeStyle = q; g.lineWidth = w; g.beginPath(); g.arc(cx, cy, 31, a(u), a(v)); g.stroke(); }; arc(0, 0.72, 1.2, '#2a1606'); arc(0.72, 1, 3, '#c22713');
    g.strokeStyle = '#2a1606'; g.lineWidth = 1; for (const u of [0, 0.2, 0.38, 0.55, 0.72, 0.86, 1]) { g.beginPath(); g.moveTo(cx + cos(a(u)) * 31, cy + sin(a(u)) * 31); g.lineTo(cx + cos(a(u)) * 35, cy + sin(a(u)) * 35); g.stroke(); }
    const u = s === 'loading' ? 0.12 + 0.1 * sin(t * 9) : vu; g.strokeStyle = '#150a02'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(cx + cos(a(u)) * 12, cy + sin(a(u)) * 12); g.lineTo(cx + cos(a(u)) * 37, cy + sin(a(u)) * 37); g.stroke();
    lit(s !== 'stopped', c); g.beginPath(); g.arc(W - 9, H - 8.5, 2.7, 0, 7); g.fill(); plain();
  },
  scope(c, s) { // a small oscilloscope
    g.strokeStyle = 'rgba(255,255,255,.1)'; g.lineWidth = 0.7; for (const x of [15, 30, 45]) { g.beginPath(); g.moveTo(x, 3); g.lineTo(x, H - 3); g.stroke(); }
    g.strokeStyle = c; g.shadowColor = c; g.shadowBlur = s === 'stopped' ? 0 : 14; g.lineWidth = 1.8; g.lineJoin = 'round'; g.beginPath(); let z = 0; if (E.meter) while (z < 120 && !(wave[z] < 128 && wave[z + 1] >= 128)) z++; if (z > 119) z = 0;
    for (let x = 4; x <= W - 4; x++) { const y = s === 'stopped' ? 0 : s === 'loading' ? sin(x * 0.42 - t * 12) * 0.45 : clampWave((wave[z + x * 2] - 128) / 128 * 2.6); g.lineTo(x, H / 2 - y * 12); } g.stroke(); plain();
  },
};
const clampWave = (v) => max(-1, min(1, v)), LOOK = { rack: 'leds', console: 'lamp', valve: 'needle', synth: 'scope' };
const draw = (ms) => {
  busy = false; const s = E.state || 'stopped', dt = min(0.05, (ms - last) / 1000 || 0.016); last = ms; t = E.still ? 0.3 : t + dt; let top = 0;
  if (E.meter && E.playing) {
    E.meter.getByteFrequencyData(bins); E.meter.getByteTimeDomainData(wave); const hz = E.meter.context.sampleRate / 2048; let e = 0; for (const v of wave) e += ((v - 128) / 128) ** 2;
    vu += (min(1, Math.sqrt(e / wave.length) * 2.6) - vu) * min(1, dt * 11); for (let i = 0; i < 6; i++) { let m = 0; for (let k = Math.max(1, Math.round(50 * 2.6 ** i / hz)); k <= 50 * 2.6 ** (i + 1) / hz && k < 1024; k++) m = max(m, bins[k]); const v = max(0, (m / 255 - 0.3 + i * 0.05) / 0.78); bars[i] = E.still ? (i % 3 + 3) / 6 : max(min(1, v), bars[i] - dt * 2.4); }
  } else { vu = max(0, vu - dt * 2); for (let i = 0; i < 6; i++) top = max(top, bars[i] = max(0, bars[i] - dt * 2.4)); }
  g.setTransform(3, 0, 0, 3, 0, 0); g.clearRect(0, 0, W, H); FACE[LOOK[root.dataset.look] || 'leds'](COLOR[s], s);
  if (!document.hidden && !E.still && (s !== 'stopped' || vu > 0.001 || top > 0.001)) kick();
};
const kick = () => { if (!busy) { busy = true; requestAnimationFrame(draw); } };

// ---- the drop-down ----
const show = (on) => { menu.hidden = !on; button.setAttribute('aria-expanded', on); if (on && !E.live && !E.stems) E.pick(E.songI); };
E.onstate = (s) => {
  const song = D.SONGS[E.songI].kind; button.setAttribute('aria-label', `Music: ${SAY[s].toLowerCase()}. ${s === 'stopped' ? 'Choose a song' : song}`); $('.status').textContent = s === 'stopped' ? 'Pick a song to hear the plugins work' : `${SAY[s]}: ${song}`;
  stop.textContent = s === 'stopped' ? 'Play' : s === 'stopping' ? 'Stopping' : 'Stop'; stop.setAttribute('aria-label', s === 'stopping' ? 'Stopping. Press to keep playing' : stop.textContent); if (s === 'playing') box.classList.add('heard'); kick();
};
E.picker($('.songs')); E.redraw = kick;
stop.addEventListener('click', () => { if (!E.stems && !E.live) E.pick(E.songI); E.toggle(); });
button.addEventListener('click', () => show(menu.hidden));
document.addEventListener('pointerdown', (e) => { if (!box.contains(e.target)) show(false); });
box.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !menu.hidden) { show(false); button.focus(); } e.stopPropagation(); });
box.addEventListener('focusout', (e) => { if (e.relatedTarget && !box.contains(e.relatedTarget)) show(false); });
E.away = !document.querySelector('.hero'); E.onstate('stopped');
}
