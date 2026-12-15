import { Mixer, type Stereo, instrument, voice } from '../../src';
import { LINES } from './ui';

/** Airport lounge bossa; it turns into a flamenco cadence when Petra leaves. Video time throughout. */
export function soundtrack(sr: number, duration: number, cuts: number[], open: number): Stereo {
  const m = new Mixer(duration, sr), at = (i: number): number => LINES[i].at;
  m.bus('music', { gain: 2.1, reverb: 0.25 }).bus('sfx', { gain: 0.8, reverb: 0.15 }).bus('air', { gain: 0.35 });
  const nz = (o: Parameters<typeof voice.noise>[0]): Float32Array => voice.noise(o, sr);
  const shaker = nz({ duration: 0.07, seed: 3, filter: 'highpass', freq: 6500, decay: 0.022 });
  const rim = nz({ duration: 0.08, seed: 4, filter: 'bandpass', freq: 1900, q: 3, decay: 0.02 });
  const clack = nz({ duration: 0.06, seed: 5, filter: 'bandpass', freq: 2700, q: 5, decay: 0.014 });
  const palm = nz({ duration: 0.1, seed: 6, filter: 'bandpass', freq: 1250, q: 1.2, decay: 0.03 });
  // bossa: Am9 – D9 – Gmaj9 – E7, 132 bpm
  const b = 60 / 132, chords = [[57, 64, 67, 71, 72], [50, 60, 64, 66, 69], [55, 62, 66, 69, 71], [52, 62, 64, 68, 71]];
  const taxi = at(6), end = at(10) + LINES[10].dur + 0.1, shut = at(8) + 1.5;
  for (let t = 0, i = 0; t < end; t += b / 2, i++) {
    const hush = t > shut && t < at(9) - 0.05; if (hush) continue; // the belt is empty: silence
    const ch = chords[Math.floor(i / 16) % 4], e = i % 16, run = t >= at(8) && t < shut;
    m.add('music', t, shaker, { gain: run ? 0.3 : 0.16 + (i % 2) * 0.08, pan: 0.4 });
    if ([0, 3, 6, 10, 13].includes(e)) m.add('music', t, rim, { gain: 0.5, pan: -0.35 });
    if ([0, 3, 7, 10, 14].includes(e)) ch.slice(1).forEach((n, j) => m.add('music', t + j * 0.006, instrument.harp(n, sr, { decay: 0.45 }), { gain: 0.3, pan: -0.15 + j * 0.1 }));
    if (e % 4 === 0) m.add('music', t, instrument.bass(ch[0] - 12 - (e % 8 ? 5 : 0), sr, { decay: 0.7 }), { gain: 0.7 });
    if (run && i % 2 === 0) m.add('music', t, instrument.bass(ch[0] + (i % 4), sr, { decay: 0.3 }), { gain: 0.5 });
    if (t < taxi && [2, 5, 8, 11].includes(e) && Math.floor(i / 16) % 2) m.add('music', t, instrument.mallet(ch[(e % 4) + 1] + 12, sr), { gain: 0.22, pan: 0.2 });
  }
  // finale: Andalusian cadence with handclaps and castanets
  const s0 = at(11) - 0.1, q = 60 / 184, cad = [[57, 60, 64, 69], [55, 59, 62, 67], [53, 57, 60, 65], [52, 56, 59, 64]];
  for (let i = 0; s0 + i * q < duration - 0.5; i++) {
    const t = s0 + i * q, ch = cad[Math.floor(i / 3) % 4];
    m.add('music', t, palm, { gain: i % 3 ? 0.6 : 1, pan: 0.3 }); m.add('music', t + q / 2, palm, { gain: 0.4, pan: -0.3 });
    m.add('music', t, instrument.bass(ch[0] - 12, sr, { decay: 0.4 }), { gain: i % 3 ? 0 : 0.9 });
    for (let r = 0; r < (i % 3 === 2 ? 4 : 1); r++) ch.forEach((n, j) => m.add('music', t + r * q / 4 + j * 0.009, instrument.harp(n, sr, { decay: 0.6, brightness: 0.8, seed: n + i }), { gain: 0.42 }));
    for (const d of [0, 0.5, 0.66, 0.83]) m.add('music', t + d * q, clack, { gain: 0.5, pan: 0.5 });
  }
  [52, 56, 59, 64, 68, 71, 76].forEach((n, j) => m.add('music', duration - 0.72 + j * 0.012, instrument.harp(n, sr, { decay: 1.2, brightness: 0.85 }), { gain: 0.7 }));
  // PA chime before each announcement
  for (const [t, g] of [[at(1) - 0.1, 0.5], [at(6) - 0.22, 0.28], [at(12) - 0.25, 0.24]] as const) [76, 72, 67].forEach((n, j) => m.add('sfx', t + j * 0.13, instrument.chime(n, sr, { decay: 0.5 }), { gain: g * 0.4 }));
  m.add('air', 0, nz({ duration, seed: 9, filter: 'lowpass', freq: 320, level: t => (t < taxi ? 0.5 : t < at(8) ? 0.8 : t < s0 ? 0.5 : 0.15) }), { gain: 0.6 }); // belt / engine rumble
  const whoosh = nz({ duration: 0.3, seed: 12, filter: 'bandpass', freq: t => 400 + t * 8000, q: 1.2, attack: 0.1, decay: 0.07 });
  cuts.forEach((t, i) => { if (i) m.add('sfx', t - 0.1, whoosh, { gain: 0.5, pan: i % 2 ? 0.4 : -0.4 }); });
  const thump = voice.thump({ duration: 0.4, seed: 2, from: 180, to: 48, sweep: 0.04, decay: 0.13, click: 0.6 }, sr);
  for (const t of [0.04, at(2) + 1.35, at(5) + 0.75, at(7), at(9), at(11)]) m.add('sfx', t, thump, { gain: 0.5 });
  for (const t of [at(4) + 1.75, at(4) + 2.15, at(1) + 1.6, at(1) + 2.2]) m.add('sfx', t, voice.tone({ freq: u => 1500 + Math.sin(u * 40) * 260 + u * 900, length: 0.24, release: 0.05, wave: 'saw', cutoff: 3800 }, sr), { gain: 0.13 }); // squeaky wheel
  m.add('sfx', open - 0.62, nz({ duration: 0.62, seed: 31, filter: 'bandpass', freq: t => 1500 + t * 4200, q: 2, crackle: 0.9, level: t => 0.3 + t }), { gain: 0.8 }); // zip
  for (let i = 0; i < 12; i++) m.add('sfx', open + 0.04 + i * 0.075, instrument.chirp(300 + i * 45, 720 + i * 60, 0.06, sr), { gain: 0.4, pan: (i % 5) / 2.5 - 0.8 }); // cheeses popping out
  for (let t = at(8); t < shut; t += 0.155) m.add('sfx', t, voice.thump({ duration: 0.14, seed: 40, from: 240, to: 90, sweep: 0.02, decay: 0.035, click: 0.9 }, sr), { gain: 0.5 });
  for (let i = 0; i < 4; i++) m.add('sfx', shut + 0.12 + i * 0.28, voice.tone({ freq: 1100 - i * 90, length: 0.07, release: 0.1, wave: 'sine' }, sr), { gain: 0.1 }); // lonely cricket
  m.add('sfx', s0, nz({ duration: 2.6, seed: 50, filter: 'bandpass', freq: t => 500 + t * 900, q: 0.8, level: t => Math.sin((t / 2.6) * Math.PI) ** 2 }), { gain: 0.5 }); // take-off
  return m.render({ reverb: { room: 0.6, damp: 0.5 }, master: -1, ceiling: -1.5, fadeOut: 0.15 });
}
