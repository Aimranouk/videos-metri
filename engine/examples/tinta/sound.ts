import { Mixer, type Stereo, instrument, voice } from '../../src';
import { LINES } from './hud';

/** Rockabilly in E for a tattoo parlour; the needle's buzz takes over, and a doo-wop ending. */
export function soundtrack(sr: number, D: number, cuts: number[], on: (t: number) => number): Stereo {
  const m = new Mixer(D, sr), at = (i: number): number => LINES[i].at, end = (i: number): number => at(i) + LINES[i].dur;
  m.bus('music', { gain: 1.5, reverb: 0.28 }).bus('sfx', { gain: 0.9, reverb: 0.12 }).bus('air', { gain: 0.6 });
  const nz = (o: Parameters<typeof voice.noise>[0]): Float32Array => voice.noise(o, sr);
  const hat = nz({ duration: 0.06, seed: 3, filter: 'highpass', freq: 7000, decay: 0.02 }), snare = nz({ duration: 0.16, seed: 4, filter: 'bandpass', freq: 1700, q: 0.8, decay: 0.05 });
  const kick = voice.thump({ duration: 0.25, seed: 2, from: 130, to: 46, sweep: 0.03, decay: 0.09, click: 0.5 }, sr), hit = voice.thump({ duration: 0.45, seed: 8, from: 190, to: 42, sweep: 0.05, decay: 0.15, click: 0.7 }, sr);
  const twang = (n: number, d = 0.5): Float32Array => instrument.harp(n, sr, { decay: d, brightness: 0.92, seed: n });
  // swing, 168 bpm, I–I–IV–I–V–IV walking bass
  const b = 60 / 168, walk = [0, 4, 7, 9, 10, 9, 7, 4], roots = [40, 40, 45, 40, 47, 45], lick = [0, 3, 4, 7, 9, 7, 4, 0];
  const quiet = (t: number): boolean => (t > at(7) - 0.3 && t < at(9) - 0.1) || t > end(12);
  for (let i = 0, t = 0; t < D - 1.2; i++, t = i * b) {
    if (quiet(t)) continue; const r = roots[Math.floor(i / 8) % 6], tense = t > at(9) - 0.2 && t < at(11) - 0.1;
    m.add('music', t, instrument.bass(r - 12 + 12 + (tense ? [0, 1, 0, 1][i % 4] : walk[i % 8]), sr, { decay: 0.35 }), { gain: 0.75 });
    m.add('music', t, hat, { gain: 0.35, pan: 0.4 }); m.add('music', t + b * 0.66, hat, { gain: 0.22, pan: 0.4 });
    if (tense) { if (i % 2 === 0) [r + 12, r + 18, r + 24].forEach(n => m.add('music', t, twang(n, 0.25), { gain: 0.22, pan: -0.3 })); continue; }
    if (i % 2) { m.add('music', t, snare, { gain: 0.5 }); [r + 16, r + 19, r + 22].forEach((n, j) => m.add('music', t + j * 0.004, twang(n, 0.12), { gain: 0.3, pan: -0.35 })); } else m.add('music', t, kick, { gain: 0.6 });
    if (Math.floor(i / 8) % 2 && i % 8 < 7) m.add('music', t + (i % 2 ? b * 0.66 : 0), twang(r + 24 + lick[i % 8], 0.45), { gain: 0.34, pan: 0.25 });
  }
  // reveal: three stabs. Ending: doo-wop chord
  [0, b, b * 2].forEach((d, j) => [40, 52, 56, 59, 64, 68].forEach(n => m.add('music', at(11) - 0.06 + d, twang(n + j, 0.5), { gain: 0.35 })));
  [[at(13) - 0.1, [45, 57, 60, 64]], [at(13) + 1.1, [47, 57, 63, 66]], [end(13) + 0.02, [40, 52, 56, 59, 64, 68, 73]]].forEach(([t, ns]) => (ns as number[]).forEach((n, j) => m.add('music', (t as number) + j * 0.035, twang(n, 1.1), { gain: 0.42 })));
  for (let i = 0; i < 6; i++) { const t = end(13) + 0.4 + i * b; if (t < D - 1) { m.add('music', t, instrument.bass([40, 44, 47, 49, 50, 52][i], sr, { decay: 0.35 }), { gain: 0.7 }); if (i % 2) m.add('music', t, snare, { gain: 0.45 }); } }
  [40, 52, 56, 59, 62, 66, 71].forEach((n, j) => m.add('music', D - 1.05 + j * 0.014, twang(n, 1), { gain: 0.5 }));
  // the needle
  const buzz = voice.tone({ freq: t => 104 + Math.sin(t * 5) * 5 + on(t) * 14, length: D - 0.1, release: 0.05, attack: 0.01, wave: 'saw', voices: 2, detune: 18, cutoff: 1700 }, sr);
  for (let i = 0; i < buzz.length; i++) buzz[i] *= on(i / sr); m.add('sfx', 0, buzz, { gain: 0.2, pan: 0.15 });
  const whoosh = nz({ duration: 0.28, seed: 12, filter: 'bandpass', freq: t => 500 + t * 8000, q: 1.1, attack: 0.09, decay: 0.07 });
  cuts.forEach((t, i) => { if (i) m.add('sfx', t - 0.1, whoosh, { gain: 0.42, pan: i % 2 ? 0.4 : -0.4 }); });
  for (const i of [0, 3, 5, 9, 11]) m.add('sfx', at(i) - 0.02, hit, { gain: i === 11 ? 0.9 : 0.55 });
  const tw = (t: number, up = 1): void => m.add('sfx', t, instrument.chirp(1500, 2600 * up, 0.07, sr), { gain: 0.18, pan: -0.4 }); for (const t of [end(0) + 0.02, end(0) + 0.12, end(3), end(3) + 0.1]) tw(t);
  [64, 68, 71, 76, 80].forEach((n, j) => m.add('sfx', at(6) + 2.75 + j * 0.06, instrument.chime(n + 12, sr), { gain: 0.16 })); // the hidden name
  m.add('sfx', end(7) + 0.04, nz({ duration: 0.09, seed: 21, filter: 'bandpass', freq: 1900, q: 3, decay: 0.03 }), { gain: 0.3 });
  m.add('sfx', at(2) + 2.95, instrument.chime(88, sr), { gain: 0.25 }); m.add('sfx', at(2) + 3.07, instrument.chime(93, sr), { gain: 0.25 });
  m.add('sfx', at(13) + 0.7, nz({ duration: 0.7, seed: 31, filter: 'bandpass', freq: t => 1400 + t * 2500, q: 1.6, crackle: 0.9, level: t => t }), { gain: 0.5 });
  m.add('air', 0, nz({ duration: D, seed: 9, filter: 'lowpass', freq: 260, level: () => 0.4 }), { gain: 0.3 });
  return m.render({ reverb: { room: 0.45, damp: 0.5 }, master: -1, ceiling: -1.5, fadeOut: 0.12 });
}
