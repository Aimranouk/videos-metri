import { Mixer, type SoundLog, type Stereo, instrument as I, note, voice } from '../../src';

/** Pasodoble de verbena, silencio en el «conmigo», redoble del bombo, fanfarria y bajón. */
export function banda(sr: number, dur: number, log: SoundLog, T: number[]): Stereo {
  const m = new Mixer(dur, sr).bus('mus', { gain: 0.5, reverb: 0.22 }).bus('sfx', { gain: 0.8, reverb: 0.15 }).bus('amb', { gain: 0.5, reverb: 0.1 });
  const bpm = 132, b = 60 / bpm;
  const Am = ['A2', 'E2', 'A3', 'C4', 'E4'], E7 = ['E2', 'B2', 'G#3', 'B3', 'D4'], Dm = ['D2', 'A2', 'A3', 'D4', 'F4'], G = ['G2', 'D2', 'G3', 'B3', 'D4'], C = ['C2', 'G2', 'G3', 'C4', 'E4'], F = ['F2', 'C2', 'A3', 'C4', 'F4'];
  const mel: Record<string, string[]> = { a: ['E5', 'D5', 'C5', 'B4', 'A4', '', 'C5', 'E5'], b: ['F5', 'E5', 'D5', 'E5', 'F5', '', 'A5', ''], c: ['G#4', 'B4', 'D5', 'F5', 'E5', '', 'D5', 'B4'], d: ['G5', 'F5', 'E5', 'D5', 'E5', '', 'C5', ''] };
  const tramo = (de: number, a: number, ac: string[][], ms: string[], vol = 1, brillo = false) => {
    let k = 0; for (let t = de; t < a - 0.1; t += b * 2, k++) {
      const c = ac[k % ac.length], me = mel[ms[k % ms.length]];
      m.add('mus', t, I.bass(note(c[0]), sr, { decay: 0.5 }), { gain: 0.8 * vol }); m.add('mus', t + b, I.bass(note(c[1]), sr, { decay: 0.4 }), { gain: 0.6 * vol });
      for (const q of [0.5, 1.5]) if (t + q * b < a) for (const n of c.slice(2)) m.add('mus', t + q * b, I.harp(note(n), sr, { decay: 0.18, brightness: 0.6 }), { gain: 0.24 * vol, pan: 0.3 });
      me.forEach((n, i) => { const u = t + i * b / 4; if (n && u < a) { m.add('mus', u, I.mallet(note(n) + (brillo ? 12 : 0), sr, { decay: 0.14 }), { gain: 0.32 * vol, pan: -0.25 }); if (brillo) m.add('mus', u, I.musicBox(note(n), sr, { decay: 0.2 }), { gain: 0.2 * vol }); } });
      for (const q of [0, 0.5, 0.75, 1, 1.5]) if (t + q * b < a) m.add('mus', t + q * b, voice.noise({ duration: 0.06, seed: k * 9 + q * 4, filter: 'bandpass', freq: 2600, q: 1.4, attack: 0.001, decay: 0.02 }, sr), { gain: q % 1 ? 0.12 * vol : 0.22 * vol, pan: 0.2 });
    }
  };
  tramo(0, T[2] - 0.1, [Am, E7, Am, G], ['a', 'c', 'a', 'd']);
  tramo(T[2] - 0.1, T[4] + 1.35, [Am, Dm, E7, Am], ['a', 'b', 'c', 'a'], 0.8);
  // «Conmigo»: silencio, latido
  for (const u of [T[5] - 0.42, T[5] + 0.62]) { m.add('sfx', u, voice.thump({ duration: 0.3, seed: 3, from: 80, to: 42, sweep: 0.05, decay: 0.12 }, sr), { gain: 0.8 }); }
  // romántica
  ['A4', 'C5', 'E5', 'A5', 'G5', 'E5', 'F5', 'D5', 'B4', 'E5', 'G#5', 'B5'].forEach((n, i) => m.add('mus', T[7] + i * 0.29, I.harp(note(n), sr, { decay: 0.8 }), { gain: 0.55, pan: Math.sin(i) * 0.4 }));
  for (const [n, at] of [['A3', 0], ['E4', 0], ['F3', 1.16], ['C4', 1.16], ['E3', 2.3], ['B3', 2.3]] as const) m.add('mus', T[7] + at, I.pad(note(n), 1, sr), { gain: 0.22 });
  tramo(T[8] - 0.05, T[8] + 1.95, [C, G, F, G], ['d', 'a', 'b', 'c'], 0.9, true);
  // bombo de alambre girando: traqueteo de bolas
  const rod = log.track('giro'); m.add('amb', T[8] - 0.2, voice.noise({ duration: 2.9, seed: 5, filter: 'bandpass', freq: 1500, q: 0.8, attack: 0.1, decay: 9, hold: 2.3, crackle: 0.8, level: t => Math.min(1, rod(T[8] - 0.2 + t)) }, sr), { gain: 0.17 });
  // copa: redoble
  for (let i = 0; i < 34; i++) { const u = T[9] - 0.35 + i * 0.06; if (u < T[10] - 0.08) m.add('mus', u, voice.noise({ duration: 0.09, seed: 60 + i, filter: 'bandpass', freq: 1900, q: 0.7, attack: 0.001, decay: 0.035 }, sr), { gain: 0.1 + i * 0.006 }); }
  // fanfarria
  ([['G4', 0], ['C5', 0.12], ['E5', 0.24], ['G5', 0.36], ['E5', 0.6], ['G5', 0.72], ['C6', 0.9]] as const).forEach(([n, u]) => { for (const d of [0, -12, 7]) m.add('mus', T[10] + u, voice.tone({ freq: 440 * 2 ** ((note(n) + d - 69) / 12), length: u === 0.9 ? 0.7 : 0.1, release: 0.12, attack: 0.012, wave: 'saw', voices: 2, detune: 9, cutoff: 2600 }, sr), { gain: 0.42 }); });
  for (let i = 0; i < 14; i++) m.add('mus', T[10] + 0.1 + i * 0.12, I.chime(84 + [0, 4, 7, 12][i % 4], sr), { gain: 0.14, pan: Math.sin(i * 2) * 0.6 });
  tramo(T[11] - 0.1, T[12] + 1.5, [C, G, C, F], ['d', 'a', 'd', 'b'], 0.55);
  // bajón
  (['E4', 'D#4', 'D4', 'C#4'] as const).forEach((n, i) => m.add('mus', T[12] + 3.05 + i * 0.001 + i * 0.13, voice.tone({ freq: t => 440 * 2 ** ((note(n) - 69) / 12) * (1 - (i === 3 ? t * 0.12 : 0)), length: i === 3 ? 0.3 : 0.1, release: 0.1, attack: 0.02, wave: 'saw', voices: 2, detune: 8, cutoff: 900, vibrato: { rate: 6, depth: 0.012 } }, sr), { gain: 0.5 }));
  tramo(T[13] + 0.1, dur - 0.7, [Am, E7, F, E7, Am], ['a', 'c', 'b', 'c', 'a'], 0.75);
  for (const n of ['A3', 'C4', 'E4', 'A4']) m.add('mus', dur - 0.68, I.harp(note(n), sr, { decay: 0.6, brightness: 0.6 }), { gain: 0.6 });
  m.add('mus', dur - 0.68, I.bass(note('A2'), sr), { gain: 0.9 });
  // efectos
  for (const q of log.cues) {
    const at = q.at, g = q.gain ?? 1, pan = q.pan ?? 0;
    if (q.name === 'golpe') m.add('sfx', at, voice.thump({ duration: 0.35, seed: 1, from: 170, to: 48, sweep: 0.05, decay: 0.12, click: 0.6 }, sr), { gain: 0.8 * g });
    if (q.name === 'corte') m.add('sfx', at - 0.09, voice.noise({ duration: 0.24, seed: q.seed, filter: 'bandpass', freq: t => 500 + t * 9000, q: 1, attack: 0.07, decay: 0.05 }, sr), { gain: 0.3 * g });
    if (q.name === 'sello') { m.add('sfx', at, voice.thump({ duration: 0.25, seed: 2, from: 230, to: 90, sweep: 0.05, decay: 0.05, click: 1 }, sr), { gain: 0.8 }); }
    if (q.name === 'toc') m.add('sfx', at, I.mallet(76 + Math.floor((q.pitch ?? 0) * 8), sr, { decay: 0.045 }), { gain: 0.5 * g, pan });
    if (q.name === 'ding') m.add('sfx', at, I.chime(88, sr, { decay: 0.6 }), { gain: 0.4 * g });
    if (q.name === 'cristal') { m.add('sfx', at, I.chime(79 + Math.floor((q.pitch ?? 0) * 5), sr, { decay: 0.35 }), { gain: 0.5 * g, pan }); m.add('sfx', at, I.mallet(64, sr, { decay: 0.06 }), { gain: 0.5, pan }); }
    if (q.name === 'trueno') { m.add('sfx', at, voice.noise({ duration: 1.3, seed: 8, filter: 'lowpass', freq: t => 900 - t * 550, q: 0.7, attack: 0.005, decay: 0.38, crackle: 0.25 }, sr), { gain: 1.1 * g }); m.add('sfx', at, voice.thump({ duration: 0.8, seed: 4, from: 90, to: 32, sweep: 0.05, decay: 0.3 }, sr), { gain: 0.9 * g }); }
    if (q.name === 'pop') m.add('sfx', at, I.chirp(420, 980, 0.07, sr), { gain: 0.35 * g });
  }
  return m.render({ reverb: { room: 0.55, damp: 0.5, width: 1 }, master: 1, ceiling: -1.5, fadeOut: 0.12 });
}
