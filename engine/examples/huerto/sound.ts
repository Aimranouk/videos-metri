import { type Cue, Mixer, type Stereo, instrument, layer, note, voice } from '../../src';

/** Video-time marks the score follows. */
export interface ScoreMarks {
  length: number;
  /** Music stops for the shout, a sting on the reveal, faster after the gavel, silence for the cough, a cadence to end. */
  stopA: number; sting: number; resume: number; stopB: number; stamp: number; outro: number;
}

/** Harpsichord minuet in D minor: plucked bright strings over a plucked bass, 132 bpm. */
function minuet(mix: Mixer, sr: number, from: number, to: number, bpm: number, gain: number): void {
  const beat = 60 / bpm;
  const prog = [[note('D3'), [62, 65, 69]], [note('A2'), [61, 64, 69]], [note('Bb2'), [62, 65, 70]], [note('A2'), [61, 64, 67]]] as const;
  for (let i = 0, t = from; t < to - 0.05; i++, t += beat / 2) {
    const bar = Math.floor(i / 6) % 4, [bass, chord] = prog[bar], k = i % 6;
    const m = chord[[0, 1, 2, 1, 2, 1][k]] + (k === 2 ? 12 : 0);
    mix.add('music', t, instrument.harp(m, sr, { decay: 0.35, brightness: 0.82, seed: i }), { gain: gain * (k === 0 ? 1 : 0.75), pan: k % 2 ? 0.25 : -0.25 });
    if (k === 0 || k === 4) mix.add('music', t, instrument.bass(bass, sr, { decay: 0.9 }), { gain: gain * 1.3 });
  }
}

export function score(cues: readonly Cue[], at: (sceneT: number) => number, m: ScoreMarks, sr: number): Stereo {
  const mix = new Mixer(m.length, sr)
    .bus('music', { gain: 0.32, reverb: 0.25 })
    .bus('sfx', { gain: 0.9, reverb: 0.12 })
    .bus('air', { gain: 0.35, reverb: 0.4 });

  // garden air: soft wind and a couple of birds
  mix.add('air', 0, voice.noise({ duration: m.length, seed: 3, filter: 'lowpass', freq: 520, q: 0.5, level: 1 }, sr), { gain: 0.25 });
  for (const t0 of [1.2, 6.5, 12.8, 25.4]) {
    for (let k = 0; k < 3; k++) mix.add('air', t0 + k * 0.13, instrument.chirp(2600 + k * 200, 3400, 0.08, sr, { vibrato: 40 }), { gain: 0.05, pan: 0.6 });
  }

  minuet(mix, sr, 0.05, m.stopA, 132, 1);
  // sting: "su ex"
  for (const n of [38, 50, 53, 56]) mix.add('music', m.sting, instrument.pad(n, 1.8, sr, { attack: 0.02, release: 1, cutoff: 1400 }), { gain: 0.6 });
  mix.add('sfx', m.sting, voice.thump({ duration: 1.2, seed: 9, from: 90, to: 40, sweep: 0.3, decay: 0.5, tone: 0.8 }, sr), { gain: 0.8 });
  minuet(mix, sr, m.resume, m.stopB, 156, 0.9);
  // stamp and final cadence
  mix.add('sfx', m.stamp, layer(sr,
    { buffer: voice.thump({ duration: 0.5, seed: 21, from: 160, to: 50, sweep: 0.06, decay: 0.16, click: 0.7 }, sr) },
    { buffer: voice.noise({ duration: 0.25, seed: 22, filter: 'lowpass', freq: 1800, attack: 0.001, decay: 0.05 }, sr), gain: 0.6 },
  ), { gain: 1.1 });
  const cad = [62, 66, 69, 74, 78];
  cad.forEach((n, i) => mix.add('music', m.outro + i * 0.11, instrument.harp(n, sr, { decay: 1.2, brightness: 0.8 }), { gain: 0.9 }));
  mix.add('music', m.outro, instrument.bass(38, sr, { decay: 2.4 }), { gain: 1.2 });
  mix.add('music', m.outro + 0.6, instrument.chime(86, sr), { gain: 0.35 });
  mix.add('music', m.outro + 2.2, instrument.harp(62, sr, { decay: 1.6, brightness: 0.7 }), { gain: 0.7 });
  mix.add('music', m.outro + 2.2, instrument.bass(26, sr, { decay: 2 }), { gain: 1 });

  for (const c of cues) {
    const t = at(c.at), pan = c.pan ?? 0, g = c.gain ?? 1;
    switch (c.name) {
      case 'bang':
        mix.add('sfx', t, layer(sr,
          { buffer: voice.thump({ duration: 0.45, seed: c.seed, from: 210, to: 70, sweep: 0.05, decay: 0.12, click: 0.9, tone: 0.4 }, sr) },
          { buffer: instrument.mallet(55, sr, { decay: 0.12 }), gain: 0.5 },
          { buffer: voice.noise({ duration: 0.2, seed: c.seed + 1, filter: 'bandpass', freq: 1400, q: 1.2, attack: 0.001, decay: 0.04 }, sr), gain: 0.5 },
        ), { gain: 1.25 * g, pan });
        break;
      case 'whoosh':
        mix.add('sfx', t - 0.08, voice.noise({ duration: 0.32, seed: c.seed, filter: 'bandpass', freq: (x: number) => 300 + x * 6000, q: 1.4, attack: 0.12, decay: 0.08 }, sr), { gain: 0.22 * g, pan });
        break;
      case 'gasp':
        for (let k = 0; k < 4; k++) mix.add('sfx', t + k * 0.03, instrument.chirp(420 + k * 70, 760 + k * 90, 0.22, sr, { vibrato: 30 }), { gain: 0.07 * g, pan: -0.5 + k * 0.1 });
        break;
      case 'drip':
        mix.add('sfx', t, voice.tone({ freq: (x: number) => 900 + x * 5000, length: 0.06, release: 0.05, attack: 0.002, wave: 'sine' }, sr), { gain: 0.12 * g, pan });
        break;
      case 'squelch':
        mix.add('sfx', t, voice.noise({ duration: 0.3, seed: c.seed, filter: 'lowpass', freq: (x: number) => 500 + Math.sin(x * 40) * 300, q: 4, attack: 0.02, decay: 0.12 }, sr), { gain: 0.35 * g, pan });
        break;
      case 'pop':
        mix.add('sfx', t, voice.tone({ freq: (x: number) => 300 + x * 2400, length: 0.07, release: 0.05, attack: 0.002, wave: 'triangle' }, sr), { gain: 0.16 * g, pan });
        break;
      case 'flutter':
        mix.add('sfx', t, voice.noise({ duration: 0.35, seed: c.seed, filter: 'bandpass', freq: 2400, q: 2, attack: 0.01, decay: 0.15, crackle: 0.6 }, sr), { gain: 0.25 * g, pan });
        break;
      case 'cough':
        mix.add('sfx', t, voice.noise({ duration: 0.3, seed: c.seed, filter: 'bandpass', freq: 700, q: 1, attack: 0.005, decay: 0.07 }, sr), { gain: 0.2 * g, pan });
        break;
    }
  }
  return mix.render({ reverb: { room: 0.55, damp: 0.5, width: 0.8 }, ceiling: -1, fadeIn: 0.05, fadeOut: 0.6 });
}
