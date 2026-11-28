/** The timed episode the pipeline writes (episode.json) and the scene plays. */
export type Who = 'narrador' | 'paco' | 'lola' | 'mari';
export type Mode = 'normal' | 'whisper' | 'shout';
export type Mood = 'atardecer' | 'noche' | 'manana';

export interface Line {
  who: Who; mode: Mode; to?: Exclude<Who, 'narrador'>; text: string;
  at: number; dur: number;
  bubble?: { text: string; over: Exclude<Who, 'narrador'> };
  react?: Exclude<Who, 'narrador'>[];
}

export interface Episode {
  title: string; subtitle?: string; mood: Mood; handle?: string;
  lines: Line[];
  outro: { text: string; at: number };
  duration: number;
}
