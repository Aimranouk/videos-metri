import { Mixer, type Stereo, hash, hz, instrument, layer, note, voice } from '../../src';
import type { Line } from './hud';

interface Clock {
  night0: number; night1: number; doorOpen: number; pick0: number; pickGap: number;
  grab: number; lid: number; doorClose: number; leap: number;
}

/**
 * The soundtrack (no voices: they are mixed in afterwards): the fridge's hum, a reality-show groove,
 * a "dun dun DUN" for the post-it, the door, the hand, the lid popping, night-vision static.
 */
export function nevera(T: Clock, lines: Line[], duration: number, sr: number): Stereo {
  const at = (i: number) => lines[i].at, end = (i: number) => lines[i].at + lines[i].dur;
  const mix = new Mixer(duration, sr)
    .bus('hum', { gain: 0.5 })
    .bus('music', { gain: 0.42, reverb: 0.18 })
    .bus('sfx', { gain: 0.85, reverb: 0.1 });

  // --- the fridge hum: closed, open (warmer, louder), and the last night
  const hum = (from: number, to: number, g: number, f = 55) => {
    const len = Math.max(0.1, to - from);
    mix.add('hum', from, voice.tone({ freq: f, length: len, attack: 0.3, release: 0.4, wave: 'sine', gain: g }, sr));
    mix.add('hum', from, voice.tone({ freq: f * 2, length: len, attack: 0.3, release: 0.4, wave: 'triangle', cutoff: 400, gain: g * 0.35 }, sr));
    mix.add('hum', from, voice.noise({ duration: len, seed: 3 + from, filter: 'lowpass', freq: 380, level: (t: number) => Math.min(1, t / 0.3, (len - t) / 0.3) * g * 0.6 }, sr));
  };
  hum(0, T.doorOpen, 0.16);
  hum(T.doorOpen, T.doorClose, 0.24, 58);
  hum(T.doorClose + 0.2, duration, 0.08);

  // --- reality-show groove, 112 bpm, A minor, until Toño's outburst (no groove in the flashback)
  const beat = 60 / 112, stop = at(6) - 0.05;
  const prog = [['A2', 'A3', 'C4', 'E4'], ['F2', 'F3', 'A3', 'C4'], ['C3', 'C4', 'E4', 'G4'], ['G2', 'G3', 'B3', 'D4']];
  for (let b = 0; b * beat < stop; b++) {
    const t = 0.05 + b * beat, bar = Math.floor(b / 4) % 4, chord = prog[bar];
    const quiet = t > T.night0 - 0.1 && t < T.night1;
    if (quiet) continue;
    mix.add('music', t, voice.thump({ duration: 0.3, seed: b, from: 130, to: 48, sweep: 0.03, decay: 0.16, click: 0.4 }, sr), { gain: 0.55 });
    mix.add('music', t + beat / 2, voice.noise({ duration: 0.06, seed: 50 + b, filter: 'highpass', freq: 7500, decay: 0.03 }, sr), { gain: 0.22, pan: 0.3 });
    if (b % 2 === 1) mix.add('music', t, voice.noise({ duration: 0.18, seed: 90 + b, filter: 'bandpass', freq: 1800, q: 0.7, decay: 0.07 }, sr), { gain: 0.25 });
    const bass = note(chord[0]);
    mix.add('music', t, instrument.bass(bass, sr, { decay: 0.5 }), { gain: 0.7 });
    if (b % 4 === 3) mix.add('music', t + beat / 2, instrument.bass(bass + 12, sr, { decay: 0.3 }), { gain: 0.45 });
    // arpeggio on eighths
    for (let e = 0; e < 2; e++) {
      const n = note(chord[1 + ((b * 2 + e) % 3)]) + 12;
      mix.add('music', t + e * beat / 2, instrument.mallet(n, sr, { decay: 0.18 }), { gain: 0.18, pan: e ? 0.35 : -0.35 });
    }
  }
  // night-vision: tape static and a suspense drone
  const statics = (from: number, to: number, g: number) => mix.add('sfx', from, voice.noise({ duration: to - from, seed: 777 + from, filter: 'bandpass', freq: 3200, q: 0.4, crackle: 0.6, level: (t: number) => Math.min(1, t / 0.08, (to - from - t) / 0.1) * g }, sr));
  statics(T.night0, T.night1, 0.12);
  mix.add('music', T.night0, instrument.pad(note('A1'), T.night1 - T.night0, sr, { cutoff: 500, attack: 0.2, release: 0.3 }), { gain: 0.35 });
  statics(T.doorClose + 0.35, duration, 0.07);

  // Toño rolling: the flashback and the real escape
  const escape = (t0: number, roll: number) => {
    mix.add('sfx', t0, wobble(sr, 520, 0.28), { gain: 0.35 });
    mix.add('sfx', t0 + T.leap, tok(sr, 300, 9), { gain: 0.9 });
    mix.add('sfx', t0 + T.leap, voice.noise({ duration: roll, seed: 41, filter: 'lowpass', freq: 900, crackle: 0.5, level: (t: number) => Math.max(0, 1 - t / roll) * 0.5 }, sr), { gain: 0.6 });
  };
  escape(T.night0 + 0.25, 0.8);
  escape(T.doorOpen + 0.1, 0.55);

  // swooshes on the crash zooms
  for (const t of [0, at(5) - 0.02, at(6) - 0.02, at(10) - 0.02]) mix.add('sfx', Math.max(0, t - 0.12), whoosh(sr, 0.3, t * 7), { gain: 0.5 });

  // "dun dun DUN"
  const d0 = at(6) - 0.02;
  [[0, 'D2', 0.6], [0.55, 'D2', 0.6], [1.15, 'A1', 1]].forEach(([dt, n, g], i) => {
    const t = d0 + (dt as number), m = note(n as string);
    mix.add('music', t, layer(sr,
      { buffer: voice.tone({ freq: hz(m), length: i === 2 ? 1.2 : 0.35, release: 0.6, wave: 'saw', voices: 3, detune: 12, cutoff: 900, gain: 0.5 }, sr) },
      { buffer: voice.tone({ freq: hz(m + 12), length: i === 2 ? 1.2 : 0.35, release: 0.6, wave: 'square', cutoff: 1400, gain: 0.2 }, sr) },
      { buffer: voice.thump({ duration: 0.8, seed: 9 + i, from: 110, to: 38, sweep: 0.05, decay: 0.4, click: 0.6 }, sr), gain: 0.9 },
    ), { gain: g as number });
  });
  // the marker circling "6 huevos"
  mix.add('sfx', at(6) + 1.3, voice.noise({ duration: 0.45, seed: 61, filter: 'bandpass', freq: 2600, q: 1.5, crackle: 0.3, level: (t: number) => Math.min(1, t / 0.05) * Math.max(0, 1 - t / 0.45) * 0.5 }, sr), { gain: 0.6 });

  // the door: suction, light, a warm chord
  mix.add('sfx', T.doorOpen - 0.05, voice.noise({ duration: 0.5, seed: 70, filter: 'lowpass', freq: (t: number) => 300 + 2600 * Math.exp(-t / 0.08), attack: 0.005, decay: 0.2 }, sr), { gain: 1.2 });
  mix.add('sfx', T.doorOpen, voice.thump({ duration: 0.5, seed: 71, from: 90, to: 40, sweep: 0.05, decay: 0.25 }, sr), { gain: 0.8 });
  mix.add('sfx', T.doorOpen + 0.05, layer(sr,
    { buffer: voice.bell({ freq: 2200, duration: 0.4, ratio: 1.01, index: 0.2, decay: 0.15 }, sr), gain: 0.2 },
    { buffer: voice.tone({ freq: 120, length: 0.25, wave: 'square', cutoff: 1800, gain: 0.08 }, sr) },
  ));
  for (const [n, i] of [['F3', 0], ['A3', 1], ['C4', 2], ['E4', 3]] as const) mix.add('music', T.doorOpen + 0.05 + i * 0.02, instrument.pad(note(n), 1.1, sr, { cutoff: 1800, attack: 0.08, release: 0.9, seed: i + 5 }), { gain: 0.25 });

  // the hand taking the eggs: a tok and a rising blip each
  for (let k = 0; k < 5; k++) {
    const t = T.pick0 + k * T.pickGap;
    mix.add('sfx', t, tok(sr, 700 - k * 30, 20 + k), { gain: 0.7, pan: 0.2 - k * 0.08 });
    mix.add('sfx', t + 0.15, instrument.mallet(note('E5') + [0, 2, 3, 5, 7][k], sr, { decay: 0.2 }), { gain: 0.35 });
  }

  // tiptoe pizzicato while Toño hides and the hand comes back
  const tip0 = at(8) - 0.1, tip1 = T.lid - 0.1, tb = 60 / 132;
  const tune = ['D3', 'F3', 'A3', 'F3', 'D3', 'E3', 'F3', 'E3', 'C3', 'E3', 'G3', 'E3', 'A2', 'C#3', 'E3', 'A3'];
  for (let b = 0; tip0 + b * tb < tip1; b++) {
    const t = tip0 + b * tb;
    mix.add('music', t, voice.pluck({ freq: hz(note(tune[b % tune.length]) + 12), duration: 0.4, seed: 200 + b, decay: 0.25, brightness: 0.6 }, sr), { gain: 0.5, pan: b % 2 ? 0.25 : -0.25 });
    if (b % 2 === 0) mix.add('music', t, instrument.bass(note(tune[b % tune.length]) - 12, sr, { decay: 0.3 }), { gain: 0.45 });
  }

  // the pepino taken: squeak + whoosh
  mix.add('sfx', T.grab, voice.tone({ freq: (t: number) => 900 + 2600 * t, length: 0.16, release: 0.05, wave: 'triangle', cutoff: 3000, gain: 0.35 }, sr));
  mix.add('sfx', T.grab + 0.3, whoosh(sr, 0.5, 5), { gain: 0.7 });

  // the lid pops, flies and lands; the scandal stab and the stamp
  mix.add('sfx', T.lid, layer(sr,
    { buffer: voice.thump({ duration: 0.25, seed: 80, from: 520, to: 140, sweep: 0.02, decay: 0.08, click: 1 }, sr) },
    { buffer: wobble(sr, 380, 0.4), gain: 0.5 },
  ), { gain: 0.9 });
  mix.add('sfx', T.lid + 1.09, tok(sr, 420, 81), { gain: 0.9 });
  for (const [n, i] of [['C4', 0], ['E4', 1], ['G4', 2], ['A#4', 3]] as const) mix.add('music', T.lid + 0.25, voice.tone({ freq: hz(note(n)), length: 0.35, release: 0.35, attack: 0.01, wave: 'saw', voices: 3, detune: 10, cutoff: 2400, seed: i, gain: 0.3 }, sr), { gain: 0.6 });
  mix.add('sfx', T.lid + 0.25, voice.thump({ duration: 0.4, seed: 82, from: 160, to: 50, sweep: 0.03, decay: 0.15, click: 0.8 }, sr), { gain: 0.8 });
  mix.add('sfx', at(5) + 0.68, voice.thump({ duration: 0.4, seed: 83, from: 160, to: 50, sweep: 0.03, decay: 0.15, click: 0.8 }, sr), { gain: 0.8 });
  // the paper heart and the polaroids landing
  mix.add('sfx', at(5) + 0.15, paper(sr, 84), { gain: 0.5 });

  // the door closes
  mix.add('sfx', T.doorClose, layer(sr,
    { buffer: voice.thump({ duration: 0.6, seed: 90, from: 80, to: 34, sweep: 0.06, decay: 0.3, click: 0.7 }, sr) },
    { buffer: voice.noise({ duration: 0.3, seed: 91, filter: 'lowpass', freq: 700, decay: 0.08 }, sr), gain: 0.6 },
  ), { gain: 1 });

  // outro: a two-note question and a final chord
  const o = at(11);
  mix.add('music', o, instrument.mallet(note('E5'), sr, { decay: 0.4 }), { gain: 0.4 });
  mix.add('music', o + 0.35, instrument.mallet(note('A5'), sr, { decay: 0.4 }), { gain: 0.4 });
  for (const [n, i] of [['A3', 0], ['C4', 1], ['E4', 2], ['B4', 3]] as const) mix.add('music', end(11) + 0.1 + i * 0.05, instrument.mallet(note(n) + 12, sr, { decay: 0.7 }), { gain: 0.3 });
  // the title letters dropping in
  for (let i = 0; i < 10; i++) mix.add('sfx', 0.08 + i * 0.07, voice.noise({ duration: 0.05, seed: 300 + i, filter: 'bandpass', freq: 2400 + hash(i) * 1500, crackle: 0.8, decay: 0.02 }, sr), { gain: 0.35, pan: -0.6 + i * 0.13 });

  return mix.render({ reverb: { room: 0.45, damp: 0.5, width: 0.8 }, ceiling: -1, fadeIn: 0.05, fadeOut: 0.35 });
}

function tok(sr: number, f: number, seed: number): Float32Array {
  return layer(sr,
    { buffer: voice.thump({ duration: 0.15, seed, from: f * 1.6, to: f, sweep: 0.01, decay: 0.05, click: 0.9 }, sr) },
    { buffer: voice.noise({ duration: 0.05, seed: seed + 1, filter: 'bandpass', freq: f * 4, q: 2, decay: 0.012 }, sr), gain: 0.5 },
  );
}

function wobble(sr: number, f: number, len: number): Float32Array {
  const n = Math.ceil(len * sr), out = new Float32Array(n);
  let ph = 0;
  for (let i = 0; i < n; i++) { const t = i / sr; ph += (f * (1 + 0.35 * Math.sin(30 * t) * Math.exp(-t / 0.2))) / sr; out[i] = Math.sin(2 * Math.PI * ph) * Math.exp(-t / (len * 0.4)) * Math.min(1, t / 0.005); }
  return out;
}

function whoosh(sr: number, len: number, seed: number): Float32Array {
  return voice.noise({ duration: len, seed, filter: 'bandpass', freq: (t: number) => 250 + 2300 * (t / len), q: 1.2, attack: len * 0.6, decay: len * 0.25 }, sr);
}

function paper(sr: number, seed: number): Float32Array {
  return voice.noise({ duration: 0.35, seed, filter: 'bandpass', freq: 3000, q: 0.8, crackle: 0.95, level: (t: number) => Math.sin(Math.min(1, t / 0.35) * Math.PI) * 0.8 }, sr);
}
