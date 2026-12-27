import type { About, Event, FestivalData, Kind } from '../types';

/** The festival's own booking pages. They need signal, so nothing in the app may depend on them. */
export const BOOKING = {
  workshops: 'https://woodfordfolkfestival.com/workshops/',
  swims: 'https://woodfordfolkfestival.com/lake-gkula/tickets',
};

export type CostFilter = 'any' | 'included' | 'paid' | 'workshops' | 'free-workshops' | 'paid-workshops';

export function costText(e: Event) {
  if (e.cost === 'included') return 'Included';
  if (e.cost === 'unknown' || e.priceAud === undefined) return 'Price not printed';
  return `$${Number.isInteger(e.priceAud) ? e.priceAud : e.priceAud.toFixed(2)}${e.priceUnit ? ` ${e.priceUnit}` : ''}`;
}

/** Lower case, without accents or apostrophes, so "Hoarders" finds "Hoarder’s". */
export const plain = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f'’]/g, '').toLowerCase();

/** A price that isn't printed counts as paid, so nobody turns up expecting it to be free. */
export function matches(e: Event, venueName: string, f: { search: string; kind: Kind | 'all'; cost: CostFilter; venueId: string }) {
  if (f.kind !== 'all' && e.kind !== f.kind) return false;
  if (f.venueId && e.venueId !== f.venueId) return false;
  if (f.cost.endsWith('workshops') && !e.workshop) return false;
  if ((f.cost === 'included' || f.cost === 'free-workshops') && e.cost !== 'included') return false;
  if ((f.cost === 'paid' || f.cost === 'paid-workshops') && e.cost === 'included') return false;
  const text = plain(`${e.title} ${e.with ?? ''} ${venueName}`);
  return plain(f.search).split(/\s+/).every((word) => text.includes(word));
}

/** How many letters must be added, dropped, swapped or changed to turn one word into the other. */
function lettersOff(a: string, b: string) {
  let before: number[] = [];
  let row = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) {
      next[j] = Math.min(row[j]! + 1, next[j - 1]! + 1, row[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) next[j] = Math.min(next[j]!, before[j - 2]! + 1);
    }
    [before, row] = [row, next];
  }
  return row[b.length]!;
}

/**
 * The search with its misspelt words put right, so "arbor" finds Arbour. Null when every word is in the
 * programme already or nothing is close. A venue wins over a slightly closer word from a title.
 */
export function respell(search: string, events: Event[], venueName: (id: string) => string): string | null {
  const texts = new Set<string>();
  const words = new Map<string, { word: string; venue: boolean }>();
  const add = (text: string, venue: boolean) => {
    if (texts.has(text)) return;
    texts.add(text);
    for (const word of text.match(/[\p{L}\p{M}\p{N}'’]+/gu) ?? []) if (!words.has(plain(word))) words.set(plain(word), { word, venue });
  };
  for (const e of events) add(venueName(e.venueId), true);
  for (const e of events) add(`${e.title} ${e.with ?? ''}`, false);
  const known = [...texts].map(plain);

  let changed = false;
  const fixed = search.trim().split(/\s+/).map((typed) => {
    const w = plain(typed).replace(/[^\p{L}\p{N}]/gu, '');
    if (w && known.some((t) => t.includes(w))) {
      if (known.some((t) => t.includes(plain(typed)))) return typed;
      changed = true; // only stray punctuation was in the way, such as the full stop some keyboards add
      return w;
    }
    if (w.length < 4) return typed;
    const limit = w.length < 5 ? 1 : 2;
    let best: string | undefined;
    let bestScore = Infinity;
    for (const [key, { word, venue }] of words) {
      if (Math.abs(key.length - w.length) > limit) continue;
      const off = lettersOff(w, key);
      const score = off - (venue ? 1.5 : 0);
      if (off <= limit && score < bestScore) [best, bestScore] = [word, score];
    }
    if (!best) return typed;
    changed = true;
    return best;
  });
  return changed ? fixed.join(' ') : null;
}

export const eventTags = (e: Event) =>
  [e.workshop && 'Workshop', e.ages, e.bookOnline && 'Book online', e.seasonCampersOnly && 'Season campers only', e.dropIn && 'Drop in any time'].filter((t): t is string => Boolean(t));

/** What the programme says about a session: the session first, then who is in it. Empty when it says nothing. */
export const aboutEvent = ({ descriptions: d }: Pick<FestivalData, 'descriptions'>, id: string): About[] => (d.events[id] ?? []).map((n) => d.about[n]!);

export function aboutAct({ descriptions: d }: Pick<FestivalData, 'descriptions'>, name: string): About[] {
  const n = d.acts[name];
  return n === undefined ? [] : [d.about[n]!];
}

export const programmePage = (source: string, page: number) => `${source}#page=${page}`;
