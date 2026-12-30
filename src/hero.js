// The stage at the top of a page: the real plugin windows in a wraparound carousel, or a single one on a plugin's page.
{
const E = globalThis.CORE, { st, still, clamp } = E, hero = document.querySelector('.hero'), $ = (s) => hero.querySelector(s), root = document.documentElement;
const IDS = hero.dataset.windows.split(' '), n = IDS.length, stage = $('.stage'), panel = $('.panel'), tabs = $('.tabs');
const INFO = JSON.parse($('script').textContent); // name, hint and page of each plugin, written by build.mjs
const two = (v) => String(v).padStart(2, '0'); let bank = '';
const mod = (v) => ((v % n) + n) % n, wrap = (d) => mod(d + n / 2) - n / 2, { abs, sign, min, max } = Math;
let cur = null, since = 0, turn = 0, goal = 0, moved = false, idle = n > 1, next = 9, tick = 0; const used = {};

// ---- which plugin leads, and what the song does behind it ----
const use = (k) => { used[k] = true; };
const lead = (k) => {
  if (k === cur) return; if (cur && !used[cur]) E.zero(cur); if (!cur) for (const q in E.real) E.zero(q);
  cur = k; since = E.T; if (!used[k]) E.real[k].start?.(); const i = INFO[k];
  if (n > 1) {
    const show = (q, t) => { $(q).textContent = t; }, load = $('.load'); $('.browse').style.setProperty('--c', E.real[k].accent); show('.num', two(IDS.indexOf(k) + 1)); show('.browse h2', i.name); show('.about', i.line); show('.hint', i.hint);
    const more = $('.more'); more.href = i.page; more.textContent = `More about ${i.name.replace('Advanced ', '')}`; load.classList.remove('in'); void load.offsetWidth; load.classList.add('in');
  } else $('.now p').textContent = i.hint;
  for (const c of cards) { const f = c.k === k; c.el.classList.toggle('front', f); for (const h of c.el.querySelectorAll('.hit')) h.inert = !f; }
  for (const p of panel.children) p.hidden = p.dataset.k !== k;
  for (const b of tabs?.children || []) { const on = b.dataset.k === k; b.setAttribute('aria-current', on); if (on && tabs.scrollWidth > tabs.clientWidth) tabs.scrollTo({ left: b.offsetLeft - tabs.offsetLeft - tabs.clientWidth / 2 + b.offsetWidth / 2, behavior: 'smooth' }); }
};
const reset = () => { for (const k of IDS) { E.zero(k); used[k] = false; } since = E.T; E.real[cur].start?.(); E.touch(); };
E.pianoOn = () => cur === 'synth' && E.sees(stage);
const near = (a, b) => a + (b - a) * 0.07;
E.before.push((t) => {
  if (!cur || E.scene) return; // a scroll scene has the controls
  if (!used[cur] && !still) E.real[cur].demo(max(0, t - since)); // until somebody takes over, the plugin plays with itself
  st.vox = near(st.vox, cur === 'tune' ? 1 : E.song.voice); st.synth = near(st.synth, cur === 'synth' ? 1 : 0); st.mix[3] = near(st.mix[3], cur === 'tune' ? 0.25 : cur === 'synth' ? 0.35 : 1);
  for (let i = 0; i < 3; i++) st.mix[i] = near(st.mix[i], cur === 'tune' || cur === 'synth' ? 0.72 : 1);
  E.auto = cur === 'synth' && !E.played ? [E.song.arp[[0, 2, 4, 3, 5, 3, 4, 2][Math.floor(E.st16 || 0) % 8]]] : [];
});

// ---- the windows ----
const to = (i) => { goal = i + n * Math.round((goal - i) / n); }, step = (d) => { let g = Math.round(goal); do g += d; while (bank && INFO[IDS[mod(g)]].bank !== bank); goal = g; };
const cards = IDS.map((k, i) => {
  const el = document.createElement('section'); el.className = 'card'; el.setAttribute('aria-label', INFO[k].name); stage.append(el); const w = E.window(el, k, { use: () => use(k) }); w.zoom = () => 1;
  const floor = document.createElement('canvas'); floor.className = 'floor'; el.append(floor); el.addEventListener('click', () => { if (cur !== k && !moved) to(i); });
  return { k, el, w, S: E.real[k], floor, f2: floor.getContext('2d'), n: 0 };
});
// small screens get the main controls again, big enough for a thumb
for (const k of IDS) {
  const S = E.real[k], el = document.createElement('div'); el.dataset.k = k; el.hidden = true;
  const button = (label, click, on) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'small'; b.textContent = label; b.addEventListener('click', () => { use(k); E.touch(); click(); }); if (on) E.subs.push(() => b.setAttribute('aria-pressed', !!on())); el.append(b); };
  for (const q of S.btn) if (q.main) button(q.label, () => q.click(), q.on);
  if (k === 'synth') { const p = document.createElement('div'); p.className = 'piano'; el.append(p); E.piano(p, 57, 74); p.addEventListener('pointerdown', () => use(k)); }
  for (const q of S.knobs) if (q.main) el.append(E.knobFor(S, q, () => use(k)));
  if (k === 'mb') button('Next band', () => S.hand[7 + (S.sel + 1) % 4].down());
  panel.append(el);
}
if (tabs) IDS.forEach((k, i) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'tab cap'; b.dataset.k = k; b.style.setProperty('--c', E.real[k].accent); const s = document.createElement('i'), t = document.createElement('span'), c = document.createElement('small'); s.textContent = two(i + 1); t.textContent = INFO[k].name.replace('Advanced ', ''); c.textContent = INFO[k].presets; b.append(s, t, c); b.setAttribute('aria-label', INFO[k].name); b.addEventListener('click', () => { if (bank && INFO[k].bank !== bank) pick(''); to(i); }); tabs.append(b); });
// the groups: the arrows then stay inside the chosen one
const pick = (name) => { bank = name; for (const b of hero.querySelectorAll('.banks button')) b.setAttribute('aria-pressed', b.dataset.bank === name); for (const b of tabs.children) b.classList.toggle('out', !!name && INFO[b.dataset.k].bank !== name); if (name && INFO[IDS[mod(Math.round(goal))]].bank !== name) step(1); };
for (const b of hero.querySelectorAll('.banks button')) b.addEventListener('click', () => pick(b.dataset.bank));
$('.reset').addEventListener('click', reset);

// ---- turning it: arrows, keys, a swipe, or a sideways scroll ----
if (n > 1) {
  $('.prev').addEventListener('click', () => step(-1)); $('.next').addEventListener('click', () => step(1));
  for (const t of ['pointerdown', 'keydown', 'wheel']) hero.addEventListener(t, () => { idle = false; }, { capture: true, passive: true });
  addEventListener('keydown', (e) => { if (!E.sees(stage) || e.metaKey || e.ctrlKey || e.altKey || /slider|radio/.test(e.target.getAttribute?.('role') || '')) return; const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) { idle = false; step(d); } });
  let drag = false, x0 = 0, g0 = 0, v = 0, last = 0, wheel = 0;
  stage.addEventListener('pointerdown', (e) => { if (e.button) return; drag = true; moved = false; x0 = last = e.clientX; g0 = turn; v = 0; });
  addEventListener('pointermove', (e) => { if (!drag) return; const d = e.clientX - x0; if (abs(d) > 8) moved = true; if (moved) { v = e.clientX - last; last = e.clientX; goal = turn = g0 - d / min(620, innerWidth * 0.7); } });
  for (const t of ['pointerup', 'pointercancel']) addEventListener(t, () => { if (drag && moved) goal = Math.round(turn - clamp(v / 40, -0.6, 0.6)); drag = false; setTimeout(() => { moved = false; }, 0); });
  stage.addEventListener('wheel', (e) => { if (abs(e.deltaX) <= abs(e.deltaY)) return; e.preventDefault(); if (abs(e.deltaX) < 12 || performance.now() < wheel) return; wheel = performance.now() + 420; step(sign(e.deltaX)); }, { passive: false });
  E.before.push((t, dt) => { if (idle && !still && !E.scene && t > next) { next = t + 7; step(1); } if (!drag) turn += (goal - turn) * (still ? 1 : min(1, dt * 6.5)); });
}
E.before.push(() => lead(IDS[mod(Math.round(turn))]));

// ---- where each window stands: the side ones curve in around the visitor ----
E.draws.push((t, dt) => {
  if (!E.sees(stage)) return; tick++; const W = stage.clientWidth, H = stage.clientHeight, small = innerWidth <= 760, asp = (i) => { const S = cards[mod(i)].S; return S.w / S.h; }, fit = (a) => min(H, W * (n === 1 ? (small ? 0.94 : 0.86) : small ? 0.8 : 0.62) / a, 860);
  const l = Math.floor(turn), fr = turn - l, a0 = asp(l) * (1 - fr) + asp(l + 1) * fr, front = fit(a0) * a0;
  cards.forEach((c, i) => {
    const d = n > 1 ? wrap(i - turn) : 0, a = abs(d), s = sign(d), q = min(a, 1), o = max(0, a - 1), k = asp(i), h = fit(k), w = h * k, css = c.el.style, seen = clamp((3 - a) * 2.5, 0, 1); c.S.tick(dt);
    if (c.w0 !== w) { c.w0 = w; css.width = `${w}px`; css.marginTop = `${-h / 2}px`; } css.visibility = seen < 0.01 ? 'hidden' : ''; if (seen < 0.01) return;
    css.zIndex = 100 - Math.round(a * 20); css.opacity = seen; css.setProperty('--shade', (a * 0.14).toFixed(2));
    css.transform = `translateX(-50%) translate3d(${(s * front * (q * 0.87 + o * 0.58)).toFixed(1)}px,0,${(q * (small ? 60 : 150) + o * 420).toFixed(1)}px) rotateY(${(-s * (q * 48 + o * 24)).toFixed(2)}deg)`;
    if (a > 0.5 && c.n > 2 && (tick + i) % (a > 1.5 ? 6 : 3)) return; c.n++; c.w.draw(a > 1.5 ? 0.55 : a > 0.5 ? 0.75 : 1); if (small || (tick + i) % 2 && c.n > 3) return;
    const sk = c.S.img, live = c.w.cvs[0].cv; if (!sk.complete || !sk.naturalWidth) return; const fh = Math.round(480 / k * 0.34); if (c.floor.height !== fh || c.floor.width !== 480) { c.floor.width = 480; c.floor.height = fh; } // the reflection
    for (const im of [sk, live]) { const iw = im.naturalWidth || im.width, ih = im.naturalHeight || im.height; c.f2.drawImage(im, 0, ih * 0.66, iw, ih * 0.34, 0, 0, 480, fh); }
  });
});
// Nothing is drawn while the stage is off the screen. The music plays on; the player in the menu bar stops it.
E.watch(stage); E.stage = stage;
for (const f of ['Space Grotesk', 'JetBrains Mono']) document.fonts?.load(`500 16px "${f}"`); // the plugin windows draw their text with these
E.start(E.songI);
}
