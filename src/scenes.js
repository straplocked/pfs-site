// The demos. Each scene says what the sound should do (params) and draws what it does (draw).
{
const E = globalThis.STAGE, { D, N, xf, fx, still } = E, { clamp, db } = D;
const narrow = (w) => w < 860, TAU = Math.PI * 2;
const BANDS = ['#ff5555', '#ffb52e', '#7aff3a', '#44ccff'];
const signed = (v, d = 1) => `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v).toFixed(d)}`;
const hzText = (f) => (f < 1000 ? `${Math.round(f)} Hz` : `${(f / 1000).toFixed(f < 10000 ? 1 : 0)} kHz`);
const sparks = () => { const a = []; return {
  add(x, y, n, hue, push = 1) { if (still) return; for (let i = 0; i < n && a.length < 260; i++) { const t = Math.random() * TAU, v = (60 + Math.random() * 340) * push; a.push({ x, y, vx: Math.cos(t) * v, vy: Math.sin(t) * v, l: 1, c: hue }); } },
  draw(c, dt, g = 500) { for (let i = a.length - 1; i >= 0; i--) { const p = a[i]; p.l -= dt * 1.7; if (p.l <= 0) { a.splice(i, 1); continue; } p.vy += g * dt; const x = p.x, y = p.y; p.x += p.vx * dt; p.y += p.vy * dt; c.globalAlpha = p.l; c.strokeStyle = p.c; c.lineWidth = 1 + p.l * 2; c.beginPath(); c.moveTo(x, y); c.lineTo(p.x + p.vx * 0.02, p.y + p.vy * 0.02); c.stroke(); } c.globalAlpha = 1; } }; };

// ---------------- EQ: a landscape of sound, and four lights that bend it ----------------
E.scene('eq', (sc) => {
  const [glc, cv] = sc.el.querySelectorAll('canvas'), O = E.canvas(cv), ROWS = 150, b = { f: [70, 330, 1900, 8200], g: [3, -4, 5, 4] };
  const gl = glc.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance' });
  let prog, loc, count, head = 0, rows = 0, acc = 0; const row = new Uint8Array(N);
  if (gl) {
    const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, `#version 300 es\nprecision highp float;${s}`); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(x)); gl.attachShader(prog, x); };
    prog = gl.createProgram();
    sh(gl.VERTEX_SHADER, `
layout(location=0) in vec2 g; uniform sampler2D hist; uniform float head,rows,hor,front,amp,rmod; out float su,vh,vz,vr;
void main(){ float U=g.x*2.2-.6; su=U<0.?-U:U>1.?2.-U:U; float r=floor(g.y*(rows-1.)+.5);
 vh=texture(hist,vec2(su,fract((head-r+.5)/rows))).r; vz=g.y; vr=rmod-r; float p=1./(1.+g.y*5.5); float h=pow(vh,1.7);
 gl_Position=vec4((U*2.-1.)*mix(p,1.,.12),mix(hor,front,p)+h*amp*p,g.y*1.9-.95,1.);}`);
    sh(gl.FRAGMENT_SHADER, `
in float su,vh,vz,vr; uniform float beat; out vec4 o;
vec3 hue(float x){ vec3 a=vec3(1.,.2,.27),b=vec3(1.,.66,.13),c=vec3(.42,1.,.18),d=vec3(.1,.85,1.),e=vec3(.45,.35,1.);
 return x<.25?mix(a,b,x*4.):x<.5?mix(b,c,x*4.-1.):x<.75?mix(c,d,x*4.-2.):mix(d,e,x*4.-3.);}
void main(){ float q=vr/5.,w=max(fwidth(q),.001),d=abs(fract(q+.5)-.5); float line=1.-smoothstep(.4,1.5,(d-.03)/w); line=mix(line,.3,smoothstep(.25,.7,w));
 float glow=exp(-d*9.); vec3 c=hue(su); float e=pow(vh,1.5); float fog=exp(-vz*1.7);
 vec3 col=c*(line*(.34+1.9*e)+glow*e*.9+e*e*.55)+vec3(1.)*line*pow(vh,3.)*.9; o=vec4(col*fog*(.9+beat*.35)+vec3(.008,.008,.02),1.);}`);
    gl.linkProgram(prog); gl.useProgram(prog);
    const W = 220, v = [], ix = []; for (let j = 0; j < ROWS; j++) for (let i = 0; i <= W; i++) v.push(i / W, j / (ROWS - 1));
    for (let j = 0; j < ROWS - 1; j++) for (let i = 0; i < W; i++) { const a = j * (W + 1) + i; ix.push(a, a + 1, a + W + 1, a + 1, a + W + 2, a + W + 1); }
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(ix), gl.STATIC_DRAW); count = ix.length;
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, N, ROWS, 0, gl.RED, gl.UNSIGNED_BYTE, new Uint8Array(N * ROWS));
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
    loc = Object.fromEntries(['head', 'rows', 'hor', 'front', 'amp', 'rmod', 'beat'].map((n) => [n, gl.getUniformLocation(prog, n)])); gl.enable(gl.DEPTH_TEST);
  }
  const push = () => { for (let i = 0; i < N; i++) row[i] = E.spec[i] * 255; head = (head + 1) % ROWS; rows++; gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, head, N, 1, gl.RED, gl.UNSIGNED_BYTE, row); };
  const zero = () => O.h * (narrow(O.w) ? 0.73 : 0.62), px = () => O.h * (narrow(O.w) ? 0.0095 : 0.0145), pad = () => Math.min(40, O.w * 0.04);
  const X = (f) => pad() + xf(f) * (O.w - 2 * pad()), Y = (g) => zero() - g * px();
  b.f.forEach((_, i) => { const g = E.grip(sc, { label: `EQ band ${i + 1}`, at: () => [X(b.f[i]), Y(b.g[i])],
    move(x, y) { b.f[i] = clamp(fx((x - pad()) / (O.w - 2 * pad())), 40, 15000); b.g[i] = clamp((zero() - y) / px(), -18, 18); },
    key(dx, dy) { b.f[i] = clamp(b.f[i] * 1.06 ** dx, 40, 15000); b.g[i] = clamp(b.g[i] + dy, -18, 18); },
    text: () => `${hzText(b.f[i])}  ${signed(b.g[i])} dB` }); g.el.style.setProperty('--c', BANDS[i]); });
  return {
    params(t) {
      if (!sc.touched && !still) { b.g = [6 * Math.sin(t * 0.7), 9 * Math.sin(t * 0.53 + 2), 11 * Math.sin(t * 0.9 + 4), 7 * Math.sin(t * 0.61 + 1)]; b.f[1] = 330 * 2 ** (0.6 * Math.sin(t * 0.37)); b.f[2] = 1900 * 2 ** (0.8 * Math.sin(t * 0.29 + 1)); }
      return { eq: b.g, f: b.f };
    },
    draw(t, dt) {
      O.fit(); const c = O.c, { w, h } = O;
      if (gl) {
        const d = Math.min(devicePixelRatio || 1, 1.5), W = Math.round(w * d), H = Math.round(h * d); if (glc.width !== W || glc.height !== H) { glc.width = W; glc.height = H; } gl.viewport(0, 0, W, H);
        if (!rows) for (let i = 0; i < ROWS; i++) push(); acc += dt; while (acc > 1 / 62) { push(); acc = Math.min(acc - 1 / 60, 0.05); }
        gl.clearColor(0.008, 0.008, 0.02, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        gl.uniform1f(loc.head, head); gl.uniform1f(loc.rows, ROWS); gl.uniform1f(loc.rmod, rows % 5000 + 1000); gl.uniform1f(loc.hor, narrow(w) ? 0.12 : 0.3); gl.uniform1f(loc.front, -0.96); gl.uniform1f(loc.amp, narrow(w) ? 0.9 : 1.25); gl.uniform1f(loc.beat, E.beat);
        gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_SHORT, 0);
      }
      const q = E.chain.eq, line = new Path2D(); for (let i = 0; i <= 200; i++) { const f = fx(i / 200); let g = 0; for (const k of q) g += k.gain(f); i ? line.lineTo(X(f), Y(g)) : line.moveTo(X(f), Y(g)); }
      c.strokeStyle = 'rgba(255,255,255,.16)'; c.lineWidth = 1; c.beginPath(); c.moveTo(pad(), zero()); c.lineTo(w - pad(), zero()); c.stroke();
      c.globalCompositeOperation = 'lighter'; c.lineJoin = 'round';
      for (const [lw, a] of [[22, 0.07], [10, 0.16], [4, 0.6]]) { c.lineWidth = lw; c.strokeStyle = `rgba(122,255,58,${a})`; c.stroke(line); } c.lineWidth = 1.8; c.strokeStyle = '#fff'; c.stroke(line);
      b.f.forEach((f, i) => { const x = X(f), y = Y(b.g[i]), r = 62 + E.beat * 26, g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `${BANDS[i]}aa`); g.addColorStop(0.3, `${BANDS[i]}33`); g.addColorStop(1, `${BANDS[i]}00`); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); });
      c.globalCompositeOperation = 'source-over';
    },
  };
});

// ---------------- Compressor: a ring you tighten around the sound ----------------
E.scene('comp', (sc) => {
  const O = E.canvas(sc.el.querySelector('canvas')), S = 260, A = new Float32Array(S), B = new Float32Array(S), sp = sparks(); let thr = -14, k = 0, acc = 0, gr = 0, a = 0, bb = 0;
  const geo = () => { const n = narrow(O.w), R = n ? Math.min(O.w * 0.42, O.h * 0.24) : Math.min(O.w * 0.27, O.h * 0.4); return { x: n ? O.w / 2 : O.w * 0.68, y: n ? O.h * 0.62 : O.h * 0.48, R, r0: R * 0.36 }; };
  const rad = (d) => { const g = geo(); return g.r0 + (g.R - g.r0) * clamp((d + 42) / 42, 0, 1.12); };
  E.grip(sc, { label: 'Threshold', cls: 'dark', at: () => { const g = geo(), r = rad(thr); return [g.x + r * 0.72, g.y - r * 0.694]; },
    move(x, y) { const g = geo(); thr = clamp((Math.hypot(x - g.x, y - g.y) - g.r0) / (g.R - g.r0) * 42 - 42, -36, 0); }, key(dx, dy) { thr = clamp(thr + dx + dy, -36, 0); }, text: () => `Threshold ${signed(thr, 0)} dB` });
  return {
    params(t) { if (!sc.touched && !still) thr = -17 + 13 * Math.sin(t * 0.8); return { thr }; },
    draw(t, dt) {
      O.fit(); const c = O.c, g = geo(), ch = E.chain, lv = ch.lvl; a = Math.max(a, lv.in); bb = Math.max(bb, lv.in * D.lin(-ch.gr)); acc += dt;
      while (acc > 1 / 75) { A[k] = db(a) + 4; B[k] = db(bb) + 4; k = (k + 1) % S; a = bb = 0; a = lv.in; bb = lv.in * D.lin(-ch.gr); acc -= 1 / 75; if (acc > 0.1) acc = 0; }
      gr += (ch.gr - gr) * Math.min(1, dt * 14);
      const ring = (v) => { const p = new Path2D(); for (let i = 0; i < S; i++) { const an = i / S * TAU - Math.PI / 2, q = rad(v[i]); p.moveTo(g.x + Math.cos(an) * g.r0 * 0.92, g.y + Math.sin(an) * g.r0 * 0.92); p.lineTo(g.x + Math.cos(an) * q, g.y + Math.sin(an) * q); } return p; };
      c.lineCap = 'round'; c.lineWidth = Math.max(2, g.R * TAU / S * 0.42);
      c.strokeStyle = 'rgba(4,20,0,.24)'; c.stroke(ring(A)); c.strokeStyle = '#041000'; c.stroke(ring(B));
      const rt = rad(thr), hot = clamp(gr / 9, 0, 1);
      c.lineWidth = 5 + hot * 16; c.strokeStyle = `rgba(255,255,255,${0.25 + hot * 0.4})`; c.beginPath(); c.arc(g.x, g.y, rt, 0, TAU); c.stroke(); c.lineWidth = 4; c.strokeStyle = '#fff'; c.stroke();
      const an = k / S * TAU - Math.PI / 2; if (gr > 3 && lv.in > 0.4) sp.add(g.x + Math.cos(an) * rt, g.y + Math.sin(an) * rt, 3, '#fff', 0.8); sp.draw(c, dt, 0);
      const r = g.r0 * (0.86 - hot * 0.12); c.fillStyle = '#041000'; c.beginPath(); c.arc(g.x, g.y, r, 0, TAU); c.fill();
      c.fillStyle = '#7aff3a'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `700 ${r * 0.56}px "JetBrains Mono",monospace`; c.fillText(gr < 0.05 ? '0.0' : `−${gr.toFixed(1)}`, g.x, g.y - r * 0.06); c.font = `500 ${Math.max(11, r * 0.17)}px "Space Grotesk",sans-serif`; c.fillText('dB held back', g.x, g.y + r * 0.38);
    },
  };
});

// ---------------- Limiter: push the song into a ceiling ----------------
E.scene('limit', (sc) => {
  const O = E.canvas(sc.el.querySelector('canvas')), S = 240, A = new Float32Array(S), sp = sparks(); let drive = 6, k = 0, acc = 0, m = 0, hit = 0, loud = -20;
  const geo = () => { const n = narrow(O.w); return n ? { x: 0, y: O.h * 0.46, b: O.h - 92, r: O.w - 64 } : { x: O.w * 0.4, y: O.h * 0.2, b: O.h - 92, r: O.w - 130 }; };
  E.grip(sc, { label: 'Drive', cls: 'dark fader', at: () => { const g = geo(); return [g.r + (narrow(O.w) ? 32 : 62), g.b - 30 - (g.b - g.y - 60) * drive / 18]; }, move(_, y) { const g = geo(); drive = clamp((g.b - 30 - y) / (g.b - g.y - 60) * 18, 0, 18); }, key(dx, dy) { drive = clamp(drive + dx + dy, 0, 18); }, text: () => `Drive ${signed(drive)} dB` });
  return {
    params(t) { if (!sc.touched && !still) drive = 8 - 7 * Math.cos(t * 0.6); return { drive }; },
    draw(t, dt, n) {
      O.fit(); const c = O.c, g = geo(), lv = E.chain.lvl; m = Math.max(m, lv.over); acc += dt; while (acc > 1 / 70) { A[k] = m; k = (k + 1) % S; m = lv.over; acc -= 1 / 70; if (acc > 0.1) acc = 0; }
      let e = 0; for (let i = 0; i < 2048; i++) e += E.ring[i] ** 2; loud += (10 * Math.log10(e / 2048 + 1e-9) - loud) * Math.min(1, dt * 3);
      const H = g.b - g.y, s = (g.r - g.x) / S, over = db(lv.over / 0.89); hit = Math.max(hit * 0.86, clamp(over / 9, 0, 1));
      for (let i = 0; i < S; i++) { const v = A[(k + i) % S] / 0.89, x = g.x + i * s; if (v > 1) { c.fillStyle = 'rgba(255,255,255,.55)'; const o = Math.min((v - 1) * H * 0.3, g.y - 60); c.fillRect(x, g.y - o, s * 0.7, o); } const q = Math.min(1, v) * H; c.fillStyle = '#160300'; c.fillRect(x, g.b - q, s * 0.7, q); }
      c.fillStyle = '#160300'; c.fillRect(g.x, g.b, O.w - g.x, 2);
      const wob = hit * 5 * Math.sin(t * 90); c.fillStyle = `rgba(255,255,255,${0.25 + hit * 0.6})`; c.fillRect(g.x, g.y - 12 - hit * 14 + wob, g.r - g.x, 12 + hit * 26); c.fillStyle = '#fff'; c.fillRect(g.x, g.y - 8 + wob, g.r - g.x, 9);
      if (over > 1.5) sp.add(g.r - 4, g.y, Math.min(14, over * 1.6) | 0, over > 6 ? '#fff' : '#ffe14a'); sp.draw(c, dt);
      const fx0 = g.r + (narrow(O.w) ? 32 : 62); c.fillStyle = 'rgba(22,3,0,.35)'; c.beginPath(); c.roundRect(fx0 - 4, g.y + 20, 8, H - 40, 4); c.fill();
      const big = narrow(O.w) ? 40 : clamp(O.w * 0.07, 60, 120); c.textAlign = 'left'; c.textBaseline = 'alphabetic'; c.font = `700 ${big}px "JetBrains Mono",monospace`; c.fillStyle = '#ff6633'; const tx = g.x + 22, ty = g.b - 24; c.lineWidth = 8; c.lineJoin = 'round'; c.strokeStyle = '#160300'; const s1 = `−${Math.abs(loud).toFixed(1)}`; c.strokeText(s1, tx, ty); c.fillText(s1, tx, ty); c.font = '500 15px "Space Grotesk",sans-serif'; const wd = tx + big * 0.6 * s1.length + 10; c.lineWidth = 6; c.strokeText('dB average level', wd, ty); c.fillStyle = '#fff'; c.fillText('dB average level', wd, ty);
    },
  };
});

// ---------------- Multiband: four tanks of sound, each with its own lid ----------------
E.scene('mb', (sc) => {
  const O = E.canvas(sc.el.querySelector('canvas')), C = [['#2f6bff', '#081a52'], ['#12d67e', '#04381f'], ['#ffd21f', '#4a3a00'], ['#ff3d8b', '#4d0826']], NM = ['Low', 'Low mid', 'High mid', 'High'], th = [0, -16, 0, -22], v = [0, 0, 0, 0], u = [0, 0, 0, 0]; let solo = -1;
  const top = () => O.h * (narrow(O.w) ? 0.42 : 0.41), bot = () => O.h - 84, X = (i) => O.w * i / 4, lvl = (d) => clamp((d + 44) / 44, 0, 1), y = (d) => bot() - (bot() - top()) * lvl(d);
  const btn = [...sc.el.querySelectorAll('[data-solo]')]; btn.forEach((b, i) => b.addEventListener('click', () => { sc.touch(); solo = solo === i ? -1 : i; btn.forEach((x, j) => x.setAttribute('aria-pressed', solo === j)); }));
  C.forEach((col, i) => E.grip(sc, { label: `${NM[i]} band lid`, cls: 'lid', at: () => [X(i + 0.5), y(th[i])], move(_, py) { th[i] = clamp((bot() - py) / (bot() - top()) * 44 - 44, -40, 0); }, key(dx, dy) { th[i] = clamp(th[i] + dx + dy, -40, 0); }, text: () => (th[i] > -0.4 ? 'Open' : `${signed(th[i], 0)} dB`) }));
  return {
    params(t) { if (!sc.touched && !still) for (let i = 0; i < 4; i++) th[i] = Math.min(0, -11 + 17 * Math.sin(t * 0.7 + i * 1.7)); return { mb: th, solo }; },
    draw(t, dt) {
      O.fit(); const c = O.c, lv = E.chain.lvl;
      for (let i = 0; i < 4; i++) {
        const boost = [3, 8, 10, 14][i], a = lvl(db(lv.bandOut[i]) + boost), b = lvl(db(lv.band[i]) + boost), x = X(i), w = O.w / 4, H = bot() - top(), dim = solo >= 0 && solo !== i;
        v[i] += (a - v[i]) * (a > v[i] ? 0.5 : 0.09); u[i] += (b - u[i]) * (b > u[i] ? 0.5 : 0.09); c.fillStyle = C[i][1]; c.fillRect(x, top(), w + 1, O.h - top());
        const wave = (l, ph, al) => { c.globalAlpha = al; c.beginPath(); c.moveTo(x, O.h); for (let k = 0; k <= 24; k++) c.lineTo(x + w * k / 24, bot() - l * H + Math.sin(k * 0.55 + t * 5 + ph) * (3 + l * 9) + Math.sin(k * 0.23 - t * 3.3 + ph) * l * 7); c.lineTo(x + w, O.h); c.fill(); c.globalAlpha = 1; };
        c.fillStyle = C[i][0]; c.save(); c.beginPath(); c.rect(x, top() - 30, w + 1, O.h); c.clip(); if (!dim) wave(u[i], 2, 0.35); wave(v[i], 0, dim ? 0.25 : 1); c.restore();
        const ly = y(th[i]), gr = E.chain.mgr[i], push = Math.min(10, gr); c.fillStyle = 'rgba(2,2,5,.45)'; c.fillRect(x, top(), w, ly - top()); c.fillStyle = '#fff'; c.fillRect(x + 4, ly - 4 - push * 0.6 * Math.random(), w - 8, 7);
        if (gr > 0.6) { c.font = `700 ${narrow(O.w) ? 17 : 30}px "JetBrains Mono",monospace`; c.textAlign = 'center'; c.fillStyle = '#020205'; c.fillText(`−${gr.toFixed(1)}`, x + w / 2, ly + (narrow(O.w) ? 44 : 58)); }
      }
    },
  };
});

// ---------------- Clash: two tracks fighting for the same space ----------------
E.scene('clash', (sc) => {
  const O = E.canvas(sc.el.querySelector('canvas')), G0 = new Float32Array(N), K0 = new Float32Array(N), G = new Float32Array(N), K = new Float32Array(N), sg = new Float32Array(N), sk = new Float32Array(N), sp = sparks(), btn = sc.el.querySelector('[data-fix]'), num = sc.el.querySelector('[data-overlap]'); let fix = false, amt = 0, ov = 40, shown = 0;
  btn.addEventListener('click', () => { sc.touch(); fix = !fix; btn.setAttribute('aria-pressed', fix); btn.textContent = fix ? 'Put the clash back' : 'Fix the clash'; });
  return {
    G, K,     ownSpec: true, noBypass: true,
    params(t) { if (!sc.touched && !still) fix = t % 9 > 5; return { clash: fix ? 1 : 0, mix: [0.5, 0.6, 1.1, 1.1] }; },
    draw(t, dt) {
      O.fit(); const c = O.c, { w, h } = O, ch = E.chain; amt = ch.s.clash;
      for (let i = 0; i < N; i += 1) { const f = fx(i / (N - 1)); sk[i] = 34; sg[i] = 48; for (const q of ch.keyCut) sk[i] += q.gain(f); for (const q of ch.gtrCut) sg[i] += q.gain(f); }
      const read = (st) => (i) => { const p = (ch.pos - 4096 + i + D.LEN) % D.LEN; return (st[0][p] + st[1][p]) * 0.6; };
      E.spectrum(read(E.jam[3]), G0, 0.95, sg); E.spectrum(read(E.jam[2]), K0, 0.95, sk);
      for (let i = 0; i < N; i++) { let a = 0, b = 0, q = 0; for (let j = -7; j <= 7; j++) { const k = clamp(i + j, 0, N - 1), e = Math.exp(-j * j / 14); a += G0[k] * e; b += K0[k] * e; q += e; } G[i] = Math.min(1, a / q * 1.12); K[i] = Math.min(1, b / q * 1.12); }
      const n = narrow(w), top = n ? h * 0.4 : 0, H = h - top, lo = 0.2, span = 0.62, X = (i) => (i / (N - 1) - lo) / span * w, cap = 0.86, yg = (i) => top + G[i] ** 1.1 * H * cap, yk = (i) => h - K[i] ** 1.1 * H * cap;
      const area = (y, base) => { const p = new Path2D(); p.moveTo(-5, base); for (let i = 0; i < N; i++) p.lineTo(X(i), y(i)); p.lineTo(w + 5, base); p.closePath(); return p; }, pg = area(yg, top), pk = area(yk, h);
      let g = c.createLinearGradient(0, top, 0, h); g.addColorStop(0, '#ff2e92'); g.addColorStop(1, '#ff8a3d'); c.fillStyle = g; c.fill(pg); g = c.createLinearGradient(0, h, 0, top); g.addColorStop(0, '#1b5cff'); g.addColorStop(1, '#3df0ff'); c.fillStyle = g; c.fill(pk);
      c.save(); c.clip(pg); c.fillStyle = `rgba(255,${40 + 60 * Math.sin(t * 20) ** 2},30,1)`; c.fill(pk); c.lineWidth = 5; c.strokeStyle = '#fff'; c.stroke(pk); c.restore(); c.save(); c.clip(pk); c.strokeStyle = '#fff'; c.lineWidth = 5; c.stroke(pg); c.restore();
      let o = 0, tot = 0; for (let i = 0; i < N; i++) { const x = X(i); if (x < 0 || x > w) continue; const d = yg(i) - yk(i); tot += Math.min(yg(i) - top, h - yk(i)); if (d > 0) { o += d; if (d > 60 && Math.random() < 0.02) sp.add(x, (yg(i) + yk(i)) / 2, 5, '#fff'); } } sp.draw(c, dt);
      ov += (100 * o / Math.max(tot, 1) - ov) * Math.min(1, dt * 1.5); if (t - shown > 0.2 || shown > t) { shown = t; num.textContent = `${Math.round(ov)}%`; }
    },
  };
});

// ---------------- Synth: play it ----------------
E.scene('synth', (sc) => {
  const O = E.canvas(sc.el.querySelector('canvas')), box = sc.el.querySelector('.keys'), held = new Map(), pat = [40, 52, 59, 64, 67, 71, 74, 71, 67, 64, 59, 52]; let cut = 1100, res = 0.45, auto = [], hue = 0; const lines = [];
  const lo = 48, hi = 76, white = [0, 2, 4, 5, 7, 9, 11], W = []; for (let m = lo; m <= hi; m++) if (white.includes(m % 12)) W.push(m);
  const names = ['C', 'C sharp', 'D', 'D sharp', 'E', 'F', 'F sharp', 'G', 'G sharp', 'A', 'A sharp', 'B'], els = {};
  for (let m = lo; m <= hi; m++) { const b = document.createElement('button'), wh = white.includes(m % 12), i = W.filter((x) => x < m).length; b.type = 'button'; b.dataset.m = m; b.className = wh ? 'w' : 'b'; b.setAttribute('aria-label', `${names[m % 12]} ${Math.floor(m / 12) - 1}`); b.style.left = `${(wh ? i : i - 0.31) / W.length * 100}%`; b.style.width = `${(wh ? 1 : 0.62) / W.length * 100}%`; els[m] = b; box.append(b); }
  const on = (id, m) => { if (held.get(id) === m) return; sc.touch(); m ? held.set(id, m) : held.delete(id); E.poke(); };
  const under = (e) => +document.elementFromPoint(e.clientX, e.clientY)?.dataset?.m || 0;
  box.addEventListener('pointerdown', (e) => { e.target.releasePointerCapture?.(e.pointerId); on(e.pointerId, under(e)); }); box.addEventListener('pointermove', (e) => { if (held.has(e.pointerId)) { const m = under(e); if (m) on(e.pointerId, m); } });
  for (const t of ['pointerup', 'pointercancel']) addEventListener(t, (e) => { if (held.has(e.pointerId)) on(e.pointerId, 0); });
  box.addEventListener('keydown', (e) => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) on('focus', +e.target.dataset.m); }); box.addEventListener('keyup', () => on('focus', 0)); box.addEventListener('focusout', () => { if (held.has('focus')) on('focus', 0); });
  const pc = 'awsedftgyhujkolp'; addEventListener('keydown', (e) => { const i = pc.indexOf(e.key.toLowerCase()); if (E.active === sc && i >= 0 && !e.repeat && !e.metaKey && !e.ctrlKey && !e.altKey) on(e.key.toLowerCase(), 60 + i); }); addEventListener('keyup', (e) => on(e.key.toLowerCase(), 0)); addEventListener('blur', () => { if (held.size) { held.clear(); E.poke(); } });
  const geo = () => (narrow(O.w) ? { x: O.w * 0.08, y: O.h * 0.43, w: O.w * 0.84, h: O.h * 0.24 } : { x: O.w * 0.44, y: O.h * 0.14, w: O.w * 0.5, h: O.h * 0.44 }), FL = 180, FH = 9000;
  const g = E.grip(sc, { label: 'Filter cutoff and resonance', at: () => { const g = geo(); return [g.x + g.w * Math.log(cut / FL) / Math.log(FH / FL), g.y + g.h * (1 - res)]; }, move(x, y) { const g = geo(); cut = FL * (FH / FL) ** clamp((x - g.x) / g.w, 0, 1); res = clamp(1 - (y - g.y) / g.h, 0, 0.97); }, key(dx, dy) { cut = clamp(cut * 1.08 ** dx, FL, FH); res = clamp(res + dy * 0.05, 0, 0.97); }, text: () => `Filter ${hzText(cut)}` }); g.el.style.setProperty('--c', '#00ff88');
  return {
    live: true, noBypass: true, leave() { held.clear(); },
    params(t) {
      const st = Math.floor(E.chain.pos / D.STEP), a4 = Math.floor(st / 32) % 2;
      if (!sc.touched) { auto = [pat[st % 12] + (a4 && pat[st % 12] % 12 === 2 ? -1 : 0)]; if (st % 16 < 8) auto.push(a4 ? 45 : 40); if (!still) { cut = 1100 * 2 ** (2 * Math.sin(t * 0.5)); res = 0.55 + 0.3 * Math.sin(t * 0.31); } } else auto = [];
      return { synth: 1, cut, res, keys: [...new Set([...auto, ...held.values()])], mix: [0.6, sc.touched ? 0.5 : 0, 0, 0] };
    },
    draw(t, dt) {
      O.fit(); const c = O.c, { w, h } = O, now = new Set([...auto, ...held.values()]); for (const m in els) els[m].classList.toggle('lit', now.has(+m)); hue += (now.size ? 1 : 0.2) * dt;
      const cy = narrow(w) ? h * 0.55 : h * 0.36, amp = h * (narrow(w) ? 0.13 : 0.24), p = new Path2D(), M = 1400; let s = E.rp; for (let i = 0, q = 0; i < 1500; i++) { const a = E.ring[(E.rp - 3000 + i + 4096 * 2) % 4096], b = E.ring[(E.rp - 2999 + i + 4096 * 2) % 4096]; if (a <= 0 && b > 0) { s = E.rp - 3000 + i; break; } }
      const pts = []; for (let i = 0; i <= M; i += 4) pts.push([i / M * w, cy - E.ring[(s + i + 8192) % 4096] * amp * (narrow(w) ? 2 : 1.7 * clamp((i / M - 0.3) * 6, 0.04, 1)) * Math.sin(Math.PI * i / M) ** 0.5]); pts.forEach(([x, y], i) => (i ? p.lineTo(x, y) : p.moveTo(x, y)));
      lines.unshift(p); if (lines.length > 9) lines.pop();
      c.globalCompositeOperation = 'lighter'; lines.forEach((q, i) => { if (!i) return; c.save(); c.translate(0, i * 9); c.strokeStyle = `rgba(0,255,136,${0.34 / i})`; c.lineWidth = 2 + i * 1.6; c.stroke(q); c.restore(); });
      for (const [lw, a] of [[26, 0.06], [12, 0.14], [5, 0.7]]) { c.lineWidth = lw; c.strokeStyle = `rgba(0,255,136,${a})`; c.stroke(p); } c.lineWidth = 2; c.strokeStyle = '#eafff4'; c.stroke(p);
      if (!narrow(w)) { const m = c.createLinearGradient(w * 0.34, 0, w * 0.46, 0); m.addColorStop(0, '#000'); m.addColorStop(1, 'transparent'); c.globalCompositeOperation = 'destination-out'; c.fillStyle = m; c.fillRect(0, 0, w * 0.46, h); } // keep the text clear
      c.globalCompositeOperation = 'source-over';
      const g = geo(); c.strokeStyle = 'rgba(0,255,136,.28)'; c.lineWidth = 1; c.strokeRect(g.x, g.y, g.w, g.h); const X = g.x + g.w * Math.log(cut / FL) / Math.log(FH / FL), Y = g.y + g.h * (1 - res); c.beginPath(); c.moveTo(X, g.y); c.lineTo(X, g.y + g.h); c.moveTo(g.x, Y); c.lineTo(g.x + g.w, Y); c.stroke();
      c.fillStyle = 'rgba(160,255,210,.8)'; c.font = '500 13px "Space Grotesk",sans-serif'; c.textAlign = 'right'; c.fillText('brighter', g.x + g.w - 8, g.y + g.h - 10); c.textAlign = 'left'; c.fillText('sharper', g.x + 8, g.y + 20);
    },
  };
});

// ---------------- InKey: pull the notes into tune ----------------
E.scene('tune', (sc) => {
  const O = E.canvas(sc.el.querySelector('canvas')), sp = sparks(), btn = sc.el.querySelector('[data-snap]'), start = [-78, 64, -52, 88, -90, 58, 72, -66];
  const notes = [[0, 5, 64], [6, 5, 67], [12, 8, 71], [22, 8, 69], [32, 5, 73], [38, 5, 76], [44, 8, 74], [54, 9, 71]].map(([s, l, m], i) => ({ s, l, m, off: start[i], was: false, y: start[i] })), nm = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];
  const good = (n) => Math.abs(n.off) < 9; let snap = false, flash = 0;
  const geo = () => (narrow(O.w) ? { x: 0, y: O.h * 0.42, w: O.w, h: O.h * 0.42 } : { x: O.w * 0.36, y: O.h * 0.08, w: O.w * 0.64, h: O.h * 0.76 }), row = () => geo().h / 15, X = (s) => geo().x + 14 + s / 64 * (geo().w - 28), Y = (m) => geo().y + geo().h - (m - 62.5) * row();
  notes.forEach((n, i) => { n.grip = E.grip(sc, { label: `Note ${i + 1}, ${nm[n.m % 12]}`, cls: 'note', at: () => [X(n.s + n.l / 2), Y(n.m + n.off / 100)], move(_, y) { let o = (geo().h + geo().y - y) / row() * 100 + 6250 - n.m * 100; n.off = Math.abs(o) < 14 ? 0 : clamp(o, -160, 160); }, key(dx, dy) { n.off = clamp(n.off + (dx + dy) * 10, -160, 160); if (Math.abs(n.off) < 6) n.off = 0; }, text: () => (good(n) ? 'In tune' : `${signed(n.off, 0)} cents`) }); });
  btn.addEventListener('click', () => { sc.touch(); snap = !notes.every(good); notes.forEach((n, i) => { n.goal = snap ? 0 : start[i]; }); });
  return {
    live: true, off: {},
    params(t, dt) {
      if (!sc.touched && !still) { const p = t % 12 > 6; notes.forEach((n, i) => { n.goal = p ? 0 : start[i]; }); }
      for (const n of notes) if (n.goal !== undefined) { n.off += (n.goal - n.off) * Math.min(1, dt * 7); if (Math.abs(n.goal - n.off) < 0.6) { n.off = n.goal; delete n.goal; } }
      const all = notes.every(good); btn.textContent = all ? 'Detune them again' : 'Snap them all';
      return { vox: 0.95, mix: [0.42, 0.55, 0.4, 0], notes: notes.map(({ s, l, m, off }, i) => ({ s, l, m, off: E.bypass ? start[i] : off })) };
    },
    draw(t, dt) {
      O.fit(); const c = O.c, g = geo(), r = row(), st = E.chain.pos / D.STEP;
      for (let m = 63; m < 78; m++) { const blk = [1, 3, 6, 8, 10].includes(m % 12); c.fillStyle = blk ? 'rgba(0,0,0,.28)' : 'rgba(255,255,255,.045)'; c.fillRect(g.x, Y(m + 0.5), g.w, r - 1); } for (let s = 0; s <= 64; s += 4) { c.fillStyle = `rgba(255,255,255,${s % 16 ? 0.05 : 0.16})`; c.fillRect(X(s), g.y, 1, g.h); }
      for (const n of notes) {
        const ok = good(n), act = st >= n.s && st < n.s + n.l, x = X(n.s), w = X(n.s + n.l) - x, y = Y(n.m + n.off / 100), k = ok ? '#7aff3a' : '#ff4466';
        if (ok && !n.was) { sp.add(x + w / 2, y, 34, '#c9ffb0', 1.1); flash = 1; } n.was = ok; n.grip.el.style.setProperty('--c', k); n.grip.el.style.setProperty('--w', `${w}px`); n.grip.el.style.setProperty('--h', `${Math.max(r, 34)}px`);
        if (!ok) { c.setLineDash([6, 6]); c.strokeStyle = 'rgba(255,255,255,.5)'; c.lineWidth = 1.5; c.beginPath(); c.roundRect(x, Y(n.m) - r / 2, w, r, r / 2); c.stroke(); c.setLineDash([]); }
        const p = new Path2D(), q = new Path2D(); for (let i = 0; i <= 40; i++) { const u = i / 40, e = Math.sin(Math.PI * Math.min(1, Math.max(0.02, u))) ** 0.45, v = Math.sin(u * n.l * 2.6 + (act ? t * 14 : 0)) * r * 0.13 * clamp(u * 3 - 0.6, 0, 1), a = r * 0.5 * e * (act ? 1.15 + E.beat * 0.2 : 1); q[i ? 'lineTo' : 'moveTo'](x + u * w, y + v); p[i ? 'lineTo' : 'moveTo'](x + u * w, y + v - a); n['y' + i] = y + v + a; } for (let i = 40; i >= 0; i--) p.lineTo(x + i / 40 * w, n['y' + i]); p.closePath();
        if (act) { c.globalCompositeOperation = 'lighter'; c.strokeStyle = `${k}44`; c.lineWidth = 22; c.stroke(p); c.globalCompositeOperation = 'source-over'; } c.fillStyle = k; c.fill(p); c.strokeStyle = act ? '#fff' : 'rgba(255,255,255,.75)'; c.lineWidth = 2; c.stroke(q); c.fillStyle = ok ? '#0b2400' : '#fff'; c.font = '700 14px "Space Grotesk",sans-serif'; c.textAlign = 'left'; c.fillText(nm[n.m % 12], x + 10, y - r * 0.05 + 5);
      }
      const px = X(st); c.fillStyle = '#fff'; c.fillRect(px - 1, g.y, 2, g.h); const f = c.createLinearGradient(px - 90, 0, px, 0); f.addColorStop(0, 'rgba(255,255,255,0)'); f.addColorStop(1, 'rgba(255,255,255,.14)'); c.fillStyle = f; c.fillRect(px - 90, g.y, 90, g.h); sp.draw(c, dt, 200);
    },
  };
});

E.start();
}
