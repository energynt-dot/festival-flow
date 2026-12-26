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

export const eventTags = (e: Event) =>
  [e.workshop && 'Workshop', e.ages, e.bookOnline && 'Book online', e.seasonCampersOnly && 'Season campers only', e.dropIn && 'Drop in any time'].filter((t): t is string => Boolean(t));

/** What the programme says about a session: the session first, then who is in it. Empty when it says nothing. */
export const aboutEvent = ({ descriptions: d }: Pick<FestivalData, 'descriptions'>, id: string): About[] => (d.events[id] ?? []).map((n) => d.about[n]!);

export function aboutAct({ descriptions: d }: Pick<FestivalData, 'descriptions'>, name: string): About[] {
  const n = d.acts[name];
  return n === undefined ? [] : [d.about[n]!];
}

export const programmePage = (source: string, page: number) => `${source}#page=${page}`;
