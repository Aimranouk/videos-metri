import timings from './timings.json';

export interface Line { who: string; text: string; mode?: string; at: number; dur: number }
export const LINES: Line[] = timings.lines as Line[];
export const DURATION: number = timings.duration;

export interface Word { text: string; at: number; end: number; line: number; index: number }

/** Words of each line, timed in proportion to their length (punctuation adds a little pause). */
export const WORDS: Word[][] = LINES.map((l, li) => {
  const parts = l.text.split(/\s+/).filter(Boolean);
  const weight = parts.map(w => w.replace(/[^\p{L}\p{N}]/gu, '').length + 1.2 + (/[.,!?…]$/.test(w) ? 1.6 : 0));
  const total = weight.reduce((a, b) => a + b, 0);
  let acc = 0;
  return parts.map((text, index) => {
    const at = l.at + (acc / total) * l.dur;
    acc += weight[index];
    return { text, at, end: l.at + (acc / total) * l.dur, line: li, index };
  });
});

/** Index of the line being said (or the last one said) at t; −1 before the first. */
export function lineAt(t: number, lead = 0.06): number {
  let i = -1;
  for (let k = 0; k < LINES.length; k++) if (t >= LINES[k].at - lead) i = k;
  return i;
}

export function speaking(who: string, t: number): boolean {
  return LINES.some(l => l.who === who && t >= l.at && t <= l.at + l.dur);
}

/** Start time of a word containing `needle` in line `li`. */
export function wordTime(li: number, needle: string, nth = 0): number {
  const ws = WORDS[li].filter(w => w.text.toLowerCase().includes(needle.toLowerCase()));
  return (ws[nth] ?? WORDS[li][0]).at;
}

export const T_OPEN = LINES[7].at + LINES[7].dur + 0.06;
export const T_YAYA = T_OPEN + 0.32;
export const T_LOLA_OPEN = wordTime(12, '¿eh?') - 0.12;
export const T_FUGA = LINES[13].at - 0.05;
export const T_FINAL = LINES[14].at - 0.05;
export const KNOCKS = [0.95, 1.3, wordTime(2, 'toc,'), wordTime(2, 'toc...'), LINES[5].at + 0.5];

export const NAMES: Record<string, string> = {
  lola: 'LOLA', petra: 'MAMÁ PETRA', pastor: 'EL PASTORCILLO', yaya: 'LA YAYA', narrador: '',
};
