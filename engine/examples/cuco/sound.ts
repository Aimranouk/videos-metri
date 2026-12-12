import { Mixer, type Stereo, hz, instrument, layer, voice } from '../../src';
import type { CucoScene } from './main';
import { BURST, NOON, at, end } from './story';

/**
 * A Black Forest Ländler in 3/4 whose bar is the clock's second, so the music walks with the ticks:
 * music box and mallets over an oom-pah-pah, a tender pad for the twist, silence and one deep strike at
 * twelve, harp at the kiss, and a sly tuba waltz once the cuckoo gives herself away.
 */
export function cucoSoundtrack(s: CucoScene, sr: number): Stereo {
  const len = s.videoLength, mix = new Mixer(len, sr);
  mix.bus('music', { gain: 0.5, reverb: 0.22 }).bus('sfx', { gain: 0.9, reverb: 0.1 }).bus('tick', { gain: 0.75, reverb: 0.06 });
  const v = (t: number) => s.videoTime(t);

  // ── effects from the simulation ──
  for (const c of s.sound.named('tick')) {
    const tock = c.data.tock === 1, noon = c.data.noon === 1;
    const near = Math.max(0, 1 - Math.abs(c.at - (NOON - 2)) / 6) * 0.6 + (c.at > at(8) && c.at < NOON ? 0.5 : 0);
    const buf = layer(sr,
      { buffer: voice.noise({ duration: 0.05, seed: c.seed, filter: 'bandpass', freq: tock ? 1700 : 3300, q: 3, decay: 0.012 }, sr), gain: 1 },
      { buffer: voice.thump({ duration: 0.12, seed: c.seed, from: tock ? 260 : 520, to: tock ? 160 : 380, sweep: 0.02, decay: 0.04, click: 0.4 }, sr), gain: 0.5 },
    );
    mix.add('tick', v(c.at), buf, { gain: noon ? 1.6 : 0.35 + near * 0.5, pan: tock ? -0.15 : 0.15 });
    if (noon) {
      const strike = layer(sr,
        { buffer: voice.bell({ freq: 98, duration: 4, ratio: 1.41, index: 2.2, decay: 1.4, indexDecay: 0.4 }, sr), gain: 1 },
        { buffer: voice.bell({ freq: 196, duration: 3, ratio: 2.76, index: 1.2, decay: 0.9 }, sr), gain: 0.4 },
        { buffer: voice.thump({ duration: 0.5, seed: 7, from: 120, to: 50, sweep: 0.06, decay: 0.3, click: 0.6 }, sr), gain: 0.6 },
      );
      mix.add('sfx', v(c.at), strike, { gain: 0.8 });
    }
  }
  for (const c of s.sound.named('doorOpen')) {
    mix.add('sfx', v(c.at), voice.noise({ duration: 0.35, seed: c.seed, filter: 'bandpass', freq: t => 500 + t * 3000, q: 6, attack: 0.02, decay: 0.18, crackle: 0.7 }, sr), { gain: 0.5 * c.gain });
    mix.add('sfx', v(c.at) + 0.05, voice.thump({ duration: 0.15, seed: c.seed, from: 700, to: 300, sweep: 0.02, decay: 0.03, click: 1 }, sr), { gain: 0.35 * c.gain });
  }
  for (const c of s.sound.named('doorShut')) {
    mix.add('sfx', v(c.at), voice.thump({ duration: 0.3, seed: c.seed, from: 220, to: 70, sweep: 0.03, decay: 0.09, click: 1.2, tone: 0.4 }, sr), { gain: 0.7 * c.gain });
  }
  for (const c of s.sound.named('pop')) {
    mix.add('sfx', v(c.at), voice.tone({ freq: t => 380 + Math.min(1, t / 0.07) * 620, length: 0.07, release: 0.05, wave: 'triangle', cutoff: 3000 }, sr), { gain: 0.32, pan: 0.2 });
  }
  for (const c of s.sound.named('horns')) {
    // a rubbery "boing" and a sad trombone "wah"
    mix.add('sfx', v(c.at), voice.tone({ freq: t => 180 * (1 + 0.5 * Math.sin(32 * t) * Math.exp(-t / 0.3)), length: 0.45, release: 0.15, wave: 'sine' }, sr), { gain: 0.6 });
    mix.add('sfx', v(c.at) + 0.18, voice.tone({ freq: t => 233 - t * 70, length: 0.7, release: 0.2, wave: 'saw', voices: 2, detune: 10, cutoff: t => 600 + 900 * Math.abs(Math.sin(t * 9)), vibrato: { rate: 6, depth: 25 } }, sr), { gain: 0.3 });
  }
  for (const c of s.sound.named('hornsFall')) {
    mix.add('sfx', v(c.at), voice.tone({ freq: t => 1400 * Math.exp(-t * 1.8), length: 0.85, release: 0.05, wave: 'sine' }, sr), { gain: 0.25 });
    mix.add('sfx', v(c.at) + 0.85, voice.thump({ duration: 0.2, seed: 3, from: 600, to: 250, sweep: 0.02, decay: 0.05, click: 1 }, sr), { gain: 0.4 });
  }
  for (const c of s.sound.named('spin')) {
    mix.add('sfx', v(c.at), voice.noise({ duration: 0.95, seed: c.seed, filter: 'bandpass', freq: t => 300 + 2600 * Math.sin(Math.PI * Math.min(1, t / 0.9)), q: 2, attack: 0.25, decay: 0.4 }, sr), { gain: 0.7 });
    for (let i = 0; i < 26; i++) mix.add('sfx', v(c.at) + 0.1 + i * 0.03, voice.noise({ duration: 0.02, seed: i, filter: 'bandpass', freq: 3800, q: 4, decay: 0.006 }, sr), { gain: 0.35 });
  }
  for (const c of s.sound.named('kiss')) {
    mix.add('sfx', v(c.at), voice.tone({ freq: t => 900 + t * 3000, length: 0.06, release: 0.03, wave: 'sine' }, sr), { gain: 0.45 });
    for (let i = 0; i < 9; i++) mix.add('music', v(c.at) + i * 0.045, instrument.harp(65 + [0, 4, 7, 11, 12, 16, 19, 23, 24][i], sr, { decay: 1.4 }), { gain: 0.35, pan: -0.4 + i * 0.1 });
  }
  for (const c of s.sound.named('burst')) {
    const t0 = v(c.at);
    mix.add('sfx', t0, voice.thump({ duration: 0.7, seed: c.seed, from: 170, to: 42, sweep: 0.05, decay: 0.28, click: 1.5, tone: 0.5 }, sr), { gain: 1 });
    mix.add('sfx', t0, voice.noise({ duration: 0.6, seed: c.seed + 1, filter: 'bandpass', freq: 2200, q: 0.8, decay: 0.16, crackle: 0.9 }, sr), { gain: 0.5 });
    mix.add('sfx', t0 - 0.12, voice.noise({ duration: 0.3, seed: c.seed + 2, filter: 'bandpass', freq: t => 400 + t * 8000, q: 1.5, attack: 0.15, decay: 0.08 }, sr), { gain: 0.4 });
    // the cuckoo whistle under her voice: two falling notes, twice, with a puff of the bellows
    for (let k = 0; k < 2; k++) {
      const a = t0 + 0.05 + k * 0.42;
      mix.add('sfx', a, voice.noise({ duration: 0.12, seed: 40 + k, filter: 'lowpass', freq: 500, decay: 0.05 }, sr), { gain: 0.4 });
      mix.add('sfx', a, voice.tone({ freq: hz(81), length: 0.13, release: 0.04, wave: 'triangle', cutoff: 2600, vibrato: { rate: 9, depth: 15 } }, sr), { gain: 0.32 });
      mix.add('sfx', a + 0.17, voice.tone({ freq: hz(77), length: 0.2, release: 0.08, wave: 'triangle', cutoff: 2600, vibrato: { rate: 9, depth: 15 } }, sr), { gain: 0.32 });
    }
  }

  // ── the score ──
  const bar = (b: number) => NOON + b; // bar b starts on a tick (bar 0 = twelve o'clock)
  const F = 53, notes = {
    F: [65, 69, 72], C7: [64, 67, 70], Bb: [65, 70, 74], C: [64, 67, 72],
  } as const;
  const prog: (keyof typeof notes)[] = ['F', 'F', 'C7', 'C7', 'F', 'F', 'Bb', 'C7'];
  const roots: Record<string, number> = { F, C7: 48, Bb: 46, C: 48 };
  const melody: [number, number, number][][] = [
    [[0, 69, 1], [1, 72, 1], [2, 77, 1]], [[0, 76, 2], [2, 74, 1]], [[0, 72, 1], [1, 76, 1], [2, 79, 1]], [[0, 79, 2], [2, 76, 1]],
    [[0, 77, 1], [1, 76, 1], [2, 74, 1]], [[0, 72, 1], [1, 69, 1], [2, 65, 1]], [[0, 74, 1], [1, 77, 1], [2, 74, 1]], [[0, 72, 2]],
  ];
  const beat = 1 / 3;
  const waltz = (from: number, to: number, o: { melody: boolean; gain: number; frantic?: boolean; tuba?: boolean; tender?: boolean }) => {
    for (let b = Math.ceil(from - NOON); bar(b) < to; b++) {
      const t0 = bar(b), i = ((b % 8) + 8) % 8, ch = prog[i];
      if (t0 < from - 1e-3) continue;
      if (o.tender) {
        if (i % 2 === 0) for (const m of notes[ch]) mix.add('music', v(t0), instrument.pad(m - 12, 1.8, sr, { cutoff: 900 }), { gain: 0.11 * o.gain });
        for (const [k, m] of melody[i]) mix.add('music', v(t0 + k * beat), instrument.musicBox(m + 12, sr, { decay: 0.7 }), { gain: 0.28 * o.gain, pan: 0.2 });
        continue;
      }
      const root = roots[ch] - (o.tuba ? 12 : 0);
      mix.add('music', v(t0), instrument.bass(root, sr, { decay: 0.6 }), { gain: 0.55 * o.gain });
      if (o.tuba) mix.add('music', v(t0), voice.tone({ freq: hz(root + 12), length: 0.18, release: 0.08, wave: 'saw', voices: 2, detune: 8, cutoff: 520 }, sr), { gain: 0.28 * o.gain });
      for (const k of [1, 2]) for (const m of notes[ch]) mix.add('music', v(t0 + k * beat), instrument.mallet(m, sr, { decay: 0.12 }), { gain: 0.09 * o.gain, pan: -0.25 });
      if (o.melody) for (const [k, m, d] of melody[i]) {
        const mm = o.tuba ? m - 12 + (k === 2 ? 1 : 0) : m;
        mix.add('music', v(t0 + k * beat), instrument.musicBox(mm + 12, sr, { decay: 0.45 + d * 0.1 }), { gain: 0.3 * o.gain, pan: 0.25 });
        if (o.frantic) mix.add('music', v(t0 + k * beat), voice.tone({ freq: hz(m), length: d * beat * 0.9, release: 0.05, wave: 'square', cutoff: 1800, vibrato: { rate: 6, depth: 18 } }, sr), { gain: 0.07 * o.gain });
        if (o.tuba) mix.add('music', v(t0 + k * beat), voice.tone({ freq: hz(mm - 12), length: d * beat * 0.8, release: 0.06, wave: 'triangle', cutoff: 1200 }, sr), { gain: 0.16 * o.gain });
      }
      if (o.frantic) mix.add('music', v(t0 + 2 * beat), voice.noise({ duration: 0.08, seed: b + 100, filter: 'highpass', freq: 6000, decay: 0.03 }, sr), { gain: 0.15 });
    }
  };
  // hook: a harp run into the door
  for (let i = 0; i < 8; i++) mix.add('music', v(0.05 + i * 0.025), instrument.harp(65 + [0, 4, 7, 12, 16, 19, 24, 28][i], sr, { decay: 0.8 }), { gain: 0.3 });
  waltz(at(1) - 0.4, at(6) - 0.1, { melody: true, gain: 1 });
  waltz(at(6) - 0.1, at(8) - 0.2, { melody: true, gain: 1.15, frantic: true });
  waltz(at(8) - 0.2, NOON - 1.05, { melody: true, gain: 1, tender: true });
  // harp and pad for the kiss
  for (const m of [65, 69, 72, 76]) mix.add('music', v(NOON + 0.4), instrument.pad(m - 12, end(10) - NOON, sr, { cutoff: 1100, attack: 0.8 }), { gain: 0.12 });
  for (let i = 0; i < 6; i++) mix.add('music', v(NOON + 0.6 + i * 0.33), instrument.harp([65, 69, 72, 76, 77, 81][i], sr, { decay: 1.2 }), { gain: 0.25 });
  // after the burst: a sly tuba waltz, then the cadence
  waltz(BURST + 0.95, at(14), { melody: true, gain: 0.95, tuba: true });
  const cad = at(14) + 0.2;
  mix.add('music', v(cad), instrument.bass(48, sr), { gain: 0.6 });
  for (const m of notes.C7) mix.add('music', v(cad), instrument.mallet(m, sr, { decay: 0.2 }), { gain: 0.12 });
  mix.add('music', v(cad + 1), instrument.bass(41, sr, { decay: 2 }), { gain: 0.7 });
  for (const m of [65, 69, 72, 77]) mix.add('music', v(cad + 1), instrument.musicBox(m + 12, sr, { decay: 1 }), { gain: 0.22 });
  mix.add('sfx', v(cad + 1.5), voice.tone({ freq: hz(81), length: 0.13, release: 0.04, wave: 'triangle', cutoff: 2600 }, sr), { gain: 0.25 });
  mix.add('sfx', v(cad + 1.67), voice.tone({ freq: hz(77), length: 0.22, release: 0.1, wave: 'triangle', cutoff: 2600 }, sr), { gain: 0.25 });

  return mix.render({ reverb: { room: 0.55, damp: 0.5, width: 1 }, ceiling: -1, fadeIn: 0.05, fadeOut: 0.6 });
}
