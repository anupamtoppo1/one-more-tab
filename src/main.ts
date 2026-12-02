import './styles.css';
import type { Category, Thing } from './types';
import { dailyIndex, relatedTo, shuffle } from './deck';
import { dayKey, load, recordOpen, save, streakCount, type State } from './store';
import { burst, card, categoryTile, el, mini, tile, toast } from './ui';
import { chime, click, setSound } from './sound';

let things: Thing[] = [];
let categories: Category[] = [];
let state: State;

const BUDGETS: { v: number; label: string; sub: string }[] = [
  { v: 30, label: '30 sec', sub: 'a micro-break' },
  { v: 120, label: '2 min', sub: 'waiting on a build' },
  { v: 300, label: '5 min', sub: 'the sweet spot' },
  { v: 900, label: '15 min +', sub: 'on purpose' },
];

const detailHref = (t: Thing): string => `./f/${t.slug}.html`;
const categoryHref = (slug: string): string => `./c/${slug}.html`;
const catLabel = (slug: string): string => categories.find((c) => c.slug === slug)?.label ?? slug;

/**
 * What counts as a game for the home rail: the arcade entries, every category
 * whose slug ends in -games, and the arcade portals.
 */
const isGame = (t: Thing): boolean =>
  t.kind === 'game' || /-games$/.test(t.category) || t.category === 'arcade-portals';

function byslug(slug: string): Thing | undefined {
  return things.find((t) => t.slug === slug);
}

function paintHeader(): void {
  const tabs = document.querySelector('#count-tabs');
  const streak = document.querySelector('#count-streak');
  const shelf = document.querySelector('#count-shelf');
  const total = document.querySelectorAll('#count-total');
  if (tabs) tabs.textContent = String(state.tabsToday);
  if (streak) streak.textContent = String(streakCount(state));
  if (shelf) shelf.textContent = String(Object.keys(state.shelf).length);
  total.forEach((n) => {
    n.textContent = String(things.length);
  });
}

function initSoundToggle(): void {
  const btn = document.querySelector<HTMLButtonElement>('#sound-toggle');
  if (!btn) return;
  const paint = () => {
    btn.textContent = state.sound ? 'Sound on' : 'Sound off';
    btn.setAttribute('aria-pressed', String(state.sound));
    btn.classList.toggle('chip--lime', state.sound);
  };
  paint();
  btn.addEventListener('click', () => {
    state.sound = !state.sound;
    setSound(state.sound);
    save(state);
    paint();
    if (state.sound) click();
  });
}

/** Only the open action counts towards the tab counter and the shelf. */
function wireOpen(root: HTMLElement, t: Thing, after?: () => void): void {
  const open = root.querySelector<HTMLAnchorElement>('[data-open]');
  open?.addEventListener('click', () => {
    recordOpen(state, t.slug, t.rarity);
    paintHeader();
    paintStamps();
    click();
    if (t.rarity === 'rare' || t.rarity === 'whale') {
      chime();
      burst(root);
    }
    if (after) window.setTimeout(after, 600);
  });
}

/* ---------------- the loop ---------------- */

function initLoop(): void {
  const stage = document.querySelector<HTMLElement>('#stage');
  const budgetRow = document.querySelector<HTMLElement>('#budget');
  const depthLabel = document.querySelector<HTMLElement>('#depth-label');
  const brake = document.querySelector<HTMLElement>('#brake');
  if (!stage) return;

  let queue: Thing[] = [];
  let current: Thing | undefined;

  const pool = (): Thing[] =>
    state.budget >= 900 ? things.slice() : things.filter((t) => t.time <= state.budget);

  const resetDeck = (): void => {
    queue = shuffle(pool());
    current = undefined;
  };

  const pick = (): Thing | undefined => {
    const list = pool();
    if (list.length === 0) return undefined;
    if (current) {
      const near = Math.random() < 0.6 ? relatedTo(current, list) : undefined;
      if (near) {
        queue = queue.filter((t) => t.slug !== near.slug);
        return near;
      }
    }
    if (queue.length === 0) queue = shuffle(list);
    return queue.shift();
  };

  const show = (t: Thing): void => {
    const old = stage.querySelector<HTMLElement>('.card');
    const node = card(t, {
      detailHref: detailHref(t),
      actions: 'loop',
      categoryLabel: catLabel(t.category),
      categoryHref: categoryHref(t.category),
    });
    wireOpen(node, t, advance);
    node.querySelector('[data-next]')?.addEventListener('click', advance);
    current = t;
    state.depth += 1;
    if (depthLabel) depthLabel.textContent = `${state.depth} tab${state.depth === 1 ? '' : 's'} deep`;

    if (old) {
      old.classList.add('is-out');
      window.setTimeout(() => {
        old.remove();
        stage.append(node);
      }, 150);
    } else {
      stage.append(node);
    }
  };

  function advance(): void {
    const next = pick();
    if (next) show(next);
  }

  if (budgetRow) {
    budgetRow.textContent = '';
    BUDGETS.forEach((b) => {
      const btn = el('button', 'pill');
      btn.type = 'button';
      btn.append(document.createTextNode(b.label));
      btn.append(el('span', '', b.sub));
      btn.setAttribute('aria-pressed', String(state.budget === b.v));
      btn.addEventListener('click', () => {
        state.budget = b.v;
        save(state);
        [...budgetRow.children].forEach((c) => c.setAttribute('aria-pressed', 'false'));
        btn.setAttribute('aria-pressed', 'true');
        resetDeck();
        state.depth = 0;
        if (depthLabel) depthLabel.textContent = '0 tabs deep';
        stage.textContent = '';
        advance();
      });
      budgetRow.append(btn);
    });
  }

  const brakeMore = document.querySelector<HTMLButtonElement>('#brake-more');
  brakeMore?.addEventListener('click', () => {
    if (brake) brake.hidden = true;
  });
  if (brake) {
    window.setTimeout(() => {
      brake.hidden = false;
    }, 5 * 60 * 1000);
  }

  document.addEventListener('keydown', (e) => {
    const target = e.target as HTMLElement | null;
    if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')) return;
    if (e.key === ' ' && !(target && (target.tagName === 'BUTTON' || target.tagName === 'A'))) {
      e.preventDefault();
      advance();
    }
    if (e.key === 'Enter' && !(target && (target.tagName === 'BUTTON' || target.tagName === 'A'))) {
      stage.querySelector<HTMLAnchorElement>('[data-open]')?.click();
    }
  });

  resetDeck();
  advance();
  paintStamps();
}

function paintStamps(): void {
  const row = document.querySelector<HTMLElement>('#stamps');
  const count = document.querySelector<HTMLElement>('#stamps-count');
  if (!row) return;
  row.textContent = '';
  const openedToday = state.opened.map(byslug).filter((t): t is Thing => Boolean(t));
  if (count) count.textContent = `${openedToday.length} find${openedToday.length === 1 ? '' : 's'}`;
  if (openedToday.length === 0) {
    row.append(el('span', 'stamp stamp--empty', 'Nothing yet — open one'));
    return;
  }
  openedToday.forEach((t) => {
    const node = el('a', 'stamp', t.title);
    node.href = detailHref(t);
    node.dataset.r = t.rarity;
    row.append(node);
  });
}

/* ---------------- browse ---------------- */

function initBrowse(): void {
  const grid = document.querySelector<HTMLElement>('#grid');
  const countEl = document.querySelector<HTMLElement>('#result-count');
  const search = document.querySelector<HTMLInputElement>('#search');
  const catSelect = document.querySelector<HTMLSelectElement>('#f-cat');
  const moreWrap = document.querySelector<HTMLElement>('#more-wrap');
  if (!grid) return;

  const PAGE = 60;
  const filter = { q: '', time: 0, rarity: '', category: '' };
  let shown = PAGE;

  const matches = (): Thing[] => {
    const q = filter.q.trim().toLowerCase();
    return things.filter((t) => {
      if (filter.time !== 0 && t.time > filter.time) return false;
      if (filter.rarity && t.rarity !== filter.rarity) return false;
      if (filter.category && t.category !== filter.category) return false;
      if (!q) return true;
      const hay = `${t.title} ${t.note} ${t.blurb ?? ''} ${t.host} ${catLabel(t.category)}`.toLowerCase();
      return hay.includes(q);
    });
  };

  const render = (): void => {
    const list = matches();
    grid.textContent = '';
    list.slice(0, shown).forEach((t) => grid.append(mini(t, detailHref(t), catLabel(t.category))));
    if (countEl) {
      countEl.textContent = `showing ${Math.min(shown, list.length)} of ${list.length} matches · ${things.length} finds total`;
    }
    if (list.length === 0) {
      grid.append(el('p', 'empty', 'Nothing matches that. Loosen a filter, or hit the loop and let it choose.'));
    }
    if (moreWrap) {
      moreWrap.textContent = '';
      if (list.length > shown) {
        const more = el('button', 'pill', `Show ${Math.min(PAGE, list.length - shown)} more`);
        more.type = 'button';
        more.addEventListener('click', () => {
          shown += PAGE;
          render();
        });
        moreWrap.append(more);
      }
    }
  };

  if (catSelect) {
    const any = el('option', '', `Any category (${things.length})`);
    any.value = '';
    catSelect.append(any);
    categories.forEach((c) => {
      const opt = el('option', '', `${c.label} (${c.count})`);
      opt.value = c.slug;
      catSelect.append(opt);
    });
    catSelect.addEventListener('change', () => {
      filter.category = catSelect.value;
      shown = PAGE;
      render();
    });
  }

  const group = (
    wrapId: string,
    opts: { v: string; l: string }[],
    active: string,
    onPick: (v: string) => void,
  ): void => {
    const wrap = document.querySelector<HTMLElement>(wrapId);
    if (!wrap) return;
    opts.forEach((o) => {
      const b = el('button', 'toggle', o.l);
      b.type = 'button';
      b.setAttribute('aria-pressed', String(o.v === active));
      b.addEventListener('click', () => {
        [...wrap.children].forEach((c) => c.setAttribute('aria-pressed', 'false'));
        b.setAttribute('aria-pressed', 'true');
        onPick(o.v);
        shown = PAGE;
        render();
      });
      wrap.append(b);
    });
  };

  group(
    '#f-time',
    [
      { v: '0', l: 'Any time' },
      { v: '30', l: '30 sec' },
      { v: '120', l: '2 min' },
      { v: '300', l: '5 min' },
      { v: '900', l: '15 min +' },
    ],
    '0',
    (v) => {
      filter.time = Number(v);
    },
  );
  group(
    '#f-rarity',
    [
      { v: '', l: 'Any rarity' },
      { v: 'uncommon', l: 'uncommon' },
      { v: 'rare', l: 'rare' },
      { v: 'whale', l: '1 of 100' },
    ],
    '',
    (v) => {
      filter.rarity = v;
    },
  );

  search?.addEventListener('input', () => {
    filter.q = search.value;
    shown = PAGE;
    render();
  });

  render();
}

/* ---------------- every game (home rail) ---------------- */

function initGames(): void {
  const list = document.querySelector<HTMLElement>('#games-list');
  const count = document.querySelector<HTMLElement>('#games-count');
  const search = document.querySelector<HTMLInputElement>('#games-search');
  if (!list) return;

  const games = things.filter(isGame).sort((a, b) => a.title.localeCompare(b.title));

  const render = (query = ''): void => {
    const needle = query.trim().toLowerCase();
    const matches = needle
      ? games.filter((t) => `${t.title} ${t.host} ${catLabel(t.category)}`.toLowerCase().includes(needle))
      : games;
    list.textContent = '';
    matches.forEach((t) => {
      const row = el('a', 'game-row');
      row.href = detailHref(t);
      row.append(el('b', '', t.title));
      row.append(el('span', '', t.host));
      list.append(row);
    });
    if (count) count.textContent = `${matches.length} game${matches.length === 1 ? '' : 's'}`;
    if (matches.length === 0) list.append(el('p', 'hint', 'No game matches that.'));
  };

  search?.addEventListener('input', () => render(search.value));
  render();
}

/* ---------------- categories ---------------- */

function initCategories(): void {
  const grid = document.querySelector<HTMLElement>('#cats');
  const countEl = document.querySelector<HTMLElement>('#cat-count');
  if (!grid) return;
  categories.forEach((c) => grid.append(categoryTile(c)));
  if (countEl) countEl.textContent = `${categories.length} categories · ${things.length} finds`;
}

/* ---------------- today ---------------- */

function initToday(): void {
  const stage = document.querySelector<HTMLElement>('#stage');
  const share = document.querySelector<HTMLButtonElement>('#share');
  const streakLine = document.querySelector<HTMLElement>('#streak-line');
  if (!stage) return;

  const t = things[dailyIndex(dayKey(), things.length)];
  if (streakLine) {
    const n = streakCount(state);
    streakLine.textContent =
      n > 0
        ? `You are ${n} day${n === 1 ? '' : 's'} into a streak. Open today's find before midnight to keep it going.`
        : 'No streak yet. Open today\u2019s find and day one starts.';
  }
  if (!t) return;

  const node = card(t, {
    detailHref: detailHref(t),
    actions: 'single',
    categoryLabel: catLabel(t.category),
    categoryHref: categoryHref(t.category),
  });
  wireOpen(node, t);
  stage.append(node);

  share?.addEventListener('click', () => {
    const url = `${location.origin}${location.pathname}`;
    const text = `Today's find on One More Tab: ${t.title} — ${url}`;
    if (navigator.share) {
      void navigator.share({ title: 'One More Tab', text, url }).catch(() => undefined);
      return;
    }
    void navigator.clipboard
      .writeText(text)
      .then(() => toast('Link copied'))
      .catch(() => toast('Copy failed — select the address bar'));
  });
}

/* ---------------- shelf ---------------- */

function initShelf(): void {
  const stats = document.querySelector<HTMLElement>('#stats');
  const bars = document.querySelector<HTMLElement>('#mood-bars');
  const board = document.querySelector<HTMLElement>('#board');
  if (!stats || !board) return;

  const collected = things.filter((t) => Boolean(state.shelf[t.slug]));
  const rares = collected.filter((t) => t.rarity === 'rare' || t.rarity === 'whale');
  const pct = things.length ? Math.round((collected.length / things.length) * 100) : 0;

  const stat = (value: string, label: string): HTMLElement => {
    const wrap = el('div', 'stat');
    wrap.append(el('b', '', value));
    wrap.append(el('span', '', label));
    return wrap;
  };

  stats.append(
    stat(`${collected.length}/${things.length}`, 'collected'),
    stat(`${pct}%`, 'of the whole catalogue'),
    stat(String(streakCount(state)), 'day streak'),
    stat(String(rares.length), 'rare or better'),
  );

  if (bars) {
    const byCat = new Map<string, Thing[]>();
    collected.forEach((t) => {
      const list = byCat.get(t.category) ?? [];
      list.push(t);
      byCat.set(t.category, list);
    });
    const rows = [...byCat.entries()].slice(0, 12);
    if (rows.length === 0) {
      bars.append(el('p', 'empty', 'Open a few finds and your categories show up here.'));
    }
    rows.forEach(([slug, list]) => {
      const total = things.filter((t) => t.category === slug).length;
      const row = el('div', '');
      row.style.marginTop = '14px';
      const head = el('div', 'count');
      head.textContent = `${catLabel(slug)} — ${list.length}/${total}`;
      const bar = el('div', 'bar');
      const fill = el('i');
      fill.style.width = `${total ? Math.round((list.length / total) * 100) : 0}%`;
      bar.append(fill);
      row.append(head, bar);
      bars.append(row);
    });
  }

  if (collected.length === 0) {
    board.append(el('p', 'empty', 'Nothing collected yet. Every find you open gets stamped here — start with the loop.'));
    return;
  }
  collected.forEach((t) => board.append(tile(t, true, detailHref(t))));
}

/* ---------------- report ---------------- */

function initReport(): void {
  const form = document.querySelector<HTMLFormElement>('#report-form');
  const select = document.querySelector<HTMLSelectElement>('#report-thing');
  const note = document.querySelector<HTMLTextAreaElement>('#report-note');
  if (!form || !select || !note) return;

  things
    .slice()
    .sort((a, b) => a.title.localeCompare(b.title))
    .forEach((t) => {
      const opt = el('option', '', `${t.title} — ${t.host}`);
      opt.value = t.slug;
      select.append(opt);
    });

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const chosen = things.find((t) => t.slug === select.value);
    const subject = `Dead link: ${chosen ? chosen.title : 'unknown'}`;
    const body = `Find: ${chosen ? `${chosen.title} — ${chosen.url}` : 'not selected'}\n\nWhat happened:\n${
      note.value || 'Page does not load.'
    }\n\nReported from ${location.href}`;
    window.location.href = `mailto:hello@onemoretab.fun?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    toast('Opening your mail app');
  });
}

/* ---------------- boot ---------------- */

async function boot(): Promise<void> {
  state = load();
  state.depth = 0;
  setSound(state.sound);
  paintHeader();
  initSoundToggle();

  const page = document.body.dataset.page ?? 'loop';
  const needsData =
    page === 'loop' || page === 'browse' || page === 'today' || page === 'shelf' || page === 'report' || page === 'categories';
  // Find and category pages are fully static: no data fetch, so nothing 404s from /f/.
  if (!needsData) return;

  try {
    const [thingsRes, catsRes] = await Promise.all([fetch('./things.json'), fetch('./categories.json')]);
    if (!thingsRes.ok) throw new Error(String(thingsRes.status));
    things = (await thingsRes.json()) as Thing[];
    categories = catsRes.ok ? ((await catsRes.json()) as Category[]) : [];
  } catch {
    things = [];
  }

  if (things.length === 0) {
    const stage = document.querySelector<HTMLElement>('#stage');
    if (stage) stage.append(el('p', 'empty', 'The find list did not load. Serve the folder over HTTP rather than opening the file directly.'));
    return;
  }

  paintHeader();

  if (page === 'loop') {
    initLoop();
    initGames();
  }
  if (page === 'browse') initBrowse();
  if (page === 'categories') initCategories();
  if (page === 'today') initToday();
  if (page === 'shelf') initShelf();
  if (page === 'report') initReport();
  if (page !== 'loop') paintStamps();
}

void boot();
