import { Mixer, instrument, layer, note, voice, type Stage, type Stereo } from '../../src';

const N = (n: string) => note(n as Parameters<typeof note>[0]);

/** Effects from the cue log and a score in three moods: gossip pizzicato, dark suspense, a music box romance. */
export function foleyAndScore(stage: Stage, sr: number): Stereo {
  const len = stage.videoLength;
  const mix = new Mixer(len, sr)
    .bus('music', { gain: 0.42, reverb: 0.18 })
    .bus('sfx', { gain: 0.8, reverb: 0.12 })
    .bus('tin', { gain: 1.0, reverb: 0.35 });
  const vt = (t: number) => stage.videoTime(t);

  // ── effects from the cues
  for (const c of stage.sound.cues) {
    const at = vt(c.at);
    switch (c.name) {
      case 'shout':
        mix.add('sfx', at, layer(sr,
          { buffer: voice.thump({ duration: 0.5, seed: c.seed, from: 160, to: 45, sweep: 0.12, decay: 0.22, click: 0.6 }, sr), gain: 0.8 },
          { buffer: voice.noise({ duration: 0.35, seed: c.seed + 1, filter: 'bandpass', freq: (t: number) => 3000 - t * 6000, q: 0.9, decay: 0.12 }, sr), gain: 0.35 },
        ), { gain: 0.8 });
        break;
      case 'cut':
        mix.add('sfx', at - 0.12, voice.noise({ duration: 0.3, seed: c.seed, filter: 'bandpass', freq: (t: number) => 400 + t * 8000, q: 1.2, attack: 0.1, decay: 0.06 }, sr), { gain: 0.16 });
        break;
      case 'tin': {
        const k = stage.sound.named('tin').indexOf(c);
        const f = 2250 * (1 + k * 0.03);
        mix.add('tin', at, layer(sr,
          { buffer: voice.bell({ freq: f, duration: 3.2, ratio: 1.414, index: 0.9, decay: 1.5, indexDecay: 0.25 }, sr), gain: 0.7 },
          { buffer: voice.bell({ freq: f * 1.53, duration: 2.6, ratio: 1, index: 0, decay: 1.1 }, sr), gain: 0.35 },
          { buffer: voice.bell({ freq: f * 2.41, duration: 1.8, ratio: 1, index: 0, decay: 0.7 }, sr), gain: 0.22 },
          { buffer: voice.noise({ duration: 0.05, seed: c.seed, filter: 'highpass', freq: 5000, decay: 0.01 }, sr), gain: 0.5 },
        ), { gain: 0.95, pan: 0.25 });
        break;
      }
      case 'lightsOff':
      case 'lightsOn':
        mix.add('sfx', at, layer(sr,
          { buffer: voice.thump({ duration: 0.8, seed: c.seed, from: c.name === 'lightsOn' ? 120 : 90, to: 38, sweep: 0.1, decay: 0.35, click: 1 }, sr), gain: 0.9 },
          { buffer: voice.noise({ duration: 0.12, seed: c.seed + 2, filter: 'bandpass', freq: 1800, q: 2, decay: 0.02 }, sr), gain: 0.5 },
        ), { gain: 0.75 });
        break;
      case 'stamp':
        mix.add('sfx', at, layer(sr,
          { buffer: voice.thump({ duration: 0.6, seed: c.seed, from: 110, to: 40, sweep: 0.08, decay: 0.2, click: 1.2 }, sr) },
          { buffer: voice.noise({ duration: 0.2, seed: c.seed + 3, filter: 'lowpass', freq: 1200, decay: 0.05, crackle: 0.5 }, sr), gain: 0.5 },
        ), { gain: 0.85 });
        break;
      case 'pop':
        mix.add('sfx', at, voice.tone({ freq: (t: number) => 300 + 500 * Math.min(1, t / 0.12), length: 0.16, release: 0.08, wave: 'sine' }, sr), { gain: 0.3 });
        break;
      case 'sour':
        // the out-of-tune note: a bowed A that sags flat
        mix.add('music', at, voice.tone({ freq: (t: number) => 440 * (1 - 0.06 * Math.min(1, t / 0.5)), length: 0.8, release: 0.25, attack: 0.04, wave: 'saw', voices: 2, detune: 30, cutoff: 2600, vibrato: { rate: 6, depth: 40 } }, sr), { gain: 0.55 });
        break;
      case 'end':
        break;
    }
  }

  // ── score
  const beat = 60 / 132;
  const lightsOff = vt(16.75), romance = vt(25.65), tin1 = vt(31.55), lightsOn = vt(34.55);
  // A: gossip pizzicato in D dorian, bass on the beat, a sneaky tune off it
  const tune = ['D5', 'F5', 'A5', 'G5', 'F5', 'E5', 'D5', 'C5', 'D5', 'F5', 'G5', 'A5', 'C6', 'A5', 'G5', 'E5'];
  const bassLine = ['D3', 'A2', 'D3', 'A2', 'G2', 'D3', 'A2', 'C3'];
  for (let i = 0; vt(0.05) + i * beat < lightsOff - 0.1; i++) {
    const at = 0.05 + i * beat;
    mix.add('music', at, instrument.bass(N(bassLine[Math.floor(i / 2) % 8]), sr, { decay: 0.45 }), { gain: 0.7, pan: -0.15 });
    mix.add('music', at + beat / 2, instrument.harp(N(tune[i % 16]), sr, { decay: 0.28, brightness: 0.7 }), { gain: 0.45, pan: 0.2 });
    if (i % 4 === 3) mix.add('music', at + beat * 0.75, instrument.harp(N(tune[(i + 3) % 16]) + 12 - 12, sr, { decay: 0.2, brightness: 0.7 }), { gain: 0.25, pan: 0.3 });
  }
  // B: lights off, a low pad and a nervous pulse
  mix.add('music', lightsOff, instrument.pad(N('D2'), romance - lightsOff - 0.3, sr, { cutoff: 500, attack: 0.6, release: 0.6 }), { gain: 0.45 });
  mix.add('music', lightsOff, instrument.pad(N('A2'), romance - lightsOff - 0.3, sr, { cutoff: 500, attack: 0.8, release: 0.6, seed: 3 }), { gain: 0.3 });
  for (let t = vt(21.9); t < romance - 0.2; t += beat / 2) mix.add('music', t, instrument.bass(N('D2'), sr, { decay: 0.2 }), { gain: 0.35 });
  // C: music box romance in F
  const box = ['A5', 'C6', 'F6', 'E6', 'C6', 'A5', 'G5', 'A5', 'F5', 'A5', 'C6', 'D6', 'C6', 'A5'];
  const slow = 60 / 84;
  box.forEach((n, i) => { const at = romance + 0.2 + i * slow * 0.5; if (at < tin1 - 0.3) mix.add('music', at, instrument.musicBox(N(n), sr, { decay: 0.6 }), { gain: 0.32, pan: 0.1 }); });
  for (const [n, s] of [['F3', 0], ['A3', 1], ['C4', 2]] as const) mix.add('music', romance, instrument.pad(N(n), tin1 - romance - 0.4, sr, { cutoff: 900, attack: 1.0, release: 0.5, seed: 10 + s }), { gain: 0.16 });
  // D: lights on — a full chord and a bouncy coda that lands before the fade
  for (const n of ['D3', 'F#3', 'A3', 'D4', 'F#4', 'A4']) mix.add('music', lightsOn, instrument.harp(N(n), sr, { decay: 1.2, brightness: 0.6 }), { gain: 0.35 });
  mix.add('music', lightsOn, instrument.bass(N('D2'), sr, { decay: 1.2 }), { gain: 0.8 });
  const coda = ['F#5', 'A5', 'D6', 'A5', 'B5', 'G5', 'E5', 'C#5', 'D5'];
  coda.forEach((n, i) => {
    const at = lightsOn + 0.9 + i * beat;
    if (at < len - 0.8) {
      mix.add('music', at, instrument.harp(N(n), sr, { decay: 0.3, brightness: 0.7 }), { gain: 0.4 });
      if (i % 2 === 0) mix.add('music', at, instrument.bass(N(i < 4 ? 'D3' : i < 8 ? 'A2' : 'D3'), sr, { decay: 0.4 }), { gain: 0.6 });
    }
  });

  return mix.render({ reverb: { room: 0.6, damp: 0.4, width: 1 }, master: -2, ceiling: -1, fadeIn: 0.02, fadeOut: 0.5 });
}
