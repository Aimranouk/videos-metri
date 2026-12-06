import { Mixer, type Stereo, hz, instrument, note, voice } from '../../src';
import type { Line } from './hud';

/** Times (s) of the story the score follows. */
export interface ScoreMarks { duration: number; lines: Line[]; steps: number[]; pops: number[] }

/**
 * A crossroads at night: drizzle, the relay click of a flashing amber light, and a score built
 * from pedestrian-crossing beeps that speed up as the gossip grows, a tiptoe pizzicato for the
 * reveal and a sad trombone for the last word.
 */
export function score(m: ScoreMarks, sr: number): Stereo {
  const { duration: D, lines: L } = m;
  const mix = new Mixer(D, sr).bus('amb', { gain: 1, reverb: 0.15 }).bus('sfx', { gain: 1, reverb: 0.12 }).bus('music', { gain: 0.85, reverb: 0.22 });
  const at = (i: number) => L[i].at;
  const reveal = at(7) - 0.1, sad = at(10), outro = at(11) - 0.1;

  // rain and city
  mix.add('amb', 0, voice.noise({ duration: D, seed: 3, filter: 'bandpass', freq: 5200, q: 0.35, level: 0.05 }, sr), { gain: 0.55 });
  mix.add('amb', 0, voice.noise({ duration: D, seed: 4, filter: 'lowpass', freq: 240, q: 0.6, level: 0.06 }, sr), { gain: 0.6 });
  for (let t = 0.3; t < D; t += 1.111) {
    mix.add('amb', t, voice.thump({ duration: 0.05, seed: Math.round(t * 10), from: 2200, to: 900, sweep: 0.01, decay: 0.012, click: 0.6 }, sr), { gain: 0.09, pan: -0.35 });
  }

  // A: beep groove, 124 bpm, D minor
  const beat = 60 / 124, pip = (t: number, g: number, f = 2350) =>
    mix.add('music', t, voice.tone({ freq: f, length: 0.04, release: 0.02, wave: 'square', cutoff: 5200 }, sr), { gain: g, pan: 0.25 });
  const bassLine = ['D2', 'D2', 'F2', 'D2', 'A1', 'A1', 'C2', 'E2'].map(note);
  const melody: [number, string][] = [[0, 'A4'], [1.5, 'C5'], [2, 'D5'], [3, 'A4'], [4, 'F4'], [5.5, 'G4'], [6, 'A4']];
  const groove = (from: number, to: number, gain: number, urgent: number) => {
    let n = 0;
    for (let t = from; t < to - 0.02; t += beat / 2, n++) {
      const onBeat = n % 2 === 0;
      if (onBeat || t > urgent) pip(t, onBeat ? 0.11 * gain : 0.07 * gain);
      if (t > urgent + 1.6) pip(t + beat / 4, 0.06 * gain);
      mix.add('music', t, instrument.bass(bassLine[n % 8], sr, { seed: n }), { gain: 0.42 * gain });
      if (n % 4 === 0) mix.add('music', t, voice.thump({ duration: 0.25, seed: n, from: 130, to: 48, sweep: 0.06, decay: 0.16, click: 0.3 }, sr), { gain: 0.5 * gain });
      if (n % 4 === 2) mix.add('music', t, voice.noise({ duration: 0.12, seed: n, filter: 'bandpass', freq: 2400, q: 0.9, decay: 0.07, crackle: 0.4 }, sr), { gain: 0.22 * gain });
      mix.add('music', t, voice.noise({ duration: 0.05, seed: 900 + n, filter: 'highpass', freq: 7000, decay: 0.02 }, sr), { gain: 0.08 * gain });
    }
    const bar = beat * 8;
    for (let b = from; b < to - bar * 0.5; b += bar) for (const [k, nm] of melody) if (b + k * beat < to - 0.1) mix.add('music', b + k * beat, instrument.mallet(note(nm), sr), { gain: 0.16 * gain, pan: -0.2 });
  };
  groove(0, at(6) - 0.05, 1, at(5) - 0.2);

  // riser into the reveal, then a record stop
  mix.add('music', at(6), voice.noise({ duration: reveal - at(6), seed: 21, filter: 'bandpass', freq: t => 300 + t * 2200, q: 1.2, level: t => 0.05 + t * 0.18 }, sr), { gain: 0.8 });
  for (let t = at(6); t < reveal - 0.25; t += beat / 4) pip(t, 0.06 + 0.05 * (t - at(6)), 2500);
  mix.add('sfx', reveal - 0.25, voice.tone({ freq: t => 520 * Math.exp(-t * 7), length: 0.3, release: 0.05, wave: 'saw', cutoff: 1800 }, sr), { gain: 0.25 });

  // C: tiptoe pizzicato, 92 bpm, D major
  const b2 = 60 / 92, tip = ['D4', 'F#4', 'A4', 'F#4', 'E4', 'G4', 'B4', 'G4', 'D4', 'F#4', 'A4', 'D5', 'C#5', 'A4', 'E4', 'A3'].map(note);
  let n = 0;
  for (let t = reveal + 0.15; t < sad - 0.1; t += b2 / 2, n++) {
    if (n % 2 === 0 || n % 8 === 5) mix.add('music', t, voice.pluck({ freq: hz(tip[n % tip.length]), duration: 0.35, seed: 40 + n, decay: 0.12, brightness: 0.7 }, sr), { gain: 0.34, pan: n % 2 ? 0.2 : -0.2 });
    if (n % 4 === 0) mix.add('music', t, instrument.bass(note(n % 8 === 0 ? 'D2' : 'A1'), sr, { seed: 60 + n }), { gain: 0.3 });
  }
  mix.add('sfx', reveal, voice.bell({ freq: 1568, duration: 1.2, ratio: 3.5, index: 1.4, decay: 0.5 }, sr), { gain: 0.18 });
  mix.add('sfx', at(9) + 0.05, voice.bell({ freq: 2093, duration: 1, ratio: 4, index: 1.2, decay: 0.4 }, sr), { gain: 0.12 });
  mix.add('sfx', at(9) + 1.15, voice.bell({ freq: 2637, duration: 0.6, ratio: 7.1, index: 1, decay: 0.2 }, sr), { gain: 0.14 });

  // D: sad trombone + horns
  const wah = ['G3', 'F#3', 'F3', 'E3'];
  wah.forEach((nm, i) => mix.add('music', sad + i * 0.3, voice.tone({ freq: hz(note(nm)), length: i === 3 ? 0.9 : 0.24, release: 0.12, attack: 0.03, wave: 'saw', voices: 3, detune: 12, cutoff: 1100, vibrato: i === 3 ? { rate: 6, depth: 35 } : undefined }, sr), { gain: 0.3 }));
  for (const [f, d] of [[392, 0], [494, 0.04], [330, 0.35]] as const) {
    mix.add('sfx', sad + 0.05 + d, voice.tone({ freq: f, length: 0.45, release: 0.05, wave: 'square', voices: 2, detune: 18, cutoff: 2400 }, sr), { gain: 0.1, pan: d > 0.1 ? -0.4 : 0.4 });
  }

  // E: reprise
  groove(outro + 0.3, D - 0.6, 0.6, 1e9);
  mix.add('music', D - 0.9, voice.bell({ freq: 1175, duration: 1.2, ratio: 3.5, index: 1.3, decay: 0.5 }, sr), { gain: 0.15 });

  // stingers
  const horn = (t: number, f: number, len: number, g: number) =>
    mix.add('sfx', t, voice.tone({ freq: f, length: len, release: 0.04, wave: 'square', voices: 2, detune: 22, cutoff: 2600 }, sr), { gain: g });
  horn(at(0) + 0.02, 415, 0.35, 0.12); horn(at(0) + 0.02, 523, 0.35, 0.1);
  horn(at(5) + 0.02, 370, 0.25, 0.1); horn(at(5) + 0.3, 370, 0.3, 0.1);
  horn(at(6) + 0.02, 466, 0.18, 0.09); horn(at(6) + 0.24, 466, 0.18, 0.09);
  for (const t of m.pops) {
    mix.add('sfx', t - 0.05, voice.noise({ duration: 0.25, seed: Math.round(t * 100), filter: 'bandpass', freq: u => 400 + u * 9000, q: 1.1, attack: 0.08, decay: 0.08 }, sr), { gain: 0.35 });
    mix.add('sfx', t + 0.08, voice.thump({ duration: 0.3, seed: Math.round(t * 50), from: 150, to: 45, sweep: 0.05, decay: 0.14, click: 0.8 }, sr), { gain: 0.45 });
  }
  for (const t of m.steps) mix.add('sfx', t, voice.noise({ duration: 0.05, seed: Math.round(t * 1000), filter: 'bandpass', freq: 3200, q: 1.4, decay: 0.018, crackle: 0.5 }, sr), { gain: 0.08, pan: 0.3 });

  return mix.render({ reverb: { room: 0.55, damp: 0.5, width: 0.8 }, ceiling: -1, fadeIn: 0.02, fadeOut: 0.4 });
}
