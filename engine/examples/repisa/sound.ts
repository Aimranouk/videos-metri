import { Mixer, type SoundLog, type Stereo, instrument, layer, note, tempo, voice } from '../../src';
import type { Line } from './hud';

interface Marks { open: number; matchIn: number; ignite: number; tag: number; drop: number }

/** Effects from the cues plus a tiptoeing gossip score; voices are mixed in later, outside the scene. */
export function score(sound: SoundLog, length: number, sr: number, L: readonly Line[], M: Marks): Stereo {
  const mix = new Mixer(length, sr).bus('sfx', { gain: 0.8, reverb: 0.12 }).bus('music', { gain: 0.42, reverb: 0.22 }).bus('bed', { gain: 0.5 });

  // ---- effects ----
  for (const c of sound.cues) {
    const at = c.at, s = c.seed, pan = c.pan;
    switch (c.name) {
      case 'drip':
        mix.add('sfx', at, layer(sr,
          { buffer: voice.bell({ freq: 1500 * c.pitch, duration: 0.25, ratio: 2.1, index: 0.6, decay: 0.05 }, sr), gain: 0.35 },
          { buffer: voice.tone({ freq: t => 700 * c.pitch + 2600 * t, length: 0.04, release: 0.03, wave: 'sine' }, sr), gain: 0.25 }), { pan });
        break;
      case 'boing':
        mix.add('sfx', at, layer(sr,
          { buffer: voice.tone({ freq: t => 260 + 140 * Math.sin(32 * t) * Math.exp(-t / 0.28) + 180 * t, length: 0.45, release: 0.1, wave: 'triangle', cutoff: 2500 }, sr), gain: 0.5 },
          { buffer: voice.thump({ duration: 0.3, seed: s, from: 180, to: 70, sweep: 0.05, decay: 0.12 }, sr), gain: 0.5 }), { pan });
        break;
      case 'boom':
        mix.add('sfx', at, layer(sr,
          { buffer: voice.thump({ duration: 0.9, seed: s, from: 140, to: 38, sweep: 0.12, decay: 0.35, click: 0.6, tone: 0.3 }, sr), gain: 0.9 },
          { buffer: voice.noise({ duration: 0.6, seed: s + 1, filter: 'lowpass', freq: t => 4000 * Math.exp(-t * 6) + 300, decay: 0.2 }, sr), gain: 0.4 }));
        break;
      case 'gasp':
        mix.add('sfx', at, voice.noise({ duration: 0.5, seed: s, filter: 'bandpass', freq: t => 600 + 2400 * t, q: 1.2, attack: 0.12, decay: 0.15 }, sr), { gain: 0.35 });
        mix.add('sfx', at + 0.05, instrument.chime(note('A6'), sr), { gain: 0.25 });
        break;
      case 'cut':
        mix.add('sfx', at - 0.12, voice.noise({ duration: 0.35, seed: s, filter: 'bandpass', freq: t => 300 + 6000 * t, q: 1.1, attack: 0.09, decay: 0.06 }, sr), { gain: 0.22 * c.gain });
        break;
      case 'strike':
        mix.add('sfx', at, voice.noise({ duration: 0.5, seed: s, filter: 'bandpass', freq: 3200, q: 0.9, crackle: 0.9, level: t => Math.min(1, t / 0.05) * Math.exp(-t / 0.18) }, sr), { gain: 0.6, pan });
        mix.add('sfx', at + 0.12, voice.noise({ duration: 1.2, seed: s + 3, filter: 'lowpass', freq: 900, attack: 0.1, decay: 0.6 }, sr), { gain: 0.25, pan });
        break;
      case 'ignite':
        mix.add('sfx', at, voice.noise({ duration: 1.2, seed: s, filter: 'lowpass', freq: t => 300 + 3000 * Math.exp(-t * 3), attack: 0.03, decay: 0.45 }, sr), { gain: 0.7, pan });
        for (const [i, n] of ['D5', 'F#5', 'A5', 'D6'].entries()) mix.add('sfx', at + 0.1 + i * 0.05, instrument.musicBox(note(n), sr), { gain: 0.35 });
        break;
      case 'tag':
        mix.add('sfx', at, voice.pluck({ freq: 1900, duration: 0.5, seed: s, decay: 0.15, brightness: 0.8 }, sr), { gain: 0.5, pan });
        mix.add('sfx', at, voice.noise({ duration: 0.2, seed: s + 1, filter: 'bandpass', freq: 4000, crackle: 0.95, decay: 0.08 }, sr), { gain: 0.3, pan });
        break;
      case 'pop':
        mix.add('sfx', at, voice.thump({ duration: 0.2, seed: s, from: 900, to: 300, sweep: 0.02, decay: 0.05, click: 1 }, sr), { gain: 0.8, pan });
        break;
      case 'toc':
        mix.add('sfx', at, layer(sr,
          { buffer: instrument.mallet(note('C7'), sr, { decay: 0.06 }), gain: 0.7 },
          { buffer: voice.thump({ duration: 0.12, seed: s, from: 1400, to: 600, sweep: 0.01, decay: 0.03, click: 1 }, sr), gain: 0.5 }), { gain: c.gain, pan });
        break;
    }
  }
  // candle crackle bed
  const fire = sound.track('fire');
  if (M.ignite < length) {
    mix.add('bed', M.ignite, voice.noise({ duration: length - M.ignite, seed: 9, filter: 'bandpass', freq: 2400, q: 0.7, crackle: 0.92, level: t => 0.12 * fire(M.ignite + t) }, sr));
  }

  // ---- score: D dorian tiptoe, a suspense drop, warm return ----
  const beat = tempo(118, 0.15), quiet = L[6].at - 0.1, back = M.ignite + 0.9;
  const bassLine = ['D2', 'D2', 'A1', 'A1', 'F2', 'F2', 'C2', 'G1'];
  const melody = ['D5', '', 'F5', 'A5', '', 'G5', 'F5', '', 'E5', 'F5', '', 'D5', 'C5', '', 'D5', ''];
  for (let b = 0; beat(b) < length; b++) {
    const t = beat(b), inA = t < quiet, inC = t > back && t < M.drop - 0.05;
    if (!inA && !inC) continue;
    const g = inC ? 0.65 : 1;
    if (b % 2 === 0) mix.add('music', t, instrument.bass(note(bassLine[(b >> 1) % 8]), sr, { seed: b }), { gain: 0.9 * g });
    const m = melody[b % 16];
    if (m && inA) mix.add('music', t, instrument.mallet(note(m), sr, { decay: 0.12 }), { gain: 0.42, pan: 0.15 });
    if (inC && b % 2 === 1) mix.add('music', t, instrument.harp(note(['D5', 'F#5', 'A5', 'E5'][(b >> 1) % 4]), sr, { seed: b }), { gain: 0.4, pan: -0.15 });
    // offbeat tick
    mix.add('music', beat(b + 0.5), voice.noise({ duration: 0.05, seed: b, filter: 'highpass', freq: 7000, decay: 0.02 }, sr), { gain: 0.2 * g, pan: 0.3 });
    if (b % 4 === 2) mix.add('music', t, voice.noise({ duration: 0.12, seed: b + 5, filter: 'bandpass', freq: 1800, q: 1.5, decay: 0.05 }, sr), { gain: 0.25 * g });
  }
  // suspense: a low pad and a ticking clock while the match comes down
  mix.add('music', quiet, instrument.pad(note('D3'), M.ignite - quiet, sr, { cutoff: 700, attack: 0.6 }), { gain: 0.5 });
  mix.add('music', quiet, instrument.pad(note('A3'), M.ignite - quiet, sr, { cutoff: 700, attack: 0.9 }), { gain: 0.35 });
  for (let t = M.open; t < M.ignite; t += 0.5) mix.add('music', t, instrument.musicBox(note(t < M.matchIn ? 'A5' : 'D6'), sr, { decay: 0.2 }), { gain: 0.22 });
  // ending sting after the flower falls
  const endAt = L[12].at;
  for (const [i, n] of ['D5', 'F5', 'A5', 'C6', 'D6'].entries()) mix.add('music', endAt + i * 0.11, instrument.musicBox(note(n), sr), { gain: 0.5 });
  mix.add('music', endAt + 0.6, instrument.pad(note('D4'), 2.4, sr, { cutoff: 1200 }), { gain: 0.4 });
  return mix.render({ reverb: { room: 0.6, damp: 0.5 }, ceiling: -1, fadeIn: 0.05, fadeOut: 0.8 });
}
