import { describe, expect, it } from 'vitest';
import { readBundle } from '../src/lib/bundle';
import { planLegs, resolvePicks } from '../src/lib/clash';
import { demoCrew } from '../src/lib/demo';
import { makeRouter } from '../src/lib/graph';
import { type CostFilter, aboutAct, aboutEvent, costText, matches, respell } from '../src/lib/programme';
import { decodeShared, encodeCrew } from '../src/lib/share';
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

describe('misspelt searches', () => {
  const fix = (search: string) => respell(search, data.events, (id) => venues.get(id)!.name);
  const used = data.venues.filter((v) => data.events.some((e) => e.venueId === v.id));

  it('finds every venue by its own name, without guessing', () => {
    for (const v of used) {
      expect(find({ search: v.name }).filter((e) => e.venueId === v.id).length, v.name).toBe(find({ venueId: v.id }).length);
      expect(fix(v.name), v.name).toBeNull();
    }
  });
  it('finds Arbour from near misses', () => {
    for (const typed of ['arbor', 'Arber', 'harbour', 'arbuor', 'Arbour.', 'abour', 'arbar'])
      expect(find({ search: fix(typed) ?? typed }).filter((e) => e.venueId === 'arbour').length, typed).toBe(find({ venueId: 'arbour' }).length);
  });
  it('finds other venues with a letter missing', () => {
    for (const [typed, id] of [['parlor', 'parlour'], ['chelsee', 'chelsea'], ['amphigrand', 'amphi'], ['blustown', 'blue'], ['pinapple', 'pine'], ['coopers bar flok', 'coopers']] as const)
      expect(find({ search: fix(typed) ?? typed }).some((e) => e.venueId === id), typed).toBe(true);
  });
  it('does not guess from short or unlike words', () => {
    expect(fix('zzzz')).toBeNull();
    expect(fix('qqq')).toBeNull();
    expect(fix('xylophonist')).toBeNull();
    expect(fix('')).toBeNull();
  });
});

it('builds a sample crew with a clash in your every day', () => {
  const events = new Map(data.events.map((e) => [e.id, e]));
  const routeAt = makeRouter(data.edges, data.venues, { ground: 'dry', pace: 'steady', stepFreeOnly: false });
  const [me] = demoCrew(data, 'me', 0).members;
  const { stops, unknown } = resolvePicks(me!.picks, events, venues);
  expect(unknown).toBe(0);
  const late = planLegs(stops, 5, routeAt).filter((l) => l.fit === 'late');
  expect(new Set(late.map((l) => festivalDay(l.to.start)))).toEqual(new Set(data.events.map((e) => festivalDay(Date.parse(e.start)))));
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

describe('Saturday 26 December, the day before the programme', () => {
  const day = '2026-12-26';
  it('is a day with no sessions, and says what is open', () => {
    expect(data.days[0]).toBe(day);
    expect(data.events.some((e) => festivalDay(Date.parse(e.start)) === day)).toBe(false);
    expect(data.dayNotes[day]!.text.length).toBeGreaterThan(0);
  });
  it('takes a crew’s own plan, which survives a crew link beside picks made before the day was added', () => {
    const start = Date.parse(`${day}T15:00:00+10:00`);
    const picks = [{ eventId: data.events[0]!.id }, { venueId: 'lake', start, end: start + 36e5, title: 'Meet here' }];
    const lobby = { id: 'crew1', name: 'Hill Mob', members: [{ id: 'ana', name: 'ana', colour: 1, picks, updatedAt: start }] };
    const read = decodeShared(encodeCrew(lobby, [], start), start);
    if (read.type !== 'crew') throw new Error('not a crew');
    expect(read.lobby.members[0]!.picks).toEqual(picks);
    const { stops, unknown } = resolvePicks(read.lobby.members[0]!.picks, new Map(data.events.map((e) => [e.id, e])), venues);
    expect(unknown).toBe(0);
    expect(stops.map((s) => festivalDay(s.start))).toEqual([day, '2026-12-27']);
  });
});
