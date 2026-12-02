/*
 * Post-build: generate one static page per find (dist/f/<slug>.html), one per
 * category (dist/c/<slug>.html) and sitemap.xml, from the built catalogue.
 */
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';

const root = process.cwd();
const dist = path.join(root, 'dist');
const SITE = 'https://onemoretab.fun';

const things = JSON.parse(await readFile(path.join(root, 'public', 'things.json'), 'utf8'));
const categories = JSON.parse(await readFile(path.join(root, 'public', 'categories.json'), 'utf8'));

const esc = (s) =>
  String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

const timeLabel = (s) => (s <= 30 ? '30 sec' : s <= 120 ? '2 min' : s <= 300 ? '5 min' : '15 min +');
const rarityLabel = (r) => (r === 'whale' ? '1 of 100' : r);

const catBySlug = new Map(categories.map((c) => [c.slug, c]));
const catLabel = (slug) => catBySlug.get(slug)?.label ?? slug;

const indexHtml = await readFile(path.join(dist, 'index.html'), 'utf8');
const rawCss = indexHtml.match(/href="([^"]+\.css)"/);
const rawJs = indexHtml.match(/src="([^"]+\.js)"/);
if (!rawCss || !rawJs) throw new Error('Could not find built CSS/JS in dist/index.html — run vite build first.');

const asset = (p) => `../${p.replace(/^\.\//, '')}`;
const cssHref = asset(rawCss[1]);
const jsSrc = asset(rawJs[1]);

const favicon =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect width='32' height='32' rx='7' fill='%2312110f'/%3E%3Crect x='7' y='7' width='18' height='18' rx='4' fill='%23c9ff3b'/%3E%3C/svg%3E";

const nav = (current) => `
      <nav class="wrap nav" aria-label="Sections">
        <a href="../index.html">Loop</a>
        <a href="../categories.html"${current === 'categories' ? ' aria-current="page"' : ''}>Categories</a>
        <a href="../browse.html"${current === 'browse' ? ' aria-current="page"' : ''}>Browse</a>
        <a href="../today.html">Today</a>
        <a href="../shelf.html">Shelf</a>
        <a href="../about.html">About</a>
      </nav>`;

const header = (current = 'browse') => `
    <header class="topbar">
      <div class="wrap topbar__inner">
        <a class="brand" href="../index.html"><span class="brand__dot"></span>One More Tab</a>
        <div class="counters">
          <span class="chip chip--lime">One card at a time</span>
          <a class="chip" href="../index.html">Back to the loop</a>
        </div>
      </div>${nav(current)}
    </header>`;

const footer = `
    <footer class="footer">
      <div class="wrap footer__inner">
        <span>© 2026 One More Tab</span>
        <a href="../about.html">How it works</a>
        <a href="../report.html">Report a dead link</a>
        <a href="../browse.html">Search all ${things.length}</a>
        <span>Static site · nothing tracked</span>
      </div>
    </footer>`;

const mini = (o, prefix = './') => `
            <a class="mini" href="${prefix}${o.slug}.html" data-rarity="${o.rarity}">
              <span class="card__host">${esc(o.host)}</span>
              <span class="mini__title">${esc(o.title)}</span>
              <span class="mini__blurb">${esc(o.blurb ?? o.note ?? '')}</span>
              <span class="mini__foot"><span class="chip">${timeLabel(o.time)}</span>${
                o.rarity !== 'common' ? `<span class="chip">${rarityLabel(o.rarity)}</span>` : ''
              }${o.kind === 'game' ? '<span class="chip">game</span>' : ''}</span>
            </a>`;

const relatedTo = (t) => {
  const same = things.filter((o) => o.slug !== t.slug && o.category === t.category);
  const out = same.slice(0, 3);
  if (out.length < 3) {
    const more = things.filter((o) => o.slug !== t.slug && o.category !== t.category && !out.includes(o));
    while (out.length < 3 && more.length) out.push(more.shift());
  }
  return out;
};

await mkdir(path.join(dist, 'f'), { recursive: true });
await mkdir(path.join(dist, 'c'), { recursive: true });

let written = 0;

for (const t of things) {
  const url = `${SITE}/f/${t.slug}.html`;
  const cat = catBySlug.get(t.category);
  const related = relatedTo(t);

  const ld = [
    {
      '@context': 'https://schema.org',
      '@type': 'WebPage',
      name: `${t.title} — One More Tab`,
      description: t.blurb ?? t.note,
      url,
      dateModified: t.added,
      isPartOf: { '@type': 'WebSite', name: 'One More Tab', url: `${SITE}/` },
      mainEntity: { '@type': 'WebSite', name: t.title, url: t.url },
    },
    {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Home', item: `${SITE}/` },
        { '@type': 'ListItem', position: 2, name: 'Browse', item: `${SITE}/browse.html` },
        { '@type': 'ListItem', position: 3, name: cat?.label ?? t.category, item: `${SITE}/c/${t.category}.html` },
        { '@type': 'ListItem', position: 4, name: t.title, item: url },
      ],
    },
  ];
  if (t.faq?.length) {
    ld.push({
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: t.faq.map(([q, a]) => ({
        '@type': 'Question',
        name: q,
        acceptedAnswer: { '@type': 'Answer', text: a },
      })),
    });
  }

  const editorial = t.curated
    ? `
          <h2>What it is</h2>
          <p>${esc(t.what)}</p>

          <h2>How to use it</h2>
          <p>${esc(t.how)}</p>

          <h2>Why it is here</h2>
          <p>${esc(t.why)}</p>

          <h2>Tips</h2>
          <ul>
            ${(t.tips ?? []).map((tip) => `<li>${esc(tip)}</li>`).join('\n            ')}
          </ul>

          <h2>FAQ</h2>
          <div class="faq">
            ${(t.faq ?? [])
              .map(([q, a]) => `<details><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`)
              .join('\n            ')}
          </div>`
    : `
          <h2>What it is</h2>
          <p>${esc(t.note)}</p>
          <p class="hint">One-line summary quoted from Bored.com's listing. Everything else on this page (category, time, rarity) is ours.</p>

          <h2>The spec</h2>
          <ul>
            <li><strong>Category:</strong> <a href="../c/${t.category}.html">${esc(cat?.label ?? t.category)}</a></li>
            <li><strong>Goes to:</strong> ${esc(t.host)}</li>
            <li><strong>Time cost:</strong> ${timeLabel(t.time)}</li>
            <li><strong>Rarity:</strong> ${rarityLabel(t.rarity)}</li>
            <li><strong>Type:</strong> ${t.kind === 'game' ? 'browser game' : 'website or toy'}</li>
          </ul>`;

  const html = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${esc(t.title)} — ${esc(cat?.label ?? 'find')} on One More Tab</title>
    <meta name="description" content="${esc(t.blurb ?? t.note)}" />
    <meta name="theme-color" content="#f4f1e8" />
    <meta property="og:type" content="article" />
    <meta property="og:title" content="${esc(t.title)}" />
    <meta property="og:description" content="${esc(t.blurb ?? t.note)}" />
    <meta property="og:url" content="${url}" />
    <link rel="canonical" href="${url}" />
    <link rel="icon" href="${favicon}" />
    <link rel="stylesheet" href="${cssHref}" />
    ${ld.map((b) => `<script type="application/ld+json">${JSON.stringify(b)}</script>`).join('\n    ')}
    <script type="module" src="${jsSrc}"></script>
  </head>
  <body data-page="find">${header()}
    <main class="wrap">
      <p class="breadcrumbs">
        <a href="../index.html">Home</a> /
        <a href="../browse.html">Browse</a> /
        <a href="../c/${t.category}.html">${esc(cat?.label ?? t.category)}</a> /
        <span>${esc(t.title)}</span>
      </p>

      <article>
        <div class="card__top">
          <span class="card__host">${esc(t.host)}</span>
          <span class="rarity" data-r="${t.rarity}">${rarityLabel(t.rarity)}</span>
        </div>
        <h1 class="page-title">${esc(t.title)}</h1>
        <p class="lede">${esc(t.blurb ?? t.note)}</p>

        <div class="facts">
          <span class="chip chip--lime">${timeLabel(t.time)}</span>
          <span class="chip">${esc(cat?.label ?? t.category)}</span>
          ${t.kind === 'game' ? '<span class="chip">game</span>' : '<span class="chip">website</span>'}
          ${t.flags?.sound ? '<span class="chip">headphones</span>' : ''}
          ${t.flags?.friend ? '<span class="chip">better with a friend</span>' : ''}
          ${t.flags?.mobile ? '<span class="chip">phone ok</span>' : ''}
        </div>

        <div class="filters">
          <a class="btn btn--primary btn--big" href="${esc(t.url)}" target="_blank" rel="noopener noreferrer">Open ${esc(
            t.host,
          )} ↗</a>
          <a class="btn btn--link" href="../index.html">Give me another card</a>
        </div>

        <div class="prose">
${editorial}

          <p class="hint">${t.curated ? `Reviewed ${esc(t.added)} · ` : ''}${timeLabel(t.time)} · ${rarityLabel(t.rarity)}</p>
        </div>
      </article>

      <section class="section">
        <h2>Go one deeper</h2>
        <p class="lede">Neighbours from the same corner of the catalogue.</p>
        <div class="grid">${related.map((o) => mini(o)).join('')}
        </div>
      </section>
    </main>${footer}
  </body>
</html>
`;

  await writeFile(path.join(dist, 'f', `${t.slug}.html`), html, 'utf8');
  written += 1;
}

for (const c of categories) {
  const list = things.filter((t) => t.category === c.slug);
  const url = `${SITE}/c/${c.slug}.html`;
  const html = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${esc(c.label)} — ${list.length} finds on One More Tab</title>
    <meta name="description" content="${esc(c.blurb || `${c.label}: ${list.length} hand-listed finds.`)}" />
    <meta name="theme-color" content="#f4f1e8" />
    <link rel="canonical" href="${url}" />
    <link rel="icon" href="${favicon}" />
    <link rel="stylesheet" href="${cssHref}" />
    <script type="application/ld+json">${JSON.stringify({
      '@context': 'https://schema.org',
      '@type': 'CollectionPage',
      name: `${c.label} — One More Tab`,
      description: c.blurb,
      url,
      isPartOf: { '@type': 'WebSite', name: 'One More Tab', url: `${SITE}/` },
    })}</script>
    <script type="module" src="${jsSrc}"></script>
  </head>
  <body data-page="category">${header('categories')}
    <main class="wrap">
      <p class="breadcrumbs">
        <a href="../index.html">Home</a> /
        <a href="../categories.html">Categories</a> /
        <span>${esc(c.label)}</span>
      </p>
      <h1 class="page-title">${esc(c.label)}</h1>
      <p class="lede">${esc(c.blurb)}</p>
      <p class="count">${list.length} finds · <a href="../browse.html">search everything</a></p>
      <div class="grid">${list.map((o) => mini(o)).join('')}
      </div>
    </main>${footer}
  </body>
</html>
`;
  await writeFile(path.join(dist, 'c', `${c.slug}.html`), html, 'utf8');
}

const urls = [
  '/',
  '/categories.html',
  '/browse.html',
  '/today.html',
  '/shelf.html',
  '/about.html',
  '/report.html',
  ...categories.map((c) => `/c/${c.slug}.html`),
  ...things.map((t) => `/f/${t.slug}.html`),
];
const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((u) => `  <url><loc>${SITE}${u}</loc></url>`).join('\n')}
</urlset>
`;
await writeFile(path.join(dist, 'sitemap.xml'), sitemap, 'utf8');

console.log(
  `find-pages: ${written} find pages, ${categories.length} category pages, ${urls.length} sitemap URLs`,
);
