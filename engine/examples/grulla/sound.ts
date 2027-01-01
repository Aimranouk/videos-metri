import { Mixer, hash, instrument, voice, type Cue, type Stage, type Stereo } from '../../src';
import type { Line } from './hud';

interface Marks { lines: Line[]; U0: number; BACK: number; DOOR: number; BLUE0: number; cues: readonly Cue[] }

/** Paper foley and a bright pizzicato groove in D that drops out for the unfolding and the door. */
export function buildSoundtrack(stage: Stage, sr: number, m: Marks): Stereo {
  const len = stage.videoLength, vt = (t: number) => stage.videoTime(t);
  const mix = new Mixer(len, sr)
    .bus('music', { gain: 0.42, reverb: 0.25 })
    .bus('sfx', { gain: 0.8, reverb: 0.12 })
    .bus('air', { gain: 0.3, reverb: 0.3 });

  // room tone: a faint warm hiss
  mix.add('air', 0, voice.noise({ duration: len, seed: 3, filter: 'lowpass', freq: 900, level: 0.05 }, sr));

  // ── music ──
  const beat = 60 / 104;
  const prog = [[38, 62, 66, 69], [35, 59, 62, 66], [31, 55, 59, 62], [33, 57, 61, 64]]; // D  Bm  G  A
  const penta = [62, 64, 66, 69, 71, 74, 76, 78];
  const sections: [number, number, number][] = [ // from, to, energy
    [0, vt(m.U0), 1],
    [vt(m.BACK), vt(m.DOOR), 1.15],
    [vt(m.BLUE0), len - 1.4, 1.3],
  ];
  for (const [a, b, e] of sections) {
    for (let k = 0, t = a; t < b - 0.05; k++, t = a + k * beat / 2) {
      const bar = Math.floor(k / 8) % 4, ch = prog[bar], step = k % 8;
      if (step === 0 || step === 4) mix.add('music', t, instrument.bass(ch[0], sr, { seed: k }), { gain: 0.9 * e });
      if (step % 2 === 1) mix.add('music', t, instrument.mallet(ch[1 + (step >> 1) % 3], sr, { decay: 0.18 }), { gain: 0.32 * e, pan: -0.25 });
      if (hash(k * 7 + 1) < 0.55 + 0.15 * (e - 1)) {
        const n = penta[Math.floor(hash(k * 13 + bar) * penta.length)];
        mix.add('music', t, instrument.harp(n, sr, { seed: k, decay: 0.5, brightness: 0.55 }), { gain: 0.42 * e, pan: 0.3 });
      }
      if (e > 1.2 && step % 2 === 0) mix.add('music', t, voice.noise({ duration: 0.06, seed: k, filter: 'highpass', freq: 7000, decay: 0.03 }, sr), { gain: 0.25 });
    }
  }
  // tension while the letter is read: a low pad and a slow music box
  const r0 = vt(m.U0 + 0.6), r1 = vt(m.BACK);
  mix.add('music', r0, instrument.pad(50, r1 - r0, sr, { cutoff: 700, attack: 0.4, release: 0.4 }), { gain: 0.45 });
  [74, 73, 71, 69].forEach((n, i) => mix.add('music', r0 + 0.4 + i * 0.6, instrument.musicBox(n, sr), { gain: 0.35 }));
  // suspense at the door
  const d0 = vt(m.DOOR), d1 = vt(m.BLUE0);
  mix.add('music', d0, instrument.pad(38, d1 - d0 + 0.2, sr, { cutoff: 420, attack: 0.2, release: 0.3 }), { gain: 0.6 });
  // final cadence
  const fin = len - 1.4;
  [[38, 62, 66, 69, 74]].forEach(c => c.forEach((n, i) => mix.add('music', fin + i * 0.03, i ? instrument.harp(n, sr, { decay: 1.2 }) : instrument.bass(n, sr), { gain: 0.5 })));

  // ── foley from the story ──
  for (const c of m.cues) {
    const at = vt(c.at);
    if (c.name === 'swish') mix.add('sfx', at, voice.noise({ duration: 0.35, seed: c.seed, filter: 'bandpass', freq: (u: number) => 600 + 3000 * u / 0.35, q: 1.2, attack: 0.06, decay: 0.15, crackle: 0.5 }, sr), { gain: 0.5 * c.gain });
    if (c.name === 'cut') mix.add('sfx', at - 0.04, voice.noise({ duration: 0.18, seed: c.seed, filter: 'bandpass', freq: 1800, q: 0.9, attack: 0.03, decay: 0.07, crackle: 0.9 }, sr), { gain: 0.25 * c.gain });
    if (c.name === 'slide') mix.add('sfx', at - 0.45, voice.noise({ duration: 0.5, seed: c.seed, filter: 'bandpass', freq: (u: number) => 2600 - 1400 * u * 2, q: 1.4, attack: 0.08, decay: 0.2, crackle: 0.85 }, sr), { gain: 0.22 * c.gain, pan: c.pan });
    if (c.name === 'boom') {
      mix.add('sfx', at - 0.5, voice.thump({ duration: 1.2, seed: 5, from: 140, to: 38, sweep: 0.25, decay: 0.5, click: 0.6, tone: 0.3 }, sr), { gain: 1.2 });
      mix.add('sfx', at - 0.5, voice.noise({ duration: 0.8, seed: 6, filter: 'lowpass', freq: (u: number) => 5000 - 4400 * Math.min(1, u / 0.6), attack: 0.005, decay: 0.3 }, sr), { gain: 0.5 });
    }
  }
  // stamps and the unfolding
  const stampAt = [0.2, m.lines[2].at + 0.9, m.lines[4].at + m.lines[4].dur * 0.55, m.lines[8].at + 0.05];
  stampAt.forEach((t, i) => mix.add('sfx', vt(t), voice.thump({ duration: 0.3, seed: 40 + i, from: 190, to: 70, sweep: 0.06, decay: 0.12, click: 0.9 }, sr), { gain: 0.75 }));
  const u0 = vt(m.U0);
  mix.add('sfx', u0, voice.noise({ duration: 1.0, seed: 77, filter: 'bandpass', freq: (u: number) => 1500 + 2500 * Math.sin(u * Math.PI), q: 0.8, level: (u: number) => Math.sin(Math.min(1, u) * Math.PI) * 0.9, crackle: 0.97 }, sr), { gain: 0.8 });
  [0.38, 0.76].forEach(d => mix.add('sfx', u0 + d, voice.thump({ duration: 0.2, seed: 80, from: 240, to: 110, sweep: 0.05, decay: 0.06, click: 0.5 }, sr), { gain: 0.45 }));
  // sparkle on the thousandth crane at the start
  [86, 90, 93].forEach((n, i) => mix.add('music', 0.15 + i * 0.07, instrument.chime(n, sr), { gain: 0.28 }));

  return mix.render({ reverb: { room: 0.5, damp: 0.5, width: 0.9 }, ceiling: -1, fadeIn: 0.05, fadeOut: 0.6 });
}
