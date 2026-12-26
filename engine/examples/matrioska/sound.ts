import { Mixer, type Stereo, hz, instrument, layer, note, voice } from '../../src';
import { KNOCKS, LINES, T_FINAL, T_FUGA, T_LOLA_OPEN, T_OPEN, T_YAYA } from './script';

/**
 * A folk polka of plucked strings (balalaika-ish tremolo, bass on the beat, chords on the off-beat)
 * that stops dead when the doll opens, a music box for the grandmother, a stinger for the empty doll,
 * a fast tremolo for the runaways, and wood knocks, clacks and a clock for the shelf.
 */
export function score(sr: number, length: number): Stereo {
  const mix = new Mixer(length, sr)
    .bus('music', { gain: 0.34, reverb: 0.18 })
    .bus('sfx', { gain: 0.9, reverb: 0.12 })
    .bus('air', { gain: 0.25, reverb: 0.3 });

  const beat = 60 / 138;
  const A = note('A3');
  // progression in A minor: i iv V i / i VI V i
  const prog = [[0, 'm'], [5, 'm'], [7, 'M'], [0, 'm'], [0, 'm'], [8, 'M'], [7, 'M'], [0, 'm']] as const;
  const chord = (root: number, q: 'm' | 'M') => [root, root + (q === 'm' ? 3 : 4), root + 7];
  const tune = [12, 14, 15, 14, 12, 11, 12, 7, 8, 12, 11, 8, 7, 5, 4, 7, 12, 14, 15, 17, 19, 17, 15, 14, 15, 14, 12, 11, 12, 11, 9, 7];

  const polka = (from: number, to: number, gain = 1, fast = false) => {
    for (let b = 0, at = from; at < to - 0.05; b++, at = from + b * beat) {
      const bar = Math.floor(b / 2), [r, q] = prog[bar % prog.length], c = chord(A + r, q);
      if (b % 2 === 0) mix.add('music', at, instrument.bass(A - 12 + r, sr, { decay: 0.4 }), { gain: 0.9 * gain });
      else mix.add('music', at, instrument.bass(A - 12 + r + 7, sr, { decay: 0.35 }), { gain: 0.7 * gain });
      for (const k of c) mix.add('music', at + beat / 2, instrument.harp(k + 12, sr, { decay: 0.18, brightness: 0.7, seed: b * 3 + k }), { gain: 0.22 * gain, pan: 0.3 });
      // tremolo melody
      const m = A + tune[b % tune.length], step = fast ? beat / 6 : beat / 4;
      for (let s = 0; s < (fast ? 6 : 4); s++) {
        mix.add('music', at + s * step, instrument.harp(m + 12, sr, { decay: 0.12, brightness: 0.85, seed: b * 7 + s }), { gain: (s === 0 ? 0.42 : 0.26) * gain, pan: -0.25 });
      }
    }
  };
  polka(0.15, T_OPEN - 0.1);
  // the reveal: silence, a wooden clack, sparkles; then a music box for the grandmother
  const box = [12, 16, 19, 24, 19, 16, 17, 21, 24, 21, 19, 16, 14, 17, 19, 14];
  for (let i = 0, at = T_YAYA + 0.2; at < LINES[12].at - 0.1; i++, at += beat) {
    mix.add('music', at, instrument.musicBox(note('A4') + box[i % box.length], sr, { decay: 0.5 }), { gain: 0.55 });
    if (i % 2 === 0) mix.add('music', at, instrument.bass(note('A2') + (i % 4 ? 7 : 0), sr, { decay: 0.8 }), { gain: 0.5 });
  }
  polka(LINES[12].at - 0.1, T_LOLA_OPEN - 0.05, 0.9);
  // stinger: dun… dun… DUUN
  [0.05, 0.5, 1.0].forEach((d, i) => {
    mix.add('music', T_LOLA_OPEN + d, voice.thump({ duration: 0.9, seed: 80 + i, from: 120, to: 45, sweep: 0.2, decay: 0.5, click: 0.4 }, sr), { gain: 0.9 });
    mix.add('music', T_LOLA_OPEN + d, instrument.bass(note('A1') + [3, 2, 0][i], sr, { decay: 1.2 }), { gain: 1.1 });
  });
  // the runaways: fast tremolo
  polka(T_FUGA + 0.1, T_FINAL - 0.05, 0.85, true);
  // final cadence
  const end = T_FINAL + 0.2;
  [[0, 'm'], [7, 'M'], [0, 'm']].forEach(([r, q], i) => {
    for (const k of chord(A + (r as number), q as 'm' | 'M')) mix.add('music', end + i * beat * 2, instrument.harp(k + 12, sr, { decay: 0.6, brightness: 0.6, seed: 300 + k + i }), { gain: 0.35 });
    mix.add('music', end + i * beat * 2, instrument.bass(A - 12 + (r as number), sr), { gain: 0.9 });
  });
  mix.add('music', end + beat * 6, instrument.chime(note('A6'), sr), { gain: 0.4 });

  // knocks from inside the big doll
  for (const k of KNOCKS) {
    mix.add('sfx', k, layer(sr,
      { buffer: voice.thump({ duration: 0.25, seed: Math.round(k * 10), from: 260, to: 120, sweep: 0.04, decay: 0.08, click: 0.9, tone: 0.4 }, sr) },
      { buffer: voice.noise({ duration: 0.08, seed: 7, filter: 'bandpass', freq: 1800, q: 2, decay: 0.02 }, sr), gain: 0.5 },
    ), { gain: 0.95, pan: -0.1 });
  }
  // Lola's hops
  for (const l of LINES) if (l.who === 'lola' && l.mode === 'shout') {
    mix.add('sfx', l.at + 0.02, voice.thump({ duration: 0.2, seed: 11, from: 340, to: 200, sweep: 0.03, decay: 0.06, click: 0.7 }, sr), { gain: 0.6, pan: 0.35 });
    mix.add('sfx', l.at + 0.36, voice.thump({ duration: 0.2, seed: 12, from: 300, to: 180, sweep: 0.03, decay: 0.05, click: 0.8 }, sr), { gain: 0.7, pan: 0.35 });
  }
  // the clack of a doll opening, plus sparkles
  const clack = (at: number, pan: number) => {
    mix.add('sfx', at, layer(sr,
      { buffer: voice.thump({ duration: 0.3, seed: 21, from: 500, to: 160, sweep: 0.05, decay: 0.07, click: 1, tone: 0.6 }, sr) },
      { buffer: voice.noise({ duration: 0.2, seed: 22, filter: 'highpass', freq: 2500, decay: 0.04 }, sr), gain: 0.4 },
      { buffer: voice.tone({ freq: t => 300 + 900 * Math.min(1, t / 0.25), length: 0.25, wave: 'sine', release: 0.08 }, sr), gain: 0.25, delay: 0.02 },
    ), { gain: 1.1, pan });
  };
  clack(T_OPEN, -0.05);
  [0, 0.07, 0.14, 0.22].forEach((d, i) => mix.add('sfx', T_OPEN + 0.12 + d, instrument.chime(note('E6') + [0, 4, 7, 12][i], sr), { gain: 0.35 }));
  clack(T_LOLA_OPEN, 0.3);
  // slide down the wool
  mix.add('sfx', T_FUGA + 0.2, voice.noise({ duration: 2.6, seed: 31, filter: 'bandpass', freq: t => 900 + 500 * Math.sin(t * 3), q: 3, attack: 0.3, decay: 1.2, hold: 1, crackle: 0.4 }, sr), { gain: 0.35, pan: 0.5 });
  // the cat wakes up
  mix.add('sfx', T_FINAL + 1.25, instrument.chirp(hz(note('E5')), hz(note('A5')), 0.35, sr, { vibrato: 40 }), { gain: 0.35, pan: 0.2 });
  // a clock ticking in the room
  for (let at = 0.3, i = 0; at < length; at += 0.5, i++) {
    if (at > T_OPEN - 0.1 && at < T_OPEN + 0.5) continue;
    mix.add('air', at, voice.noise({ duration: 0.05, seed: 40 + (i % 2), filter: 'bandpass', freq: i % 2 ? 3200 : 2600, q: 4, decay: 0.012 }, sr), { gain: 0.8, pan: -0.6 });
  }
  return mix.render({ reverb: { room: 0.6, damp: 0.5, width: 0.8 }, ceiling: -1, fadeIn: 0.05, fadeOut: 0.8 });
}
