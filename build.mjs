// Builds the static site into dist/. No dependencies: node build.mjs
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { chart } from './chart.mjs';
import site from './site.config.mjs';
import plugins from './plugins.mjs';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const repo = (id) => `${site.github}/${id}`;
// A wave that starts round and ends square.
const mark = '<svg viewBox="0 0 56 32" width="44" height="25" aria-hidden="true"><path d="M3 16C6 2 14 2 17 16s11 14 14 0V5h11v22h11V16" fill="none" stroke="currentColor" stroke-width="4.5" stroke-linejoin="round" stroke-linecap="round"/></svg>';

const media = (m, eager) => m.v
  ? `<div class="clip"><video src="media/${m.v}.mp4" poster="media/${m.v}.jpg" width="${m.w}" height="${m.h}" muted loop playsinline preload="none" aria-label="${esc(m.alt)}"></video><button type="button">Play</button></div>`
  : `<img src="media/${m.i}" width="${m.w}" height="${m.h}" alt="${esc(m.alt)}"${eager ? '' : ' loading="lazy"'}>`;

// The player in the menu bar: src/player.js.
const player = !site.demoSound ? '' : `<div class="browse"><button type="button" class="open" aria-expanded="false" aria-controls="tracks" aria-label="Music"><canvas width="180" height="102"></canvas><svg viewBox="0 0 12 8" width="12" height="8" aria-hidden="true"><path d="M1.5 1.5L6 6l4.5-4.5" fill="none" stroke="currentColor" stroke-width="2"/></svg></button>
<div class="tracks" id="tracks" hidden><p class="status" role="status"></p><div class="songs"></div><button type="button" class="stop">Play</button></div></div>`;

function page({ file, title, description, search, image, accent, body }) {
  const live = body.includes('data-windows');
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
<meta name="theme-color" content="#101112">
<link rel="icon" href="icon.svg" type="image/svg+xml">
<link rel="preload" href="fonts/barlow-400.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="style.css">
<link rel="stylesheet" href="look.css">
${body.includes('class="browse"') ? '<link rel="stylesheet" href="browse.css">\n<link rel="stylesheet" href="proof.css">\n' : ''}</head>
<body class="${live ? 'live' : ''}"${accent ? ` style="--accent:${accent}"` : ''}>
<a class="skip" href="#main">Skip to content</a>
<header class="top">
<div class="rail"><a class="word" href="index.html">${mark}<span>${esc(site.shortName)}</span></a>
${player}</div>
<nav aria-label="Main"><a href="index.html#plugins">Plugins</a><a href="get.html"${here('get.html')}>Get them</a><a href="${site.github}">GitHub</a></nav>
</header>
<main id="main">
${body}
</main>
<footer class="band">
<div><a class="word" href="index.html">${mark}<span>${esc(site.name)}</span></a>
<p>Open source audio plugins, licensed under the GPL, version 3.</p></div>
<ul class="twin" style="--rows:${Math.ceil(plugins.length / 2)}">${plugins.map((p) => `<li><a href="${p.id}.html"${here(`${p.id}.html`)}>${p.name}</a></li>`).join('')}</ul>
<ul><li><a href="get.html">Get the plugins</a></li><li><a href="${site.github}">Source on GitHub</a></li><li><a href="${repo('pfs-site')}">Source of this site</a></li></ul>
</footer>
${[...(live || body.includes('class="pin') ? ['sound', 'engine'] : []), ...(site.demoSound ? ['player'] : []), ...(live ? ['windows', 'windows2', 'hero'] : []), ...(body.includes('class="pin') ? ['scenes'] : []), ...(body.includes('class="band ab"') ? ['ab'] : []), ...(body.includes('class="chart"') ? ['proof'] : []), 'site'].map((f) => `<script src="${f}.js"></script>`).join('\n')}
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
const eq = plugins[0];

// The stage with the playable windows: src/hero.js. All of them on the home page, one on a plugin's own page.
const playable = plugins.filter((p) => p.window);
// Under the carousel: browse the plugins like the presets of a synth, on a rack panel from edge to edge (src/browse.css).
const arrow = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
const deck = (list) => `<div class="browse">
<div class="screen"><div class="load"><span class="num" aria-hidden="true"></span><h2></h2><p class="hint"></p></div></div>
<div class="moves"><button type="button" class="cap prev" aria-label="Previous plugin">${arrow('M16 5v14L6 12z')}</button><button type="button" class="cap next" aria-label="Next plugin">${arrow('M8 5v14l10-7z')}</button><a class="cap more" href="#plugins"></a></div>
<div class="tabs"></div>
<button type="button" class="cap reset" aria-label="Reset: put all controls back" title="Put all controls back">Init</button>
</div>`;
const hero = (list, title) => {
  const many = list.length > 1;
  const info = Object.fromEntries(list.map((p) => [p.window, { name: p.name, hint: p.hint, page: `${p.id}.html` }]));
  return `<section class="hero${many ? '' : ' single'}"${many ? ' id="plugins"' : ''} data-windows="${list.map((p) => p.window).join(' ')}">
<script type="application/json">${JSON.stringify(info).replace(/</g, '\\u003c')}</script>
<div class="bar">${title}</div>
<div class="stage"></div>
${many ? '' : '<div class="now"><p></p><a href="#get">Get it</a><button type="button" class="small reset">Reset</button></div>'}
<div class="panel"></div>
${many ? deck(list) : ''}
</section>`;
};
const demoNote = !site.demoSound ? 'The windows you can move on this site are the plugins\' real interfaces, with the main controls working. They are silent. The graphs and meters react to a made-up song in a simplified way, so they show how a plugin works, not measured results.' : 'The windows you can play with on this site are the plugins\' real interfaces, with the main controls working. The songs are made by code and the sound is a simplified version for the browser, not the plugins\' exact sound.';

// A headline on the home page with its small tag: src/proof.css.
const hd = (tag, h) => `<div class="hd"><span class="snipe">${tag}</span><h2><span>${h}</span></h2></div>`;

// Before/after clips from the real plugins: made by tools/clips, played by src/ab.js.
const clips = existsSync('clips.json') ? JSON.parse(readFileSync('clips.json', 'utf8')) : {};
const heard = (list, title, intro, tag) => {
  const some = list.filter((p) => clips[p.id]); if (!some.length) return '';
  const data = Object.fromEntries(some.map((p) => [p.id, { ...clips[p.id], name: p.name, accent: some.length > 1 ? p.accent : undefined }]));
  return `<section class="band ab" aria-label="${esc(title)}">${json(data)}
<div class="abhead">${tag ? hd(tag, esc(title)) : `<h2>${esc(title)}</h2>`}<p>${esc(intro)}</p></div>
${some.length > 1 ? `<div class="abtabs">${some.map((p) => `<button type="button" data-id="${p.id}">${p.name.replace('Advanced ', '')}</button>`).join('')}</div>` : ''}
<div class="abbox"><div class="abtop"><button type="button" class="btn go"><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path class="tri" d="M6 4l14 8-14 8z"/><path class="sq" d="M5 5h14v14H5z"/></svg><span>Play</span></button><div class="switch" role="group" aria-label="What you hear"></div>${some.length > 1 ? '<a class="more" href="#plugins"></a>' : ''}</div>
<canvas aria-hidden="true"></canvas>
<div class="abinfo"><div><p class="listen"></p><p class="dim">Source: <span class="from"></span>.</p></div><dl class="set"></dl></div></div>
<p class="dim">Rendered with the plugin's own code, not a browser imitation. All takes are matched to the same loudness, so louder does not win. 48 kHz, 16-bit, lossless. <a href="${repo('pfs-site')}/tree/main/tools">Render it yourself</a>.</p>
</section>`;
};

// Measurements of the real plugins: made by tools/measure, drawn by chart.mjs.
const proof = existsSync('proof.json') ? JSON.parse(readFileSync('proof.json', 'utf8')) : {};
const measured = (list) => { const some = list.filter((p) => proof[p.id]); return !some.length ? '' : `<section class="pin proof" style="--n:${some.length}" id="measured"><div class="held">
${some.map((p) => { const m = proof[p.id]; return `<div class="case"><div class="words"><h2>${esc(m.h)}</h2><p>${esc(m.p)}</p><dl>${m.numbers.map(([v, t]) => `<div><dt>${esc(t)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>${some.length > 1 ? `<p>Measured on <a href="${p.id}.html#measured">${p.name}</a></p>` : `<p class="dim">Measured at 48 kHz on the plugin's own code. <a href="${repo('pfs-site')}/tree/main/tools/measure">See how, and repeat it</a>.</p>`}</div>${chart(m.chart, esc(`${p.name}: ${m.h}`))}</div>`; }).join('\n')}
</div></section>`; };

// Pinned scenes: src/scenes.js. In a ride the scroll turns the knobs of the real windows; in a tour it moves a camera over a picture.
const json = (v) => `<script type="application/json">${JSON.stringify(v).replace(/</g, '\\u003c')}</script>`;
const say = (s, i, more = '') => `<div class="say${i ? '' : ' on'}"><h2>${esc(s.h)}</h2><p>${esc(s.p)}</p>${more}</div>`;
const ride = (steps) => `<section class="pin ride" style="--n:${steps.length}"><div class="held">
<div class="says">${steps.map((s, i) => say(s, i, '<output></output>')).join('\n')}${site.demoSound ? '\n<button type="button" class="btn hear">Hear it</button>' : ''}</div>
<div class="deckwin" aria-hidden="true"></div>
</div>${json(steps.map(({ w, turn }) => ({ w, turn })))}</section>`;
const tour = (p) => `<section class="pin tour" style="--n:${p.tour.length}"><div class="held">
<div class="says">${p.tour.map((s, i) => say(s, i)).join('\n')}</div>
<div class="view"><div class="frame">${media(p.hero, true)}</div></div>
</div>${json(p.tour.map((s) => s.at))}</section>`;

// Lines from the source of Advanced MB, the plugin that comes apart; they fly behind it.
const flying = JSON.parse(readFileSync('code.json', 'utf8')).map(([, l]) => l);

// Where the plugins stand and where they are going, told in three ways until one is picked (site.story; src/proof.css, src/scenes.js).
// Set `done` only for what has really happened: the first step is what proof.json holds, the others start empty.
const measuredOnes = plugins.filter((p) => proof[p.id]), count = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'], few = (n) => count[n] || n;
const STEPS = [
  { h: 'Measured', short: 'Measured', p: `${few(measuredOnes.length)[0].toUpperCase()}${few(measuredOnes.length).slice(1)} of ${few(plugins.length)} are measured so far, and the results are on their pages.`, state: 'Done', done: measuredOnes.map((p) => p.id) },
  { h: 'Real songs', short: 'Real songs', p: 'Used on full mixes, by people who mix, to find what the lab does not show.', state: 'Next', done: [] },
  { h: 'Side by side', short: 'Side by side', p: 'Blind, at the same loudness, against the plugins people already use.', state: 'Planned', done: [] },
  { h: 'Better', short: 'Better', p: 'What loses gets retuned. Then it goes back into real songs.', state: 'Repeat', done: [] },
];
const tests = `<a href="${repo('pfs-site')}/tree/main/tools/measure">Run the tests yourself</a>`;
const told = (tag, h, p, more) => `<div class="lead2">${hd(tag, h)}<p>${p} <span class="more">${more}</span></p></div>`;
const ang = (db) => -48 + 96 * (10 ** (db / 20) - 0.1) / (10 ** (3 / 20) - 0.1), arc = (db, r) => { const a = ang(db) * Math.PI / 180; return `${(200 + Math.sin(a) * r).toFixed(1)} ${(226 - Math.cos(a) * r).toFixed(1)}`; };
const dial = `<svg class="vu" viewBox="0 0 400 236" role="img" aria-label="A level meter that settles on zero"><defs><clipPath id="glass"><rect width="400" height="236" rx="5"/></clipPath></defs><g clip-path="url(#glass)"><rect class="card0" width="400" height="236"/><path class="curve" d="M${arc(-20, 160)}A160 160 0 0 1 ${arc(0, 160)}"/><path class="curve hot" d="M${arc(0, 160)}A160 160 0 0 1 ${arc(3, 160)}"/>${[-20, -10, -7, -5, -3, -2, -1, 0, 1, 2, 3].map((v) => `<path class="tick${v > 0 ? ' hot' : ''}" d="M${arc(v, 160)}L${arc(v, v ? 172 : 178)}"/>${[-1, 1, 2, -2].includes(v) ? '' : `<text class="${v > 0 ? 'hot' : ''}" x="${arc(v, 188).split(' ')[0]}" y="${+arc(v, 188).split(' ')[1] + 4}">${Math.abs(v)}</text>`}`).join('')}<text class="unit" x="200" y="140">PLUGIN SYNTHESIS</text><g class="needle" data-zero="${ang(0).toFixed(2)}"><path d="M200 226V50"/></g><circle class="hub" cx="200" cy="236" r="26"/></g></svg>`;
const stepList = (cls) => `<ol class="${cls}">${STEPS.map((s, i) => `<li data-state="${s.state.toLowerCase()}"><i aria-hidden="true"></i><h3>${s.h}</h3><b>${s.state}</b><p>${s.p}</p></li>`).join('')}</ol>`;
const stories = {
  zero: `<section class="pin zero" data-story="zero"><div class="held">${told('The baseline', 'Calibrated first. Tuned by ear next.', 'Before a session, you line your gear up to zero. We did the same with our plugins.', `They start from a point anyone can check, and from here they are tuned on real music. ${tests}.`)}
<div class="calib"><div class="vubox">${dial}</div>${stepList('stages')}</div></div></section>`,
  chain: `<section class="pin goround" data-story="chain"><div class="held">${told('The process', 'Measured today. Better every round.', 'Today you get a starting point that anyone can check.', `From here every plugin goes around this loop, and because the code is public, you can follow every change. ${tests}.`)}
<div class="patch">${stepList('units')}<svg class="back" viewBox="0 0 1000 90" preserveAspectRatio="none" aria-hidden="true"><path d="M875 0V44Q875 70 849 70H401Q375 70 375 44V0"/></svg><p class="again">and around again</p></div></div></section>`,
  board: `<section class="lights" data-story="board">${told('The scoreboard', 'Watch the lights come on', 'Every plugin starts from a measured baseline. Then it has to earn the other three lights.', `Those are real songs, a blind comparison with plugins people already use, and a retune by ear. ${tests}.`)}
<p class="tally"><b>${STEPS.reduce((n, s) => n + s.done.length, 0)}</b> of ${plugins.length * STEPS.length} lights are on</p>
<div class="wide"><table><thead><tr><th scope="col">Plugin</th>${STEPS.map((s) => `<th scope="col">${s.short}</th>`).join('')}</tr></thead><tbody>${plugins.map((p) => `<tr style="--c:${p.accent}"><th scope="row"><a href="${p.id}.html">${p.name.replace('Advanced ', '<span class="pre">Advanced </span>')}</a></th>${STEPS.map((s) => `<td><i class="${s.done.includes(p.id) ? 'lit' : ''}"></i><span class="sr">${s.done.includes(p.id) ? 'Yes' : 'Not yet'}</span></td>`).join('')}</tr>`).join('')}</tbody></table></div></section>`,
};
const proofs = process.env.PREVIEW ? Object.values(stories).join('\n') : stories[site.story] || '';

const home = `${hero(playable, `<h1>${site.demoSound ? 'Open source plugins you can play right here' : 'Open source plugins. <span>Every knob, every line of code.</span>'}</h1>`)}

${heard(plugins, 'Now hear them for real', 'The windows up there are silent on purpose. These clips went through the actual plugins. Pick one and flip the switch while it plays.', 'Real audio')}

${proofs}

<section class="pin count"><div class="held field"><div class="pair even">
<div><div class="bigdial" aria-hidden="true"><i></i></div>${hd('Included', `<b>${total}</b> presets to start from`)}
<p>The mixing plugins sort theirs by what is on the track: vocals, talk and comedy, drums, guitars, bass, synths, jams, buses and mastering. Save your own next to them, and drag a file onto a plugin to import more.</p></div>
<ul class="bars">${[...plugins].sort((a, b) => b.presets - a.presets).map((p) => `<li><span>${p.name}</span><b>${p.presets}</b><i style="width:${(p.presets / most * 100).toFixed(1)}%;--accent:${p.accent}"></i></li>`).join('')}</ul>
</div></div></section>

<section class="pin apart"><div class="held"><canvas class="fly" aria-hidden="true"></canvas>
<div class="says">${hd('GPL-3.0', 'Open source, so look inside')}
<p>Every plugin is under the GPL, version 3. The code, the tests and the build scripts are all public. If you pass on a changed version, you share its source too.</p>
<ol class="parts"><li>The panel</li><li>The grid</li><li>The spectrum</li><li>The bands you drag</li><li>The knobs and buttons</li></ol>
<p><a class="btn" href="${site.github}">See the code</a></p></div>
<div class="rig" aria-hidden="true"></div>
</div>${json(flying)}</section>

<section class="band field take">
${hd('In progress', 'What to expect today')}
<div class="pair even">
<div><p>${status}</p><p><a class="btn" href="get.html">Formats, build steps and tests</a></p></div>
<div><p>${demoNote}</p></div>
</div>
</section>`;

const pluginBody = (p) => `${p.window
  ? hero([p], `<div><h1>${p.name}</h1><p>${esc(p.line)}</p></div>`)
  : `<section class="band plain"><h1>${p.name}</h1><p class="lead">${esc(p.line)}</p></section>`}
<section class="band"><div class="under"><p class="lead">${esc(p.intro)}</p><p><a class="btn" href="${repo(p.id)}">Source code</a></p></div></section>
${p.ride ? ride(p.ride.map((s) => ({ ...s, w: p.window }))) : ''}${p.tour ? tour(p) : ''}
${heard([p], clips[p.id]?.settings.length ? 'Before and after' : 'Hear it', clips[p.id]?.settings.length ? 'Flip the switch while it plays.' : 'Three of its sounds, straight from the plugin.')}
${p.sections.length ? `<section class="pin feats"><div class="held">${p.sections.map((s) => `<div class="pair feature"><div><h2>${esc(s.h)}</h2><p>${esc(s.p)}</p></div>${media(s.m)}</div>`).join('\n')}</div></section>` : ''}
${measured([p])}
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
${p.note ? `<p class="dim">${esc(p.note)}</p>` : ''}${p.window ? `<p class="dim">${demoNote}</p>` : ''}</section>`;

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
if (process.env.PREVIEW) { // the private preview is on a host that does not serve FLAC, so it gets the same sound as WAV (needs ffmpeg)
  for (const f of readdirSync('dist/media/ab').filter((name) => name.endsWith('.flac'))) { execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', `dist/media/ab/${f}`, `dist/media/ab/${f.replace('.flac', '.wav')}`]); rmSync(`dist/media/ab/${f}`); }
  writeFileSync('dist/ab.js', readFileSync('dist/ab.js', 'utf8').replace('.flac`', '.wav`'));
}
// Only in the preview: compare the three ways to tell the story.
const compare = process.env.PREVIEW ? `<div class="compare"><style>.compare{position:fixed;left:50%;bottom:12px;transform:translateX(-50%);z-index:900;display:flex;flex-wrap:wrap;justify-content:center;gap:4px 18px;width:max-content;max-width:calc(100vw - 16px);padding:6px 10px;border:1px solid #46494d;border-radius:6px;background:#000;box-shadow:0 8px 30px #000;font:500 13px Barlow,sans-serif;color:#a9adb1}.compare div{display:flex;align-items:center;gap:4px}.compare button{min-height:36px;padding:0 10px;border:0;border-radius:4px;background:#1d1f21;color:#fff;font:inherit;cursor:pointer}.compare button[aria-pressed=true]{background:#fff;color:#000}[data-story]:not(.shown){display:none!important}</style><div role="group" aria-label="Baseline">Baseline ${[['zero', 'Zero point'], ['chain', 'The loop'], ['board', 'Scoreboard']].map(([k, t]) => `<button type="button" data-n="${k}">${t}</button>`).join('')}</div><script>addEventListener('DOMContentLoaded',()=>{const all=(q)=>[...document.querySelectorAll(q)],b=all('[data-n]'),s=all('[data-story]'),go=(k,j)=>{for(const x of b)x.setAttribute('aria-pressed',x.dataset.n===k);for(const x of s)x.classList.toggle('shown',x.dataset.story===k);dispatchEvent(new Event('resize'));if(j)scrollTo({top:document.querySelector('.shown').getBoundingClientRect().top+scrollY-70,behavior:'instant'})};for(const x of b)x.onclick=()=>go(x.dataset.n,true);go('${site.story}')})</script></div>` : '';
page({ file: 'index.html', title: site.name, image: 'eq-clashes.png',
  description: 'Open source audio plugins for mixing, tuning and playing: EQ, dynamics, reverb, delay, saturation, a synth and a vocal pitch editor. GPL licensed.', body: home + compare });
for (const p of plugins) {
  page({ file: `${p.id}.html`, title: p.name, description: p.line, image: p.hero.i, accent: p.accent, body: pluginBody(p) });
}
page({ file: 'get.html', title: 'Get the plugins', image: 'eq.png',
  description: 'How to build the plugins from source, which formats exist and what has been tested.', body: get });
console.log(`Built ${plugins.length + 2} pages into dist/`);
