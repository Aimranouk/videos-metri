import { Mixer, type Stereo, instrument, layer, note, voice } from '../../src';
import { T } from './main';

interface Cue { name: string; at: number; gain: number; pan: number; seed: number; data?: Record<string, unknown> }

/** Foley, a sneaky pizzicato groove and a smug little music-box ending, all synthesized. */
export function chismeSoundtrack(cues: readonly Cue[], length: number, sr: number, vt: (t: number) => number): Stereo {
  const mix = new Mixer(length, sr)
    .bus('air', { gain: 0.5, reverb: 0.2 })
    .bus('sfx', { gain: 0.9, reverb: 0.12 })
    .bus('voice', { gain: 0.8, reverb: 0.15 })
    .bus('music', { gain: 0.7, reverb: 0.3 });

  // evening city: a low hum and a soft wash
  mix.add('air', 0, voice.noise({ duration: length, seed: 1, filter: 'lowpass', freq: 320, level: 0.22 }, sr));
  mix.add('air', 0, voice.noise({ duration: length, seed: 2, filter: 'bandpass', freq: 1400, q: 0.5, level: t => 0.035 + 0.02 * Math.sin(t * 0.7) }, sr), { gain: 0.6 });
  // crickets in the awkward silence
  const crick = new Float32Array(Math.ceil(3.6 * sr));
  for (let i = 0; i < crick.length; i++) { const t = i / sr, g = Math.max(0, Math.sin(t * 2 * Math.PI * 14)) ** 8 * (Math.sin(t * 2.4) > -0.2 ? 1 : 0); crick[i] = Math.sin(2 * Math.PI * 4400 * t) * g * 0.08; }
  mix.add('air', vt(T.reveal + 0.3), crick, { gain: 0.9, pan: 0.5 });

  const fx: Record<string, (c: Cue) => { bus: string; buf: Float32Array }> = {
    letter: c => ({ bus: 'sfx', buf: layer(sr,
      { buffer: voice.thump({ duration: 0.3, seed: c.seed, from: 240, to: 90, sweep: 0.03, decay: 0.12, click: 0.5 }, sr), gain: 0.7 },
      { buffer: voice.noise({ duration: 0.2, seed: c.seed + 1, filter: 'bandpass', freq: 2400, crackle: 0.9, decay: 0.05 }, sr), gain: 0.4 }) }),
    coo: c => ({ bus: 'voice', buf: coo(c.seed, sr, 1) }),
    hop: c => ({ bus: 'sfx', buf: flaps(c.seed, sr, 3, 0.07) }),
    land: c => ({ bus: 'sfx', buf: layer(sr,
      { buffer: voice.tone({ freq: t => 150 - 30 * Math.min(1, t * 4), length: 0.25, release: 0.4, wave: 'saw', cutoff: t => 1800 * Math.exp(-t * 6) + 200 }, sr), gain: 0.25 },
      { buffer: voice.thump({ duration: 0.2, seed: c.seed, from: 180, to: 70, sweep: 0.02, decay: 0.07, click: 0.3 }, sr), gain: 0.4 }) }),
    pss: c => ({ bus: 'voice', buf: voice.noise({ duration: 0.3, seed: c.seed, filter: 'highpass', freq: 5200, attack: 0.03, decay: 0.12, hold: 0.05 }, sr) }),
    pop: c => ({ bus: 'sfx', buf: layer(sr,
      { buffer: voice.thump({ duration: 0.15, seed: c.seed, from: 900, to: 280, sweep: 0.015, decay: 0.05, click: 1 }, sr), gain: 0.6 },
      { buffer: instrument.chime(note('E6'), sr, { decay: 0.2 }), gain: 0.25 }) }),
    gasp: c => ({ bus: 'voice', buf: layer(sr,
      { buffer: voice.noise({ duration: 0.45, seed: c.seed, filter: 'bandpass', freq: t => 900 + t * 5000, q: 1.2, attack: 0.06, decay: 0.12, hold: 0.08 }, sr), gain: 0.5 },
      { buffer: instrument.chirp(380 * Number(c.data?.pitch ?? 1), 820 * Number(c.data?.pitch ?? 1), 0.18, sr, { vibrato: 40 }), gain: 0.35 }) }),
    shout: c => ({ bus: 'voice', buf: layer(sr,
      { buffer: instrument.chirp(520, 880, 0.35, sr, { vibrato: 70 }), gain: 0.5 },
      { buffer: instrument.chirp(880, 600, 0.3, sr, { vibrato: 90 }), gain: 0.45, delay: 0.36 },
      { buffer: instrument.chirp(600, 950, 0.4, sr, { vibrato: 110 }), gain: 0.45, delay: 0.7 },
      { buffer: voice.thump({ duration: 0.8, seed: c.seed, from: 110, to: 45, sweep: 0.05, decay: 0.45, click: 0.6 }, sr), gain: 0.8 }) }),
    dip: c => ({ bus: 'sfx', buf: layer(sr,
      { buffer: voice.noise({ duration: 0.3, seed: c.seed, filter: 'lowpass', freq: t => 4800 * Math.exp(-t * 9) + 500, decay: 0.1 }, sr), gain: 0.6 },
      { buffer: voice.tone({ freq: t => 600 + t * 2400, length: 0.06, release: 0.03 }, sr), gain: 0.2, delay: 0.05 }) }),
    gulp: c => ({ bus: 'sfx', buf: layer(sr,
      { buffer: voice.tone({ freq: t => 320 * Math.exp(-t * 7) + 90, length: 0.16, release: 0.06, wave: 'sine' }, sr), gain: 0.8 },
      { buffer: voice.thump({ duration: 0.2, seed: c.seed, from: 140, to: 60, sweep: 0.03, decay: 0.08 }, sr), gain: 0.5 }) }),
    catland: c => ({ bus: 'sfx', buf: voice.thump({ duration: 0.25, seed: c.seed, from: 120, to: 50, sweep: 0.03, decay: 0.09, click: 0.15 }, sr) }),
    lick: c => ({ bus: 'sfx', buf: voice.noise({ duration: 0.12, seed: c.seed, filter: 'bandpass', freq: 2600, q: 1.5, crackle: 0.6, attack: 0.01, decay: 0.04 }, sr) }),
    burp: c => ({ bus: 'voice', buf: layer(sr,
      { buffer: voice.tone({ freq: t => 92 - 18 * t, length: 0.6, release: 0.15, attack: 0.02, wave: 'saw', voices: 2, detune: 30, cutoff: 650, q: 2.5, vibrato: { rate: 24, depth: 90 } }, sr), gain: 1 },
      { buffer: voice.noise({ duration: 0.7, seed: c.seed, filter: 'lowpass', freq: 380, attack: 0.02, decay: 0.2, hold: 0.3 }, sr), gain: 0.6 }) }),
    bone: () => ({ bus: 'sfx', buf: layer(sr,
      { buffer: voice.bell({ freq: 1900, duration: 0.25, ratio: 2.3, index: 1.5, decay: 0.05 }, sr), gain: 0.4 },
      { buffer: voice.bell({ freq: 1300, duration: 0.25, ratio: 2.9, index: 1.2, decay: 0.04 }, sr), gain: 0.3, delay: 0.05 }) }),
    flap: c => ({ bus: 'sfx', buf: flaps(c.seed, sr, 9, 0.065) }),
    mrrp: () => ({ bus: 'voice', buf: layer(sr,
      { buffer: instrument.chirp(360, 560, 0.22, sr, { vibrato: 35, cutoff: 2000 }), gain: 0.6 },
      { buffer: instrument.chirp(560, 470, 0.12, sr, { cutoff: 2000 }), gain: 0.5, delay: 0.22 }) }),
  };
  for (const c of cues) {
    const r = fx[c.name]?.(c);
    if (r) mix.add(r.bus, vt(c.at), r.buf, { gain: c.gain, pan: c.pan });
  }
  // a few coos through the gossip
  for (const [at, pan] of [[5.4, 0.6], [10.9, 0.2], [18.6, 0.4]] as const) mix.add('voice', vt(at), coo(Math.round(at * 10), sr, 0.9), { gain: 0.35, pan });

  score(mix, sr, vt);
  return mix.render({ reverb: { room: 0.6, damp: 0.5, width: 1 }, master: 3, ceiling: -1, fadeIn: 0.3, fadeOut: 0.6 });
}

function coo(seed: number, sr: number, pitch: number): Float32Array {
  return layer(sr,
    { buffer: voice.tone({ freq: t => (330 - t * 120) * pitch, length: 0.12, release: 0.05, wave: 'triangle', cutoff: 1100, vibrato: { rate: 9, depth: 25 }, seed }, sr), gain: 0.7 },
    { buffer: voice.tone({ freq: t => (300 - t * 90) * pitch, length: 0.38, release: 0.1, wave: 'triangle', cutoff: 900, vibrato: { rate: 7, depth: 30 }, seed: seed + 1 }, sr), gain: 0.8, delay: 0.17 });
}

function flaps(seed: number, sr: number, n: number, gap: number): Float32Array {
  const parts = [];
  for (let i = 0; i < n; i++) parts.push({ buffer: voice.noise({ duration: 0.12, seed: seed + i, filter: 'bandpass', freq: 900 + (i % 3) * 200, q: 0.7, crackle: 0.4, attack: 0.005, decay: 0.04 }, sr), gain: 0.8 - i * 0.03, delay: i * gap });
  return layer(sr, ...parts);
}

/** Music: a title sting, a tiptoeing pizzicato groove under the gossip, a stinger, silence, chaos, a smug cadence. */
function score(mix: Mixer, sr: number, vt: (t: number) => number): void {
  const beat = 60 / 118;
  // title ditty
  ['D5', 'F5', 'A5', 'D6'].forEach((n, i) => mix.add('music', 0.35 + i * 0.14, instrument.mallet(note(n), sr), { gain: 0.35 }));
  // sneaky groove from the spy shot to the shout
  const g0 = vt(T.spy), g1 = vt(T.shout);
  const bass = ['D2', 'F2', 'A2', 'G#2', 'A2', 'F2', 'E2', 'C#2'];
  const tune = ['A4', null, 'A#4', 'A4', null, 'F4', null, 'E4', 'F4', null, 'A4', null, 'D5', 'C#5', null, null];
  for (let i = 0; g0 + i * beat < g1 - 0.05; i++) {
    const at = g0 + i * beat;
    mix.add('music', at, instrument.bass(note(bass[i % bass.length]), sr, { decay: 0.35 }), { gain: 0.9 });
    if (i % 2 === 1) mix.add('music', at, voice.noise({ duration: 0.08, seed: 900 + i, filter: 'highpass', freq: 7000, decay: 0.02 }, sr), { gain: 0.25, pan: 0.3 });
    for (const half of [0, 1]) {
      const n = tune[(i * 2 + half) % tune.length];
      if (n && i >= 4) mix.add('music', at + half * beat / 2, instrument.harp(note(n), sr, { decay: 0.25, brightness: 0.6 }), { gain: 0.32, pan: -0.25 });
    }
  }
  // stinger on the shout
  const s = vt(T.shout + 0.1);
  for (const n of ['D3', 'F3', 'A3', 'D4']) mix.add('music', s, instrument.pad(note(n), 1.4, sr, { attack: 0.02, release: 0.8, cutoff: 1800 }), { gain: 0.28 });
  for (const n of ['D6', 'F6', 'A6']) mix.add('music', s, instrument.chime(note(n), sr, { decay: 0.5 }), { gain: 0.25 });
  mix.add('music', s, voice.noise({ duration: 1.6, seed: 77, filter: 'highpass', freq: 4500, attack: 0.005, decay: 0.6 }, sr), { gain: 0.35 });
  // panic arpeggio as they flee
  const f = vt(T.flee);
  for (let i = 0; i < 12; i++) mix.add('music', f + i * 0.085, instrument.harp(note(['D5', 'F5', 'A5', 'C6', 'A5', 'F5'][i % 6]) + (i >= 6 ? 12 : 0), sr, { decay: 0.2, brightness: 0.7 }), { gain: 0.28, pan: Math.sin(i) * 0.5 });
  // smug ending
  const e = vt(T.smug + 0.3);
  ['A4', 'G4', 'F4', 'E4', 'D4'].forEach((n, i) => mix.add('music', e + i * 0.42 + (i === 4 ? 0.3 : 0), instrument.musicBox(note(n), sr, { decay: i === 4 ? 1.2 : 0.5 }), { gain: 0.45 }));
  mix.add('music', e + 2.0, instrument.bass(note('D2'), sr, { decay: 1.6 }), { gain: 0.7 });
  for (const n of ['D3', 'A3', 'F4']) mix.add('music', e + 2.0, instrument.pad(note(n), 1.2, sr, { release: 1 }), { gain: 0.16 });
}
