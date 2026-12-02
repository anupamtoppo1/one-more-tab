export type Rarity = 'common' | 'uncommon' | 'rare' | 'whale';

export type Flags = {
  sound: boolean;
  friend: boolean;
  mobile: boolean;
};

export type Faq = [string, string];

export type Thing = {
  slug: string;
  title: string;
  url: string;
  host: string;
  kind: 'site' | 'game';
  category: string;
  categoryLabel?: string;
  also: string[];
  /** One-line summary. For imported entries this is quoted from Bored.com. */
  note: string;
  time: number;
  rarity: Rarity;
  curated: boolean;
  blurb?: string;
  flags?: Flags;
  moods?: string[];
  tags?: string[];
  what?: string;
  how?: string;
  why?: string;
  tips?: string[];
  faq?: Faq[];
  added?: string;
};

export type Category = {
  slug: string;
  label: string;
  blurb: string;
  count: number;
};

export const MOODS: { id: string; label: string }[] = [
  { id: 'procrastinate', label: 'Procrastinating' },
  { id: 'work', label: 'At work' },
  { id: 'brain', label: 'Brain on' },
  { id: 'sleep', label: "Can't sleep" },
  { id: 'friend', label: 'With a friend' },
];

export const RARITIES: Rarity[] = ['common', 'uncommon', 'rare', 'whale'];
