// What each before/after clip on the site is: the source, the settings, and what to listen for.
// `source` is a mix of the parts in parts.mjs, with their levels in dB.
const dyn = { Threshold: ' dB', Range: ' dB', Knee: ' dB', Ratio: ':1', Attack: ' ms', Hold: ' ms', Release: ' ms' };
const mix = { drums: 0, bass: -1, keys: -6, guitar: -5, lead: -7 };

// AnalogSynth's factory presets, as Source/FactoryPresets.cpp sets them
const level = (db) => ({ global_masterVol: Math.min(6, db), ...(db > 6 ? { comp_enabled: 1, comp_ratio: 1, comp_makeup: db - 6 } : {}) });
const env = (name, attack, decay, sustain, release, velocity = 0.5) => ({ [`${name}_attack`]: attack, [`${name}_decay`]: decay, [`${name}_sustain`]: sustain, [`${name}_release`]: release, [`${name}_velocity`]: velocity });
// the amplifier works in dB, see Sound::ampEnv there
const amp = (a, d, s, r, velocity) => env('ampEnv', Math.max(0.001, 0.7 * a), Math.min(10, d * (s < 0.1 ? 4.2 : 2)), s > 0.001 ? 1 + Math.log10(s) / 3 : 0, Math.min(10, 8.4 * r), velocity);

export const clips = {
  'advanced-eq': {
    source: mix, from: 'Drums, bass, electric piano and guitar, with a blanket over them',
    dull: true, units: { Gain: ' dB' }, listen: 'The low mids clear up and the cymbals come back.',
    settings: {
      band_00_active: 1, band_00_type: 3, band_00_freq: 32, band_00_slope_db: 12,
      band_01_active: 1, band_01_type: 0, band_01_freq: 290, band_01_gain: -5.5, band_01_q: 0.9,
      band_02_active: 1, band_02_type: 0, band_02_freq: 2600, band_02_gain: 2.5, band_02_q: 0.8,
      band_03_active: 1, band_03_type: 2, band_03_freq: 5200, band_03_gain: 7, band_03_q: 0.71,
    },
  },
  'advanced-compressor': {
    source: { drums: 0 }, from: 'A drum kit',
    listen: 'Each hit snaps a little harder, and the room between them comes up.',
    units: dyn, settings: { threshold: -34, ratio: 6, attack: 12, release: 90, knee: 6 },
  },
  'advanced-mb': {
    source: { ...mix, drums: -2, bass: 2 }, from: 'Drums, bass, electric piano, guitar and lead, with too much bass',
    listen: 'The low end stops jumping, and nothing else is touched.',
    units: { ...dyn, 'High Edge': ' Hz' }, settings: { band0_used: 1, band0_lo_freq: 20, band0_hi_freq: 140, band0_threshold: -38, band0_ratio: 5, band0_range: -9, band0_attack: 12, band0_release: 120 },
  },
  'advanced-limiter': {
    source: mix, from: 'Drums, bass, electric piano, guitar and lead',
    listen: 'Turned up a lot, then matched to the original. What is left to hear is what the loudness costs.',
    units: { 'Input Gain': ' dB', 'Output Level': ' dB' }, settings: { input_gain: 11, output_level: -1, limiter_style: 4 },
  },
  'advanced-saturator': {
    source: { bass: 0 }, from: 'A picked electric bass',
    listen: 'The bass gets teeth, so it can still be heard on small speakers.',
    settings: { b1_style: 7, b1_drive: 58, b1_tone: 15 },
  },
  'advanced-reverb': {
    source: { guitar: 0 }, from: 'An acoustic guitar, dry',
    listen: 'The guitar moves into a hall, and the tail stays out of the way of the notes.',
    settings: { mode: 2, decay: 3.2, mix: 38, pre_delay: 25, low_decay: 0.8 },
  },
  'advanced-delay': {
    source: { lead: 0 }, from: 'A clean electric guitar, dry',
    listen: 'Six short phrases, and the echoes answer from left and right.',
    settings: { routing: 1, feedback: 48, mix: 38, high_cut: 5000 },
  },
  'advanced-gate': {
    source: { snare: 0, drums: -13 }, hiss: -64, from: 'A snare microphone that also hears the rest of the kit',
    listen: 'The kick, the hats and the hiss go away between the hits. The snare stays.',
    units: dyn, settings: { threshold: -13, ratio: 20, range: 48, attack: 0.5, hold: 60, release: 140 },
  },
  'analog-synth': {
    from: 'AnalogSynth alone, played from MIDI', listen: 'Three of its factory presets on the same four bars.',
    patches: [
      { key: 'bass', label: 'Finger Bass', part: 'bass', velocity: 0.8, settings: { ...level(12.6), osc1_waveform: 2, osc1_level: 0.9, osc1_octave: -1, osc2_waveform: 0, osc2_level: 0.25, osc2_octave: -1, sub_level: 0.3, sub_waveform: 0, lpf_cutoff: 450, lpf_resonance: 0.1, lpf_envAmount: 0.45, lpf_drive: 1.4, lpf_keyFollow: 0.4, ...env('filterEnv', 0.001, 0.22, 0.1, 0.12, 0.8), ...amp(0.002, 0.9, 0.35, 0.12, 0.6), global_monoMode: 1 } },
      { key: 'pad', label: 'Classic Saw Pad', part: 'keys', velocity: 0.8, settings: { ...level(5), osc1_level: 0.55, osc1_fine: -5, osc2_level: 0.5, osc2_fine: 6, lpf_cutoff: 1100, lpf_resonance: 0.15, lpf_envAmount: 0.3, global_slop: 0.3, ...env('filterEnv', 0.6, 1, 0.5, 1.2), ...amp(0.35, 0.5, 0.85, 1.3), chorus_enabled: 1, chorus_rate: 0.4, chorus_depth: 0.5, chorus_mix: 0.3, reverb_enabled: 1, reverb_type: 1, reverb_size: 0.6, reverb_mix: 0.25 } },
      { key: 'lead', label: 'Pulse Lead', part: 'lead', velocity: 0.8, settings: { ...level(5.6), osc1_waveform: 1, osc1_level: 0.8, osc1_pulseWidth: 0.35, lpf_cutoff: 2500, lpf_resonance: 0.15, lpf_envAmount: 0.3, lpf_drive: 1.2, lpf_keyFollow: 0.3, lfo_shape: 4, lfo_rate: 5.2, lfo_toOscFreq: 0.08, ...env('filterEnv', 0.001, 0.25, 0.5, 0.3), ...amp(0.003, 0.3, 0.8, 0.2), global_monoMode: 1, global_glide: 1, global_glideTime: 0.04, delay_enabled: 1, delay_sync: 1, delay_syncDiv: 4, delay_feedback: 0.35, delay_mix: 0.2 } },
    ],
  },
};
