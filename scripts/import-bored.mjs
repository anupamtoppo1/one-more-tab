/*
 * Catalogue importer — reads bored.com's public category pages.
 *
 * Each category page ships the whole listing inside the Next.js payload as
 * JSON-LD-ish ItemList entries: { name, url, description }. 98 requests are
 * enough for the entire catalogue (names, outbound URLs, categories, and a
 * one-sentence summary), instead of ~1,900 listing pages.
 *
 * Kept: names, URLs, categories, and the first sentence of each summary
 * (attributed to bored.com in the UI). Their long editorial copy is not
 * collected.
 *
 * Usage: bun scripts/import-bored.mjs
 * Output: data/catalogue.json
 */
import { writeFile, mkdir, readFile } from 'node:fs/promises';
import path from 'node:path';

const BASE = 'https://www.bored.com';
const UA = 'OneMoreTabCatalogueImporter/1.0 (personal directory project)';
const dataDir = path.join(process.cwd(), 'data');
const outFile = path.join(dataDir, 'catalogue.json');

const decode = (s) =>
  String(s)
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#x27;|&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&nbsp;/g, ' ')
    .replace(/<[^>]*>/g, '')
    .replace(/\s+/g, ' ')
    .trim();

const firstSentence = (s, max = 150) => {
  const text = decode(s);
  const cut = text.match(/^.*?[.!?](\s|$)/);
  const first = cut ? cut[0].trim() : text;
  if (first.length <= max) return first;
  return `${first.slice(0, max).replace(/[,;:\s]+\S*$/, '')}…`;
};

async function get(url, tries = 3) {
  for (let i = 0; i < tries; i += 1) {
    try {
      const res = await fetch(url, { headers: { 'user-agent': UA } });
      if (!res.ok) throw new Error(String(res.status));
      return await res.text();
    } catch (err) {
      if (i === tries - 1) throw err;
      await new Promise((r) => setTimeout(r, 500 * (i + 1)));
    }
  }
  return '';
}

/** Pull every ItemList array out of the page (RSC payload is JSON-escaped). */
function itemLists(html) {
  const text = html.replace(/\\"/g, '"').replace(/\\\\/g, '\\');
  const key = '"itemListElement":';
  const out = [];
  let idx = 0;
  while ((idx = text.indexOf(key, idx)) !== -1) {
    const start = text.indexOf('[', idx + key.length);
    if (start < 0) break;
    let depth = 0;
    let end = -1;
    let inStr = false;
    let esc = false;
    for (let j = start; j < text.length; j += 1) {
      const ch = text[j];
      if (inStr) {
        if (esc) esc = false;
        else if (ch === '\\') esc = true;
        else if (ch === '"') inStr = false;
        continue;
      }
      if (ch === '"') inStr = true;
      else if (ch === '[') depth += 1;
      else if (ch === ']') {
        depth -= 1;
        if (depth === 0) {
          end = j;
          break;
        }
      }
    }
    if (end > 0) {
      try {
        const arr = JSON.parse(text.slice(start, end + 1));
        if (arr[0]?.['@type'] === 'ListItem' && arr[0].url) out.push(arr);
      } catch {
        /* not JSON, skip */
      }
    }
    idx = end > 0 ? end : idx + key.length;
  }
  return out;
}

const sitemap = await readFile(path.join(dataDir, 'sitemap.xml'), 'utf8');
const catUrls = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)]
  .map((m) => m[1])
  .filter((u) => u.includes('/category/'));

console.log(`reading ${catUrls.length} category pages`);

const categories = [];
const byUrl = new Map();
let failures = 0;

for (const [i, catUrl] of catUrls.entries()) {
  const slug = catUrl.replace(BASE, '').replace(/^\/category\//, '').replace(/\/$/, '');
  let html = '';
  try {
    html = await get(catUrl);
  } catch (err) {
    failures += 1;
    console.warn('  failed', slug, String(err));
    continue;
  }

  const h1 = html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/);
  const meta = html.match(/<meta name="description" content="([^"]*)"/);
  const label = h1 ? decode(h1[1]) : slug;
  const blurb = meta ? decode(meta[1]).replace(/\s*\d+\s+websites to explore\.?$/i, '') : '';

  const entries = itemLists(html).sort((a, b) => b.length - a.length)[0] ?? [];
  categories.push({ slug, label, blurb, count: entries.length });

  for (const e of entries) {
    const url = String(e.url ?? '').trim();
    if (!url || !e.name) continue;
    const existing = byUrl.get(url);
    if (existing) {
      if (!existing.also.includes(slug)) existing.also.push(slug);
      continue;
    }
    byUrl.set(url, {
      title: decode(e.name),
      url,
      note: firstSentence(e.description ?? ''),
      category: slug,
      also: [],
      kind: url.includes('bored.com/arcade/') ? 'game' : 'site',
    });
  }

  if ((i + 1) % 20 === 0) console.log(`  ${i + 1}/${catUrls.length} categories, ${byUrl.size} items`);
}

await mkdir(dataDir, { recursive: true });
await writeFile(
  outFile,
  JSON.stringify(
    {
      fetchedAt: new Date().toISOString(),
      source: 'https://www.bored.com/categories/',
      categories,
      items: [...byUrl.values()],
    },
    null,
    1,
  ),
  'utf8',
);

console.log(
  `wrote ${byUrl.size} items, ${categories.length} categories (${failures} page failures) to data/catalogue.json`,
);
