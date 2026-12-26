import { describe, expect, it } from 'vitest';
import { readBundle } from '../src/lib/bundle';
import { planLegs, resolvePicks } from '../src/lib/clash';
import { demoCrew } from '../src/lib/demo';
import { makeRouter } from '../src/lib/graph';
import { type CostFilter, aboutAct, aboutEvent, costText, matches } from '../src/lib/programme';
import { festivalDay } from '../src/lib/time';
import type { Event } from '../src/types';

const data = readBundle();
const venues = new Map(data.venues.map((v) => [v.id, v]));
const find = (f: Partial<Parameters<typeof matches>[2]>) =>
  data.events.filter((e) => matches(e, venues.get(e.venueId)!.name, { search: '', kind: 'all', cost: 'any', venueId: '', ...f }));

describe('cost', () => {
  const e = { cost: 'extra', priceAud: 65 } as Event;
  it('shows the price, or says when none is printed', () => {
    expect(costText(e)).toBe('$65');
    expect(costText({ ...e, priceAud: 7.5, priceUnit: 'per item, cash' })).toBe('$7.50 per item, cash');
    expect(costText({ ...e, cost: 'included', priceAud: undefined })).toBe('Included');
    expect(costText({ ...e, cost: 'unknown', priceAud: undefined })).toBe('Price not printed');
  });
  it('has a price on every session that costs extra', () => {
    expect(data.events.filter((x) => x.cost === 'extra' && !(x.priceAud! > 0))).toEqual([]);
  });
  it('splits the programme with nothing lost between filters', () => {
    const n = (cost: CostFilter) => find({ cost }).length;
    expect(n('included') + n('paid')).toBe(data.events.length);
    expect(n('free-workshops') + n('paid-workshops')).toBe(n('workshops'));
    expect(find({ cost: 'included' }).some((x) => x.cost === 'unknown')).toBe(false);
  });
});

it('searches titles, people and venues, whatever the punctuation', () => {
  expect(find({ search: 'hoarders' }).length).toBeGreaterThanOrEqual(find({ venueId: 'hoard' }).length);
  expect(find({ search: '  LUNA ' }).length).toBeGreaterThanOrEqual(find({ venueId: 'luna' }).length);
  expect(find({ search: 'zzzz' })).toEqual([]);
});

it('builds a sample crew with a clash in your every day', () => {
  const events = new Map(data.events.map((e) => [e.id, e]));
  const routeAt = makeRouter(data.edges, data.venues, { ground: 'dry', pace: 'steady', stepFreeOnly: false });
  const [me] = demoCrew(data, 'me', 0).members;
  const { stops, unknown } = resolvePicks(me!.picks, events, venues);
  expect(unknown).toBe(0);
  const late = planLegs(stops, 5, routeAt).filter((l) => l.fit === 'late');
  expect(new Set(late.map((l) => festivalDay(l.to.start)))).toEqual(new Set(data.days));
});

describe('descriptions', () => {
  const { about, acts, events } = data.descriptions;
  it('point only at sessions, street acts and text that exist', () => {
    const ids = new Set(data.events.map((e) => e.id));
    expect(Object.keys(events).filter((id) => !ids.has(id))).toEqual([]);
    expect([...Object.values(events).flat(), ...Object.values(acts)].filter((n) => !about[n])).toEqual([]);
    expect(Object.values(about).filter((a) => !a.text.trim() || !(a.page > 2 && a.page <= 136))).toEqual([]);
  });
  it('cover every street act and all but a few sessions', () => {
    expect(data.untimed.flatMap((u) => u.acts).filter((a) => !aboutAct(data, a).length)).toEqual([]);
    const missing = data.events.filter((e) => !aboutEvent(data, e.id).length);
    expect([...new Set(missing.map((e) => e.title))].sort()).toEqual([
      'All-In Community Jam', 'Chai Chalkboard', 'Circus Workshop Registrations', 'The Words of Uncle Herb Wharton', 'Very Special Guest Dya Singh', 'Winner of ‘The Build’ Talent Quest',
    ]);
  });
  it('put the session before its performers', () => {
    const e = data.events.find((x) => x.title === 'First Whine of the Day')!;
    const list = aboutEvent(data, e.id);
    expect(list[0]!.name).toBeUndefined();
    expect(list.slice(1).map((a) => a.name)).toContain('Harley Breen');
  });
  it('say nothing, without failing, when the programme does', () => {
    expect(aboutEvent(data, 'nope')).toEqual([]);
    expect(aboutAct(data, 'nope')).toEqual([]);
  });
});
