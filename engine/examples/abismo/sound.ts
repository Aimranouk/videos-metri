import { type Cue, Mixer, type Stereo, hash, instrument, layer, note, voice } from '../../src';

/** Times (video seconds) that shape the score. */
export interface ScoreMarks { fieldAt: number; emergeAt: number; revealAt: number; shoutAt: number; factAt: number; loveAt: number; end: number }

const bubble = (sr: number, seed: number, k = 1) => voice.tone({ freq: t => 260 * k + 900 * k * Math.min(1, t / 0.07), length: 0.06, release: 0.03, attack: 0.004, wave: 'sine', seed, gain: 0.6 }, sr);
const whoosh = (sr: number, seed: number) => voice.noise({ duration: 0.45, seed, filter: 'bandpass', freq: t => 300 + 2600 * Math.min(1, t / 0.3), q: 1.2, level: t => Math.sin(Math.min(1, t / 0.45) * Math.PI) ** 2 }, sr);

export function score(sr: number, length: number, cues: Cue[], m: ScoreMarks): Stereo {
  const mix = new Mixer(length, sr)
    .bus('air', { gain: 0.55, reverb: 0.3 })
    .bus('sfx', { gain: 0.8, reverb: 0.25 })
    .bus('music', { gain: 0.55, reverb: 0.35 });

  // deep-sea hum all along, swelling slowly
  mix.add('air', 0, voice.noise({ duration: length, seed: 3, filter: 'lowpass', freq: 160, q: 0.9, level: t => 0.6 + 0.3 * Math.sin(t * 0.7) }, sr), { gain: 0.9 });
  mix.add('air', 0, voice.noise({ duration: length, seed: 4, filter: 'bandpass', freq: t => 600 + 200 * Math.sin(t * 0.3), q: 3, level: 0.08 }, sr), { gain: 0.6, pan: 0.3 });

  // news sting
  const sting = [note('D5'), note('F5'), note('A5')];
  sting.forEach((n, i) => mix.add('music', 0.02 + i * 0.14, instrument.mallet(n, sr), { gain: 0.7 }));
  for (const n of [note('D4'), note('A4'), note('D5'), note('F5')]) mix.add('music', 0.48, instrument.chime(n, sr, { decay: 0.7 }), { gain: 0.28 });
  mix.add('sfx', 0.46, voice.thump({ duration: 0.6, seed: 5, from: 140, to: 45, sweep: 0.12, decay: 0.2, click: 0.6 }, sr), { gain: 0.9 });

  // news bed (studio) and suspense (trench) until Lumi appears
  const beat = 60 / 116;
  const bassA = ['D2', 'D2', 'F2', 'A1'], bassB = ['D2', 'C2', 'A#1', 'A1'];
  for (let k = 0, t = 0.62; t < m.emergeAt - 0.1; k++, t += beat / 2) {
    const inField = t >= m.fieldAt;
    if (!inField || k % 2 === 0) {
      const seq = inField ? bassB : bassA;
      mix.add('music', t, instrument.bass(note(seq[Math.floor(k / (inField ? 4 : 2)) % 4]), sr, { decay: 0.5 }), { gain: inField ? 0.55 : 0.5 });
    }
    if (k % 2 === 1) mix.add('music', t, voice.noise({ duration: 0.05, seed: 100 + k, filter: 'highpass', freq: 7000, decay: 0.015 }, sr), { gain: inField ? 0.12 : 0.22, pan: 0.4 });
    if (inField && k % 8 === 5) mix.add('music', t, instrument.harp(note(['A4', 'F4', 'E4', 'D4'][Math.floor(k / 8) % 4]), sr, { decay: 0.4, brightness: 0.3 }), { gain: 0.35, pan: -0.3 });
  }
  mix.add('music', 0.6, instrument.pad(note('D3'), m.fieldAt - 0.6, sr, { cutoff: 700 }), { gain: 0.12 });
  mix.add('music', m.fieldAt, instrument.pad(note('A2'), m.emergeAt - m.fieldAt, sr, { cutoff: 500 }), { gain: 0.16 });

  // the reveal: dun, dun, DUN
  [[0, 'D3', 0.22], [0.24, 'C#3', 0.22], [0.5, 'C3', 1.1]].forEach(([d, n, l], i) => {
    mix.add('music', m.revealAt + (d as number), voice.tone({ freq: 440 * 2 ** ((note(n as string) - 69) / 12), length: l as number, release: 0.4, attack: 0.01, wave: 'saw', voices: 3, detune: 12, cutoff: 900, seed: 30 + i }, sr), { gain: 0.5 });
    mix.add('sfx', m.revealAt + (d as number), voice.thump({ duration: 0.5, seed: 40 + i, from: 90, to: 40, sweep: 0.2, decay: 0.25 }, sr), { gain: 0.7 });
  });

  // the shout: crash
  mix.add('sfx', m.shoutAt, layer(sr,
    { buffer: voice.thump({ duration: 0.8, seed: 50, from: 160, to: 38, sweep: 0.1, decay: 0.3, click: 0.8 }, sr) },
    { buffer: voice.noise({ duration: 0.9, seed: 51, filter: 'lowpass', freq: t => 5000 - 4400 * Math.min(1, t / 0.6), decay: 0.25 }, sr), gain: 0.6 },
  ), { gain: 1 });

  // science bit: a curious little mallet figure
  const sci = ['D5', 'F#5', 'A5', 'F#5', 'E5', 'G5', 'B5', 'G5'];
  for (let i = 0; i < 14; i++) mix.add('music', m.factAt + 0.1 + i * beat / 2, instrument.mallet(note(sci[i % sci.length]), sr, { decay: 0.18 }), { gain: 0.3, pan: i % 2 ? 0.3 : -0.3 });

  // love: music box waltz in D major to the end
  const tune = ['A5', 'F#5', 'D5', 'E5', 'F#5', 'G5', 'F#5', 'E5', 'D5', 'B4', 'D5', 'A5', 'F#5', 'D6'];
  for (let i = 0; i < tune.length; i++) mix.add('music', m.loveAt + 0.15 + i * 0.4, instrument.musicBox(note(tune[i]), sr), { gain: 0.42 });
  for (const [k, n] of [[0, 'D3'], [1, 'G2'], [2, 'A2'], [3, 'D3']] as const) mix.add('music', m.loveAt + k * 1.6, instrument.pad(note(n), 1.6, sr, { cutoff: 900 }), { gain: 0.14 });
  for (let i = 0; i < 5; i++) mix.add('sfx', m.loveAt + 0.05 + i * 0.07, instrument.chime(note('D6') + [0, 4, 7, 12, 16][i], sr), { gain: 0.25 });

  // effects from the simulation
  for (const c of cues) {
    if (c.name === 'cut') mix.add('sfx', c.at, whoosh(sr, c.seed), { gain: 0.35 * c.gain, pan: c.pan });
    if (c.name === 'glitch') mix.add('sfx', c.at, voice.noise({ duration: 0.22, seed: c.seed, filter: 'bandpass', freq: 2400, q: 0.6, crackle: 0.9, decay: 0.08 }, sr), { gain: 0.45 });
    if (c.name === 'bubble') mix.add('sfx', c.at, bubble(sr, c.seed, c.pitch), { gain: 0.16 * c.gain, pan: c.pan });
    if (c.name === 'burst') for (let i = 0; i < 9; i++) mix.add('sfx', c.at + hash(c.seed + i) * 0.4, bubble(sr, c.seed + i, 0.7 + hash(c.seed * 3 + i)), { gain: 0.25, pan: hash(i) - 0.5 });
    if (c.name === 'emerge') mix.add('sfx', c.at, layer(sr,
      { buffer: whoosh(sr, c.seed) },
      { buffer: voice.thump({ duration: 0.4, seed: c.seed, from: 80, to: 40, sweep: 0.15, decay: 0.2 }, sr), gain: 0.7 },
    ), { gain: 0.8 });
    if (c.name === 'pop') mix.add('sfx', c.at, voice.tone({ freq: t => 500 + 700 * Math.min(1, t / 0.08) + 60 * Math.sin(t * 60), length: 0.12, release: 0.08, wave: 'sine' }, sr), { gain: 0.3 });
  }

  return mix.render({ reverb: { room: 0.75, damp: 0.4, width: 1 }, master: -3, ceiling: -1.5, fadeIn: 0.05, fadeOut: 0.8 });
}
