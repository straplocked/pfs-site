// Builds the static site into dist/. No dependencies: node build.mjs
import { cpSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import site from './site.config.mjs';
import plugins, { comingSoon } from './plugins.mjs';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const repo = (id) => `${site.github}/${id}`;
const mark = '<svg viewBox="0 0 48 48" width="26" height="26" aria-hidden="true"><circle cx="24" cy="24" r="21" fill="none" stroke="currentColor" stroke-width="4"/><path d="M24 7v17" stroke="currentColor" stroke-width="4" stroke-linecap="round"/><circle cx="24" cy="24" r="4" fill="currentColor"/></svg>';

const media = (m, eager) => m.v
  ? `<div class="clip"><video src="media/${m.v}.mp4" poster="media/${m.v}.jpg" width="${m.w}" height="${m.h}" muted loop playsinline preload="none" aria-label="${esc(m.alt)}"></video><button type="button">Play</button></div>`
  : `<img src="media/${m.i}" width="${m.w}" height="${m.h}" alt="${esc(m.alt)}"${eager ? '' : ' loading="lazy"'}>`;

function page({ file, title, description, search, image, accent, body }) {
  const live = body.includes('data-scene');
  const full = title === site.name ? title : `${title} | ${site.name}`;
  const here = (f) => (f === file ? ' aria-current="page"' : '');
  const og = site.url ? `<meta property="og:url" content="${site.url}/${file === 'index.html' ? '' : file}">
<meta property="og:image" content="${site.url}/media/${image}">
<meta name="twitter:card" content="summary_large_image">` : '';
  writeFileSync(`dist/${file}`, `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>${esc(full)}</title>
${process.env.PREVIEW ? `<meta name="claude:search" content="${esc(search || description)}">` : ""}
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="description" content="${esc(description)}">
<meta property="og:title" content="${esc(full)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:type" content="website">
${og}
<meta name="theme-color" content="#020205">
<link rel="icon" href="icon.svg" type="image/svg+xml">
<link rel="preload" href="fonts/space-grotesk.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="style.css">
</head>
<body class="${live ? 'live' : ''}"${accent ? ` style="--accent:${accent}"` : ''}>
<a class="skip" href="#main">Skip to content</a>
<header class="top">
<a class="word" href="index.html">${mark}<span>${esc(site.shortName)}</span></a>
<nav aria-label="Main"><a href="index.html#plugins">Plugins</a><a href="get.html"${here('get.html')}>Get them</a><a href="${site.github}">GitHub</a></nav>
</header>
<main id="main">
${body}
</main>
<footer class="band">
<div><a class="word" href="index.html">${mark}<span>${esc(site.name)}</span></a>
<p>Open source audio plugins, licensed under the GPL, version 3.</p></div>
<ul>${plugins.map((p) => `<li><a href="${p.id}.html"${here(`${p.id}.html`)}>${p.name}</a></li>`).join('')}</ul>
<ul><li><a href="get.html">Get the plugins</a></li><li><a href="${site.github}">Source on GitHub</a></li><li><a href="${repo('pfs-site')}">Source of this site</a></li></ul>
</footer>
${live ? `${player}\n<script src="dsp.js"></script>\n<script src="stage.js"></script>\n<script src="scenes.js"></script>\n` : ""}<script src="site.js"></script>
</body>
</html>
`);
}

const status = 'Still in development. Signed installers are not ready yet, so for now you build the plugins from source.';

const card = (p) => `<article class="unit" style="--accent:${p.accent}">
<a class="shot" href="${p.id}.html" tabindex="-1" aria-hidden="true">${media({ ...p.card, i: p.card.i || `${p.card.v}.jpg`, v: null, alt: '' })}</a>
<div class="face"><h3><a href="${p.id}.html">${p.name}</a></h3><p>${esc(p.line)}</p></div>
</article>`;

const total = plugins.reduce((n, p) => n + p.presets, 0);
const most = Math.max(...plugins.map((p) => p.presets));
const [eq, ...others] = plugins;

// The hands-on demos. `page` is the plugin each one belongs to; the drawing and sound are in src/scenes.js.
const by = Object.fromEntries(plugins.map((p) => [p.id, p]));
const SCENES = {
  eq: { page: 'advanced-eq', h: 'Put your hands on the sound', p: 'Grab a light. Drag it up to boost, down to cut, sideways to move it.', layers: '<canvas></canvas>' },
  comp: { page: 'advanced-compressor', h: 'Squeeze it', p: 'Every spike is a hit in the song. Pull the ring in and the loud ones stop at the edge.' },
  limit: { page: 'advanced-limiter', h: 'Slam it', p: 'Push the drive until the peaks smash into the ceiling. The song gets louder. The ceiling never moves.' },
  mb: { page: 'advanced-mb', h: 'Split it', p: 'Four slices of the same song. Pull a lid down to hold one back, or solo it to hear it alone.', extra: `<div class="solos">${['Low', 'Low mid', 'High mid', 'High'].map((n) => `<button type="button" data-solo aria-pressed="false" aria-label="Solo ${n}">Solo<span> ${n.toLowerCase()}</span></button>`).join('')}</div>` },
  clash: { page: 'advanced-eq', h: 'Untangle it', p: 'Guitar from above, keys from below. Where they burn red, they hide each other. Advanced EQ and Advanced MB find these spots across your tracks.', act: '<p class="acts"><button type="button" class="btn on" data-fix aria-pressed="false">Fix the clash</button><span class="overlap"><b data-overlap>0%</b> overlap</span></p>' },
  synth: { page: 'analog-synth', h: 'Play it', p: 'Click the keys or use the letters on your keyboard. Drag the green light to open the filter.', extra: '<div class="keys" role="group" aria-label="Piano keys"></div>' },
  tune: { page: 'in-key', h: 'Tune it', p: 'Somebody sang this badly. Drag each note onto its line, or snap them all.', act: '<p class="acts"><button type="button" class="btn on" data-snap>Snap them all</button></p>' },
};
const scene = (id, { level = 2, product = false } = {}) => {
  const s = SCENES[id], p = by[s.page], H = `h${level}`;
  return `<section class="scene s-${id}${product ? ' product' : ''}" data-scene="${id}"${product ? '' : ` id="${id}"`}>
<canvas></canvas>${s.layers || ''}
<div class="say">
${product ? `<p class="kind">${p.kind}</p><${H} class="name">${p.name}</${H}><p class="lead">${esc(p.line)}</p>` : `${level === 1 ? '<p class="kind">Open source plugins for mixing, playing and tuning</p>' : ''}<${H}>${s.h}</${H}>`}
<p class="how">${esc(s.p)}</p>
${s.act || ''}
${level === 1 ? `<p class="acts start"><button type="button" class="btn on" data-play="Turn the sound on" aria-pressed="false"><span>Turn the sound on</span></button><a class="btn" href="${product ? '#get' : '#plugins'}">${product ? `Get ${p.name}` : 'See the plugins'}</a></p>` : ''}
</div>
${product || level === 1 || id === 'clash' ? '' : `<a class="real" href="${p.id}.html"><img src="media/${p.hero.i}" width="${p.hero.w}" height="${p.hero.h}" alt="" loading="lazy"><span><b>${p.name}</b>${esc(p.line)}</span></a>`}
${s.extra || ''}
</section>`;
};
const player = `<div class="player" role="group" aria-label="Demo sound"><button type="button" data-play="Play the sound" aria-pressed="false"><i id="meter"></i><span>Play the sound</span></button><button type="button" id="bypass" aria-pressed="false">Bypass</button></div>`;
const demoNote = 'The demos on this site run in your browser and play a jam made from scratch by code. They show the idea behind each plugin, not its exact sound.';

const home = `${scene('eq', { level: 1 })}
${scene('comp')}
${scene('limit')}
${scene('mb')}
${scene('clash')}
${scene('synth')}
${scene('tune')}

<section class="band" id="plugins">
<h2>Now the real ones</h2>
<p class="lead">Six plugins you can build today, and two on the bench. ${demoNote}</p>
<article class="lead-unit" style="--accent:${eq.accent}">
${media(eq.card)}
<div><h3><a href="${eq.id}.html">${eq.name}</a></h3><p>${esc(eq.line)}</p><p>${esc(eq.intro)}</p><a class="btn" href="${eq.id}.html">More about the EQ</a></div>
</article>
<div class="rack">
${others.map(card).join('\n')}
<div class="blanks">
${comingSoon.map((c) => `<div class="blank"><h3>${c.name}</h3><p>${esc(c.line)}</p><p class="led"><i></i>Being built now</p></div>`).join('\n')}
</div>
</div>
</section>

<section class="band field">
<div class="pair even">
<div><h2>${total} presets to start from</h2>
<p>The mixing plugins sort theirs by what is on the track: vocals, talk and comedy, drums, guitars, bass, synths, jams, buses and mastering.</p>
<p>Save your own next to them, export one or all to a single file, and import by dragging the file onto the plugin.</p></div>
<ul class="bars">${[...plugins].sort((a, b) => b.presets - a.presets).map((p) => `<li><span>${p.name}</span><b>${p.presets}</b><i style="width:${(p.presets / most * 100).toFixed(1)}%;--accent:${p.accent}"></i></li>`).join('')}</ul>
</div>
</section>

<section class="band field">
<div class="pair even">
<div><h2>What open source means here</h2>
<p>Every plugin is under the GPL, version 3. The code, the tests and the build scripts are all public. If you pass on a changed version, you share its source too.</p></div>
<div><h2>What to expect today</h2>
<p>${status}</p>
<p><a href="get.html">Formats, build steps and what has been tested</a></p></div>
</div>
</section>`;

const DEMO = { 'advanced-eq': 'eq', 'advanced-compressor': 'comp', 'advanced-limiter': 'limit', 'advanced-mb': 'mb', 'analog-synth': 'synth', 'in-key': 'tune' };
const pluginBody = (p) => `${scene(DEMO[p.id], { level: 1, product: true })}
<section class="band"><div class="window">${media(p.hero)}</div>
<div class="under"><p class="lead">${esc(p.intro)}</p><p><a class="btn" href="${repo(p.id)}">Source code</a></p></div></section>
${p.sections.length ? `<section class="band">${p.sections.map((s) => `<div class="pair feature"><div><h2>${esc(s.h)}</h2><p>${esc(s.p)}</p></div>${media(s.m)}</div>`).join('\n')}</section>` : ''}
${p.id === 'advanced-eq' ? scene('clash') : ''}
${p.groups ? `<section class="band"><div class="quad">${p.groups.map((g) => `<div><h2>${esc(g.h)}</h2><p>${esc(g.p)}</p></div>`).join('')}</div></section>` : ''}
<section class="band field"><div class="pair even">
<div><h2>Also in there</h2><ul class="ticks">${p.list.map((l) => `<li>${esc(l)}</li>`).join('')}</ul>${p.guide ? `<p><a href="${p.guide}">Read the user guide</a></p>` : ''}</div>
<div class="lcd"><b>${p.presets}</b><span>factory presets, plus your own</span>
<b>${Object.keys(p.formats).filter((f) => p.formats[f]).join(' ')}</b><span>plugin formats; AU is for macOS</span>
<b>GPL-3.0</b><span>open source license</span></div>
</div></section>
<section class="band" id="get"><h2>Get ${p.name}</h2>
<p>${status} You need CMake, Git and a C++ compiler; <a href="get.html">the full steps are here</a>.</p>
${code(p.build)}
${p.note ? `<p class="dim">${esc(p.note)}</p>` : ''}<p class="dim">${demoNote}</p></section>`;

function code(text) { return `<div class="code"><button type="button" class="btn copy">Copy</button><pre><code>${esc(text)}</code></pre></div>`; }

const cell = (on) => (on ? '<td class="yes">Yes</td>' : '<td class="no">Not yet</td>');
const get = `<section class="band">
<h1>Get the plugins</h1>
<p class="lead">There are no signed installers yet. Until there are, you can build any of the plugins yourself in a few commands.</p>
</section>
<section class="band field"><div class="pair even">
<div><h2>What you need</h2><ul class="ticks">
<li>Git, and CMake 3.25 or newer</li>
<li>On a Mac: Xcode or its command line tools</li>
<li>On Windows: Visual Studio 2022 with the C++ workload</li>
<li>On Linux: GCC 12 or newer, plus the audio and X11 packages listed in each repo's README</li>
</ul></div>
<div><h2>Build one</h2>
<p>This is Advanced EQ. For another plugin, change the name in the first two lines.</p>
${code(eq.build)}
<p>The build copies the finished plugin to your plugin folder. Rescan plugins in your DAW and it should appear. On Windows, run the commands in a terminal opened as administrator, because that folder is protected.</p></div>
</div></section>
<section class="band"><h2>Formats</h2>
<div class="scroll"><table>
<thead><tr><th>Plugin</th><th>VST3</th><th>AU (macOS)</th><th>CLAP</th><th>AAX (Pro Tools)</th><th>Source</th></tr></thead>
<tbody>${plugins.map((p) => `<tr><th scope="row"><a href="${p.id}.html">${p.name}</a></th>${cell(p.formats.VST3)}${cell(p.formats.AU)}${cell(p.formats.CLAP)}${cell(0)}<td><a href="${repo(p.id)}">GitHub</a></td></tr>`).join('')}</tbody>
</table></div></section>
<section class="band field"><div class="pair even">
<div><h2>What has been tested</h2>
<p>Each plugin has its own automated tests. On macOS, the VST3 and AU versions also pass Apple's auval check and pluginval at its strictest level.</p>
<p>Testing by hand inside DAWs is still going on, so keep a copy of any project you care about.</p></div>
<div><h2>Found a problem?</h2>
<p>Open an issue in the repo of the plugin. Say which DAW, which system and what you did just before.</p>
<ul class="links">${plugins.map((p) => `<li><a href="${repo(p.id)}/issues">${p.name}</a></li>`).join('')}</ul></div>
</div></section>`;

rmSync('dist', { recursive: true, force: true });
mkdirSync('dist');
cpSync('src', 'dist', { recursive: true });
page({ file: 'index.html', title: site.name, image: 'eq-clashes.png',
  description: 'Open source audio plugins: an EQ, a compressor, a limiter, a multiband, a synth and a vocal pitch editor. GPL licensed.', body: home });
for (const p of plugins) {
  page({ file: `${p.id}.html`, title: p.name, description: p.line, image: p.hero.i, accent: p.accent, body: pluginBody(p) });
}
page({ file: 'get.html', title: 'Get the plugins', image: 'eq.png',
  description: 'How to build the plugins from source, which formats exist and what has been tested.', body: get });
console.log(`Built ${plugins.length + 2} pages into dist/`);
