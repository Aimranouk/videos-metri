import timings from '../../../estrellas/2026-12-19/timings.json';

export interface Line { who: string; text: string; mode?: string; at: number; dur: number }
export const LINES = timings.lines as Line[];
export const DURATION = timings.duration;
export const at = (i: number): number => LINES[i].at;

/** Story marks (scene seconds), all taken from the voices. */
export const T = {
  leap: at(6) + 0.45,   // Bruno jumps back up after "vuelve Bruno"
  click: at(10) + 0.05, // the light goes on
  yawn: at(10) + 0.9,
  hand: at(11) - 0.5,   // the hand comes down
  grab: at(11) + 0.45,
  lift: at(11) + 0.6,
  brush: at(12) - 0.35, // brushing in the mirror
  faint: at(13) - 0.2,  // the tube faints
};
