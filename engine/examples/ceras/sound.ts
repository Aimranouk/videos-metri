import { Mixer, type Stage, type Stereo, instrument, layer, note, voice } from '../../src';
import type { Line } from './overlay';

/**
 * Sound for the crayon box: a tiptoeing pizzicato at night, silence when Blas snaps, a music box
 * at dawn and a bright waltz-ish tune for the reveal. Effects come from the simulation's cues.
 */
export function soundtrack(stage: Stage, sr: number, lines: Line[]): Stereo {
  const len = stage.videoLength + 0.5;
  const mix = new Mixer(len, sr)
    .bus('music', { gain: 0.42, reverb: 0.25 })
    .bus('sfx', { gain: 0.8, reverb: 0.12 })
    .bus('bed', { gain: 0.5, reverb: 0.05 });
  const vt = (t: number) => stage.videoTime(t);

  // ── score ───────────────────────────────────────────────
  const beat = 60 / 118;
  const night = { from: 0.0, to: lines[6].at };
  const morning = { from: 20.55, to: len - 0.6 };
  // night: sneaky D minor pizzicato, staccato mallet on top
  const bassN = ['D2', 'A2', 'F2', 'A2', 'Bb1', 'F2', 'A1', 'E2'];
  const melN: (string | null)[] = ['D4', null, 'F4', null, 'A4', 'G4', 'F4', null, 'E4', null, 'C#4', null, 'D4', null, null, null,
    'A4', null, 'Bb4', null, 'A4', 'G4', 'F4', null, 'E4', 'F4', 'E4', 'C#4', 'D4', null, null, null];
  for (let k = 0; ; k++) {
    const t = night.from + k * beat;
    if (t > night.to - 0.1) break;
    mix.add('music', vt(t), instrument.bass(note(bassN[k % bassN.length]) + 12, sr, { decay: 0.35 }), { gain: 0.9, pan: -0.15 });
    for (const h of [0, 0.5]) {
      const m = melN[(k * 2 + (h ? 1 : 0)) % melN.length];
      if (m && t > 0.4) mix.add('music', vt(t + h * beat), instrument.mallet(note(m), sr, { decay: 0.12 }), { gain: 0.45, pan: 0.2 });
    }
  }
  // dawn: a rising music-box glissando
  ['F4', 'A4', 'C5', 'F5', 'A5', 'C6'].forEach((n, k) => mix.add('music', vt(19.7 + k * 0.13), instrument.musicBox(note(n), sr), { gain: 0.5 }));
  // morning: F major, bouncy bass and music box arpeggios
  const prog = [['F2', ['F4', 'A4', 'C5', 'A4']], ['C2', ['E4', 'G4', 'C5', 'G4']], ['D2', ['D4', 'F4', 'A4', 'F4']], ['Bb1', ['D4', 'F4', 'Bb4', 'F4']]] as const;
  for (let k = 0; ; k++) {
    const t = morning.from + k * beat;
    if (t > morning.to) break;
    const bar = prog[Math.floor(k / 4) % prog.length];
    if (k % 2 === 0) mix.add('music', vt(t), instrument.bass(note(bar[0]) + 12, sr, { decay: 0.6 }), { gain: 0.8 });
    const quiet = t > 23.9 && t < 24.9 ? 0.4 : 1;
    for (const h of [0, 0.5]) mix.add('music', vt(t + h * beat), instrument.musicBox(note(bar[1][(k * 2 + (h ? 1 : 0)) % 4]), sr, { decay: 0.3 }), { gain: 0.32 * quiet, pan: h ? 0.25 : -0.25 });
  }
  // the final cadence
  ['C5', 'E5', 'F5'].forEach((n, k) => mix.add('music', vt(len - 2.6 + k * 0.28), instrument.chime(note(n), sr), { gain: 0.55 }));

  // ── effects from cues ───────────────────────────────────
  for (const c of stage.sound.cues) {
    const at = vt(c.at), g = c.gain;
    switch (c.name) {
      case 'whoosh':
        mix.add('sfx', at - 0.08, voice.noise({ duration: 0.35, seed: c.seed, filter: 'bandpass', freq: t => 300 + t * 7000, q: 1.2, attack: 0.12, decay: 0.12 }, sr), { gain: g });
        break;
      case 'shout':
        mix.add('sfx', at, layer(sr,
          { buffer: voice.tone({ freq: t => 180 + 60 * Math.sin(t * 40) * Math.exp(-t / 0.25), length: 0.35, release: 0.1, attack: 0.005, wave: 'sine' }, sr) },
          { buffer: voice.thump({ duration: 0.3, seed: c.seed, from: 160, to: 60, sweep: 0.05, decay: 0.12, click: 0.4 }, sr), gain: 0.7 },
        ), { gain: g });
        break;
      case 'pop':
        mix.add('sfx', at, voice.tone({ freq: t => 900 - t * 9000, length: 0.06, release: 0.03, attack: 0.002, wave: 'sine' }, sr), { gain: g });
        break;
      case 'jump':
        mix.add('sfx', at, instrument.chirp(320, 980, 0.14, sr), { gain: g * 0.7 });
        break;
      case 'gasp':
        mix.add('sfx', at, instrument.chirp(700, 1400, 0.12, sr, { vibrato: 30 }), { gain: 0.5 });
        break;
      case 'land':
        mix.add('sfx', at, voice.thump({ duration: 0.25, seed: c.seed, from: 170, to: 55, sweep: 0.04, decay: 0.09, click: 0.6 }, sr), { gain: g });
        break;
      case 'plop':
        mix.add('sfx', at, layer(sr,
          { buffer: voice.thump({ duration: 0.3, seed: c.seed, from: 220, to: 70, sweep: 0.05, decay: 0.1, click: 0.5 }, sr) },
          { buffer: voice.tone({ freq: t => 500 + t * 3000, length: 0.08, release: 0.03, attack: 0.002, wave: 'sine' }, sr), gain: 0.6, delay: 0.03 },
        ), { gain: g });
        break;
      case 'sparkle':
        [0, 0.07, 0.15].forEach((d, k) => mix.add('sfx', at + d, voice.bell({ freq: 2100 + k * 520, duration: 0.9, ratio: 7.1, index: 1, decay: 0.35 }, sr), { gain: 0.35 * g, pan: k - 1 }));
        break;
      case 'blush':
        mix.add('sfx', at, voice.tone({ freq: t => 420 * Math.pow(4, Math.min(1, t / 0.7)), length: 0.75, release: 0.08, attack: 0.02, wave: 'sine', vibrato: { rate: 7, depth: 12 } }, sr), { gain: 0.45 * g });
        mix.add('sfx', at + 0.7, instrument.chime(note('C7'), sr), { gain: 0.35 });
        break;
      case 'dawn':
        mix.add('sfx', at, voice.noise({ duration: 1.2, seed: c.seed, filter: 'lowpass', freq: t => 400 + t * 2000, attack: 0.5, decay: 0.5 }, sr), { gain: 0.3 });
        break;
    }
  }

  // ── beds driven by levels ───────────────────────────────
  const bed = (name: string, o: { seed: number; filter: 'bandpass' | 'lowpass' | 'highpass'; freq: number; crackle: number; rate: number; gain: number }) => {
    const lv = stage.sound.track(name);
    mix.add('bed', 0, voice.noise({
      duration: len, seed: o.seed, filter: o.filter, freq: o.freq, q: 1.1, crackle: o.crackle,
      level: v => lv(stage.sceneTime(v)) * (0.55 + 0.45 * Math.sin(v * o.rate)),
    }, sr), { gain: o.gain });
  };
  bed('scribble', { seed: 91, filter: 'bandpass', freq: 3200, crackle: 0.9, rate: 44, gain: 0.5 });
  bed('grind', { seed: 92, filter: 'bandpass', freq: 1400, crackle: 0.7, rate: 30, gain: 0.25 });
  bed('brush', { seed: 93, filter: 'lowpass', freq: 1600, crackle: 0.2, rate: 9, gain: 0.35 });
  // night crickets outside, very soft
  mix.add('bed', 0, voice.tone({ freq: 4300, length: 19.5, release: 0.8, attack: 0.5, wave: 'sine' }, sr).map((s, i) => s * Math.max(0, Math.sin(i / sr * 2 * Math.PI * 14)) ** 8 * (Math.sin(i / sr * 1.3) > 0 ? 1 : 0.1)), { gain: 0.05 });

  return mix.render({ reverb: { room: 0.55, damp: 0.5, width: 0.9 }, ceiling: -1, fadeIn: 0.05, fadeOut: 0.6 });
}
