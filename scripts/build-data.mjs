/*
 * Turns data/catalogue.json (imported) + data/curated.json (hand-written)
 * into the files the site ships: public/things.json and public/categories.json.
 *
 * Merge rule: a catalogue entry whose URL matches a curated find keeps the
 * curated slug and its original editorial copy. Everything else gets
 * generated metadata (slug, time estimate, rarity, category).
 *
 * Rarity for imported items is derived from the URL hash, so it is stable
 * between builds rather than random per build.
 */
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

const root = process.cwd();
const data = JSON.parse(await readFile(path.join(root, 'data', 'catalogue.json'), 'utf8'));
const curated = JSON.parse(await readFile(path.join(root, 'data', 'curated.json'), 'utf8'));

const norm = (u) => {
  try {
    const url = new URL(u);
    return `${url.host.replace(/^www\./, '').toLowerCase()}${url.pathname.replace(/\/$/, '').toLowerCase()}`;
  } catch {
    return u.toLowerCase();
  }
};

const hostOf = (u) => {
  try {
    return new URL(u).host.replace(/^www\./, '');
  } catch {
    return u;
  }
};

const slugify = (s) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);

const hash = (s) => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i += 1) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
};

/** Time cost by category, in seconds. Games cost more than toys. */
const GAME_CATS = new Set([
  'mini-games',
  'action-games',
  'arcade-portals',
  'rpg-games',
  'io-games',
  'business-games',
  'adventure-games',
  'puzzle-games',
  'word-nerd',
  'brain-train',
  'board-games',
  'sports-games',
  'geo-games',
  'decision-games',
  'drawing-games',
]);
const LONG_CATS = new Set(['audio-toys', 'visual-toys', 'sims-sandboxes', 'tiny-towns', 'audio-music', 'old-net-art']);

const timeFor = (item) => {
  if (item.kind === 'game') return 300;
  if (GAME_CATS.has(item.category)) return 300;
  if (LONG_CATS.has(item.category)) return 900;
  return 120;
};

const rarityFor = (url) => {
  const r = hash(url) % 1000;
  if (r < 700) return 'common';
  if (r < 920) return 'uncommon';
  if (r < 990) return 'rare';
  return 'whale';
};

const curatedByUrl = new Map(curated.map((c) => [norm(c.url), c]));
const usedSlugs = new Set();
const items = [];
const matched = new Set();

for (const entry of data.items) {
  const c = curatedByUrl.get(norm(entry.url));
  let slug = c ? c.slug : slugify(`${hostOf(entry.url)}-${entry.title}`);
  if (!slug) slug = `find-${hash(entry.url) % 100000}`;
  while (usedSlugs.has(slug)) slug = `${slug}-2`;
  usedSlugs.add(slug);

  const base = {
    slug,
    title: entry.title,
    url: entry.url,
    host: hostOf(entry.url),
    kind: entry.kind,
    category: entry.category,
    also: entry.also ?? [],
    note: entry.note,
    time: timeFor(entry),
    rarity: rarityFor(entry.url),
    curated: false,
  };

  if (c) {
    matched.add(c.slug);
    items.push({
      ...base,
      blurb: c.blurb,
      time: c.time,
      rarity: c.rarity,
      curated: true,
      flags: c.flags,
      moods: c.moods,
      tags: c.tags,
      what: c.what,
      how: c.how,
      why: c.why,
      tips: c.tips,
      faq: c.faq,
      added: c.added,
    });
  } else {
    items.push(base);
  }
}

// Hand-written finds that bored.com does not list still belong on the shelf.
const extras = curated.filter((c) => !matched.has(c.slug));
for (const c of extras) {
  items.push({
    slug: c.slug,
    title: c.title,
    url: c.url,
    host: hostOf(c.url),
    kind: 'site',
    category: 'pointless-fun',
    also: [],
    note: '',
    time: c.time,
    rarity: c.rarity,
    curated: true,
    blurb: c.blurb,
    flags: c.flags,
    moods: c.moods,
    tags: c.tags,
    what: c.what,
    how: c.how,
    why: c.why,
    tips: c.tips,
    faq: c.faq,
    added: c.added,
  });
}

const categories = data.categories
  .map((c) => {
    const list = items.filter((i) => i.category === c.slug);
    return { slug: c.slug, label: c.label, blurb: c.blurb, count: list.length };
  })
  .filter((c) => c.count > 0)
  .sort((a, b) => a.label.localeCompare(b.label));

items.sort((a, b) => a.title.localeCompare(b.title));

await writeFile(path.join(root, 'public', 'things.json'), JSON.stringify(items), 'utf8');
await writeFile(path.join(root, 'public', 'categories.json'), JSON.stringify(categories), 'utf8');

const curatedCount = items.filter((i) => i.curated).length;
console.log(
  `things.json: ${items.length} finds (${curatedCount} with full editorial copy), ${categories.length} categories, ${extras.length} extras not in the source list`,
);
