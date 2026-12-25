import { type Stage, type Stereo, Mixer, hz, instrument, layer, note, tempo, voice } from '../../src';

interface L { at: number; dur: number; mode: string }

/** Lounge for a couples' therapist: electric piano, walking bass, brushed hats; foley in metal. */
export function buildSound(stage: Stage, sr: number, lines: L[]): Stereo {
  const len = stage.videoLength, mix = new Mixer(len, sr);
  mix.bus('music', { gain: 0.5, reverb: 0.22 }).bus('sfx', { gain: 0.8, reverb: 0.12 }).bus('stinger', { gain: 0.75, reverb: 0.3 });
  const vt = (t: number) => stage.videoTime(t);

  // ── score ────────────────────────────────────────────────────────────────────────────────────────
  const beat = tempo(104, 0.05, 0.28);
  const spb = 60 / 104;
  const chords: number[][] = [
    ['D3', 'F3', 'A3', 'C4', 'E4'], ['G2', 'F3', 'B3', 'E4', 'A4'], ['C3', 'E3', 'G3', 'B3', 'D4'], ['A2', 'G3', 'C#4', 'F4', 'Bb4'],
  ].map(c => c.map(note));
  const roots = ['D2', 'G2', 'C2', 'A2'].map(note);
  const walk = [0, 3, 7, 10];
  const ep = (m: number, d = 1.4) => layer(sr,
    { buffer: voice.bell({ freq: hz(m), duration: d * 2, ratio: 1, index: 1.4, decay: d, indexDecay: 0.08 }, sr) },
    { buffer: voice.bell({ freq: hz(m) * 2, duration: d, ratio: 1, index: 0.3, decay: d * 0.3 }, sr), gain: 0.22 });
  const playing = (s: number) => (s < 19.45) || (s > 24.35 && s < 27.35) || (s > 28.1 && s < 33.6);
  const hat = voice.noise({ duration: 0.06, seed: 7, filter: 'highpass', freq: 7500, q: 0.7, decay: 0.03 }, sr);
  const brush = voice.noise({ duration: 0.18, seed: 8, filter: 'bandpass', freq: 4200, q: 0.5, attack: 0.02, decay: 0.12 }, sr);
  for (let b = 0; b < 140; b++) {
    const at = beat(b);
    if (at > len) break;
    if (!playing(at)) continue;
    const bar = Math.floor(b / 4) % 4, pos = b % 4;
    const tail = at > 30.2 ? 0.75 : 1;
    // comping: chord on 1 and the "and" of 2
    if (pos === 0 || pos === 1) {
      const t0 = pos === 0 ? at : beat(b + 0.5);
      chords[bar].forEach((m, k) => mix.add('music', t0 + k * 0.012, ep(m + 12, pos === 0 ? 1.4 : 0.7), { gain: 0.11 * tail, pan: -0.3 + k * 0.15 }));
    }
    mix.add('music', at, instrument.bass(roots[bar] + walk[pos], sr, { decay: spb * 1.1, seed: b }), { gain: 0.42 * tail });
    mix.add('music', beat(b + 0.5), hat, { gain: 0.16, pan: 0.35 });
    if (pos % 2 === 1) mix.add('music', at, brush, { gain: 0.22, pan: -0.2 });
  }
  // the record stops on his shout
  const L8 = lines[8];
  mix.add('stinger', vt(L8.at) - 0.18, voice.noise({ duration: 0.5, seed: 31, filter: 'bandpass', freq: t => 2400 * Math.exp(-t * 6) + 180, q: 2, attack: 0.01, decay: 0.3 }, sr), { gain: 0.6 });
  // tenderness: a music-box arpeggio for "¿lo hacías por mí?"
  const tender = lines[9].at - 0.1;
  ['C5', 'E5', 'G5', 'B5', 'D6', 'B5', 'G5', 'E5'].forEach((n, k) => mix.add('music', vt(tender) + k * 0.19, instrument.musicBox(note(n), sr, { decay: 0.7 }), { gain: 0.33, pan: -0.4 + k * 0.1 }));
  mix.add('music', vt(tender), instrument.pad(note('C4'), 1.4, sr, { cutoff: 1100 }), { gain: 0.16 });
  mix.add('music', vt(tender), instrument.pad(note('E4'), 1.4, sr, { cutoff: 1100, seed: 3 }), { gain: 0.14 });
  mix.add('music', vt(tender), instrument.pad(note('B4'), 1.4, sr, { cutoff: 1100, seed: 5 }), { gain: 0.12 });
  // "¿un trío?": dun, dun, duuun
  const trio = lines[11].at;
  [['A2', 0, 0.22], ['G#2', 0.24, 0.22], ['G2', 0.5, 0.9]].forEach(([n, d, l], k) => {
    const m = note(n as string);
    for (const o of [0, 12, 15]) mix.add('stinger', vt(trio) + (d as number), voice.tone({ freq: hz(m + o), length: l as number, release: 0.25, attack: 0.01, wave: 'saw', voices: 3, detune: 12, cutoff: 1500, seed: k + o }, sr), { gain: 0.14 });
    mix.add('stinger', vt(trio) + (d as number), voice.thump({ duration: 0.4, seed: 40 + k, from: 120, to: 45, sweep: 0.05, decay: 0.25, click: 0.3 }, sr), { gain: 0.5 });
  });
  // final chord
  chords[2].forEach((m, k) => mix.add('music', 33.25 + k * 0.03, ep(m + 12, 2.2), { gain: 0.12, pan: -0.3 + k * 0.15 }));
  mix.add('music', 33.25, instrument.bass(note('C2'), sr, { decay: 2 }), { gain: 0.45 });

  // ── foley ────────────────────────────────────────────────────────────────────────────────────────
  const clang = (seed: number, f: number) => layer(sr,
    { buffer: voice.bell({ freq: f, duration: 1.2, ratio: 1.414, index: 3.5, decay: 0.45, indexDecay: 0.08 }, sr) },
    { buffer: voice.bell({ freq: f * 2.76, duration: 0.6, ratio: 2.1, index: 1.2, decay: 0.2 }, sr), gain: 0.4 },
    { buffer: voice.thump({ duration: 0.3, seed, from: 160, to: 60, sweep: 0.04, decay: 0.15, click: 0.5 }, sr), gain: 0.6 });
  const whoosh = (seed: number) => voice.noise({ duration: 0.3, seed, filter: 'bandpass', freq: t => 300 + t * 9000, q: 1.2, attack: 0.12, decay: 0.08 }, sr);
  for (const c of stage.sound.cues) {
    const at = vt(c.at), g = c.gain ?? 1;
    if (c.name === 'cut') mix.add('sfx', at - 0.12, whoosh(c.seed), { gain: 0.16 * g, pan: 0 });
    if (c.name === 'shout') mix.add('sfx', at, clang(c.seed, 190 + (c.seed % 5) * 22), { gain: 0.34 });
    if (c.name === 'clink') mix.add('sfx', at, voice.bell({ freq: 2300 * (c.pitch ?? 1), duration: 0.6, ratio: 2.76, index: 1.6, decay: 0.22 }, sr), { gain: 0.32 * g, pan: 0.1 });
  }
  // title stamp, the gossip sliding up, the bag, the zip, the assembly click
  mix.add('sfx', 0.02, voice.thump({ duration: 0.35, seed: 3, from: 140, to: 50, sweep: 0.04, decay: 0.2, click: 0.8 }, sr), { gain: 0.55 });
  mix.add('sfx', vt(10.9), voice.tone({ freq: t => 420 + t * 1600, length: 0.4, release: 0.05, wave: 'sine' }, sr), { gain: 0.16, pan: 0.6 });
  mix.add('sfx', vt(24.45), voice.noise({ duration: 1.2, seed: 51, filter: 'bandpass', freq: 3400, q: 0.6, crackle: 0.92, level: t => Math.min(1, t * 6) * Math.exp(-t * 2.2) }, sr), { gain: 0.5 });
  mix.add('sfx', vt(24.5), whoosh(52), { gain: 0.3 });
  for (let k = 0; k < 9; k++) mix.add('sfx', vt(26.1) + k * 0.028, voice.noise({ duration: 0.03, seed: 60 + k, filter: 'bandpass', freq: 2600 + k * 90, q: 2, decay: 0.012 }, sr), { gain: 0.35, pan: -0.4 + k * 0.1 });
  const click = lines[8].at + 1.95;
  mix.add('sfx', vt(click), clang(70, 520), { gain: 0.22 });
  mix.add('sfx', vt(click + 0.1), instrument.chime(note('E6'), sr), { gain: 0.2 });
  mix.add('sfx', vt(lines[12].at - 0.05), instrument.chime(note('G6'), sr), { gain: 0.18 });
  return mix.render({ reverb: { room: 0.55, damp: 0.5, width: 0.9 }, master: -2, ceiling: -1.5, fadeIn: 0.02, fadeOut: 0.6 });
}
