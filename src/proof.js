// Point at a measured chart to read its values.
for (const f of document.querySelectorAll('.chart')) {
  const { x, unit, names, box: [W, L, R], lines } = JSON.parse(f.querySelector('script').textContent), svg = f.querySelector('svg'), cross = f.querySelector('.cross'), read = f.querySelector('.read');
  const long = lines.reduce((a, l) => (l.points.length > a.points.length ? l : a)).points, place = (v) => L + (x.log ? Math.log(v / x.min) / Math.log(x.max / x.min) : (v - x.min) / (x.max - x.min)) * (W - L - R);
  const say = (v) => (names ? `${['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'][v % 12]}${Math.floor(v / 12) - 1}` : x.unit === 'Hz' ? (v < 1000 ? `${Math.round(v)} Hz` : `${(v / 1000).toFixed(v < 10000 ? 2 : 1)} kHz`) : `${v} ${x.unit}`);
  const value = (l, v) => { const p = l.points; let i = p.findIndex((q) => q[0] >= v); if (i < 0) i = p.length - 1; if (!i) return p[0][1]; const [a, b] = [p[i - 1], p[i]]; return a[1] + (b[1] - a[1]) * (v - a[0]) / (b[0] - a[0] || 1); };
  const show = (e) => {
    const r = svg.getBoundingClientRect(), at = (e.clientX - r.left) / r.width * W, v = long.reduce((a, p) => (Math.abs(place(p[0]) - at) < Math.abs(place(a) - at) ? p[0] : a), long[0][0]), here = place(v);
    cross.style.transform = `translateX(${here}px)`; f.classList.add('on'); read.hidden = false; read.replaceChildren(Object.assign(document.createElement('b'), { textContent: say(v) }), ...lines.map((l) => { const d = document.createElement('span'), i = document.createElement('i'); i.className = l.role; d.append(i, `${l.name} `, Object.assign(document.createElement('strong'), { textContent: `${value(l, v).toFixed(Math.abs(value(l, v)) < 10 ? 2 : 1).replace('-', '−')} ${unit}` })); return d; }));
    read.style.left = `${here / W * 100}%`; read.classList.toggle('flip', here > W * 0.6);
  };
  svg.addEventListener('pointermove', show); svg.addEventListener('pointerdown', show); svg.addEventListener('pointerleave', () => { f.classList.remove('on'); read.hidden = true; });
}
