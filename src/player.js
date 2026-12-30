// The player in the menu bar: a speaker that opens the song list. Its colour and its shape both show the state.
{
const E = globalThis.CORE, D = E.D, box = document.querySelector('.deck'), $ = (s) => box.querySelector(s);
const button = $('.open'), menu = $('.tracks'), stop = $('.stop'), face = $('canvas'), g = face.getContext('2d'), { min, max, sin } = Math;
const COLOR = { stopped: '#8b9097', loading: '#ffb020', playing: '#3df07c', stopping: '#ff4a3a' }, SAY = { stopped: 'Stopped', loading: 'Loading', playing: 'Playing', stopping: 'Stopping' };
const W = 60, H = 34, wave = new Uint8Array(1024); let vu = 0, hit = 0, t = 0, last = 0, busy = false;
face.width = W * 3; face.height = H * 3;

// ---- the speaker: crossed out when off, waves standing by while it loads, and moving with the music while it plays ----
const draw = (ms) => {
  busy = false; const s = E.state, c = COLOR[s], dt = min(0.05, (ms - last) / 1000 || 0.016); last = ms; t = E.still ? 0.3 : t + dt; let level = 0;
  if (E.meter && E.playing) { E.meter.getByteTimeDomainData(wave); let e = 0; for (const v of wave) e += ((v - 128) / 128) ** 2; level = E.still ? 0.6 : min(1, Math.sqrt(e / wave.length) * 3.2); }
  hit = max(0, level - vu); vu += (level - vu) * min(1, dt * (level > vu ? 26 : 7));
  g.setTransform(3, 0, 0, 3, 0, 0); g.clearRect(0, 0, W, H); g.fillStyle = g.strokeStyle = g.shadowColor = c; g.shadowBlur = s === 'stopped' ? 0 : 9; g.lineCap = g.lineJoin = 'round'; g.lineWidth = 2.4;
  const push = min(1.6, hit * 5), y = H / 2; g.beginPath(); g.moveTo(11, y - 4); g.lineTo(16, y - 4); g.lineTo(23 + push, y - 10 - push / 2); g.lineTo(23 + push, y + 10 + push / 2); g.lineTo(16, y + 4); g.lineTo(11, y + 4); g.closePath(); g.fill(); g.stroke();
  if (s === 'stopped' && vu < 0.02) { g.beginPath(); g.moveTo(34, y - 5.5); g.lineTo(45, y + 5.5); g.moveTo(45, y - 5.5); g.lineTo(34, y + 5.5); g.stroke(); }
  else for (let i = 0; i < 3; i++) { const run = 0.5 + 0.5 * sin(t * 9 - i * 1.5); g.globalAlpha = s === 'loading' ? 0.2 + 0.8 * run : 0.14 + 0.86 * max(0, min(1, vu * 3.6 - i * 0.75 + run * 0.25)); g.beginPath(); g.arc(21, y, 11.5 + i * 6.5 + push, -0.72, 0.72); g.stroke(); } g.globalAlpha = 1;
  if (!document.hidden && !E.still && (s !== 'stopped' || vu > 0.01)) kick(); else if (s === 'stopped' && vu) { vu = 0; kick(); }
};
const kick = () => { if (!busy) { busy = true; requestAnimationFrame(draw); } };

// ---- the drop-down ----
const show = (on) => { menu.hidden = !on; button.setAttribute('aria-expanded', on); if (on && !E.live && !E.stems) E.pick(E.songI); };
const tell = (s) => {
  const song = D.SONGS[E.songI].kind; button.title = s === 'stopped' ? 'Turn the sound on' : 'Songs and stop'; button.setAttribute('aria-label', `Music: ${SAY[s].toLowerCase()}. ${s === 'stopped' ? 'Choose a song' : song}`); $('.status').textContent = s === 'stopped' ? 'Pick a song to hear the plugins work' : `${SAY[s]}: ${song}`;
  stop.textContent = s === 'stopped' ? 'Play' : s === 'stopping' ? 'Stopping' : 'Stop'; stop.setAttribute('aria-label', s === 'stopping' ? 'Stopping. Press to keep playing' : stop.textContent); kick();
};
E.picker($('.songs'));
stop.addEventListener('click', () => { if (!E.stems && !E.live) E.pick(E.songI); E.toggle(); });
button.addEventListener('click', () => show(menu.hidden));
document.addEventListener('pointerdown', (e) => { if (!box.contains(e.target)) show(false); });
box.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !menu.hidden) { show(false); button.focus(); } e.stopPropagation(); });
box.addEventListener('focusout', (e) => { if (e.relatedTarget && !box.contains(e.relatedTarget)) show(false); });
E.away = true; E.states.push(tell); tell('stopped');
}
