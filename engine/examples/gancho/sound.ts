import { type Cue, Mixer, type SoundLog, type Stereo, hz, instrument, layer, note, voice } from '../../src';

interface Host { readonly sound: SoundLog; videoTime(t: number): number; readonly videoLength: number }
interface Marks { coin: number; grab: number; release: number; eyes: number; outro: number }
interface Line { who: string; at: number; dur: number }

/** Chiptune gossip, a game-on rush when the coin drops, and a music-box waltz for the lovers. */
export function mixSoundtrack(host: Host, sr: number, M: Marks, lines: Line[]): Stereo {
  const len = host.videoLength, vt = (t: number) => host.videoTime(t);
  const mix = new Mixer(len, sr).bus('amb', { gain: 0.35, reverb: 0.1 }).bus('music', { gain: 0.42, reverb: 0.18 }).bus('sfx', { gain: 0.9, reverb: 0.2 });

  // ── ambience: the neon hum of a closed arcade ──
  const hum = layer(sr,
    { buffer: voice.tone({ freq: 100, length: len, attack: 0.5, release: 0.5, wave: 'sine' }, sr), gain: 0.18 },
    { buffer: voice.tone({ freq: 200, length: len, attack: 0.5, release: 0.5, wave: 'sine' }, sr), gain: 0.07 },
    { buffer: voice.noise({ duration: len, seed: 3, filter: 'lowpass', freq: 380, level: 0.25 }, sr), gain: 0.5 },
  );
  mix.add('amb', 0, hum, { gain: 0.6 });

  // ── music A: sneaky chiptune gossip (A minor, 124 bpm) until the coin ──
  const beatA = 60 / 124;
  const stopA = vt(M.coin) - 0.9;
  const prog = [note('A2'), note('F2'), note('C3'), note('G2')];
  const melody = [76, 0, 72, 74, 76, 0, 79, 76, 74, 0, 72, 69, 71, 0, 72, 74];
  for (let b = 0, t = 0.05; t < stopA; b++, t = 0.05 + b * beatA / 2) {
    const bar = Math.floor(b / 8) % 4, root = prog[bar];
    const quiet = lines.some(l => (l.who === 'teo' && l.at < t && t < l.at + l.dur)) ? 0.55 : 1;
    if (b % 2 === 0) mix.add('music', t, voice.tone({ freq: hz(root + (b % 4 === 2 ? 12 : 0)), length: beatA * 0.42, release: 0.05, wave: 'square', cutoff: 900 }, sr), { gain: 0.32 * quiet });
    const m = melody[b % 16];
    if (m && Math.floor(b / 16) % 2 === 1) mix.add('music', t, voice.tone({ freq: hz(m - (bar === 1 ? 1 : 0)), length: beatA * 0.28, release: 0.06, wave: 'square', cutoff: 2600 }, sr), { gain: 0.14 * quiet, pan: 0.2 });
    if (m && Math.floor(b / 16) % 2 === 0) mix.add('music', t, instrument.mallet(m, sr, { decay: 0.12 }), { gain: 0.22 * quiet, pan: -0.15 });
    if (b % 2 === 1) mix.add('music', t, voice.noise({ duration: 0.05, seed: b, filter: 'highpass', freq: 7000, decay: 0.025 }, sr), { gain: 0.25 * quiet });
    if (b % 8 === 4) mix.add('music', t, voice.noise({ duration: 0.12, seed: b + 99, filter: 'bandpass', freq: 1800, q: 0.8, decay: 0.06 }, sr), { gain: 0.3 * quiet });
  }

  // ── music B: game on! (from the coin to the drop) ──
  const startB = vt(M.coin) + 0.35, stopB = vt(M.release) + 0.7, beatB = 60 / 156;
  for (let b = 0, t = startB; t < stopB; b++, t = startB + b * beatB / 2) {
    const root = [note('A2'), note('A2'), note('C3'), note('D3')][Math.floor(b / 8) % 4];
    mix.add('music', t, voice.tone({ freq: hz(root + (b % 2 ? 12 : 0)), length: beatB * 0.4, release: 0.04, wave: 'square', cutoff: 1100 }, sr), { gain: 0.3 });
    const arp = [0, 3, 7, 12, 15, 12, 7, 3][b % 8];
    mix.add('music', t, voice.tone({ freq: hz(root + 24 + arp), length: beatB * 0.3, release: 0.04, wave: 'square', cutoff: 3200 }, sr), { gain: 0.11, pan: 0.25 });
    if (b % 2 === 0) mix.add('music', t, voice.thump({ duration: 0.18, seed: b, from: 140, to: 45, sweep: 0.05, decay: 0.12, click: 0.3 }, sr), { gain: 0.45 });
    else mix.add('music', t, voice.noise({ duration: 0.05, seed: b + 7, filter: 'highpass', freq: 8000, decay: 0.02 }, sr), { gain: 0.3 });
  }

  // ── music C: a music-box waltz for Margarita and Gustavo ──
  const startC = vt(M.eyes) + 0.1, beatC = 60 / 92;
  const waltz = [note('C5'), note('E5'), note('G5'), note('A5'), note('G5'), note('E5'), note('F5'), note('A5'), note('C6'), note('B5'), note('G5'), note('E5')];
  const chords = [[note('C3'), note('G3'), note('E4')], [note('A2'), note('E3'), note('C4')], [note('F2'), note('C3'), note('A3')], [note('G2'), note('D3'), note('B3')]];
  for (let b = 0, t = startC; t < len - 0.6; b++, t = startC + b * beatC) {
    const bar = Math.floor(b / 3) % 4;
    if (b % 3 === 0) {
      mix.add('music', t, instrument.bass(chords[bar][0], sr, { decay: 1.2 }), { gain: 0.35 });
      mix.add('music', t, instrument.pad(chords[bar][2], beatC * 3, sr, { cutoff: 900, attack: 0.3 }), { gain: 0.12 });
    } else mix.add('music', t, instrument.harp(chords[bar][1 + (b % 3 === 1 ? 0 : 1)] + 12, sr, { decay: 0.5 }), { gain: 0.16 });
    mix.add('music', t, instrument.musicBox(waltz[b % waltz.length], sr), { gain: 0.3, pan: 0.1 });
  }

  // ── effects from the story's cues ──
  for (const c of host.sound.cues) {
    const t = vt(c.at), g = c.gain;
    const buf = effect(c, sr);
    if (buf) mix.add('sfx', t, buf, { gain: g, pan: c.pan });
  }
  // the motor follows the claw's speed
  const motor = host.sound.track('motor');
  if (motor) {
    const bed = voice.tone({ freq: t => 70 + Math.min(1, motor(t) / 600) * 50, length: len, release: 0.1, wave: 'saw', cutoff: t => 300 + Math.min(1, motor(t) / 500) * 900, seed: 5 }, sr);
    for (let i = 0; i < bed.length; i++) bed[i] *= Math.min(1, motor(i / sr) / 250);
    mix.add('sfx', 0, bed, { gain: 0.22 });
  }

  return mix.render({ reverb: { room: 0.55, damp: 0.5, width: 0.9 }, ceiling: -1.5, fadeIn: 0.2, fadeOut: 0.6 });
}

function effect(c: Cue, sr: number): Float32Array | null {
  const s = c.seed;
  switch (c.name) {
    case 'stinger': return layer(sr,
      { buffer: voice.thump({ duration: 0.5, seed: s, from: 160 * c.pitch, to: 40, sweep: 0.12, decay: 0.3, click: 0.5 }, sr), gain: 0.9 },
      { buffer: voice.noise({ duration: 0.5, seed: s + 1, filter: 'bandpass', freq: t => 300 + t * 6000, q: 1.2, attack: 0.05, decay: 0.2 }, sr), gain: 0.5 },
      { buffer: instrument.chirp(500 * c.pitch, 1400 * c.pitch, 0.18, sr, { vibrato: 40 }), gain: 0.22, delay: 0.02 },
    );
    case 'pop': return layer(sr,
      { buffer: voice.tone({ freq: t => 300 + t * 4000, length: 0.08, release: 0.03, wave: 'sine' }, sr), gain: 0.6 },
      { buffer: instrument.chime(note('E6'), sr, { decay: 0.3 }), gain: 0.35, delay: 0.05 },
      { buffer: instrument.chime(note('B6'), sr, { decay: 0.3 }), gain: 0.25, delay: 0.12 },
    );
    case 'creak': return layer(sr,
      { buffer: voice.tone({ freq: t => 180 - t * 30, length: 1.6, attack: 0.2, release: 0.4, wave: 'saw', cutoff: 700, q: 4, vibrato: { rate: 7, depth: 60 } }, sr), gain: 0.25 },
      { buffer: voice.noise({ duration: 1.8, seed: s, filter: 'bandpass', freq: 900, q: 3, crackle: 0.9, attack: 0.2, decay: 0.8, hold: 0.6 }, sr), gain: 0.4 },
    );
    case 'tug': return layer(sr,
      { buffer: voice.tone({ freq: t => 330 - t * 160, length: 0.25, release: 0.1, wave: 'saw', cutoff: t => 3000 - t * 8000 }, sr), gain: 0.4 },
      { buffer: instrument.bass(note('E2'), sr, { decay: 0.4 }), gain: 0.5 },
      { buffer: voice.tone({ freq: t => 300 - t * 140, length: 0.25, release: 0.1, wave: 'saw', cutoff: t => 3000 - t * 8000 }, sr), gain: 0.35, delay: 0.32 },
    );
    case 'stamp': return layer(sr,
      { buffer: voice.thump({ duration: 0.6, seed: s, from: 120, to: 35, sweep: 0.08, decay: 0.35, click: 0.9, tone: 0.3 }, sr), gain: 1 },
      { buffer: voice.noise({ duration: 0.3, seed: s + 2, filter: 'lowpass', freq: 2500, decay: 0.08 }, sr), gain: 0.6 },
    );
    case 'coin': return layer(sr,
      { buffer: voice.bell({ freq: 2400, duration: 0.6, ratio: 2.76, index: 1.4, decay: 0.18 }, sr), gain: 0.5 },
      { buffer: voice.bell({ freq: 3100, duration: 0.5, ratio: 2.76, index: 1.2, decay: 0.14 }, sr), gain: 0.4, delay: 0.09 },
      { buffer: voice.noise({ duration: 0.45, seed: s, filter: 'bandpass', freq: 3200, q: 2, crackle: 0.8, attack: 0.02, decay: 0.15, hold: 0.15 }, sr), gain: 0.25, delay: 0.12 },
      { buffer: voice.thump({ duration: 0.2, seed: s + 1, from: 900, to: 300, sweep: 0.03, decay: 0.06, click: 0.8 }, sr), gain: 0.4, delay: 0.32 },
    );
    case 'power': return layer(sr,
      ...[note('A4'), note('C5'), note('E5'), note('A5'), note('C6'), note('E6')].map((m, k) => ({ buffer: voice.tone({ freq: hz(m), length: 0.07, release: 0.04, wave: 'square', cutoff: 4000 }, sr), gain: 0.35, delay: k * 0.05 })),
      { buffer: instrument.chime(note('A6'), sr), gain: 0.4, delay: 0.3 },
      { buffer: voice.tone({ freq: t => 200 + t * 900, length: 0.35, release: 0.1, wave: 'saw', cutoff: 2000 }, sr), gain: 0.2 },
    );
    case 'motor': {
      const d = c.data.len ?? 1;
      return voice.tone({ freq: t => 95 + 10 * Math.sin(t * 30), length: d, attack: 0.05, release: 0.1, wave: 'saw', cutoff: 800, vibrato: { rate: 18, depth: 30 } }, sr).map(x => x * 0.5);
    }
    case 'grab': return layer(sr,
      { buffer: voice.thump({ duration: 0.25, seed: s, from: 600, to: 120, sweep: 0.02, decay: 0.08, click: 1 }, sr), gain: 0.8 },
      { buffer: voice.bell({ freq: 1800, duration: 0.3, ratio: 1.41, index: 2, decay: 0.07 }, sr), gain: 0.3 },
    );
    case 'release': return layer(sr,
      { buffer: voice.thump({ duration: 0.25, seed: s, from: 500, to: 160, sweep: 0.02, decay: 0.07, click: 1 }, sr), gain: 0.6 },
      { buffer: instrument.chirp(1300, 300, 0.55, sr, { vibrato: 25 }), gain: 0.3, delay: 0.05 },
    );
    case 'land': return layer(sr,
      { buffer: voice.thump({ duration: 0.35, seed: s, from: 170, to: 60, sweep: 0.06, decay: 0.18, click: 0.2 }, sr), gain: 0.9 },
      { buffer: voice.tone({ freq: t => 220 * (1 + 0.35 * Math.sin(30 * t) * Math.exp(-t / 0.25)), length: 0.45, release: 0.1, wave: 'sine' }, sr), gain: 0.4 },
    );
    case 'eyes': return layer(sr,
      { buffer: voice.tone({ freq: 1320, length: 0.06, release: 0.02, wave: 'square', cutoff: 3000 }, sr), gain: 0.3 },
      { buffer: voice.tone({ freq: 1760, length: 0.06, release: 0.02, wave: 'square', cutoff: 3000 }, sr), gain: 0.3, delay: 0.12 },
    );
    case 'love': return layer(sr,
      ...[note('C5'), note('E5'), note('G5'), note('C6'), note('E6'), note('G6')].map((m, k) => ({ buffer: instrument.harp(m, sr, { decay: 0.8 }), gain: 0.25, delay: k * 0.06 })),
    );
    default: return null;
  }
}
