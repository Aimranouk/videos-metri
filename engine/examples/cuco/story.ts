import T from './timings.json';

/** One spoken line, timed by the voice track (`--solo-voces`). */
export interface Line { who: string; mode?: string; text: string; at: number; dur: number }

export const LINES: Line[] = (T as { lines: Line[] }).lines;
export const DURATION: number = T.duration;

/** When each line starts / ends (seconds), by index. */
export const at = (i: number): number => LINES[i].at;
export const end = (i: number): number => LINES[i].at + LINES[i].dur;

/** The 12:00 moment: the minute hand reaches the top between the words of "Y dieron las doce". */
export const NOON = at(9) + LINES[9].dur * 0.75;
/** Cuqui bursts out (her "¡¡Cucú!!"). */
export const BURST = at(11) - 0.06;
/** The minute hand spins a whole turn on "¡Yo doy vueltas!". */
export const SPIN = at(7) + LINES[7].dur * 0.5;
/** Hora's antlers pop (she is the one "with horns") and fall off at the twist. */
export const HORNS_ON = at(0) + LINES[0].dur * 0.55;
export const HORNS_OFF = at(8) + LINES[8].dur * 0.72;

/** Index of the line being said at t (or -1). */
export function speakingLine(t: number): number {
  for (let i = 0; i < LINES.length; i++) if (t >= LINES[i].at && t < LINES[i].at + LINES[i].dur) return i;
  return -1;
}

/** Index of the line whose subtitle shows at t: from its start until the next begins. */
export function subtitleLine(t: number): number {
  let k = -1;
  for (let i = 0; i < LINES.length; i++) if (t >= LINES[i].at - 0.06) k = i;
  if (k >= 0 && t > end(k) + 0.9) return -1;
  return k;
}

/** True while `who` speaks. */
export const speaks = (who: string, t: number): boolean => {
  const i = speakingLine(t);
  return i >= 0 && LINES[i].who === who;
};

/** Mode of the current line of `who` ('' if silent). */
export const modeOf = (who: string, t: number): string => {
  const i = speakingLine(t);
  return i >= 0 && LINES[i].who === who ? LINES[i].mode ?? 'normal' : '';
};

/** Word timing estimated from the letters of the line (Kokoro gives none). */
export function words(i: number): { w: string; a: number; b: number }[] {
  const l = LINES[i], parts = l.text.split(/\s+/).filter(Boolean);
  const weight = parts.map(p => p.replace(/[^\p{L}\p{N}]/gu, '').length + 1.6 + (/[.,!?…]$/.test(p) ? 2.2 : 0));
  const total = weight.reduce((a, b) => a + b, 0);
  let acc = 0;
  return parts.map((w, k) => {
    const a = l.at + (acc / total) * l.dur;
    acc += weight[k];
    return { w, a, b: l.at + (acc / total) * l.dur };
  });
}
