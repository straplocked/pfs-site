// Everything the site says about each plugin. Checked against the plugin repos on 2026-12-27.
// Media names refer to src/media; { v } is a video (.mp4 with a .jpg poster), { i } an image.
const cmake = (repo) => `git clone --recursive https://github.com/straplocked/${repo}.git
cd ${repo}
cmake -B build -DCMAKE_BUILD_TYPE=Release
cmake --build build --config Release`;

export default [
  {
    id: 'advanced-eq', name: 'Advanced EQ', kind: 'Equalizer', accent: '#7aff3a', presets: 129,
    line: '24 bands, dynamic and spectral EQ, and the EQ of every track in one window.',
    intro: 'Click the curve to make a band and drag it where you want it. Any band can react to the music, and a spectral band turns down only the frequencies that stick out.',
    card: { v: 'eq-drag', w: 800, h: 480, alt: 'Dragging a band in Advanced EQ while the spectrum moves behind the curve' },
    hero: { i: 'eq.png', w: 1100, h: 660, alt: 'Advanced EQ with a high-pass, a bell at 2.5 kHz and a high shelf over a live spectrum' },
    sections: [
      { h: 'Every EQ in the song, side by side', p: 'All EQs shows the curve, spectrum and clashes of each track that has an Advanced EQ on it. Move, add, bypass or remove bands on any of them without opening another plugin window. The tracks need to run in the same host process.', m: { v: 'eq-all', w: 800, h: 480, alt: 'Moving a band of the vocal EQ from the window of the guitar EQ' } },
      { h: 'Turn down the whistle, keep the rest', p: 'A spectral band looks inside its own range and lowers only what pokes out. Here a tone at 880 Hz is pulled down while its neighbors stay where they were. Density and tilt are adjustable.', m: { v: 'eq-spectral', w: 800, h: 480, alt: 'A spectral band at 880 Hz lowering a single tone' } },
      { h: 'Bands that move with the music', p: 'Turn on Dyn and a band follows the level, up or down. The threshold can set itself, and the trigger can be another frequency range or the sidechain.', m: { i: 'eq-dynamic.png', w: 1100, h: 660, alt: 'A dynamic bell at 250 Hz with its range drawn below the curve' } },
      { h: 'Zoom in when it gets crowded', p: 'Drag the frequency scale to zoom. Double-click a dot to type a frequency, a gain or a note name such as A4, and press ? for every mouse and key shortcut.', m: { v: 'eq-zoom', w: 800, h: 480, alt: 'Zooming into the frequency axis by dragging the scale' } },
    ],
    list: [
      '10 filter types, from bell and shelves to tilt and all-pass',
      'Any slope from 0 to 96 dB per octave, plus brickwall cuts',
      'Zero latency, natural phase and linear phase modes',
      'Stereo, left, right, mid or side for each band',
      'Mono, stereo, 5.1, 7.1 and 7.1.4',
      'EQ Match, spectrum grab, band solo and gain scale',
      'Undo and redo, A/B comparison and MIDI learn',
    ],
    formats: { VST3: 1, AU: 1, CLAP: 1, Standalone: 1 }, build: cmake('advanced-eq'),
  },
  {
    id: 'advanced-compressor', name: 'Advanced Compressor', kind: 'Compressor', accent: '#7aff3a', presets: 76,
    line: '14 styles, a six-band sidechain EQ, and triggers from MIDI or the song tempo.',
    intro: 'Pick a style, set the threshold, and watch the curve, the spectrum and the gain reduction in one place. Hear GR lets you listen to exactly what is being compressed.',
    card: { i: 'comp.png', w: 960, h: 620, alt: 'Advanced Compressor with its curve, spectrum, gain reduction and main knobs' },
    hero: { i: 'comp.png', w: 960, h: 620, alt: 'Advanced Compressor with its curve, spectrum, gain reduction and main knobs' },
    sections: [
      { h: 'Decide what the compressor hears', p: 'The sidechain has its own six-band EQ with 11 shapes, on stereo, left, right, mid or side. It changes what sets off the compression and leaves the sound itself alone. Press Listen to check it.', m: { v: 'comp-sidechain', w: 800, h: 516, alt: 'Dragging bands in the sidechain EQ' } },
      { h: 'Pump in time with the song', p: 'Host Sync triggers the compressor from the tempo, with square, triangle, sine and sawtooth shapes and free speed and length. MIDI notes and an external sidechain work as triggers too.', m: { v: 'comp-sync', w: 800, h: 516, alt: 'Tempo-synced gain reduction in the compressor' } },
      { h: 'Small when you want it small', p: 'The Mini view keeps the controls and slim meters and drops the graphs.', m: { i: 'comp-mini.png', w: 960, h: 270, alt: 'The compressor in Mini view' } },
    ],
    list: [
      '14 styles, including Opto, Bus, Vari-Mu, Upward and TTM',
      'Tube, diode and bright saturation with up to 24 dB of drive',
      'Lookahead up to 20 ms and oversampling up to 32x',
      'Mid/side modes with an adjustable amount',
      'Dry gain, wet pan and mix up to 200 % for parallel compression',
      'Auto threshold, auto gain and range limiting',
      'Undo and redo, A/B comparison and MIDI learn',
    ],
    formats: { VST3: 1, AU: 1, CLAP: 0, Standalone: 1 }, build: cmake('advanced-compressor'),
    note: 'CLAP is supported in the code but is not part of the normal build yet.',
  },
  {
    id: 'advanced-limiter', name: 'Advanced Limiter', kind: 'Limiter', accent: '#ff6633', presets: 45,
    line: 'True peak limiting with loudness targets, from mono up to 9.1.6.',
    intro: 'Eight limiter styles, a scrolling display of what was caught, and loudness meters that tell you how far you are from the target.',
    card: { i: 'limiter.png', w: 1056, h: 726, alt: 'Advanced Limiter with scrolling waveform, gain reduction and loudness meter' },
    hero: { i: 'limiter.png', w: 1056, h: 726, alt: 'Advanced Limiter with scrolling waveform, gain reduction and loudness meter' },
    sections: [
      { h: 'Hit a loudness target', p: 'Choose -23, -24, -16, -14 or -9 LUFS, or type your own. The limiter measures the song and shows the gain change that gets you there.', m: { v: 'limiter-target', w: 800, h: 550, alt: 'Choosing a loudness target in the limiter' } },
      { h: 'See every peak it catches', p: 'Input, output and gain reduction scroll past together, with the deepest dips labeled. The Infinite mode keeps the whole pass on screen.', m: { v: 'limiter-scroll', w: 800, h: 550, alt: 'The scrolling limiter display with labeled gain reduction' } },
      { h: 'Made for surround as well', p: 'Link the front, side and height pairs as much or as little as you like, with separate switches for the center and the LFE.', m: { i: 'limiter-surround.png', w: 1056, h: 726, alt: 'Surround linking controls in the limiter' } },
    ],
    list: [
      '8 styles: Transparent, Punchy, Dynamic, Allround, Modern, Aggressive, Bus and Safe',
      'Momentary, short-term and integrated LUFS with loudness range (EBU R128)',
      'Dithering from 16 to 24 bit with four noise shaping settings',
      'Oversampling up to 32x and lookahead up to 5 ms',
      'Delta, Audition and Unity Gain for honest comparison',
      'Peak and RMS meters for every channel, with K-system scales',
      'Undo and redo, A/B comparison, MIDI learn and a mini view',
    ],
    formats: { VST3: 1, AU: 1, CLAP: 1, Standalone: 1 }, build: cmake('advanced-limiter'),
  },
  {
    id: 'advanced-mb', name: 'Advanced MB', kind: 'Multiband dynamics', accent: '#7aff3a', presets: 58,
    line: 'Up to six bands that compress or expand, placed anywhere on the spectrum.',
    intro: 'Put a band only where you need one and leave the rest of the sound alone. The graph shows how far each band may go, what it is doing now, and the sum of them all.',
    card: { i: 'mb.png', w: 1100, h: 660, alt: 'Advanced MB with three bands, their gain curves and the band panel' },
    hero: { i: 'mb.png', w: 1100, h: 660, alt: 'Advanced MB with three bands, their gain curves and the band panel' },
    sections: [
      { h: 'Click for a band, drag its edges', p: 'Bands can stand alone or share an edge with a neighbor. Everything can be typed as well, including note names.', m: { v: 'mb-add', w: 760, h: 456, alt: 'Adding a band and moving its edge' } },
      { h: 'Split them, or pull them apart', p: 'The buttons on a shared edge put a new band there, separate the two bands, or change the slope of that edge from 6 to 48 dB per octave.', m: { v: 'mb-split', w: 760, h: 456, alt: 'Splitting and separating bands with the buttons on the edge' } },
      { h: 'Edit several at once', p: 'Drag across the graph or Cmd/Ctrl-click to select bands, then change them together.', m: { v: 'mb-select', w: 760, h: 456, alt: 'Selecting several bands and editing them together' } },
    ],
    list: [
      'Compress or expand, downward or upward, for each band',
      'Dynamic phase, linear phase and minimum phase modes',
      'Triggered by the band, a free frequency range or the sidechain',
      'Stereo, mid only or side only, with adjustable stereo link',
      'Adaptive attack and release that follow the music',
      'Solo, mute and presets for single bands',
      'Undo covers everything, bands included',
    ],
    formats: { VST3: 1, AU: 1, CLAP: 1, Standalone: 1 }, build: cmake('advanced-mb'),
  },
  {
    id: 'analog-synth', name: 'AnalogSynth', kind: 'Synthesizer', accent: '#00ff88', presets: 62,
    line: 'A six-voice analog-style synth with five filter models and a row of effects.',
    intro: 'Three oscillators, a sub and noise go into the filter of your choice. Each voice drifts a little, the way hardware does.',
    card: { i: 'synth.png', w: 1402, h: 799, alt: 'AnalogSynth with three oscillators, filter, mixer, scope, envelopes and keyboard' },
    hero: { i: 'synth.png', w: 1402, h: 799, alt: 'AnalogSynth with three oscillators, filter, mixer, scope, envelopes and keyboard' },
    sections: [],
    groups: [
      { h: 'Five filters', p: 'Two ladders, a state-variable filter, an acid filter and a gritty vintage model, each at 12 or 24 dB per octave with drive and key follow.' },
      { h: 'Poly, mono or unison', p: 'Six voices, one legato voice, or all six stacked with detune and stereo spread.' },
      { h: 'Effects you can reorder', p: 'Distortion, compressor, EQ, chorus and flanger, delay and reverb. Drag the modules into the order you want.' },
      { h: 'An arpeggiator in time', p: 'Five modes that follow the song tempo, with octave range, gate and latch.' },
    ],
    list: [
      'Saw, pulse, triangle and square waves with hard sync',
      'Filter and amp envelopes with velocity',
      'Poly mod from the filter envelope and the second oscillator',
      'Tempo-synced LFO',
      'Room, hall, plate and spring reverbs',
      'User guide included in the repo',
    ],
    guide: 'https://github.com/straplocked/analog-synth/blob/main/docs/USER_GUIDE.md',
    formats: { VST3: 1, AU: 1, CLAP: 0, Standalone: 1 }, build: cmake('analog-synth'),
  },
  {
    id: 'in-key', name: 'InKey', kind: 'Vocal pitch editor', accent: '#ff4466', presets: 20,
    line: 'Record a vocal, see the notes, and drag them into tune.',
    intro: 'InKey captures a take from your DAW and turns it into notes on a piano roll. Move them, stretch them, or snap them all to a scale.',
    card: { i: 'inkey.png', w: 908, h: 705, alt: 'InKey showing a sung line as colored notes on a piano roll' },
    hero: { i: 'inkey.png', w: 908, h: 705, alt: 'InKey showing a sung line as colored notes on a piano roll' },
    sections: [],
    groups: [
      { h: 'Keep the voice natural', p: 'Pitch moves separately from the formants, so a shifted note still sounds like the same singer.' },
      { h: 'Snap to a scale', p: 'Eight built-in scales or your own, with a strength setting for how strict to be.' },
      { h: 'Line up several takes', p: 'InKey compares takes and matches their timing, which helps with doubles and harmonies.' },
      { h: 'Shape each note', p: 'Change vibrato, drift, volume, fades and sibilance one note at a time.' },
    ],
    list: [
      'Drag for pitch, timing and length, or type a note name',
      'Split and merge notes, with undo for every edit',
      'Snap timing to the beat',
      'Follows the DAW transport',
      'Takes and edits are saved inside your project',
      'Tuning reference from 415 to 465 Hz',
    ],
    formats: { VST3: 1, AU: 1, CLAP: 0, Standalone: 1 }, build: cmake('in-key'),
  },
];

export const comingSoon = [
  { name: 'Advanced De-Esser', line: 'Softens harsh S sounds.', repo: 'advanced-deesser' },
  { name: 'Advanced Gate', line: 'Silences the noise between notes.', repo: 'advanced-gate' },
];
