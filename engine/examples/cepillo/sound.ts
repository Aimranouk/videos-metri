import { Mixer, type Stereo, hz, instrument, layer, note, voice } from '../../src';
import type { CepilloScene } from './main';
import { DURATION, LINES, T } from './story';

/** Effects and a bouncy little score, all from the story's marks. */
export function cepilloSound(scene: CepilloScene, sr: number): Stereo {
  const mix = new Mixer(DURATION, sr).bus('sfx', { gain: 0.9, reverb: 0.15 }).bus('music', { gain: 0.42, reverb: 0.2 });
  const v = (t: number) => scene.videoTime(t);

  const whoosh = (seed: number, len = 0.35) => voice.noise({ duration: len, seed, filter: 'bandpass', freq: u => 300 + (u / len) * 2600, q: 1.2, attack: len * 0.6, decay: len * 0.25 }, sr);
  const hit = (seed: number) => layer(sr, { buffer: voice.thump({ duration: 0.5, seed, from: 160, to: 45, sweep: 0.12, decay: 0.25, click: 0.6 }, sr) }, { buffer: voice.noise({ duration: 0.4, seed: seed + 1, filter: 'lowpass', freq: u => 4000 - u * 8000, decay: 0.12 }, sr), gain: 0.5 });
  const clink = (f: number) => voice.bell({ freq: f, duration: 0.8, ratio: 2.76, index: 1.4, decay: 0.35 }, sr);
  const squeak = (_seed: number) => voice.tone({ freq: u => 900 + Math.sin(u * 40) * 120 + u * 600, length: 0.18, release: 0.05, wave: 'square', cutoff: 3000, voices: 1, detune: 0 }, sr);

  // shot cuts: soft whooshes
  for (const c of scene.sound.named('cut')) mix.add('sfx', v(c.at) - 0.12, whoosh(c.seed), { gain: 0.25 });
  // shouts get a hit
  LINES.forEach((l, i) => { if (l.mode === 'shout') mix.add('sfx', v(l.at), hit(40 + i), { gain: i === 0 ? 0.9 : 0.6 }); });
  // gossip "ding" when the whisper starts
  const whisper = LINES.find(l => l.mode === 'whisper');
  if (whisper) [76, 81, 88].forEach((m, k) => mix.add('sfx', v(whisper.at) - 0.3 + k * 0.08, instrument.chime(m, sr), { gain: 0.25 }));
  // the duck squeaks when he talks
  const duck = LINES.find(l => l.who === 'patito');
  if (duck) mix.add('sfx', v(duck.at) - 0.15, squeak(1), { gain: 0.35, pan: -0.5 });
  // Bruno: whoosh up, plop into the glass
  mix.add('sfx', v(T.leap), whoosh(90, 0.5), { gain: 0.6, pan: 0.5 });
  const land = scene.landedAt;
  if (Number.isFinite(land)) {
    mix.add('sfx', v(land), clink(1900), { gain: 0.5 });
    mix.add('sfx', v(land), clink(2650), { gain: 0.3 });
    mix.add('sfx', v(land), voice.noise({ duration: 0.4, seed: 91, filter: 'lowpass', freq: u => 5000 - u * 10000, decay: 0.1 }, sr), { gain: 0.4 });
    // drips and a fly
    for (let k = 0; k < 14; k++) {
      const at = land + 0.6 + k * 0.55;
      if (at > T.grab) break;
      mix.add('sfx', v(at), voice.tone({ freq: u => 1200 + u * 3000, length: 0.05, release: 0.04, wave: 'sine' }, sr), { gain: 0.18 });
    }
    mix.add('sfx', v(land) + 0.3, voice.tone({ freq: u => 210 + Math.sin(u * 23) * 25, length: Math.max(0.5, T.click - land - 0.5), release: 0.3, wave: 'saw', cutoff: 1400, vibrato: { rate: 9, depth: 0.03 } }, sr), { gain: 0.05, pan: 0.3 });
  }
  // light switch, fluorescent hum
  mix.add('sfx', v(T.click), voice.noise({ duration: 0.06, seed: 120, filter: 'highpass', freq: 2500, decay: 0.02 }, sr), { gain: 0.9 });
  mix.add('sfx', v(T.click), voice.tone({ freq: 100, length: T.lift - T.click, release: 0.3, wave: 'saw', cutoff: 700 }, sr), { gain: 0.05 });
  // yawn-ish low groan
  mix.add('sfx', v(T.yawn), voice.tone({ freq: u => 170 - u * 70, length: 1.1, release: 0.3, wave: 'saw', cutoff: 600, attack: 0.2 }, sr), { gain: 0.12 });
  // the hand
  mix.add('sfx', v(T.hand), whoosh(130, 0.6), { gain: 0.6 });
  mix.add('sfx', v(T.grab), hit(131), { gain: 0.5 });
  mix.add('sfx', v(T.lift), whoosh(132, 0.45), { gain: 0.5 });
  // brushing: scrub-scrub
  for (let k = 0; k < 18; k++) {
    const at = T.brush + k * (1 / 7);
    mix.add('sfx', v(at), voice.noise({ duration: 0.12, seed: 200 + k, filter: 'bandpass', freq: k % 2 ? 3200 : 2500, q: 0.9, attack: 0.02, decay: 0.07, crackle: 0.6 }, sr), { gain: 0.45, pan: k % 2 ? 0.2 : -0.2 });
  }
  // sad trombone: wah wah wah waaah
  [[0, 'G3'], [0.38, 'F#3'], [0.76, 'F3'], [1.14, 'E3']].forEach(([o, n], k) => {
    const f = hz(note(n as string));
    const len = k === 3 ? 1.1 : 0.34;
    mix.add('sfx', v(T.faint - 1.4) + (o as number), voice.tone({ freq: u => f * (1 - (k === 3 ? u * 0.04 : 0)) , length: len, release: 0.08, wave: 'saw', cutoff: 1100, attack: 0.04, voices: 2, detune: 8 }, sr), { gain: 0.16 });
  });
  // the tube faints: thud, cap pop, squirt
  mix.add('sfx', v(T.faint) + 0.35, hit(300), { gain: 0.55 });
  mix.add('sfx', v(T.faint), voice.thump({ duration: 0.2, seed: 301, from: 600, to: 200, sweep: 0.05, decay: 0.08, click: 1 }, sr), { gain: 0.5 });
  mix.add('sfx', v(T.faint) + 0.05, voice.noise({ duration: 0.5, seed: 302, filter: 'bandpass', freq: u => 1500 - u * 1800, q: 2, attack: 0.02, decay: 0.3 }, sr), { gain: 0.4 });
  mix.add('sfx', v(T.faint) + 0.5, squeak(3), { gain: 0.25, pan: -0.5 });

  // score: bouncy pluck bass + mallet, F major, 116 bpm; drops out at the twist and at the grab
  const beat = 60 / 116;
  const bassLine = ['F2', 'C3', 'D3', 'A2', 'Bb2', 'F2', 'C3', 'C3'];
  const melody = ['A4', 'C5', 'A4', 'F4', 'G4', 'Bb4', 'A4', 'G4', 'F4', 'A4', 'C5', 'D5', 'C5', 'A4', 'G4', 'F4'];
  const sections: [number, number][] = [[0.0, T.leap - 0.6], [scene.landedAt + 0.8, T.click - 0.2]];
  for (const [a, b] of sections) {
    if (!Number.isFinite(a)) continue;
    for (let k = 0; ; k++) {
      const at = a + k * beat;
      if (at > b) break;
      mix.add('music', v(at), instrument.bass(note(bassLine[k % 8]), sr, { seed: k }), { gain: 0.55 });
      if (k % 2 === 0) mix.add('music', v(at), instrument.mallet(note(melody[(k / 2) % 16]), sr), { gain: 0.3, pan: 0.2 });
      if (k % 2 === 1) mix.add('music', v(at), voice.noise({ duration: 0.05, seed: 500 + k, filter: 'highpass', freq: 7000, decay: 0.02 }, sr), { gain: 0.25 });
    }
  }
  // tension pad under the hand, then a final cadence
  mix.add('music', v(T.click + 0.3), instrument.pad(note('D3'), T.grab - T.click, sr), { gain: 0.35 });
  ['F4', 'A4', 'C5', 'F5'].forEach((n, k) => mix.add('music', v(LINES[LINES.length - 1].at) + k * 0.12, instrument.musicBox(note(n), sr), { gain: 0.35 }));

  return mix.render({ reverb: { room: 0.35, damp: 0.5 }, ceiling: -1, fadeIn: 0.05, fadeOut: 0.6 });
}
