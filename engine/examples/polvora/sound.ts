import { Mixer, hash, instrument, layer, note, voice, type Stereo } from '../../src';
import type { PolvoraScene } from './main';
import { M } from './marks';
import { BURSTS } from './sky';

/** Verbena groove for the gossip, a dead stop, the show, a sad little brass and a music-box outro. */
export function score(s: PolvoraScene, sr: number): Stereo {
  const L = s.videoLength, mix = new Mixer(L, sr);
  mix.bus('music', { gain: 0.42, reverb: 0.18 }).bus('sfx', { gain: 0.9, reverb: 0.22 }).bus('amb', { gain: 0.5, reverb: 0.3 }).bus('boom', { gain: 0.8, reverb: 0.45 });
  const vt = (t: number) => s.videoTime(t);

  // ---- gossip groove: 126 bpm, D minor, until "¡que nadie se mueva!"
  const beat = 60 / 126, stop = vt(23.02);
  const prog = [[note('D2'), [note('D4'), note('F4'), note('A4')]], [note('A#1'), [note('D4'), note('F4'), note('A#4')]], [note('C2'), [note('E4'), note('G4'), note('C5')]], [note('A1'), [note('C#4'), note('E4'), note('A4')]]] as const;
  const scale = [note('D5'), note('F5'), note('G5'), note('A5'), note('C6'), note('D6')];
  for (let b = 0; b * beat < stop - 0.05; b++) {
    const at = b * beat, chord = prog[Math.floor(b / 8) % 4];
    mix.add('music', at, instrument.bass(chord[0] + (b % 2 ? 7 : 0), sr, { seed: b, decay: 0.35 }), { gain: 0.9 });
    if (b % 2 === 1) mix.add('music', at, voice.noise({ duration: 0.12, seed: 40 + b, filter: 'bandpass', freq: 1900, q: 0.9, decay: 0.07, crackle: 0.3 }, sr), { gain: 0.55 });
    mix.add('music', at + beat / 2, voice.noise({ duration: 0.05, seed: 90 + b, filter: 'highpass', freq: 7000, decay: 0.02 }, sr), { gain: 0.35, pan: 0.3 });
    if (b % 2 === 0) for (const [k, m] of chord[1].entries()) mix.add('music', at + beat / 2 + k * 0.012, instrument.harp(m, sr, { seed: b * 3 + k, decay: 0.5, brightness: 0.6 }), { gain: 0.16, pan: -0.25 });
    // a cheeky mallet riff every other bar
    if (Math.floor(b / 4) % 2 === 1) for (const e of [0, 0.5]) {
      const h = hash(b * 2 + e * 7);
      if (h < 0.35) continue;
      mix.add('music', at + e * beat, instrument.mallet(scale[Math.floor(h * scale.length)], sr, { decay: 0.25 }), { gain: 0.32, pan: 0.2 });
    }
  }
  // tension: heartbeat after the stop
  for (const t of [23.25, 23.62, 23.98]) {
    mix.add('sfx', vt(t), voice.thump({ duration: 0.4, seed: 3, from: 90, to: 45, sweep: 0.05, decay: 0.18 }, sr), { gain: 0.9 });
    mix.add('sfx', vt(t + 0.18), voice.thump({ duration: 0.3, seed: 4, from: 80, to: 42, sweep: 0.05, decay: 0.12 }, sr), { gain: 0.6 });
  }

  // ---- city ambience
  mix.add('amb', 0, voice.noise({ duration: L, seed: 7, filter: 'lowpass', freq: 380, q: 0.5, level: v => 0.08 * (v < vt(M.after) ? 1 : 0.6) }, sr), { gain: 1 });

  // ---- fuses and sparkler, driven by levels
  const fuse = s.sound.track('fuse'), sparkler = s.sound.track('sparkler');
  mix.add('sfx', 0, voice.noise({ duration: L, seed: 11, filter: 'bandpass', freq: 4200, q: 0.9, crackle: 0.9, level: v => fuse(s.sceneTime(v)) * 0.22 }, sr), { gain: 1, pan: -0.1 });
  mix.add('sfx', 0, voice.noise({ duration: L, seed: 12, filter: 'highpass', freq: 3000, q: 0.7, crackle: 0.97, level: v => sparkler(s.sceneTime(v)) * 0.16 }, sr), { gain: 1, pan: 0.25 });

  // ---- match strike + flame
  for (const c of s.sound.named('strike')) {
    mix.add('sfx', vt(c.at) - 0.12, voice.noise({ duration: 0.4, seed: 21, filter: 'bandpass', freq: (t: number) => 1400 + t * 9000, q: 1.2, crackle: 0.92, attack: 0.02, decay: 0.16 }, sr), { gain: 0.9, pan: 0.4 });
    mix.add('sfx', vt(c.at) + 0.05, voice.noise({ duration: 1.2, seed: 22, filter: 'lowpass', freq: 700, q: 0.7, attack: 0.04, decay: 0.5 }, sr), { gain: 0.9, pan: 0.4 });
  }
  for (const c of s.sound.named('ignite')) {
    mix.add('sfx', vt(c.at), voice.noise({ duration: 0.8, seed: 23, filter: 'bandpass', freq: (t: number) => 600 + t * 5000, q: 0.8, attack: 0.01, decay: 0.3 }, sr), { gain: 0.9, pan: 0.3 });
    for (let j = 0; j < 4; j++) mix.add('sfx', vt(c.at) + j * 0.06, voice.bell({ freq: [1568, 1976, 2349, 3136][j], duration: 0.8, ratio: 7.1, index: 1, decay: 0.4 }, sr), { gain: 0.16, pan: 0.3 });
  }
  // ---- the traca
  for (const c of s.sound.named('pop')) {
    mix.add('sfx', vt(c.at), layer(sr,
      { buffer: voice.thump({ duration: 0.18, seed: c.seed, from: 320, to: 70, sweep: 0.02, decay: 0.06, click: 1.2 }, sr), gain: 0.9 },
      { buffer: voice.noise({ duration: 0.12, seed: c.seed + 1, filter: 'highpass', freq: 1500, crackle: 0.8, decay: 0.04 }, sr), gain: 0.8 }), { gain: (c.gain ?? 1) * 0.75, pan: c.pan });
  }
  for (const c of s.sound.named('boomTraca')) {
    mix.add('boom', vt(c.at), voice.thump({ duration: 1.4, seed: 31, from: 160, to: 34, sweep: 0.08, decay: 0.5, click: 1.5, tone: 0.4 }, sr), { gain: 1, pan: -0.4 });
    mix.add('boom', vt(c.at), voice.noise({ duration: 1.5, seed: 32, filter: 'lowpass', freq: (t: number) => 5000 * Math.exp(-t * 3) + 300, q: 0.7, decay: 0.5 }, sr), { gain: 0.7, pan: -0.4 });
  }
  // ---- rocket
  mix.add('sfx', vt(M.launch) - 0.05, layer(sr,
    { buffer: voice.noise({ duration: 1.4, seed: 41, filter: 'bandpass', freq: (t: number) => 500 + t * t * 2400, q: 1.1, attack: 0.05, hold: 1.0, decay: 0.25 }, sr), gain: 1 },
    { buffer: voice.tone({ freq: (t: number) => 520 + t * 1100, length: 1.2, release: 0.2, wave: 'sine', cutoff: 3000 }, sr), gain: 0.12 }), { gain: 0.9 });

  // ---- fireworks
  for (const b of BURSTS) {
    const g = b.depth === 1 ? 1 : b.depth === 0.5 ? 0.3 : 0.22, at = vt(b.t0), pan = (b.x - 540) / 700;
    if (b.trail) mix.add('sfx', at - 0.55, voice.tone({ freq: (t: number) => 900 + t * 1900, length: 0.5, release: 0.05, wave: 'sine' }, sr), { gain: 0.05 * g, pan });
    mix.add('boom', at, voice.thump({ duration: 1.6, seed: Math.round(b.t0 * 10), from: 120, to: 30, sweep: 0.1, decay: b.kind === 'heart' ? 0.8 : 0.5, click: 1, tone: 0.3 }, sr), { gain: (b.kind === 'heart' ? 1.2 : 0.85) * g, pan });
    mix.add('boom', at + 0.05, voice.noise({ duration: 2.2, seed: Math.round(b.t0 * 13), filter: 'highpass', freq: 2500, crackle: 0.96, attack: 0.3, decay: b.kind === 'willow' ? 1.2 : 0.7 }, sr), { gain: 0.28 * g, pan: -pan });
  }
  // ---- twelve chimes
  for (let i = 0; i < 12; i++) mix.add('music', vt(26.3) + i * 0.235, voice.bell({ freq: 233.1, duration: 2.5, ratio: 2.76, index: 2.2, decay: 1.6 }, sr), { gain: 0.42, pan: -0.5 });
  // ---- celebration: D major pad + sparkling arpeggio
  const party = vt(M.sky), after = vt(M.after);
  for (const m of [note('D3'), note('A3'), note('F#4'), note('D5')]) mix.add('music', party, instrument.pad(m, after - party - 0.3, sr, { cutoff: 1600, attack: 0.4, release: 0.5 }), { gain: 0.22 });
  for (let j = 0; j * 0.118 < after - party - 0.3; j++) mix.add('music', party + j * 0.118, instrument.chime([note('D5'), note('F#5'), note('A5'), note('D6'), note('A5'), note('F#5')][j % 6], sr, { decay: 0.4 }), { gain: 0.2, pan: j % 2 ? 0.4 : -0.4 });

  // ---- aftermath: a sad little brass, the late pop, a music-box outro
  [[note('A3'), 0.34], [note('G#3'), 0.34], [note('G3'), 0.34], [note('F#3'), 0.95]].reduce((at, [m, len]) => {
    mix.add('music', at, voice.tone({ freq: 440 * 2 ** ((m - 69) / 12), length: len, release: 0.12, wave: 'saw', voices: 2, detune: 10, cutoff: 900, vibrato: len > 0.5 ? { rate: 5, depth: 30 } : undefined }, sr), { gain: 0.32 });
    return at + len;
  }, vt(M.after) + 0.05);
  mix.add('sfx', vt(M.latePop), voice.thump({ duration: 0.3, seed: 51, from: 260, to: 90, sweep: 0.03, decay: 0.08, click: 0.8 }, sr), { gain: 0.6 });
  mix.add('sfx', vt(M.latePop) + 0.05, voice.noise({ duration: 0.6, seed: 52, filter: 'lowpass', freq: 1200, attack: 0.02, decay: 0.25 }, sr), { gain: 0.45 });
  const outro = vt(34.8), tune = ['D5', 'F#5', 'A5', 'F#5', 'G5', 'E5', 'C#5', 'D5'];
  tune.forEach((n, i) => mix.add('music', outro + i * 0.36, instrument.musicBox(note(n), sr, { decay: 1.2 }), { gain: 0.5, pan: 0.15 }));
  mix.add('music', outro, instrument.pad(note('D4'), 3.6, sr, { cutoff: 900, attack: 0.6, release: 0.8 }), { gain: 0.14 });

  return mix.render({ reverb: { room: 0.62, damp: 0.45, width: 1 }, master: 0, ceiling: -1, fadeIn: 0.02, fadeOut: 0.6 });
}
