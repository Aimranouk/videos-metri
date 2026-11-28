import { Mixer, type Stereo, instrument, layer, note, voice } from '../../src';
import type { Episode } from './episode';

interface Cue { name: string; at: number; gain: number; pan: number; seed: number; data?: Record<string, unknown> }

/** Foley from cues plus a sneaky pizzicato bed that follows the episode's shape. Voices are mixed later. */
export function palomasSoundtrack(cues: readonly Cue[], length: number, sr: number, vt: (t: number) => number, ep: Episode): Stereo {
  const mix = new Mixer(length, sr)
    .bus('air', { gain: 0.45, reverb: 0.2 })
    .bus('sfx', { gain: 0.9, reverb: 0.12 })
    .bus('music', { gain: 0.6, reverb: 0.3 });

  mix.add('air', 0, voice.noise({ duration: length, seed: 1, filter: 'lowpass', freq: 320, level: 0.2 }, sr));
  mix.add('air', 0, voice.noise({ duration: length, seed: 2, filter: 'bandpass', freq: 1400, q: 0.5, level: t => 0.03 + 0.02 * Math.sin(t * 0.7) }, sr), { gain: 0.6 });

  const coo = (seed: number, p: number) => layer(sr,
    { buffer: voice.tone({ freq: t => (330 - t * 120) * p, length: 0.12, release: 0.05, wave: 'triangle', cutoff: 1100, vibrato: { rate: 9, depth: 25 }, seed }, sr), gain: 0.7 },
    { buffer: voice.tone({ freq: t => (300 - t * 90) * p, length: 0.38, release: 0.1, wave: 'triangle', cutoff: 900, vibrato: { rate: 7, depth: 30 }, seed: seed + 1 }, sr), gain: 0.8, delay: 0.17 });
  const flaps = (seed: number, n: number, gap: number) => layer(sr, ...Array.from({ length: n }, (_, i) => ({ buffer: voice.noise({ duration: 0.12, seed: seed + i, filter: 'bandpass', freq: 900 + (i % 3) * 200, q: 0.7, crackle: 0.4, attack: 0.005, decay: 0.04 }, sr), gain: 0.8 - i * 0.03, delay: i * gap })));

  const fx: Record<string, (c: Cue) => [string, Float32Array]> = {
    whoosh: c => ['sfx', voice.noise({ duration: 0.3, seed: c.seed, filter: 'bandpass', freq: t => 500 + t * 6000, q: 0.8, attack: 0.1, decay: 0.08 }, sr)],
    ping: () => ['sfx', layer(sr, { buffer: instrument.chime(note('E6'), sr, { decay: 0.25 }), gain: 0.5 }, { buffer: instrument.chime(note('B6'), sr, { decay: 0.3 }), gain: 0.4, delay: 0.08 })],
    typing: c => ['sfx', layer(sr, ...Array.from({ length: 5 }, (_, i) => ({ buffer: voice.noise({ duration: 0.03, seed: c.seed + i, filter: 'bandpass', freq: 3500, q: 2, crackle: 0.5, decay: 0.008 }, sr), gain: 0.5, delay: i * 0.09 })))],
    letter: c => ['sfx', voice.thump({ duration: 0.3, seed: c.seed, from: 240, to: 90, sweep: 0.03, decay: 0.12, click: 0.5 }, sr)],
    coo: c => ['sfx', coo(c.seed, 1)],
    hop: c => ['sfx', flaps(c.seed, 3, 0.07)],
    land: c => ['sfx', layer(sr,
      { buffer: voice.tone({ freq: t => 150 - 30 * Math.min(1, t * 4), length: 0.25, release: 0.4, wave: 'saw', cutoff: t => 1800 * Math.exp(-t * 6) + 200 }, sr), gain: 0.25 },
      { buffer: voice.thump({ duration: 0.2, seed: c.seed, from: 180, to: 70, sweep: 0.02, decay: 0.07, click: 0.3 }, sr), gain: 0.4 })],
    pop: c => ['sfx', layer(sr,
      { buffer: voice.thump({ duration: 0.15, seed: c.seed, from: 900, to: 280, sweep: 0.015, decay: 0.05, click: 1 }, sr), gain: 0.6 },
      { buffer: instrument.chime(note('E6'), sr, { decay: 0.2 }), gain: 0.25 })],
    gasp: c => { const p = Number(c.data?.pitch ?? 1); return ['sfx', layer(sr,
      { buffer: voice.noise({ duration: 0.45, seed: c.seed, filter: 'bandpass', freq: t => 900 + t * 5000, q: 1.2, attack: 0.06, decay: 0.12, hold: 0.08 }, sr), gain: 0.4 },
      { buffer: instrument.chirp(380 * p, 820 * p, 0.18, sr, { vibrato: 40 }), gain: 0.25 })]; },
    shout: c => ['sfx', layer(sr,
      { buffer: voice.thump({ duration: 0.9, seed: c.seed, from: 110, to: 45, sweep: 0.05, decay: 0.45, click: 0.6 }, sr), gain: 0.9 },
      { buffer: voice.noise({ duration: 1.4, seed: c.seed + 1, filter: 'highpass', freq: 4500, attack: 0.005, decay: 0.5 }, sr), gain: 0.3 },
      ...['D3', 'F3', 'A3', 'D4'].map(n => ({ buffer: instrument.pad(note(n), 1.2, sr, { attack: 0.02, release: 0.7, cutoff: 1800 }), gain: 0.2 })))],
  };
  for (const c of cues) {
    const r = fx[c.name]?.(c);
    if (r) mix.add(r[0], vt(c.at), r[1], { gain: c.gain, pan: c.pan });
  }

  // music: title ditty, then a tiptoe groove that drops out on shouts and the outro, then a cadence
  const beat = 60 / 116;
  const bass = ['D2', 'F2', 'A2', 'G#2', 'A2', 'F2', 'E2', 'C#2'];
  const tune = ['A4', null, 'A#4', 'A4', null, 'F4', null, 'E4', 'F4', null, 'A4', null, 'D5', 'C#5', null, null];
  const shouts = ep.lines.filter(l => l.mode === 'shout').map(l => [l.at - 0.05, l.at + l.dur + 0.4]);
  const g0 = 0.3, g1 = ep.outro.at - 0.1;
  for (let i = 0; g0 + i * beat < g1; i++) {
    const at = g0 + i * beat;
    if (shouts.some(([a, b]) => at >= a && at < b)) continue;
    mix.add('music', vt(at), instrument.bass(note(bass[i % bass.length]), sr, { decay: 0.35 }), { gain: 0.8 });
    if (i % 2 === 1) mix.add('music', vt(at), voice.noise({ duration: 0.08, seed: 900 + i, filter: 'highpass', freq: 7000, decay: 0.02 }, sr), { gain: 0.2, pan: 0.3 });
    for (const half of [0, 1]) {
      const n = tune[(i * 2 + half) % tune.length];
      if (n && i >= 4) mix.add('music', vt(at + half * beat / 2), instrument.harp(note(n), sr, { decay: 0.25, brightness: 0.6 }), { gain: 0.26, pan: -0.25 });
    }
  }
  const e = vt(ep.outro.at + 0.1);
  ['A4', 'G4', 'F4', 'E4', 'D4'].forEach((n, i) => mix.add('music', e + i * 0.36 + (i === 4 ? 0.25 : 0), instrument.musicBox(note(n), sr, { decay: i === 4 ? 1.2 : 0.5 }), { gain: 0.45 }));
  mix.add('music', e + 1.7, instrument.bass(note('D2'), sr, { decay: 1.6 }), { gain: 0.7 });
  return mix.render({ reverb: { room: 0.6, damp: 0.5, width: 1 }, master: 3, ceiling: -1, fadeIn: 0.3, fadeOut: 0.6 });
}
