import { Mixer, type Stereo, instrument, layer, note, tempo, voice } from '../../src';
import type { BaldaScene, Line } from './main';
import { BURST, LINES } from './main';

/**
 * A late-night library: a wall clock, a snoring dictionary, a brushed swing walking bass with
 * a marimba motif, page flicks for every card, rubber stamps, and a burst of novels.
 */
export function buildSoundtrack(stage: BaldaScene, sr: number): Stereo {
  const T = stage.videoLength, mix = new Mixer(T + 0.5, sr);
  mix.bus('amb', { gain: 0.5, reverb: 0.25 }).bus('sfx', { gain: 0.9, reverb: 0.15 }).bus('music', { gain: 0.42, reverb: 0.3 });
  const L = (i: number): Line => LINES[i];
  const end = (i: number) => L(i).at + L(i).dur;
  const v = (t: number) => stage.videoTime(t);

  // wall clock: tick-tock all night
  for (let t = 0.5, i = 0; t < T - 0.5; t += 1, i++) {
    const tick = voice.noise({ duration: 0.06, seed: 10 + (i % 7), filter: 'bandpass', freq: i % 2 ? 2600 : 3300, q: 6, decay: 0.012 }, sr);
    const sus = t > L(8).at && t < BURST ? 1.8 : 1;
    mix.add('amb', t, tick, { gain: 0.32 * sus, pan: 0.5 });
  }
  // the dictionary snores until he wakes
  const wake = L(6).at - 0.3;
  for (let t = 0.3, i = 0; t < wake - 0.5; t += 2.6, i++) {
    mix.add('amb', t, voice.noise({ duration: 1.3, seed: 40 + i, filter: 'lowpass', freq: (x: number) => 380 + 260 * Math.sin(x * 2.4), q: 2, level: (x: number) => Math.sin(Math.min(1, x / 1.3) * Math.PI) * 0.9, crackle: 0.3 }, sr), { gain: 0.5, pan: 0.45 });
    mix.add('amb', t + 1.4, voice.noise({ duration: 0.9, seed: 60 + i, filter: 'bandpass', freq: 1400, q: 1, level: (x: number) => Math.sin(Math.min(1, x / 0.9) * Math.PI) * 0.5 }, sr), { gain: 0.25, pan: 0.45 });
  }

  // ---- score: swing in D minor, 104 bpm ----
  const start = L(1).at, quiet0 = L(8).at - 0.2, stop = BURST - 0.15, resume = L(11).at + 0.1;
  const beat = tempo(104, start, 0.33);
  const walk = ['D2', 'F2', 'A2', 'C3', 'G2', 'Bb2', 'D3', 'C3', 'A2', 'C#3', 'E3', 'G2', 'D2', 'A2', 'F2', 'E2'].map(note);
  const motif: [number, string][] = [[0, 'A4'], [0.5, 'D5'], [1, 'F5'], [1.5, 'E5'], [2.5, 'D5'], [3, 'A4']];
  for (let b = 0; ; b++) {
    const t = beat(b);
    if (t >= stop) break;
    const soft = t > quiet0 ? 0.55 : 1;
    mix.add('music', t, instrument.bass(walk[b % walk.length], sr, { seed: b }), { gain: 0.9 * soft });
    // brushes: a swish on 2 and 4, ticks on the off-beats
    if (t < quiet0) {
      if (b % 2 === 1) mix.add('music', t, voice.noise({ duration: 0.25, seed: 200 + b, filter: 'bandpass', freq: 5200, q: 0.6, attack: 0.02, decay: 0.12 }, sr), { gain: 0.22 });
      mix.add('music', beat(b + 0.5) , voice.noise({ duration: 0.05, seed: 300 + b, filter: 'highpass', freq: 7000, decay: 0.015 }, sr), { gain: 0.12 });
      if (b % 8 === 0) for (const [o, n] of motif) mix.add('music', beat(b + o), instrument.mallet(note(n), sr), { gain: 0.32, pan: -0.2 });
      if (b % 8 === 4) for (const [o, n] of motif.slice(0, 3)) mix.add('music', beat(b + o), instrument.mallet(note(n) - 2, sr), { gain: 0.26, pan: 0.2 });
    }
  }
  // suspense: a low swelling pad under "Ladrona…"
  mix.add('music', L(9).at, instrument.pad(note('D2'), stop - L(9).at, sr, { cutoff: 600, attack: 2.5, release: 0.2 }), { gain: 0.5 });
  mix.add('music', L(9).at + 1.5, instrument.pad(note('Eb3'), stop - L(9).at - 1.5, sr, { cutoff: 900, attack: 1.8, release: 0.2 }), { gain: 0.3 });
  // hook stinger
  mix.add('music', 0.12, layer(sr, { buffer: instrument.bass(note('D2'), sr) }, { buffer: instrument.mallet(note('D5'), sr), gain: 0.5 }, { buffer: instrument.mallet(note('Ab4'), sr), gain: 0.4 }), { gain: 1 });
  // after the burst: a sheepish little tune, then the cadence
  const b2 = tempo(112, resume, 0.3);
  const tune: [number, string][] = [[0, 'F5'], [0.5, 'E5'], [1, 'Eb5'], [1.5, 'D5'], [3, 'A4'], [3.5, 'D5']];
  for (const [o, n] of tune) mix.add('music', b2(o), instrument.mallet(note(n), sr), { gain: 0.36 });
  for (let b = 0; b2(b) < T - 2.2; b++) {
    mix.add('music', b2(b), instrument.bass(walk[(b + 4) % walk.length], sr, { seed: 500 + b }), { gain: 0.7 });
    if (b % 2 === 1) mix.add('music', b2(b), voice.noise({ duration: 0.25, seed: 600 + b, filter: 'bandpass', freq: 5200, q: 0.6, attack: 0.02, decay: 0.12 }, sr), { gain: 0.18 });
  }
  const fin = T - 2.0;
  for (const [n, g] of [['D2', 1], ['A3', 0.4], ['F4', 0.4], ['D5', 0.5]] as const) {
    mix.add('music', fin, n === 'D2' ? instrument.bass(note(n), sr) : instrument.mallet(note(n), sr, { decay: 1.2 }), { gain: g });
  }

  // ---- effects ----
  const flick = (t: number, seed: number, g = 0.6) => mix.add('sfx', t, voice.noise({ duration: 0.35, seed, filter: 'bandpass', freq: (x: number) => 900 + 5000 * Math.min(1, x / 0.12), q: 1.2, crackle: 0.9, level: (x: number) => Math.sin(Math.min(1, x / 0.3) * Math.PI) }, sr), { gain: g });
  const stampSfx = (t: number, seed: number) => {
    mix.add('sfx', t, voice.thump({ duration: 0.4, seed, from: 220, to: 70, sweep: 0.03, decay: 0.12, click: 1.2, tone: 0.3 }, sr), { gain: 1.1 });
    mix.add('sfx', t, voice.noise({ duration: 0.12, seed: seed + 1, filter: 'lowpass', freq: 1800, decay: 0.04 }, sr), { gain: 0.6 });
  };
  stampSfx(L(1).at + 0.6, 701);
  flick(L(2).at + 0.5, 702); flick(L(3).at + 0.4, 703); flick(L(4).at + 1.0, 704); flick(L(6).at + 1.6, 705); flick(L(9).at + 0.2, 706); flick(L(11).at + 0.1, 707);
  stampSfx(BURST + 0.15, 708);
  // words fluttering out of the dictionary
  for (let i = 0; i < 5; i++) mix.add('sfx', L(5).at + 0.3 + i * 0.45, instrument.chirp(900 + i * 120, 1500 + i * 150, 0.12, sr), { gain: 0.18, pan: 0.2 });
  for (const c of stage.sound.named('shout')) {
    mix.add('sfx', v(c.at), voice.noise({ duration: 0.4, seed: c.seed, filter: 'bandpass', freq: (x: number) => 300 + 2500 * Math.min(1, x / 0.2), q: 0.9, attack: 0.03, decay: 0.2 }, sr), { gain: 0.45 });
    mix.add('sfx', v(c.at) + 0.05, voice.thump({ duration: 0.3, seed: c.seed + 1, from: 160, to: 90, sweep: 0.05, decay: 0.12, click: 0.4 }, sr), { gain: 0.5 });
    // the SILENCIO sign rattles on its chains
    mix.add('sfx', v(c.at) + 0.08, voice.noise({ duration: 0.5, seed: c.seed + 2, filter: 'bandpass', freq: 4200, q: 3, crackle: 0.95, decay: 0.25 }, sr), { gain: 0.35, pan: 0.5 });
  }
  for (const c of stage.sound.named('pop')) {
    mix.add('sfx', v(c.at), voice.tone({ freq: (x: number) => 500 + 900 * Math.min(1, x / 0.08), length: 0.08, release: 0.05, wave: 'sine' }, sr), { gain: 0.4 });
    mix.add('sfx', v(c.at) + 0.85, voice.thump({ duration: 0.3, seed: 900, from: 120, to: 60, sweep: 0.04, decay: 0.08, click: 0.3 }, sr), { gain: 0.3 });
  }
  for (const c of stage.sound.named('burst')) {
    const t = v(c.at);
    mix.add('sfx', t, voice.thump({ duration: 1.2, seed: 950, from: 140, to: 38, sweep: 0.1, decay: 0.45, click: 1.5, tone: 0.5 }, sr), { gain: 1.3 });
    mix.add('sfx', t, voice.noise({ duration: 1.6, seed: 951, filter: 'bandpass', freq: (x: number) => 4000 - 2500 * Math.min(1, x), q: 0.8, crackle: 0.97, level: (x: number) => Math.exp(-x * 2.2) }, sr), { gain: 0.9 });
    mix.add('sfx', t, voice.noise({ duration: 0.8, seed: 952, filter: 'lowpass', freq: (x: number) => 5000 - 4400 * Math.min(1, x / 0.6), q: 0.7, attack: 0.005, decay: 0.3 }, sr), { gain: 0.7 });
  }
  for (const c of stage.sound.named('thud')) {
    mix.add('sfx', v(c.at), voice.thump({ duration: 0.3, seed: c.seed, from: 180, to: 80, sweep: 0.03, decay: 0.09, click: 0.8, tone: 0.2 }, sr), { gain: 0.35 + 0.35 * c.gain, pan: c.pan });
  }
  void end;
  return mix.render({ reverb: { room: 0.72, damp: 0.5, width: 0.9 }, ceiling: -1, fadeIn: 0.02, fadeOut: 0.6 });
}
