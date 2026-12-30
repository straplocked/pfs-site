// Draws a measured chart (proof.json, made by tools/measure) as an SVG. src/scenes.js reveals the lines, src/proof.js adds the readout.
const L = 56, R = 24, T = 24, B = 48;
const INK = { measured: '#1a9fc0', other: '#c97c17', reference: '#8b9298' };

export function chart({ x, y, lines }, label, [W, H] = [800, 460]) {
  const at = (a, from, to) => (v) => { const u = a.log ? Math.log(v / a.min) / Math.log(a.max / a.min) : (v - a.min) / (a.max - a.min); return +(from + Math.max(-0.02, Math.min(1.02, u)) * (to - from)).toFixed(1); };
  const px = at(x, L, W - R), py = at(y, H - B, T), named = lines.filter((l) => l.name);
  const grid = `${y.ticks.map(([v, t]) => `<path d="M${L} ${py(v)}H${W - R}"/><text x="${L - 10}" y="${py(v) + 5}" text-anchor="end">${t.replace(/ .*/, '')}</text>`).join('')}${x.ticks.map(([v, t], i) => `<path d="M${px(v)} ${T}V${H - B}"/><text${i < x.ticks.length - 1 && px(v) > W - 60 - 12 * x.ticks.at(-1)[1].length ? ' class="close"' : ''} x="${px(v)}" y="${H - B + 26}" text-anchor="${px(v) > W - 60 ? 'end' : 'middle'}">${t}</text>`).join('')}`;
  const unit = (y.ticks.map(([, t]) => t).find((t) => t.includes(' ')) || '').replace(/^\S+ /, '');
  const drawn = [...lines].sort((a, b) => (a.role === 'reference' ? 0 : a.role === 'other' ? 1 : 2) - (b.role === 'reference' ? 0 : b.role === 'other' ? 1 : 2));
  const path = (l) => `<path class="${l.role}" d="M${l.points.map(([a, b]) => `${px(a)} ${py(b)}`).join('L')}"/>`;
  const roles = [...new Map(named.map((l) => [l.role === 'measured' && named.filter((m) => m.role === 'measured').length > 1 ? 'Measured' : l.name, l.role])).entries()];
  // several measured lines are named where they end
  const ends = named.filter((l) => l.role === 'measured').length > 1 ? named.filter((l) => l.role === 'measured').map((l) => { const [a, b] = l.points.at(-1); return `<text class="end" x="${px(a) - 8}" y="${py(b) - 10}" text-anchor="end">${l.name}</text>`; }).join('') : '';
  const list = named.filter((l) => l.role !== 'reference' || named.length < 4).map((l) => ({ name: l.name, role: l.role, points: l.points })), xs = named.reduce((a, l) => (l.points.length > a.length ? l.points.map((p) => p[0]) : a), []);
  const pick = xs.filter((_, i) => i % Math.max(1, Math.ceil(xs.length / 12)) === 0 || i === xs.length - 1), near = (l, v) => l.points.reduce((a, p) => (Math.abs(p[0] - v) < Math.abs(a[0] - v) ? p : a));
  const cells = named.filter((l) => l.points.length > 2 || l.role !== 'reference');
  return `<figure class="chart"><div class="key">${roles.map(([name, role]) => `<span><i class="${role}"></i>${name}</span>`).join('')}<b>${unit}</b></div>
<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${label}"><g class="grid">${grid}</g><g class="plot">${drawn.map(path).join('')}${ends}</g><g class="cross"><path d="M0 ${T}V${H - B}"/></g></svg><div class="read" hidden></div>
<script type="application/json">${JSON.stringify({ x: { min: x.min, max: x.max, log: !!x.log, unit: (x.ticks.at(-1)[1].match(/ (.*)$/) || [])[1] || '' }, unit, names: x.ticks.every(([, t]) => /^[A-G]\d$/.test(t)), box: [W, L, R], lines: list }).replace(/</g, '\\u003c')}</script>
<details><summary>Show the numbers</summary><div class="wide"><table><thead><tr><th>${x.ticks.at(-1)[1].match(/ (.*)$/)?.[1] || 'Note'}</th>${cells.map((l) => `<th>${l.name}</th>`).join('')}</tr></thead><tbody>${pick.map((v) => `<tr><td>${v}</td>${cells.map((l) => `<td>${near(l, v)[1]}</td>`).join('')}</tr>`).join('')}</tbody></table></div></details></figure>`;
}
export const ink = INK;
