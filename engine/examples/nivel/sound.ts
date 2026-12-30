import { type Cue, Mixer, type Stereo, hz, layer, voice } from '../../src';

interface Host { cues: Cue[]; videoLength: number; vt(t: number): number }

/** Chiptune score and 8-bit effects for the level, the tower and the game-over card. */
export function nivelSoundtrack(stage: Host, sr: number, lines: { at: number; dur: number }[]): Stereo {
  const mix = new Mixer(stage.videoLength, sr).bus('music', { gain: 0.34, reverb: 0.12 }).bus('sfx', { gain: 0.62, reverb: 0.1 });
  const sq = (m: number, len: number, rel = 0.03, cut = 4200): Float32Array =>
    voice.tone({ freq: hz(m), length: len, release: rel, attack: 0.003, wave: 'square', cutoff: cut }, sr);
  const tri = (m: number, len: number, rel = 0.04): Float32Array =>
    voice.tone({ freq: hz(m), length: len, release: rel, attack: 0.004, wave: 'triangle' }, sr);
  const glide = (f0: number, f1: number, len: number, wave: 'square' | 'triangle' = 'square'): Float32Array =>
    voice.tone({ freq: t => f0 * (f1 / f0) ** Math.min(1, t / len), length: len, release: 0.02, attack: 0.002, wave, cutoff: 5000 }, sr);
  const hat = (seed: number): Float32Array => voice.noise({ duration: 0.06, seed, filter: 'highpass', freq: 7500, decay: 0.025 }, sr);
  const kick = (seed: number): Float32Array => voice.thump({ duration: 0.22, seed, from: 170, to: 48, sweep: 0.05, decay: 0.11, click: 0.2 }, sr);
  const snare = (seed: number): Float32Array => voice.noise({ duration: 0.14, seed, filter: 'bandpass', freq: 1900, q: 0.7, decay: 0.07 }, sr);
  const M = (t: number, b: Float32Array, g = 1, pan = 0): void => mix.add('music', stage.vt(t), b, { gain: g, pan });
  const X = (t: number, b: Float32Array, g = 1, pan = 0): void => mix.add('sfx', stage.vt(t), b, { gain: g, pan });

  // --- level theme: C major, 150 bpm ---
  const e = 0.2;
  const p1 = [76, 79, 84, 79, 81, 79, 76, 79, 77, 81, 84, 81, 79, 0, 76, 74];
  const p2 = [76, 79, 84, 79, 81, 79, 76, 72, 74, 77, 81, 77, 76, 74, 72, 0];
  const bassA = [48, 60, 48, 60, 45, 57, 45, 57, 41, 53, 41, 53, 43, 55, 43, 55];
  const levelBar = (t0: number, t1: number, fast: boolean): void => {
    let i = 0;
    for (let t = t0; t < t1 - 1e-6; t += e, i++) {
      const k = i % 16, phrase = Math.floor(i / 16) % 2 ? p2 : p1;
      if (phrase[k]) M(t, sq(phrase[k] + (fast ? 0 : 0), e * 0.8), 0.55, 0.15);
      M(t, tri(bassA[k] - 12 + 12, e * 0.9), 0.9, -0.1);
      M(t, hat(i * 31), 0.35, 0.3);
      if (k % 4 === 0) M(t, kick(i), 0.9);
      if (k % 4 === 2) M(t, snare(i * 7), 0.45);
      if (fast && k % 2 === 1) M(t, sq(phrase[(k + 2) % 16] ? phrase[(k + 2) % 16] - 12 : 67, e * 0.4), 0.22, -0.3);
    }
  };
  levelBar(0.15, lines[3].at, false);
  // scandal sting
  const st = lines[3].at;
  [84, 80, 77, 73].forEach((m, i) => M(st + i * 0.12, sq(m, 0.11), 0.75));
  M(st + 0.48, tri(37, 0.9, 0.3), 1.0);
  levelBar(lines[4].at, 14.5, true);

  // --- tower theme: A minor, tense ---
  const t0 = 14.9;
  M(t0, layer(sr, { buffer: sq(45, 0.5, 0.2, 1800) }, { buffer: sq(57, 0.5, 0.2, 1800), gain: 0.6 }), 1.0);
  const bassB = [45, 45, 57, 45, 48, 45, 57, 52];
  const melB = [69, 0, 72, 0, 76, 0, 75, 74, 69, 0, 72, 0, 71, 0, 68, 0];
  let j = 0;
  for (let t = t0 + 0.6; t < lines[9].at - 0.1; t += e, j++) {
    M(t, tri(bassB[j % 8] - 12, e * 0.85), 0.95);
    if (melB[j % 16] && j >= 8) M(t, sq(melB[j % 16], e * 0.7, 0.03, 2600), 0.32, 0.2);
    M(t, hat(500 + j), 0.22, 0.25);
    if (j % 4 === 0) M(t, kick(900 + j), 0.6);
  }

  // --- cozy lunch: F major, triangle ---
  const c0 = lines[10].at, q = 0.42;
  const melC = [65, 69, 72, 69, 70, 69, 67, 65];
  melC.forEach((m, i) => { M(c0 + i * q, tri(m + 12, q * 0.9, 0.12), 0.8, 0.1); if (i % 2 === 0) M(c0 + i * q, sq(i < 4 ? 41 : 48, q * 1.6, 0.1, 900), 0.4, -0.1); });

  // --- game over and continue ---
  const g0 = 28.45;
  [72, 67, 64, 60].forEach((m, i) => M(g0 + i * 0.2, sq(m, 0.18), 0.75));
  M(g0 + 0.8, layer(sr, { buffer: sq(55, 0.7, 0.4) }, { buffer: tri(43, 0.9, 0.4), gain: 0.9 }), 0.8);
  [72, 76, 79, 84].forEach((m, i) => M(30.2 + i * 0.07, sq(m, 0.07), 0.6));
  const arp = [60, 64, 67, 72, 67, 64];
  for (let i = 0; i < 18; i++) M(30.7 + i * 0.17, tri(arp[i % 6] + 12, 0.15, 0.05), 0.55);

  // --- effects from the story's cues ---
  for (const c of stage.cues) {
    const t = c.at, s = c.seed;
    switch (c.name) {
      case 'alert': X(t, glide(880, 1760, 0.1), 0.6); X(t + 0.13, glide(880, 1760, 0.1), 0.6); break;
      case 'coin': X(t, sq(83, 0.07), 0.5, 0.2); X(t + 0.07, sq(88, 0.3, 0.2), 0.5, 0.2); break;
      case 'creak': X(t, voice.noise({ duration: 0.55, seed: s, filter: 'bandpass', freq: u => 380 + u * 1500, q: 7, attack: 0.05, decay: 0.3, crackle: 0.65 }, sr), 1.2, 0.3); break;
      case 'memory': [72, 76, 79, 83, 86].forEach((m, i) => X(t + i * 0.045, tri(m + 12, 0.08), 0.45, 0.4)); break;
      case 'jump': X(t, glide(hz(60), hz(74), 0.13), 0.35, c.pan); break;
      case 'wipe': X(t, glide(1400, 140, 0.45), 0.4); break;
      case 'door':
        X(t, voice.noise({ duration: 0.8, seed: s, filter: 'lowpass', freq: u => 4000 * Math.exp(-u * 5) + 250, decay: 0.35, crackle: 0.3 }, sr), 1.3, -0.3);
        X(t, voice.thump({ duration: 0.5, seed: s, from: 130, to: 38, sweep: 0.1, decay: 0.25, click: 0.6 }, sr), 1.2, -0.3);
        for (let i = 0; i < 6; i++) X(t + 0.25 + i * 0.09, voice.noise({ duration: 0.06, seed: s + i, filter: 'bandpass', freq: 1400 + i * 200, decay: 0.03, crackle: 0.8 }, sr), 0.5, -0.4);
        break;
      case 'pop': X(t, sq(84, 0.05), 0.5); X(t + 0.05, sq(91, 0.09), 0.5); break;
      case 'count': for (let i = 0; i < 8; i++) X(t + i * 0.05, sq(96, 0.02), 0.25); X(t + 0.42, sq(91, 0.25, 0.15), 0.45); break;
      case 'peek': X(t, glide(260, 720, 0.16, 'triangle'), 0.7, 0.1); break;
      case 'visor': X(t, voice.bell({ freq: 920, duration: 0.4, ratio: 2.71, index: 2, decay: 0.12 }, sr), 0.5, -0.3); break;
      case 'heart': [79, 83, 86, 91].forEach((m, i) => X(t + i * 0.06, sq(m, 0.06), 0.4)); break;
      case 'munch': X(t, voice.noise({ duration: 0.09, seed: s, filter: 'bandpass', freq: 900, q: 1.2, decay: 0.05, crackle: 0.85 }, sr), 0.9, c.pan); X(t + 0.12, voice.noise({ duration: 0.08, seed: s + 1, filter: 'bandpass', freq: 1100, q: 1.2, decay: 0.04, crackle: 0.85 }, sr), 0.7, c.pan); break;
      default: break;
    }
  }
  return mix.render({ reverb: { room: 0.35, damp: 0.5, width: 0.8 }, ceiling: -1, fadeIn: 0.02, fadeOut: 1.0 });
}
