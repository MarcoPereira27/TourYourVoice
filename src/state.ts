// Everything the night remembers. Replaces the 2019 cookies.

export type Lang = 'pt' | 'en';

export interface Run {
  name: string;
  voice: number;
  /** One-off story beats: 'van.intro', 'diner.done', 'motel.key', ... */
  flags: Record<string, boolean>;
  /** What was picked at each choice, for the end-of-night recap. */
  choices: Record<string, string>;
  /** Room to resume in, and the door the player came through. */
  room: string | null;
  from: string | null;
}

export interface Settings {
  lang: Lang;
  muted: boolean;
  endings: { good: boolean; bad: boolean };
}

const RUN_KEY = 'tyv.run.v2';
const SETTINGS_KEY = 'tyv.settings.v2';

export const START_VOICE = 50;
export const GOOD_ENDING_ABOVE = 65;

function read<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function write(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Private mode or storage full: the run still works, it just won't resume.
  }
}

function defaultLang(): Lang {
  return (navigator.language || 'pt').toLowerCase().startsWith('pt') ? 'pt' : 'en';
}

export const settings: Settings = {
  lang: defaultLang(),
  muted: false,
  endings: { good: false, bad: false },
  ...read<Partial<Settings>>(SETTINGS_KEY),
};

export function saveSettings() {
  write(SETTINGS_KEY, settings);
}

function freshRun(name = ''): Run {
  return { name, voice: START_VOICE, flags: {}, choices: {}, room: null, from: null };
}

export let run: Run = read<Run>(RUN_KEY) ?? freshRun();

export function hasSavedRun(): boolean {
  return !!run.name && !!run.room;
}

export function newRun(name: string) {
  run = freshRun(name.trim().slice(0, 12));
  saveRun();
}

export function saveRun() {
  write(RUN_KEY, run);
}

export function clearRun() {
  run = freshRun();
  try {
    localStorage.removeItem(RUN_KEY);
  } catch {
    // ignore
  }
}

/** Adds to the voice meter, kept between 0 and 100. Returns the change actually applied. */
export function addVoice(delta: number): number {
  const before = run.voice;
  run.voice = Math.max(0, Math.min(100, run.voice + delta));
  saveRun();
  return run.voice - before;
}

export function setFlag(flag: string, value = true) {
  run.flags[flag] = value;
  saveRun();
}

export function flag(flag: string): boolean {
  return !!run.flags[flag];
}
