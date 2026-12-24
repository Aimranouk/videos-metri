import { type Cue, Mixer, type Stereo, hz, instrument, layer, note, voice } from '../../src';
import type { Line } from './hud';

interface Host { cues: Cue[]; vt(t: number): number; videoLength: number }

/** A harpsichord: two bright plucks an octave apart, short and jangly. */
function harpsi(midi: number, sr: number, seed: number, decay = 0.7): Float32Array {
  return layer(sr,
    { buffer: voice.pluck({ freq: hz(midi), duration: decay * 1.6, seed, decay, brightness: 0.82 }, sr) },
    { buffer: voice.pluck({ freq: hz(midi + 12), duration: decay, seed: seed + 1, decay: decay * 0.6, brightness: 0.9 }, sr), gain: 0.35 },
  );
}

/** Andalusian cadence in D minor: Dm – C – Bb – A, as arpeggios over a walking bass. */
const CHORDS: [string, string[]][] = [
  ['D2', ['D4', 'F4', 'A4', 'D5']],
  ['C2', ['C4', 'E4', 'G4', 'C5']],
  ['A#1', ['A#3', 'D4', 'F4', 'A#4']],
  ['A1', ['A3', 'C#4', 'E4', 'A4']],
];

function cadence(mix: Mixer, sr: number, from: number, to: number, bpm: number, gain: number, seed: number): void {
  const beat = 60 / bpm;
  for (let k = 0, t = from; t < to; k++, t = from + k * beat / 2) {
    const bar = Math.floor(k / 8) % 4, step = k % 8, [bass, tones] = CHORDS[bar];
    if (step % 4 === 0) mix.add('music', t, instrument.bass(note(bass), sr, { decay: 1.2 }), { gain: gain * 0.9 });
    const order = [0, 1, 2, 3, 2, 1, 2, 3];
    mix.add('music', t, harpsi(note(tones[order[step]]), sr, seed + k, 0.55), { gain: gain * (step === 0 ? 0.5 : 0.36), pan: (step % 2 ? 0.25 : -0.25) });
  }
}

export function bandejaSound(host: Host, sr: number, L: Line[], M: Record<string, number>): Stereo {
  const len = host.videoLength, mix = new Mixer(len, sr);
  mix.bus('music', { gain: 0.5, reverb: 0.3 }).bus('sfx', { gain: 0.8, reverb: 0.15 }).bus('air', { gain: 0.25, reverb: 0.1 });
  const v = (t: number): number => host.vt(t);

  // candle crackle and room
  mix.add('air', 0, voice.noise({ duration: len, seed: 3, filter: 'bandpass', freq: 2600, q: 0.6, crackle: 0.6, level: 0.06 }, sr));
  mix.add('air', 0, voice.noise({ duration: len, seed: 4, filter: 'lowpass', freq: 300, level: 0.25 }, sr));

  // A: brisk harpsichord until the polvorón speaks
  cadence(mix, sr, v(0.05), v(M.quiet), 128, 1, 10);
  // B: tension — a low dominant drone and a heartbeat that speeds up
  mix.add('music', v(M.quiet), instrument.pad(note('A1'), M.unwrap - M.quiet, sr, { cutoff: 500, attack: 0.6, release: 0.4 }), { gain: 0.5 });
  for (let t = M.quiet + 0.2, gap = 0.62; t < M.unwrap - 0.1; t += gap, gap *= 0.93) {
    mix.add('sfx', v(t), voice.thump({ duration: 0.4, seed: Math.round(t * 10), from: 90, to: 45, sweep: 0.05, decay: 0.18 }, sr), { gain: 0.45 });
  }
  // the unwrap: tissue tearing and a puff
  mix.add('sfx', v(M.unwrap - 0.05), voice.noise({ duration: 0.7, seed: 21, filter: 'bandpass', freq: t => 1200 + t * 5000, q: 1.2, crackle: 0.95, level: t => Math.sin(Math.min(1, t / 0.6) * Math.PI) * 0.9 }, sr), { gain: 0.8 });
  mix.add('sfx', v(M.unwrap), voice.noise({ duration: 0.6, seed: 22, filter: 'lowpass', freq: t => 3000 - t * 4000, attack: 0.01, decay: 0.25 }, sr), { gain: 0.5 });
  // the gasp: a struck chord
  for (const n of ['D3', 'F3', 'A3', 'D4', 'F4']) mix.add('music', v(M.gasp), harpsi(note(n), sr, 70 + note(n), 1.4), { gain: 0.5 });
  mix.add('sfx', v(M.gasp), voice.thump({ duration: 0.8, seed: 31, from: 140, to: 40, sweep: 0.07, decay: 0.4, click: 0.6 }, sr), { gain: 0.8 });
  // the memory: a little pastoral on a music box, D major
  const tune = ['F#5', 'A5', 'G5', 'F#5', 'E5', 'D5', 'E5', 'F#5', 'D5', 'A4', 'B4', 'C#5', 'D5'];
  tune.forEach((n, i) => mix.add('music', v(M.memory + 0.1 + i * 0.27), instrument.musicBox(note(n), sr, { decay: 0.5 }), { gain: 0.42 }));
  [['D3', 0], ['A2', 1.08], ['G2', 2.16], ['A2', 2.7]].forEach(([n, d]) => mix.add('music', v(M.memory + 0.1 + (d as number)), instrument.harp(note(n as string), sr, { decay: 1.2 }), { gain: 0.4 }));
  mix.add('sfx', v(M.memory + 2.4), layer(sr, ...[96, 100, 103].map((m, i) => ({ buffer: instrument.chime(m, sr), gain: 0.4, delay: i * 0.06 }))), { gain: 0.5 });
  // the hand: heavy steps down
  ['A2', 'G2', 'F2', 'E2'].forEach((n, i) => mix.add('music', v(M.hand + i * 0.42), instrument.bass(note(n), sr, { decay: 0.9 }), { gain: 0.8 }));
  mix.add('sfx', v(M.grab), voice.noise({ duration: 0.3, seed: 41, filter: 'bandpass', freq: 900, q: 1, crackle: 0.8, decay: 0.12 }, sr), { gain: 0.5 });
  mix.add('sfx', v(M.grab + 0.2), voice.noise({ duration: 0.6, seed: 42, filter: 'bandpass', freq: t => 400 + t * 2400, q: 0.9, attack: 0.15, decay: 0.2 }, sr), { gain: 0.5 });
  // CRAC: a crunch, a thump and a broken bell
  mix.add('sfx', v(M.crac), voice.noise({ duration: 0.5, seed: 51, filter: 'bandpass', freq: 2200, q: 0.7, crackle: 1, decay: 0.12 }, sr), { gain: 1.3 });
  mix.add('sfx', v(M.crac), voice.thump({ duration: 0.7, seed: 52, from: 220, to: 50, sweep: 0.04, decay: 0.3, click: 1, tone: 0.4 }, sr), { gain: 1.2 });
  mix.add('sfx', v(M.crac + 0.02), voice.bell({ freq: 1900, duration: 1.2, ratio: 1.41, index: 3, decay: 0.35, indexDecay: 0.1 }, sr), { gain: 0.35 });
  // the tooth bounces on the silver
  for (const [d, g] of [[0.42, 0.8], [0.78, 0.45], [0.98, 0.25]]) mix.add('sfx', v(M.tooth + d), voice.bell({ freq: 3100, duration: 0.4, ratio: 2.7, index: 1.5, decay: 0.08 }, sr), { gain: g, pan: 0.3 });
  for (const c of host.cues.filter(c => c.name === 'thud')) mix.add('sfx', v(c.at), voice.thump({ duration: 0.5, seed: 61, from: 120, to: 50, sweep: 0.05, decay: 0.2, click: 0.4 }, sr), { gain: 0.9, pan: 0.4 });
  // shouts: a whoosh and a shimmer
  for (const l of L.filter(l => l.mode === 'shout')) {
    mix.add('sfx', v(l.at - 0.05), voice.noise({ duration: 0.45, seed: Math.round(l.at * 10), filter: 'bandpass', freq: t => 300 + t * 6000, q: 0.8, attack: 0.12, decay: 0.12 }, sr), { gain: 0.55 });
    mix.add('sfx', v(l.at), layer(sr, ...[88, 93, 95].map((m, i) => ({ buffer: instrument.chime(m, sr, { decay: 0.3 }), gain: 0.3, delay: i * 0.04 }))), { gain: 0.35 });
  }
  // cuts: a soft paper swish
  for (const c of host.cues.filter(c => c.name === 'cut')) mix.add('sfx', v(c.at), voice.noise({ duration: 0.18, seed: c.seed, filter: 'highpass', freq: 3000, crackle: 0.7, decay: 0.05 }, sr), { gain: 0.18 });
  // ending: the cadence again, quicker, landing on D major
  const outro = M.outro - 0.2;
  cadence(mix, sr, v(outro), v(outro) + (60 / 150) * 8, 150, 0.9, 90);
  const fin = v(outro) + (60 / 150) * 8;
  for (const n of ['D2', 'D3', 'F#3', 'A3', 'D4', 'F#4', 'A4']) mix.add('music', fin, harpsi(note(n), sr, 120 + note(n), 1.8), { gain: 0.42 });
  mix.add('sfx', fin, instrument.chime(98, sr), { gain: 0.4 });
  return mix.render({ reverb: { room: 0.7, damp: 0.4, width: 1 }, ceiling: -1, fadeIn: 0.05, fadeOut: 0.5, master: -3 });
}
