import { Mixer, type Stereo, instrument, layer, note, voice } from '../../src';
import { T } from './main';

interface Cue { name: string; at: number; gain: number; pan: number; seed: number }

const sq = (sr: number, freq: number | ((t: number) => number), length: number, cutoff = 3200) =>
  voice.tone({ freq, length, release: 0.03, attack: 0.003, wave: 'square', cutoff }, sr);

/** Chiptune from the TV, room foley, and stingers for the twist. */
export function minutosSoundtrack(cues: readonly Cue[], length: number, sr: number, vt: (t: number) => number): Stereo {
  const mix = new Mixer(length, sr)
    .bus('room', { gain: 0.5, reverb: 0.15 })
    .bus('tv', { gain: 0.55, reverb: 0.08 })
    .bus('sfx', { gain: 0.9, reverb: 0.12 })
    .bus('music', { gain: 0.6, reverb: 0.3 });

  mix.add('room', 0, voice.noise({ duration: length, seed: 1, filter: 'lowpass', freq: 260, level: 0.2 }, sr));

  // the game's chiptune loop: plays while the game runs, stops on pause and on defeat
  const bpm = 150, step = 60 / bpm / 2;
  const lead = ['E5', 'G5', 'A5', 'B5', 'A5', 'G5', 'E5', 'D5', 'E5', 'G5', 'B5', 'D6', 'B5', 'A5', 'G5', 'A5'];
  const bass = ['E3', 'E3', 'C3', 'C3', 'D3', 'D3', 'B2', 'B2'];
  const runs: [number, number, number][] = [[0.1, T.hide, 1], [T.leo2 + 0.15, T.n3, 1], [T.n3, T.ko, 1.25]];
  for (const [a, b, speed] of runs) {
    const st = step / speed;
    for (let i = 0; vt(a) + i * st < vt(b) - 0.05; i++) {
      const at = vt(a) + i * st;
      mix.add('tv', at, sq(sr, note(lead[i % lead.length]), st * 0.7, 2600), { gain: 0.16, pan: -0.25 });
      if (i % 2 === 0) mix.add('tv', at, voice.tone({ freq: note(bass[(i / 2) % bass.length]), length: st * 1.6, release: 0.03, wave: 'triangle' }, sr), { gain: 0.32, pan: -0.25 });
      if (i % 4 === 2) mix.add('tv', at, voice.noise({ duration: 0.05, seed: i, filter: 'highpass', freq: 6000, decay: 0.02 }, sr), { gain: 0.25, pan: -0.25 });
    }
  }

  const fx: Record<string, (c: Cue) => [string, Float32Array]> = {
    letter: c => ['sfx', layer(sr,
      { buffer: voice.thump({ duration: 0.3, seed: c.seed, from: 240, to: 90, sweep: 0.03, decay: 0.12, click: 0.5 }, sr), gain: 0.7 },
      { buffer: sq(sr, 880 + (c.seed % 5) * 110, 0.06), gain: 0.15 })],
    zap: () => ['tv', sq(sr, t => 1400 * Math.exp(-t * 18) + 200, 0.12)],
    boom: c => ['tv', voice.noise({ duration: 0.3, seed: c.seed, filter: 'lowpass', freq: t => 3000 * Math.exp(-t * 10) + 200, crackle: 0.5, decay: 0.12 }, sr)],
    warp: () => ['tv', sq(sr, t => 300 + t * 6000, 0.18)],
    pause: () => ['tv', layer(sr, { buffer: sq(sr, 988, 0.06), gain: 1 }, { buffer: sq(sr, 1319, 0.08), gain: 1, delay: 0.07 })],
    defeat: () => ['tv', layer(sr, ...['B4', 'A#4', 'A4', 'G#4'].map((n, i) => ({ buffer: sq(sr, note(n), i === 3 ? 0.6 : 0.16, 2000), gain: 0.6, delay: i * 0.18 })))],
    victory: () => ['tv', layer(sr, ...['C5', 'E5', 'G5', 'C6'].map((n, i) => ({ buffer: sq(sr, note(n), i === 3 ? 0.4 : 0.1, 2400), gain: 0.4, delay: i * 0.1 })))],
    creak: c => ['sfx', layer(sr,
      { buffer: voice.tone({ freq: t => 380 + Math.sin(t * 23) * 60 + Math.sin(t * 7) * 40, length: 0.8, release: 0.2, attack: 0.05, wave: 'saw', cutoff: 1500, q: 4, vibrato: { rate: 13, depth: 60 } }, sr), gain: 0.25 },
      { buffer: voice.noise({ duration: 0.9, seed: c.seed, filter: 'bandpass', freq: 900, q: 2, crackle: 0.8, attack: 0.05, decay: 0.3 }, sr), gain: 0.3 })],
    shut: c => ['sfx', voice.thump({ duration: 0.4, seed: c.seed, from: 130, to: 50, sweep: 0.03, decay: 0.15, click: 0.6 }, sr)],
    whoosh: c => ['sfx', voice.noise({ duration: 0.35, seed: c.seed, filter: 'bandpass', freq: t => 600 + t * 4000, q: 1, attack: 0.08, decay: 0.12 }, sr)],
    sting: () => ['music', layer(sr,
      ...['E3', 'G3', 'B3', 'E4'].map(n => ({ buffer: instrument.pad(note(n), 1.2, sr, { attack: 0.02, release: 0.7, cutoff: 2200 }), gain: 0.3 })),
      { buffer: voice.thump({ duration: 0.8, seed: 5, from: 100, to: 40, sweep: 0.05, decay: 0.4, click: 0.5 }, sr), gain: 0.9 })],
    hit: c => ['sfx', layer(sr,
      { buffer: voice.noise({ duration: 1.2, seed: c.seed, filter: 'highpass', freq: 4000, attack: 0.005, decay: 0.5 }, sr), gain: 0.35 },
      { buffer: voice.thump({ duration: 0.6, seed: c.seed + 1, from: 90, to: 40, sweep: 0.05, decay: 0.3 }, sr), gain: 0.8 })],
    outro: () => ['music', layer(sr,
      ...['C5', 'E5', 'G5', 'E5', 'C6'].map((n, i) => ({ buffer: instrument.mallet(note(n), sr), gain: 0.5, delay: i * 0.22 + (i === 4 ? 0.15 : 0) })),
      { buffer: instrument.bass(note('C2'), sr, { decay: 1.5 }), gain: 0.6, delay: 1.05 })],
  };
  for (const c of cues) {
    const r = fx[c.name]?.(c);
    if (r) mix.add(r[0], vt(c.at), r[1], { gain: c.gain, pan: c.pan });
  }

  // controller button mashing
  const mash: [number, number, number][] = [[0.3, T.door1, 0.17], [T.montage, T.creak, 0.08]];
  for (const [a, b, gap] of mash) for (let t = a, i = 0; t < b; t += gap * (0.8 + ((i * 7) % 5) * 0.1), i++) {
    mix.add('sfx', vt(t), voice.noise({ duration: 0.03, seed: 200 + i, filter: 'bandpass', freq: 3200, q: 2, crackle: 0.5, decay: 0.01 }, sr), { gain: 0.4, pan: 0.15 });
  }
  // the clock racing through the "five minutes"
  for (let t = T.n2 + 0.1, i = 0; t < T.spinEnd; t += 0.11 - Math.min(0.06, i * 0.003), i++) mix.add('sfx', vt(t), voice.noise({ duration: 0.03, seed: 300 + i, filter: 'highpass', freq: 3000, crackle: 0.3, decay: 0.008 }, sr), { gain: 0.45, pan: 0.4 });
  mix.add('music', vt(T.n2), voice.tone({ freq: t => 400 + t * 400, length: 2.0, release: 0.2, attack: 0.3, wave: 'triangle', vibrato: { rate: 9, depth: 40 } }, sr), { gain: 0.08 });
  // heartbeat on the last hit point
  for (let t = T.n3 + 0.2; t < T.press - 0.1; t += 0.48) mix.add('sfx', vt(t), voice.thump({ duration: 0.25, seed: 400, from: 70, to: 40, sweep: 0.02, decay: 0.08 }, sr), { gain: 0.6 });

  return mix.render({ reverb: { room: 0.5, damp: 0.5, width: 1 }, master: 3, ceiling: -1, fadeIn: 0.3, fadeOut: 0.6 });
}
