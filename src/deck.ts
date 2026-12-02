import type { Rarity, Thing } from './types';

/*
 * Rarity describes how obscure the find is, not a fake gacha roll.
 * Weighting keeps the deck mostly sane, with a rare or whale turning up
 * roughly one card in eight.
 */
const WEIGHT: Record<Rarity, number> = { common: 62, uncommon: 26, rare: 10, whale: 2 };

/** Largest deck we bother ordering; a 1,900-item pool shuffles a sample. */
const MAX_DECK = 400;

function sample(pool: Thing[], max: number): Thing[] {
  if (pool.length <= max) return pool.slice();
  const copy = pool.slice();
  for (let i = 0; i < max; i += 1) {
    const j = i + Math.floor(Math.random() * (copy.length - i));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy.slice(0, max);
}

/** Weighted shuffle: rarer finds come up less often, never never. */
export function shuffle(pool: Thing[], max = MAX_DECK): Thing[] {
  const left = sample(pool, max);
  const out: Thing[] = [];
  while (left.length > 0) {
    const total = left.reduce((n, t) => n + WEIGHT[t.rarity], 0);
    let r = Math.random() * total;
    let i = 0;
    for (; i < left.length - 1; i += 1) {
      r -= WEIGHT[left[i].rarity];
      if (r <= 0) break;
    }
    out.push(left.splice(i, 1)[0]);
  }
  return out;
}

/** The chain: the next card is usually a neighbour of the one you just saw. */
export function relatedTo(current: Thing, pool: Thing[]): Thing | undefined {
  const near = pool.filter(
    (t) =>
      t.slug !== current.slug &&
      (t.category === current.category ||
        (t.moods && current.moods && t.moods.some((m) => current.moods?.includes(m))) ||
        (t.tags && current.tags && t.tags.some((g) => current.tags?.includes(g)))),
  );
  if (near.length === 0) return undefined;
  return near[Math.floor(Math.random() * near.length)];
}

/** Deterministic pick of the day, identical for everyone. */
export function dailyIndex(dateKey: string, length: number): number {
  let h = 2166136261;
  for (let i = 0; i < dateKey.length; i += 1) {
    h ^= dateKey.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h) % length;
}
