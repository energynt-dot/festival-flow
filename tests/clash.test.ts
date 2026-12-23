import { describe, expect, it } from 'vitest';
import { type Stop, fitCandidate, planLegs, resolvePicks, whereAt } from '../src/lib/clash';
import type { RouteAt } from '../src/lib/graph';
import { atTime, clock, festivalDay } from '../src/lib/time';
import type { PathEdge, Venue } from '../src/types';

const t = (hhmm: string) => atTime('2026-12-28', hhmm);
const stop = (venueId: string, start: string, end: string): Stop => ({ key: `${venueId}${start}`, venueId, title: venueId, start: t(start), end: t(end) });
const edge = { id: 'ab', from: 'a', to: 'b', distanceM: 720, lit: true, line: [[0, 0], [10, 0]] } as unknown as PathEdge;
/** Every walk takes ten minutes, except that `x` can't be reached. */
const tenMin: RouteAt = (from, to) =>
  from === 'x' || to === 'x' ? null : { steps: [{ edge, reversed: false, minutes: 10 }], minutes: 10, distanceM: 720, unlit: false, muddy: false };
const fits = (...stops: Stop[]) => planLegs(stops, 5, tenMin).map((l) => l.fit);

describe('walking buffers', () => {
  it('is ok exactly at walk plus buffer, tight just under, late under the walk', () => {
    expect(fits(stop('a', '10:00', '11:00'), stop('b', '11:15', '12:00'))).toEqual(['ok']);
    expect(fits(stop('a', '10:00', '11:00'), stop('b', '11:14', '12:00'))).toEqual(['tight']);
    expect(fits(stop('a', '10:00', '11:00'), stop('b', '11:10', '12:00'))).toEqual(['tight']);
    expect(fits(stop('a', '10:00', '11:00'), stop('b', '11:09', '12:00'))).toEqual(['late']);
  });
  it('reports minutes late as negative spare time', () => {
    const [leg] = planLegs([stop('a', '10:00', '11:00'), stop('b', '11:04', '12:00')], 5, tenMin);
    expect(leg).toMatchObject({ gapMin: 4, walkMin: 10, spareMin: -6 });
  });
  it('needs no buffer to stay at the same venue', () => {
    expect(fits(stop('a', '10:00', '11:00'), stop('a', '11:00', '12:00'))).toEqual(['ok']);
  });
  it('flags overlaps, including with a long session that is still running', () => {
    expect(fits(stop('a', '10:00', '14:00'), stop('b', '11:00', '11:30'), stop('b', '13:00', '15:00'))).toEqual(['overlap', 'overlap']);
  });
  it('flags a venue with no usable path', () => {
    expect(fits(stop('a', '10:00', '11:00'), stop('x', '13:00', '14:00'))).toEqual(['no-route']);
  });
  it('says when a walking time is not known, without calling it a clash', () => {
    const legs = planLegs([stop('a', '10:00', '11:00'), stop('b', '11:10', '12:00')], 5, () => undefined);
    expect(legs[0]).toMatchObject({ fit: 'unmapped', walkMin: 0 });
  });
  it('never clashes with a drop-in', () => {
    const open = { ...stop('b', '09:00', '17:00'), dropIn: true };
    expect(fits(stop('a', '10:00', '11:00'), open, stop('a', '12:00', '13:00'))).toEqual(['ok']);
    expect(fitCandidate(open, [stop('a', '10:00', '11:00')], 5, tenMin).fit).toBe('ok');
    expect(fitCandidate(stop('a', '10:00', '11:00'), [open], 5, tenMin).clashWith).toBeNull();
  });
  it('handles midnight as one night', () => {
    expect(fits(stop('a', '23:00', '23:55'), stop('b', '00:02', '01:00'))).toEqual(['late']);
    expect(festivalDay(t('01:00'))).toBe('2026-12-28');
    expect(clock(t('00:02'))).toBe('12:02 am');
  });
});

describe('checking a session before picking it', () => {
  const mine = [stop('a', '10:00', '11:00'), stop('a', '13:00', '14:00')];
  it('looks at the walk in and the walk out', () => {
    expect(fitCandidate(stop('b', '11:30', '12:30'), mine, 5, tenMin).fit).toBe('ok');
    const out = fitCandidate(stop('b', '11:30', '12:55'), mine, 5, tenMin);
    expect(out.fit).toBe('late');
    expect(out.leg!.to.key).toBe('a13:00');
  });
  it('names the pick it overlaps', () => {
    expect(fitCandidate(stop('b', '10:30', '11:30'), mine, 5, tenMin).clashWith!.key).toBe('a10:00');
  });
});

it('counts picks this programme does not know instead of losing them silently', () => {
  expect(resolvePicks([{ eventId: 'gone' }], new Map(), new Map())).toEqual({ stops: [], unknown: 1 });
});

it('places a crew member at a venue, walking, then waiting', () => {
  const venues = new Map<string, Venue>([['a', { id: 'a', name: 'A', kind: 'music', at: [0, 0], node: 'a', big: true }], ['b', { id: 'b', name: 'B', kind: 'music', at: [10, 0], node: 'b', big: true }]]);
  const stops = [stop('a', '10:00', '11:00'), stop('b', '12:00', '13:00')];
  const legs = planLegs(stops, 5, tenMin);
  const state = (hhmm: string) => whereAt(t(hhmm), stops, legs, venues);
  expect(state('09:00')).toBeNull();
  expect(state('10:30')).toMatchObject({ state: 'at', at: [0, 0] });
  expect(state('11:05')).toMatchObject({ state: 'walking', at: [5, 0] });
  expect(state('11:30')).toMatchObject({ state: 'waiting', at: [10, 0] });
  expect(state('13:30')).toBeNull();
});
