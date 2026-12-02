import type { Rarity } from './types';

const KEY = 'omt.v1';

export type ShelfEntry = { r: Rarity; at: number };

export type State = {
  day: string;
  tabsToday: number;
  depth: number;
  opened: string[];
  shelf: Record<string, ShelfEntry>;
  seen: string[];
  streak: { last: string; count: number };
  sound: boolean;
  budget: number;
};

const pad = (n: number) => String(n).padStart(2, '0');

export function dayKey(d: Date = new Date()): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function yesterdayKey(): string {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return dayKey(d);
}

function initial(): State {
  return {
    day: dayKey(),
    tabsToday: 0,
    depth: 0,
    opened: [],
    shelf: {},
    seen: [],
    streak: { last: '', count: 0 },
    sound: false,
    budget: 300,
  };
}

/** Day rollover: daily counters clear, an unbroken streak survives. */
export function rollDay(s: State): State {
  const today = dayKey();
  if (s.day !== today) {
    s.day = today;
    s.tabsToday = 0;
    s.opened = [];
    s.depth = 0;
    if (s.streak.last !== today && s.streak.last !== yesterdayKey()) {
      s.streak = { last: s.streak.last, count: 0 };
    }
  }
  return s;
}

export function load(): State {
  let s = initial();
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) s = { ...s, ...(JSON.parse(raw) as Partial<State>) };
  } catch {
    /* storage blocked: keep the in-memory default */
  }
  return rollDay(s);
}

export function save(s: State): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    /* ignore quota or privacy-mode errors */
  }
}

export function recordOpen(s: State, slug: string, r: Rarity): void {
  const today = dayKey();
  s.tabsToday += 1;
  s.opened = [slug, ...s.opened.filter((x) => x !== slug)].slice(0, 40);
  s.shelf[slug] = { r, at: Date.now() };
  if (!s.seen.includes(slug)) s.seen.push(slug);
  if (s.streak.last !== today) {
    s.streak.count = s.streak.last === yesterdayKey() ? s.streak.count + 1 : 1;
    s.streak.last = today;
  }
  save(s);
}

export function streakCount(s: State): number {
  const today = dayKey();
  return s.streak.last === today || s.streak.last === yesterdayKey() ? s.streak.count : 0;
}
