// Before and after: the clips were run through the real plugins (tools/clips). All takes play at once, in step,
// and the switch only changes which one you hear, so nothing jumps.
{
const still = matchMedia('(prefers-reduced-motion: reduce)').matches, FADE = 0.012, { min, max, floor } = Math;
let ctx, sounding = null;

for (const box of document.querySelectorAll('.ab')) {
  const all = JSON.parse(box.querySelector('script').textContent), ids = Object.keys(all), $ = (s) => box.querySelector(s), face = $('canvas'), g = face.getContext('2d'), play = $('.go'), pick = $('.switch'), tabs = [...box.querySelectorAll('.abtabs button')];
  const loaded = {}; let id = ids[0], on = 1, voices = null, began = 0, from = 0, wanted = false, busy = false, W = 0, H = 0;
  const clip = () => all[id], here = () => { if (!voices) return from; const d = voices.length; return (((ctx.currentTime - began) % d) + d) % d; };

  // ---- the picture: every take's outline, the one you hear in color ----
  const draw = () => {
    busy = false; const r = face.getBoundingClientRect(), k = min(2, devicePixelRatio || 1); if (!r.width) return; if (W !== r.width || H !== r.height) { W = r.width; H = r.height; face.width = W * k; face.height = H * k; } g.setTransform(k, 0, 0, k, 0, 0); g.clearRect(0, 0, W, H);
    const takes = clip().takes, top = max(...takes.flatMap((t) => t.peaks)) || 1, p = here() / 8, bars = min(200, floor(W / 4)), wide = W / bars, color = getComputedStyle(box).getPropertyValue('--accent');
    const shape = (peaks, fill, thin) => { g.fillStyle = fill; for (let i = 0; i < bars; i++) { const a = floor(i / bars * peaks.length), b = max(a + 1, floor((i + 1) / bars * peaks.length)); let v = 0; for (let q = a; q < b; q++) v = max(v, peaks[q]); const h = max(2, v / top * (H - 12)), w = (wide - 1) * (thin ? 0.4 : 1); g.globalAlpha = thin ? 0.8 : (i + 0.5) / bars <= p ? 1 : 0.42; g.fillRect(i * wide + (wide - 1 - w) / 2, (H - h) / 2, w, h); } g.globalAlpha = 1; };
    shape(takes[on].peaks, takes[on].key === 'off' ? '#c9ced3' : color); takes.forEach((t, i) => { if (i !== on && takes.length === 2) shape(t.peaks, t.key === 'off' ? '#eef1f3' : color, true); });
    g.fillStyle = '#fff'; g.fillRect(p * W - 1, 0, 2, H); if (voices && !document.hidden) kick();
  };
  const kick = () => { if (!busy) { busy = true; requestAnimationFrame(draw); } };

  // ---- the sound ----
  const load = (key) => (loaded[key] ||= Promise.all(all[key].takes.map(async (t) => { const r = await fetch(`media/ab/${key}-${t.key}.flac`); if (!r.ok) throw new Error(r.status); return ctx.decodeAudioData(await r.arrayBuffer()); })).catch((e) => { delete loaded[key]; throw e; }));
  const say = (text, state) => { play.querySelector('span').textContent = text; box.dataset.state = state; };
  const stop = () => { wanted = false; if (voices) { from = here(); const t = ctx.currentTime; voices.master.gain.setTargetAtTime(0, t, FADE / 3); for (const v of voices.list) v.source.stop(t + FADE * 3); voices = null; } if (sounding === stop) sounding = null; say('Play', 'off'); kick(); };
  const start = async () => {
    if (sounding && sounding !== stop) sounding(); sounding = stop; wanted = true; const key = id; say('Loading', 'loading');
    try {
      ctx ||= new (window.AudioContext || window.webkitAudioContext)({ sampleRate: 48000 }); ctx.resume(); const sounds = await load(key); if (!wanted || key !== id || voices) return;
      const master = ctx.createGain(); master.connect(ctx.destination); const t = ctx.currentTime + 0.03, list = sounds.map((buffer, i) => { const source = ctx.createBufferSource(), gain = ctx.createGain(); source.buffer = buffer; source.loop = true; gain.gain.value = i === on ? 1 : 0; source.connect(gain).connect(master); source.start(t, from % buffer.duration); return { source, gain }; });
      voices = { list, master, length: sounds[0].duration }; began = t - from; say('Stop', 'on'); kick();
    } catch { stop(); say('Could not load. Try again', 'off'); }
  };
  const hear = (i) => { on = i; [...pick.children].forEach((b, k) => b.setAttribute('aria-pressed', k === i)); if (voices) voices.list.forEach((v, k) => { const t = ctx.currentTime, q = v.gain.gain; q.cancelScheduledValues(t); q.setValueAtTime(q.value, t); q.linearRampToValueAtTime(k === i ? 1 : 0, t + FADE); }); kick(); };

  // ---- which plugin ----
  const show = (next) => {
    const running = wanted; if (running) stop(); id = next; from = 0; const c = clip(); on = min(1, c.takes.length - 1); if (c.accent) box.style.setProperty('--accent', c.accent);
    pick.replaceChildren(...c.takes.map((t, i) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = t.label; b.addEventListener('click', () => hear(i)); return b; })); hear(c.takes[0].key === 'off' ? 1 : 0);
    $('.listen').textContent = c.listen; $('.from').textContent = c.from; $('.set').replaceChildren(...c.settings.map(([name, value]) => { const d = document.createElement('div'), a = document.createElement('dt'), b = document.createElement('dd'); a.textContent = name; b.textContent = value; d.append(a, b); return d; }));
    for (const b of tabs) b.setAttribute('aria-pressed', b.dataset.id === id); const link = $('.more'); if (link) { link.href = `${id}.html`; link.textContent = `More about ${c.name}`; } if (running) start();
  };
  play.addEventListener('click', () => (wanted ? stop() : start())); for (const b of tabs) b.addEventListener('click', () => show(b.dataset.id));
  face.addEventListener('pointerdown', (e) => { const r = face.getBoundingClientRect(), was = voices; from = min(0.999, max(0, (e.clientX - r.left) / r.width)) * 8; if (was) { for (const v of was.list) v.source.stop(); voices = null; start(); } else kick(); });
  addEventListener('resize', kick); document.addEventListener('visibilitychange', () => { if (document.hidden && wanted) stop(); else kick(); }); new IntersectionObserver(kick).observe(face); show(id); if (still) kick();
}
}
