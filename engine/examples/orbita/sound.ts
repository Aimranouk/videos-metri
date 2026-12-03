import { Mixer, type Stage, type Stereo, instrument, note, voice } from '../../src';
import type { Line } from './hud';

interface Marks { ring: number; lines: Line[]; duration: number }

/** Space-lounge score (bass, mallets, a theremin) and effects driven by the scene's cues. */
export function orbitaSoundtrack(stage: Stage, sr: number, m: Marks): Stereo {
  const D = m.duration;
  const mix = new Mixer(D, sr)
    .bus('music', { gain: 0.5, reverb: 0.25 })
    .bus('sfx', { gain: 0.75, reverb: 0.2 })
    .bus('air', { gain: 0.35, reverb: 0.5 });
  const vt = (t: number) => stage.videoTime(t);
  const tension = vt(m.lines[7].at - 0.2), reveal = vt(m.ring), end = vt(m.lines[10].at + m.lines[10].dur + 0.3);
  const beat = 60 / 116;

  // ── groove A: Dm7 / G7, before the reveal ──
  const A: [string, string[]][] = [['D2', ['F4', 'A4', 'C5']], ['G2', ['F4', 'B4', 'D5']]];
  for (let b = 0, t = 0.1; t < tension; b++, t = 0.1 + b * beat) {
    const bar = Math.floor(b / 4) % 2, [root, chord] = A[bar], r = note(root);
    const step = b % 4;
    const bassNote = step === 0 ? r : step === 2 ? r + 7 : step === 3 ? r + 12 : r + 10;
    mix.add('music', t, instrument.bass(bassNote, sr, { seed: b }), { gain: 0.55 });
    if (step === 1 || step === 3) chord.forEach((n, i) => mix.add('music', t + beat * 0.5, instrument.mallet(note(n), sr), { gain: 0.16, pan: -0.3 + i * 0.3 }));
    // brushed hi-hat
    mix.add('music', t + beat * 0.5, voice.noise({ duration: 0.08, seed: b * 3, filter: 'highpass', freq: 7000, decay: 0.04 }, sr), { gain: 0.08, pan: 0.4 });
    if (step === 0) mix.add('music', t, voice.thump({ duration: 0.25, seed: b, from: 120, to: 45, sweep: 0.08, decay: 0.16, click: 0.2 }, sr), { gain: 0.25 });
  }
  // theremin hook over the opening
  const theremin = (at: number, notes: [string, number][], gain = 0.16) => {
    let t = at;
    for (const [n, len] of notes) {
      const f = 440 * 2 ** ((note(n) - 69) / 12);
      mix.add('music', t, voice.tone({ freq: (x: number) => f * (1 + 0.02 * Math.exp(-x * 12)), length: len * beat, release: 0.12, attack: 0.05, vibrato: { rate: 6, depth: 28 }, cutoff: 2600 }, sr), { gain, pan: 0.15 });
      t += len * beat;
    }
  };
  theremin(vt(m.lines[1].at), [['A4', 1.5], ['D5', 0.5], ['C5', 1], ['A4', 1], ['F4', 2]], 0.11);
  theremin(vt(m.lines[3].at), [['D5', 0.5], ['E5', 0.5], ['F5', 1.5], ['E5', 0.5], ['D5', 1], ['A4', 2]], 0.09);

  // ── tension: a low pad and a ticking pulse while Saturn denies it ──
  mix.add('music', tension, instrument.pad(note('D3'), reveal - tension + 0.3, sr, { attack: 0.3, release: 0.4 }), { gain: 0.22 });
  for (let t = tension; t < reveal - 0.1; t += beat / 2) mix.add('music', t, voice.noise({ duration: 0.05, seed: Math.round(t * 100), filter: 'bandpass', freq: 3200, decay: 0.02 }, sr), { gain: 0.12 });

  // ── reveal: harp glissando and a shower of bells ──
  ['F3', 'A3', 'C4', 'F4', 'A4', 'C5', 'F5', 'A5', 'C6'].forEach((n, i) => mix.add('music', reveal - 0.35 + i * 0.045, instrument.harp(note(n), sr, { seed: i }), { gain: 0.32, pan: -0.6 + i * 0.15 }));
  for (let i = 0; i < 10; i++) mix.add('sfx', reveal + i * 0.07, voice.bell({ freq: 1800 + ((i * 397) % 1400), duration: 0.9, ratio: 7.1, index: 1, decay: 0.35 }, sr), { gain: 0.12, pan: ((i * 37) % 10) / 5 - 1 });
  mix.add('music', reveal, instrument.pad(note('F3'), 1.6, sr, { attack: 0.05, release: 0.8 }), { gain: 0.3 });

  // ── groove B: F / C / Bb / C, the happy ending ──
  const B: [string, string[]][] = [['F2', ['A4', 'C5', 'F5']], ['C2', ['G4', 'C5', 'E5']], ['A#1', ['F4', 'A#4', 'D5']], ['C2', ['G4', 'C5', 'E5']]];
  const bStart = reveal + 1.4;
  for (let b = 0, t = bStart; t < end - 0.2; b++, t = bStart + b * beat) {
    const bar = Math.floor(b / 4) % 4, [root, chord] = B[bar], r = note(root), step = b % 4;
    mix.add('music', t, instrument.bass(step === 2 ? r + 7 : r, sr, { seed: 50 + b }), { gain: 0.5 });
    if (step % 2 === 1) chord.forEach((n, i) => mix.add('music', t, instrument.musicBox(note(n), sr), { gain: 0.11, pan: -0.3 + i * 0.3 }));
    mix.add('music', t + beat * 0.5, voice.noise({ duration: 0.08, seed: 300 + b, filter: 'highpass', freq: 7000, decay: 0.04 }, sr), { gain: 0.07 });
  }
  theremin(vt(m.lines[9].at), [['C5', 1], ['A4', 0.5], ['F5', 2.5]], 0.1);
  // final cadence
  ['F3', 'A3', 'C4', 'F4'].forEach((n, i) => mix.add('music', end, instrument.chime(note(n), sr), { gain: 0.22, pan: -0.3 + i * 0.2 }));
  mix.add('music', end, instrument.bass(note('F2'), sr, { seed: 999 }), { gain: 0.6 });

  // ── space air: a faint shimmering bed ──
  mix.add('air', 0, voice.noise({ duration: D, seed: 4, filter: 'bandpass', freq: (x: number) => 900 + 300 * Math.sin(x * 0.4), q: 3, level: 0.05 }, sr), { gain: 0.6 });

  // ── effects from the cues ──
  for (const c of stage.sound.cues) {
    const at = vt(c.at);
    if (c.name === 'cut') mix.add('sfx', at - 0.06, voice.noise({ duration: 0.25, seed: c.seed, filter: 'bandpass', freq: (x: number) => 400 + x * 9000, q: 1.2, attack: 0.08, decay: 0.08 }, sr), { gain: 0.22 * c.gain });
    if (c.name === 'shout') {
      mix.add('sfx', at, voice.tone({ freq: (x: number) => 1400 * Math.exp(-x * 5) + 180, length: 0.3, wave: 'saw', cutoff: 3000, release: 0.1 }, sr), { gain: 0.14 });
      mix.add('sfx', at, voice.thump({ duration: 0.35, seed: c.seed, from: 160, to: 40, sweep: 0.1, decay: 0.2, click: 0.5 }, sr), { gain: 0.5 });
    }
    if (c.name === 'ring') mix.add('sfx', at, voice.noise({ duration: 1.4, seed: 77, filter: 'bandpass', freq: (x: number) => 600 + x * 5000, q: 2, attack: 0.5, decay: 0.6 }, sr), { gain: 0.35 });
    if (c.name === 'drop') mix.add('sfx', at, voice.tone({ freq: (x: number) => 1300 - x * 1100, length: 0.8, wave: 'sine', release: 0.05 }, sr), { gain: 0.18, pan: 0.3 });
  }
  // luna's jealous laps: a whirling whoosh driven by the level
  const whirl = stage.sound.track('whirl');
  const w0 = vt(m.lines[6].at), w1 = vt(m.lines[7].at);
  mix.add('sfx', w0, voice.noise({ duration: w1 - w0, seed: 5, filter: 'bandpass', freq: (x: number) => 500 + 1500 * (0.5 + 0.5 * Math.sin(x * 14)), q: 1.5, level: (x: number) => 0.6 * whirl(stage.sceneTime(w0 + x)) }, sr), { gain: 0.35 });

  return mix.render({ reverb: { room: 0.7, damp: 0.4, width: 1 }, master: -1, ceiling: -1, fadeIn: 0.1, fadeOut: 0.6 });
}
