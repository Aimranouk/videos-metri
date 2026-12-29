import { Mixer, type Stage, type Stereo, instrument, layer, tempo, voice } from '../../src';
import type { Line } from './hud';

interface Marks { lines: Line[]; tear: number; S: number; stamp: number; thr: number; land: number }

/** Effects from the cues, plus a sneaky swing for the gossip and a music-box waltz for the romance. */
export function buildSoundtrack(stage: Stage, sr: number, m: Marks): Stereo {
  const mix = new Mixer(stage.videoLength, sr)
    .bus('sfx', { gain: 0.9, reverb: 0.12 })
    .bus('music', { gain: 0.42, reverb: 0.22 })
    .bus('air', { gain: 0.3, reverb: 0.1 });
  const L = (i: number) => m.lines[i].at, at = (t: number) => stage.videoTime(t);

  for (const c of stage.sound.cues) {
    const t = at(c.at), g = c.gain, s = c.seed;
    switch (c.name) {
      case 'cut':
        mix.add('sfx', t - 0.08, voice.noise({ duration: 0.25, seed: s, filter: 'bandpass', freq: x => 400 + x * 9000, q: 1.2, attack: 0.08, decay: 0.08 }, sr), { gain: 0.25 * g });
        break;
      case 'drop':
        mix.add('sfx', t - 0.25, voice.noise({ duration: 0.3, seed: s, filter: 'bandpass', freq: x => 3000 - x * 6000, q: 1, attack: 0.15, decay: 0.08, crackle: 0.6 }, sr), { gain: 0.35 });
        mix.add('sfx', t, layer(sr, { buffer: voice.thump({ duration: 0.25, seed: s, from: 180, to: 60, sweep: 0.04, decay: 0.08, click: 0.6 }, sr) }, { buffer: voice.noise({ duration: 0.2, seed: s + 1, filter: 'highpass', freq: 2000, decay: 0.05, crackle: 0.9 }, sr), gain: 0.5 }), { gain: 0.8 * g });
        break;
      case 'dun':
        [0, 0.22, 0.48].forEach((d, i) => mix.add('sfx', t + d, voice.thump({ duration: 0.9, seed: s + i, from: 140 - i * 20, to: 42 - i * 6, sweep: 0.12, decay: i === 2 ? 0.6 : 0.22, click: 0.4, tone: 0.5 }, sr), { gain: 0.7 + i * 0.15 }));
        mix.add('music', t + 0.48, layer(sr, ...[38, 41, 44].map(n => ({ buffer: instrument.pad(n, 0.4, sr, { cutoff: 1400, attack: 0.01, release: 0.6 }), gain: 0.5 }))), { gain: 0.9 });
        break;
      case 'boing':
        mix.add('sfx', t + 0.05, voice.tone({ freq: x => 300 * (1 + 0.35 * Math.sin(40 * x) * Math.exp(-x / 0.3)) + x * 600, length: 0.4, release: 0.1, wave: 'sine' }, sr), { gain: 0.35, pan: 0.4 });
        break;
      case 'sniff':
        [0, 0.28, 0.5].forEach((d, i) => mix.add('sfx', t + d, voice.noise({ duration: 0.22, seed: s + i, filter: 'bandpass', freq: 1800 + i * 300, q: 2, attack: 0.05, decay: 0.08 }, sr), { gain: 0.35, pan: 0.3 }));
        break;
      case 'kiss':
        mix.add('sfx', t, layer(sr, { buffer: voice.noise({ duration: 0.12, seed: s, filter: 'bandpass', freq: 3200, q: 3, decay: 0.02 }, sr) }, { buffer: voice.tone({ freq: x => 900 + x * 3000, length: 0.06, release: 0.03, wave: 'sine' }, sr), gain: 0.4 }), { gain: 0.6 });
        break;
      case 'glow':
        [86, 90, 93, 98].forEach((n, i) => mix.add('music', t + i * 0.09, instrument.chime(n, sr), { gain: 0.25 }));
        break;
      case 'write':
        for (let i = 0; i < 12; i++) mix.add('sfx', t + 0.1 + i * 0.13, voice.noise({ duration: 0.1, seed: s + i, filter: 'bandpass', freq: 4200 + (i % 3) * 600, q: 1.5, attack: 0.02, decay: 0.05, crackle: 0.7 }, sr), { gain: 0.12 });
        break;
      case 'tear':
        mix.add('sfx', t, voice.noise({ duration: 0.7, seed: s, filter: 'bandpass', freq: x => 800 + Math.sin(x * 4.5) * 2200 + 1500, q: 1, crackle: 0.97, level: x => Math.sin(Math.min(1, x / 0.6) * Math.PI) }, sr), { gain: 0.7 * g });
        break;
      case 'click':
        mix.add('sfx', t, voice.thump({ duration: 0.08, seed: s, from: 2400, to: 1200, sweep: 0.01, decay: 0.02, click: 1 }, sr), { gain: 0.3, pan: 0.1 });
        break;
      case 'creak':
        mix.add('sfx', t, voice.tone({ freq: x => 180 + Math.sin(x * 23) * 40 + x * 120, length: 0.7, release: 0.1, wave: 'saw', cutoff: 1400, q: 4 }, sr), { gain: 0.12, pan: -0.3 });
        mix.add('sfx', t, voice.noise({ duration: 0.7, seed: s, filter: 'bandpass', freq: 900, q: 6, crackle: 0.9, attack: 0.1, decay: 0.4 }, sr), { gain: 0.25, pan: -0.3 });
        break;
      case 'stamp':
        mix.add('sfx', t, layer(sr,
          { buffer: voice.thump({ duration: 0.5, seed: s, from: 160, to: 45, sweep: 0.05, decay: 0.2, click: 1, tone: 0.3 }, sr) },
          { buffer: voice.noise({ duration: 0.3, seed: s + 1, filter: 'lowpass', freq: 1800, decay: 0.06 }, sr), gain: 0.6 }), { gain: 1 });
        break;
      case 'throw':
        mix.add('sfx', t, voice.noise({ duration: 0.8, seed: s, filter: 'bandpass', freq: x => 300 + x * 3500, q: 1.4, attack: 0.3, decay: 0.2 }, sr), { gain: 0.55, pan: 0.2 });
        break;
      case 'clang':
        mix.add('sfx', t, layer(sr,
          { buffer: voice.bell({ freq: 420, duration: 1.4, ratio: 2.76, index: 3, decay: 0.45 }, sr), gain: 0.5 },
          { buffer: voice.bell({ freq: 637, duration: 1.0, ratio: 3.1, index: 2, decay: 0.3 }, sr), gain: 0.3 },
          { buffer: voice.thump({ duration: 0.4, seed: s, from: 200, to: 70, sweep: 0.05, decay: 0.15, click: 0.8 }, sr), gain: 0.7 }), { gain: 0.9, pan: 0.45 });
        break;
      case 'hearts':
        [77, 81, 84, 89, 93].forEach((n, i) => mix.add('music', t + i * 0.07, instrument.chime(n, sr, { decay: 0.6 }), { gain: 0.35, pan: 0.3 }));
        mix.add('sfx', t, voice.tone({ freq: x => 250 + x * 900, length: 0.35, release: 0.1, wave: 'triangle', vibrato: { rate: 14, depth: 60 } }, sr), { gain: 0.25 });
        break;
    }
  }

  // ---- score
  const beat = tempo(118, 0.1, 0.32), spb = 60 / 118;
  const prog: number[][] = [[38, 41, 45, 37], [43, 46, 50, 44], [45, 49, 52, 37], [38, 45, 41, 37]];
  const chords: number[][] = [[62, 65, 69], [62, 67, 70], [61, 64, 67, 69], [62, 65, 69]];
  const groove = (from: number, to: number, mallets: boolean, hats: number) => {
    for (let b = Math.ceil((from - 0.1) / spb); ; b++) {
      const t0 = beat(b);
      if (t0 >= to) break;
      if (t0 < from) continue;
      const bar = Math.floor(b / 4) % 4, k = b % 4;
      mix.add('music', at(t0), instrument.bass(prog[bar][k], sr, { decay: 0.5 }), { gain: 0.55 });
      if (mallets && (k === 1 || k === 3)) chords[bar].forEach((n, i) => mix.add('music', at(beat(b + 0.5)), instrument.mallet(n, sr, { decay: 0.18 }), { gain: 0.13, pan: -0.3 + i * 0.3 }));
      if (hats > 0) for (const h of [0, 0.5]) mix.add('air', at(beat(b + h)), voice.noise({ duration: 0.05, seed: b * 2 + h * 7, filter: 'highpass', freq: 7000, decay: 0.018 }, sr), { gain: hats * (h ? 0.6 : 1), pan: 0.4 });
    }
  };
  groove(0.1, L(6) - 0.05, true, 0.5);
  // suspense while the address is read
  mix.add('music', at(L(6)), layer(sr, ...[50, 53, 57].map(n => ({ buffer: instrument.pad(n, L(7) - L(6), sr, { cutoff: 700, attack: 0.4, release: 0.3 }), gain: 0.5 }))), { gain: 0.55 });
  groove(m.tear + 0.45, L(11) - 0.05, false, 0.35);
  // romance: a small waltz on the music box over a pad in F
  const rom = L(11), romEnd = m.S - 0.2;
  [[53, 57, 60], [50, 53, 57], [46, 50, 53], [48, 52, 55]].forEach((ch, i) => {
    const t0 = rom + i * 0.85; if (t0 >= romEnd) return;
    ch.forEach(n => mix.add('music', at(t0), instrument.pad(n + 12, 0.9, sr, { cutoff: 1100, attack: 0.2, release: 0.6 }), { gain: 0.22 }));
  });
  [81, 77, 79, 81, 84, 81, 79, 77, 76, 77].forEach((n, i) => { const t0 = rom + 0.2 + i * 0.3; if (t0 < romEnd) mix.add('music', at(t0), instrument.musicBox(n, sr), { gain: 0.3, pan: -0.2 }); });
  // postman: pizzicato tiptoe
  [62, 65, 69, 65, 62, 65, 69, 72, 70, 69, 67, 65].forEach((n, i) => { const t0 = m.S + 0.1 + i * 0.19; if (t0 < m.thr) mix.add('music', at(t0), instrument.harp(n, sr, { decay: 0.25, brightness: 0.35 }), { gain: 0.3 }); });
  // finale in F major
  const fin = L(13);
  [[53, 57, 60, 65], [46, 50, 53, 58], [48, 52, 55, 60], [53, 57, 60, 65]].forEach((ch, i) => {
    const t0 = fin + 0.2 + i * 1.35;
    ch.forEach(n => mix.add('music', at(t0), instrument.pad(n, 1.4, sr, { cutoff: 1300, attack: 0.15, release: 0.9 }), { gain: 0.2 }));
    mix.add('music', at(t0), instrument.bass(ch[0] - 12, sr), { gain: 0.5 });
  });
  [72, 76, 79, 84, 81, 79, 77, 76, 77, 81, 84, 89].forEach((n, i) => mix.add('music', at(fin + 0.3 + i * 0.42), instrument.musicBox(n, sr, { decay: 0.7 }), { gain: 0.28 }));

  // street air outside: a soft hum of the city
  const outFrom = at(m.tear), outLen = stage.videoLength - outFrom;
  mix.add('air', outFrom, voice.noise({ duration: outLen, seed: 5, filter: 'lowpass', freq: 380, level: x => Math.min(1, x / 0.8) * 0.25 }, sr), { gain: 0.6 });

  return mix.render({ reverb: { room: 0.55, damp: 0.5, width: 0.9 }, ceiling: -1, fadeIn: 0.05, fadeOut: 0.6 });
}
