import { Mixer, instrument, layer, note, voice, type Stereo, type Stage } from '../../src';
import type { Line } from './hud';

interface Info {
  lines: Line[];
  mark: { fly: number; land: number; letters: number[]; plan: number; shock: number };
  sofa: [number, number];
  dark: [number, number];
  outro: number;
  silence: [number, number];
}

const BPM = 118, BEAT = 60 / BPM;
/** G minor: i – VI – III – VII, one chord a bar. */
const CHORDS = [['G2', 'Bb3', 'D4', 'G4'], ['Eb2', 'G3', 'Bb3', 'Eb4'], ['Bb1', 'D4', 'F4', 'Bb4'], ['F2', 'A3', 'C4', 'F4']].map(c => c.map(note));
const PENTA = ['G4', 'Bb4', 'C5', 'D5', 'F5', 'G5', 'Bb5'].map(note);

/** Score and effects for the puzzle gossip: a plucky groove that hides under the sofa and stops dead for the click. */
export function pieceSoundtrack(stage: Stage, sr: number, info: Info): Stereo {
  const len = stage.videoLength, mix = new Mixer(len, sr);
  mix.bus('music', { gain: 0.42, reverb: 0.18 }).bus('sfx', { gain: 0.8, reverb: 0.12 }).bus('air', { gain: 0.3, reverb: 0.3 });
  const section = (t: number): 'full' | 'sneak' | 'off' | 'dark' | 'end' => {
    if (t >= info.outro) return 'end';
    if (t >= info.dark[0]) return 'dark';
    if (t >= info.silence[0] && t < info.silence[1]) return 'off';
    if (t >= info.sofa[0] && t < info.sofa[1]) return 'sneak';
    return 'full';
  };

  // ── score, on an eighth-note grid
  const kick = voice.thump({ duration: 0.35, seed: 1, from: 140, to: 45, sweep: 0.05, decay: 0.16, click: 0.25 }, sr);
  const snap = voice.noise({ duration: 0.18, seed: 2, filter: 'bandpass', freq: 1800, q: 0.9, decay: 0.06, crackle: 0.3 }, sr);
  const hat = voice.noise({ duration: 0.06, seed: 3, filter: 'highpass', freq: 7500, decay: 0.018 }, sr);
  for (let e = 0; e * BEAT * 0.5 < len; e++) {
    const t = e * BEAT * 0.5 + (e % 2 ? 0.02 : 0), sec = section(t);
    if (sec === 'off') continue;
    const bar = Math.floor(e / 8), beat = (e % 8) / 2, chord = CHORDS[(sec === 'end' ? bar + 1 : bar) % 4];
    if (sec === 'dark') {
      if (e % 4 === 0) mix.add('music', t, kick, { gain: 0.55, rate: 0.7 });
      if (e % 8 === 0) mix.add('music', t, instrument.bass(chord[0] - 12 + 12, sr, { decay: 2.4 }), { gain: 0.9 });
      continue;
    }
    if (e % 2 === 0) mix.add('music', t, instrument.bass(chord[0] + (e % 4 === 2 ? 12 : 0), sr, { decay: sec === 'sneak' ? 0.35 : 0.8 }), { gain: sec === 'sneak' ? 0.8 : 1 });
    mix.add('music', t, hat, { gain: (e % 2 ? 0.35 : 0.2) * (sec === 'sneak' ? 0.6 : 1), pan: 0.3 });
    if (sec === 'sneak') continue;
    if (beat === 0 || beat === 2) mix.add('music', t, kick, { gain: 0.8 });
    if (beat === 1 || beat === 3) mix.add('music', t, snap, { gain: 0.55, pan: -0.1 });
    // harp arpeggio
    const arp = [1, 2, 3, 2, 1, 3, 2, 3][e % 8];
    mix.add('music', t, instrument.harp(chord[arp] + (sec === 'end' ? 12 : 0), sr, { decay: 0.5, seed: e }), { gain: 0.45, pan: (e % 2 ? 0.35 : -0.35) });
    // a music-box hook after the click and in the outro
    if ((t > info.silence[1] || sec === 'end') && e % 4 === 0) {
      const m = PENTA[(bar * 3 + e / 4) % PENTA.length];
      mix.add('music', t, instrument.musicBox(m, sr, { decay: 0.4 }), { gain: 0.32, pan: 0.2 });
    }
  }
  // a low pad under the reveal
  mix.add('music', info.dark[0], instrument.pad(note('G2'), info.outro - info.dark[0], sr, { cutoff: 520, attack: 1 }), { gain: 0.5 });
  mix.add('music', info.dark[0], instrument.pad(note('D3'), info.outro - info.dark[0], sr, { cutoff: 480, attack: 1.4, seed: 4 }), { gain: 0.35 });
  // room tone
  mix.add('air', 0, voice.noise({ duration: len, seed: 9, filter: 'lowpass', freq: 380, level: 0.12 }, sr), { gain: 1 });

  // ── effects, from the cues
  const whoosh = (d: number, f0: number, f1: number, seed: number) => voice.noise({ duration: d, seed, filter: 'bandpass', freq: t => f0 + (f1 - f0) * Math.min(1, t / d), q: 1.2, level: t => Math.sin(Math.PI * Math.min(1, t / d)) ** 2 * 0.9 }, sr);
  for (const c of stage.sound.cues) {
    const t = stage.videoTime(c.at), s = c.seed;
    switch (c.name) {
      case 'tick': mix.add('sfx', t, layer(sr,
        { buffer: voice.thump({ duration: 0.12, seed: s, from: 900 + (c.pitch % 4) * 90, to: 500, sweep: 0.02, decay: 0.03, click: 0.6 }, sr) },
        { buffer: voice.noise({ duration: 0.05, seed: s + 1, filter: 'bandpass', freq: 3200, decay: 0.012, crackle: 0.6 }, sr), gain: 0.6 }), { gain: 0.35 }); break;
      case 'cut': mix.add('sfx', t - 0.08, whoosh(0.28, 400, 2600, s), { gain: 0.35 * c.gain }); break;
      case 'tape': mix.add('sfx', t, voice.noise({ duration: 0.55, seed: s, filter: 'bandpass', freq: t2 => 1800 + t2 * 3000, q: 2, crackle: 0.9, level: t2 => (t2 < 0.5 ? 1 : 0) }, sr), { gain: 0.45, pan: -0.2 }); break;
      case 'slot': mix.add('sfx', t, instrument.mallet(PENTA[c.pitch], sr, { decay: 0.2 }), { gain: 0.5, pan: -0.4 + c.pitch * 0.2 }); break;
      case 'letter': mix.add('sfx', t, layer(sr,
        { buffer: voice.thump({ duration: 0.2, seed: s, from: 300, to: 120, sweep: 0.04, decay: 0.07, click: 0.4 }, sr) },
        { buffer: instrument.mallet(PENTA[c.pitch] + 12, sr, { decay: 0.15 }), gain: 0.6 }), { gain: 0.5, pan: -0.3 + c.pitch * 0.2 }); break;
      case 'buzz': mix.add('sfx', t, voice.tone({ freq: 98, length: 0.45, release: 0.05, wave: 'square', cutoff: 1400, gain: 0.6 }, sr), { gain: 0.5 }); break;
      case 'glint': mix.add('sfx', t, layer(sr, ...[0, 0.07, 0.14].map((d, i) => ({ buffer: instrument.chime(note('D6') + i * 5, sr, { decay: 0.3 }), delay: d }))), { gain: 0.3 }); break;
      case 'step': mix.add('sfx', t, voice.noise({ duration: 0.08, seed: s, filter: 'bandpass', freq: 1400, decay: 0.02, crackle: 0.8 }, sr), { gain: 0.35 }); break;
      case 'whoosh': mix.add('sfx', t, whoosh(0.7, 250, 3800, s), { gain: 0.7 }); break;
      case 'click': mix.add('sfx', t, layer(sr,
        { buffer: voice.thump({ duration: 0.5, seed: s, from: 200, to: 50, sweep: 0.06, decay: 0.2, click: 1, tone: 0.3 }, sr) },
        { buffer: voice.noise({ duration: 0.12, seed: s + 1, filter: 'highpass', freq: 2500, decay: 0.025 }, sr), gain: 1.2 },
        ...[0, 4, 7, 12].map((k, i) => ({ buffer: instrument.chime(note('G5') + k, sr, { decay: 0.6 }), gain: 0.35, delay: 0.05 + i * 0.05 }))), { gain: 1 }); break;
      case 'ding': mix.add('sfx', t, instrument.musicBox(PENTA[c.pitch + 1] + 12, sr, { decay: 0.35 }), { gain: 0.55 }); break;
      case 'yay': mix.add('sfx', t, layer(sr,
        ...[0, 0.06, 0.12, 0.18].map((d, i) => ({ buffer: instrument.chirp(500 + i * 90, 1300 + i * 150, 0.14, sr, { vibrato: 40 }), delay: d, gain: 0.35 })),
        ...[0, 0.05, 0.1].map((d, i) => ({ buffer: instrument.chime(note('G6') + i * 3, sr), delay: d + 0.1, gain: 0.3 }))), { gain: 0.7 }); break;
      case 'sting': mix.add('sfx', t, layer(sr,
        { buffer: voice.thump({ duration: 1.2, seed: s, from: 110, to: 38, sweep: 0.1, decay: 0.5, click: 0.8, tone: 0.4 }, sr) },
        { buffer: instrument.bass(note('G1'), sr, { decay: 2 }), gain: 1 },
        { buffer: voice.tone({ freq: t2 => 196 - t2 * 30, length: 0.9, release: 0.4, wave: 'saw', voices: 3, detune: 25, cutoff: 1100, gain: 0.5 }, sr), gain: 0.6 }), { gain: 1 }); break;
      case 'gasp': mix.add('sfx', t, layer(sr, ...[0, 0.04, 0.08, 0.12].map((d, i) => ({ buffer: instrument.chirp(300 + i * 70, 1200 + i * 200, 0.18, sr), delay: d, gain: 0.3 }))), { gain: 0.6 }); break;
      case 'card': mix.add('sfx', t, layer(sr, { buffer: whoosh(0.4, 300, 2000, s) }, { buffer: instrument.musicBox(note('G5'), sr), gain: 0.5, delay: 0.35 }), { gain: 0.6 }); break;
    }
  }
  return mix.render({ reverb: { room: 0.6, damp: 0.5, width: 0.8 }, ceiling: -1, fadeIn: 0.1, fadeOut: 0.8 });
}
