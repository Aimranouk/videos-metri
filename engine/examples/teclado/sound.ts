import { Mixer, type Stereo, hz, layer, voice, type Cue } from '../../src';

export interface SoundMarks {
  alarm: number; screenOn: number; send: number; ene: number; read: number; outro: number; end: number;
  dialogs: number[]; cuts: number[]; taps: number[];
}

const A = 45; // A2

/** Chiptune score plus keyboard foley, all synthesized. */
export function teclaSound(sr: number, length: number, m: SoundMarks, cues: Cue[]): Stereo {
  const mix = new Mixer(length, sr)
    .bus('music', { gain: 0.42, reverb: 0.12 })
    .bus('sfx', { gain: 0.9, reverb: 0.08 })
    .bus('ui', { gain: 0.5, reverb: 0.05 });

  const sq = (midi: number, len: number, cutoff: number, gain = 1) =>
    voice.tone({ freq: hz(midi), length: len, release: 0.04, attack: 0.004, wave: 'square', cutoff, q: 0.9, gain }, sr);
  const tri = (midi: number, len: number) => voice.tone({ freq: hz(midi), length: len, release: 0.05, attack: 0.004, wave: 'triangle', cutoff: 3000 }, sr);

  const bpm = 128, beat = 60 / bpm, e8 = beat / 2, s16 = beat / 4;
  // chords: Am F C G as semitone offsets from A
  const prog = [[0, 3, 7], [-4, 0, 3], [3, 7, 10], [-2, 2, 5]];
  const prog2 = [[-4, 0, 3], [3, 7, 10], [-2, 2, 5], [0, 3, 7]];
  const section = (from: number, to: number, kind: 'sneak' | 'tense' | 'groove') => {
    for (let tt = from, i = 0; tt < to - 0.01; tt += e8, i++) {
      const bar = Math.floor(i / 8), ch = (kind === 'groove' ? prog2 : prog)[bar % 4];
      if (kind === 'tense') {
        const rise = Math.floor(i / 8) % 4;
        mix.add('music', tt, sq(A + rise + (i % 2 ? 12 : 0), e8 * 0.8, 900), { gain: 0.55 });
      } else {
        mix.add('music', tt, sq(A + ch[0] + (i % 2 ? 12 : 0), e8 * 0.8, 800), { gain: kind === 'sneak' ? 0.42 : 0.55 });
      }
      // arp on 16ths
      for (let k = 0; k < 2; k++) {
        const at = tt + k * s16, j = i * 2 + k;
        if (kind === 'sneak' && j % 4 === 3) continue;
        const ct = kind === 'tense' ? [0, 3, 7][j % 3] + 12 + (Math.floor(i / 8) % 4) : ch[j % 3] + 12;
        mix.add('music', at, sq(A + 12 + ct, s16 * 0.7, kind === 'tense' ? 3200 : 2400), { gain: kind === 'sneak' ? 0.13 : 0.18, pan: k ? 0.25 : -0.25 });
      }
      // drums
      if (kind !== 'sneak' || i % 4 === 0) {
        if (i % 4 === 0) mix.add('music', tt, voice.thump({ duration: 0.25, seed: i, from: 140, to: 45, sweep: 0.05, decay: 0.09, click: 0.3 }, sr), { gain: 0.7 });
        if (i % 4 === 2 && kind !== 'sneak') mix.add('music', tt, voice.noise({ duration: 0.18, seed: i + 5, filter: 'bandpass', freq: 1800, q: 0.7, decay: 0.05 }, sr), { gain: 0.45 });
      }
      if (kind !== 'sneak') mix.add('music', tt, voice.noise({ duration: 0.05, seed: i + 9, filter: 'highpass', freq: 7000, decay: 0.012 }, sr), { gain: 0.25 });
      if (kind === 'tense') mix.add('music', tt + s16, voice.noise({ duration: 0.05, seed: i + 13, filter: 'highpass', freq: 8000, decay: 0.01 }, sr), { gain: 0.2 });
    }
  };
  section(0.1, m.alarm, 'sneak');
  section(m.alarm, m.send - 0.05, 'tense');
  section(m.ene + 0.4, m.outro, 'groove');
  // outro cadence: G → Am, then a sparkle
  const cad = m.outro + 0.2;
  [[-2, 2, 5], [0, 3, 7]].forEach((ch, i) => {
    for (const n of ch) mix.add('music', cad + i * beat * 2, sq(A + 12 + n, beat * (i ? 4 : 1.8), 1600, 0.6), { gain: 0.35 });
    mix.add('music', cad + i * beat * 2, sq(A + ch[0], beat * (i ? 4 : 1.8), 700), { gain: 0.5 });
  });
  [0, 3, 7, 12].forEach((n, i) => mix.add('music', cad + beat * 4 + i * 0.09, tri(A + 36 + n, 0.25), { gain: 0.25 }));

  // key clacks
  const clack = (seed: number, big = false) => layer(sr,
    { buffer: voice.noise({ duration: 0.06, seed, filter: 'bandpass', freq: big ? 2200 : 3400, q: 1.2, decay: big ? 0.02 : 0.008, crackle: 0.4 }, sr) },
    { buffer: voice.thump({ duration: big ? 0.3 : 0.08, seed: seed + 1, from: big ? 260 : 520, to: big ? 70 : 180, sweep: 0.03, decay: big ? 0.08 : 0.02, click: 0.8 }, sr), gain: big ? 1 : 0.5 },
  );
  m.taps.forEach((t, i) => mix.add('sfx', t, clack(300 + i), { gain: 0.55, pan: -0.3 + (i % 5) * 0.15 }));
  for (const c of cues) {
    if (c.name === 'hop') mix.add('sfx', c.at, clack(c.seed), { gain: 0.35 * c.gain, pan: c.pan });
    if (c.name === 'pop') {
      mix.add('sfx', c.at, voice.tone({ freq: t => 300 + 500 * Math.min(1, t / 0.12), length: 0.16, release: 0.05, wave: 'sine' }, sr), { gain: 0.6 });
      mix.add('sfx', c.at, voice.noise({ duration: 0.8, seed: 77, filter: 'bandpass', freq: 3000, q: 0.6, decay: 0.2, crackle: 0.95 }, sr), { gain: 0.5 });
    }
  }
  // dialog beeps
  m.dialogs.forEach((t, i) => {
    mix.add('ui', t, sq(81 + (i % 2) * 2, 0.09, 4000), { gain: 0.6 });
    mix.add('ui', t + 0.12, sq(76, 0.12, 4000), { gain: 0.6 });
  });
  // whoosh on cuts
  m.cuts.forEach((t, i) => mix.add('sfx', Math.max(0, t - 0.08), voice.noise({ duration: 0.3, seed: 500 + i, filter: 'bandpass', freq: tt => 400 + 3000 * Math.min(1, tt / 0.18), q: 1, attack: 0.08, decay: 0.06 }, sr), { gain: 0.3 }));
  // monitor power on
  mix.add('sfx', m.screenOn, voice.thump({ duration: 0.5, seed: 61, from: 90, to: 40, sweep: 0.2, decay: 0.15, click: 0.6 }, sr), { gain: 0.8 });
  mix.add('sfx', m.screenOn, voice.tone({ freq: t => 2000 + 9000 * Math.min(1, t / 0.6), length: 0.6, release: 0.2, wave: 'sine' }, sr), { gain: 0.05 });
  // the fatal INTRO
  mix.add('sfx', m.send, clack(901, true), { gain: 1.3 });
  mix.add('sfx', m.send + 0.05, voice.noise({ duration: 0.5, seed: 902, filter: 'bandpass', freq: t => 600 + 5000 * Math.min(1, t / 0.25), q: 1.2, attack: 0.02, decay: 0.1 }, sr), { gain: 0.5 });
  mix.add('ui', m.send + 0.25, voice.bell({ freq: hz(88), duration: 1.2, ratio: 3.5, index: 1, decay: 0.3 }, sr), { gain: 0.6 });
  mix.add('ui', m.send + 0.37, voice.bell({ freq: hz(93), duration: 1.2, ratio: 3.5, index: 1, decay: 0.35 }, sr), { gain: 0.6 });
  // read counter ticks
  for (let i = 0; i < 24; i++) {
    const t = m.read + 0.1 + (i / 24) * 1.3;
    mix.add('ui', t, tri(84 + Math.floor(i / 3), 0.04), { gain: 0.25 });
  }
  [0, 1, 2].forEach(i => mix.add('ui', m.read + 0.5 + i * 0.3, voice.tone({ freq: t => 500 + 900 * Math.min(1, t / 0.08), length: 0.1, release: 0.04, wave: 'sine' }, sr), { gain: 0.35 }));

  return mix.render({ reverb: { room: 0.4, damp: 0.5, width: 0.8 }, ceiling: -1, fadeIn: 0.05, fadeOut: 0.6 });
}
