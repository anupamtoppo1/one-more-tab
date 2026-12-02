import type { Category, Rarity, Thing } from './types';

export function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  cls?: string,
  text?: string,
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text !== undefined) node.textContent = text;
  return node;
}

export function hostOf(url: string): string {
  try {
    return new URL(url).host.replace(/^www\./, '');
  } catch {
    return url;
  }
}

export function timeLabel(seconds: number): string {
  if (seconds <= 30) return '30 sec';
  if (seconds <= 120) return '2 min';
  if (seconds <= 300) return '5 min';
  return '15 min +';
}

export function rarityLabel(r: Rarity): string {
  return r === 'whale' ? '1 of 100' : r;
}

export function chip(text: string, extra?: string): HTMLSpanElement {
  return el('span', extra ? `chip ${extra}` : 'chip', text);
}

export type CardOptions = {
  detailHref: string;
  actions: 'loop' | 'single';
  categoryLabel?: string;
  categoryHref?: string;
};

export function card(t: Thing, opts: CardOptions): HTMLElement {
  const root = el('article', 'card');
  root.dataset.rarity = t.rarity;

  const top = el('div', 'card__top');
  top.append(el('span', 'card__host', t.host));
  if (opts.categoryLabel && opts.categoryHref) {
    const cat = el('a', 'card__host', opts.categoryLabel);
    cat.href = opts.categoryHref;
    cat.style.textDecoration = 'underline';
    top.append(cat);
  }
  const badge = el('span', 'rarity', rarityLabel(t.rarity));
  badge.dataset.r = t.rarity;
  top.append(badge);

  const meta = el('div', 'card__meta');
  meta.append(chip(timeLabel(t.time), 'chip--lime'));
  if (t.kind === 'game') meta.append(chip('game'));
  if (t.flags?.sound) meta.append(chip('headphones'));
  if (t.flags?.friend) meta.append(chip('better with a friend'));
  if (t.flags?.mobile) meta.append(chip('phone ok'));

  const actions = el('div', 'card__actions');
  const open = el('a', 'btn btn--primary btn--big', 'Open it ↗');
  open.href = t.url;
  open.target = '_blank';
  open.rel = 'noopener noreferrer';
  open.dataset.open = '';
  actions.append(open);

  if (opts.actions === 'loop') {
    const next = el('button', 'btn', 'Next →');
    next.type = 'button';
    next.dataset.next = '';
    actions.append(next);
  }

  const detail = el('a', 'btn btn--link', 'What it is');
  detail.href = opts.detailHref;
  actions.append(detail);

  const blurb = t.blurb ?? t.note ?? '';
  root.append(top, el('h2', 'card__title', t.title), el('p', 'card__blurb', blurb), meta, actions);
  return root;
}

export function mini(t: Thing, detailHref: string, categoryLabel?: string): HTMLAnchorElement {
  const a = el('a', 'mini');
  a.href = detailHref;
  a.dataset.rarity = t.rarity;
  a.append(el('span', 'card__host', categoryLabel ? `${t.host} · ${categoryLabel}` : t.host));
  a.append(el('span', 'mini__title', t.title));
  a.append(el('span', 'mini__blurb', t.blurb ?? t.note ?? ''));
  const foot = el('span', 'mini__foot');
  foot.append(chip(timeLabel(t.time)));
  if (t.rarity !== 'common') foot.append(chip(rarityLabel(t.rarity)));
  if (t.kind === 'game') foot.append(chip('game'));
  a.append(foot);
  return a;
}

export function categoryTile(c: Category): HTMLAnchorElement {
  const a = el('a', 'mini');
  a.href = `./c/${c.slug}.html`;
  a.append(el('span', 'mini__title', c.label));
  a.append(el('span', 'mini__blurb', c.blurb));
  const foot = el('span', 'mini__foot');
  foot.append(chip(`${c.count} finds`));
  a.append(foot);
  return a;
}

export function tile(t: Thing, collected: boolean, detailHref: string): HTMLElement {
  if (!collected) {
    const locked = el('div', 'tile tile--locked');
    locked.append(el('span', '', '?'));
    locked.append(el('span', 'tile__r', 'not yet'));
    return locked;
  }
  const a = el('a', 'tile');
  a.href = detailHref;
  a.dataset.r = t.rarity;
  a.append(el('span', '', t.title));
  a.append(el('span', 'tile__r', rarityLabel(t.rarity)));
  return a;
}

/** One burst of particles for a rare or whale drop. */
export function burst(host: HTMLElement): void {
  const wrap = el('div', 'burst');
  for (let i = 0; i < 16; i += 1) {
    const bit = el('i');
    const angle = (Math.PI * 2 * i) / 16;
    const reach = 60 + Math.random() * 90;
    bit.style.left = '50%';
    bit.style.top = '50%';
    bit.style.setProperty('--dx', `${Math.cos(angle) * reach}px`);
    bit.style.setProperty('--dy', `${Math.sin(angle) * reach}px`);
    wrap.append(bit);
  }
  host.append(wrap);
  window.setTimeout(() => wrap.remove(), 800);
}

let toastTimer = 0;

export function toast(message: string): void {
  let node = document.querySelector<HTMLElement>('.toast');
  if (!node) {
    node = el('div', 'toast');
    node.setAttribute('role', 'status');
    document.body.append(node);
  }
  node.textContent = message;
  node.classList.add('is-on');
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => node?.classList.remove('is-on'), 1800);
}
