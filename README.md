# pfs-site

Website for our open source audio plugins: a home page, a page for each plugin, and a page on how to get them. Plain HTML, CSS and JavaScript, with no dependencies.

## Build

Needs Node 20 or newer.

```bash
node build.mjs                          # writes dist/
python3 -m http.server -d dist 8000     # look at it on http://localhost:8000
```

## Change something

| What | Where |
|---|---|
| The site's name, its address once there is one, and the switch for the demo sound (`demoSound`, off) | `site.config.mjs` |
| Text, presets, formats and pictures for each plugin | `plugins.mjs` |
| Home page, "Get the plugins" page, header and footer | `build.mjs` |
| The stage at the top: the wraparound carousel, or one window on a plugin's page | `src/hero.js` |
| The playable plugin windows: what is redrawn and which controls work | `src/windows.js`, `src/windows2.js` |
| The panel under the carousel | `src/browse.css` |
| Pictures of the plugin interfaces behind the live parts, at twice the size | `src/ui` |
| The four songs, and the effects and synth behind the windows | `src/sound.js` |
| Sound on and off, the clock, the big knobs on phones | `src/engine.js` |
| The player in the menu bar: speaker icon, song list, play and stop | `src/player.js` |
| The measurements, headline styles and closing section on the home page (`proof` and `head` in `site.config.mjs` pick the version) | `src/proof.css` |
| The code that flies behind the last scene, taken from Advanced MB | `code.json` |
| The pinned scenes that follow the scroll, on the home page and the plugin pages (the steps are in `plugins.mjs`: `ride`, `tour`) | `src/scenes.js` |
| Layout and lettering | `src/style.css` |
| The black rack look: colors, metal, screws | `src/look.css` |
| Before/after player | `src/ab.js`; its data is `clips.json`, its sounds are in `src/media/ab` |
| Measured charts | `chart.mjs` and `src/proof.js`; the data is `proof.json` |
| Pictures and clips | `src/media`, taken from the `docs` folders of the plugin repos |

The demo sound is switched off: there is no player, and the windows only move. With `demoSound: true` it comes back.

`src/sound.js` runs in up to three places: in a worker to make the songs, in the page to draw, and in an AudioWorklet to play. So the picture always shows what the sound does. It is written for this site and is not the plugins' own code.

The windows are pictures of the real plugin editors. `src/windows.js` redraws the graphs, knobs, values and meters on top, ported from the plugins' own drawing code. When a plugin's interface changes, take its picture again and check the positions there.

Clips are `.mp4` files with a `.jpg` of the same name as the still. To turn a GIF into one:

```bash
ffmpeg -i in.gif -movflags +faststart -pix_fmt yuv420p -crf 23 src/media/name.mp4
ffmpeg -ss 3 -i src/media/name.mp4 -frames:v 1 -q:v 3 src/media/name.jpg
```

## Before/after clips and measurements

Both come from the real plugins, not from the browser. Nothing in `clips.json`, `src/media/ab` or `proof.json` is written by hand.

1. `tools/render/render.cpp` is a small program that runs a sound file through a plugin without a window. It needs the plugin's own code: put it in the place of `tests/DocShotHost.cpp` in a copy of the plugin's repo, configure with `-DADVANCED_..._BUILD_TESTS=ON`, and build the `...DocShotHost` target. For AnalogSynth and InKey, add an executable that links the plugin target.
2. Put the programs in one folder, each named by its plugin id (`advanced-eq`, `analog-synth`, ...).
3. Make the clips and the measurements. This needs Node.js, ffmpeg, FluidSynth and the FluidR3 GM soundfont (`apt install ffmpeg fluidsynth fluid-soundfont-gm`):

```bash
PLUGINS=/path/to/programs node tools/clips/make.mjs
PLUGINS=/path/to/programs node tools/measure/measure.mjs
```

Add plugin ids to redo only those. Settings and texts of the clips are in `tools/clips/clips.mjs`, the notes in `tools/clips/parts.mjs`, the tests in `tools/measure/measure.mjs`. All takes of a clip get the same integrated loudness (ITU-R BS.1770) and stay under -1 dBTP.

The instruments are from FluidR3 GM by Frank Wen, released under the MIT license; its text is in `src/media/ab/LICENSE-FluidR3.txt`.

## Publish

Nothing is published automatically. `.github/workflows/publish.yml` puts the site on GitHub Pages when it is started by hand.

## License

GPL-3.0, like the plugins. The fonts in `src/fonts` are under the SIL Open Font License, except Permanent Marker (Apache License 2.0); their license texts are next to them.
