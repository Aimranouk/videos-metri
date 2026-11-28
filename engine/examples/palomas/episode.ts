/** The timed episode the pipeline writes (episode.json) and the scene plays. */
export type Who = string;
export type Mode = 'normal' | 'whisper' | 'shout';
export type Mood = 'atardecer' | 'noche' | 'manana';
export type SetName = 'cable' | 'tejado' | 'balcon' | 'parque';

export interface Line {
  who: Who; mode: Mode; to?: Who; text: string;
  at: number; dur: number;
  bubble?: { text: string; over: Who };
  react?: Who[];
}

export interface Episode {
  title: string; subtitle?: string; mood: Mood; handle?: string;
  cast?: Who[]; set?: SetName; barrio?: string;
  lines: Line[];
  outro: { text: string; at: number };
  duration: number;
}
