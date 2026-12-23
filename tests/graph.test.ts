import { describe, expect, it } from 'vitest';
import { readBundle } from '../src/lib/bundle';
import { type WalkConditions, edgeMinutes, findRoute, makeRouter, pointAlong, slopeFactor, stepsAreMapped } from '../src/lib/graph';
import { festivalDay } from '../src/lib/time';
import type { PathEdge } from '../src/types';

const easy: WalkConditions = { ground: 'dry', dark: false, stepFreeOnly: false, pace: 'steady' };
const edge = (o: Partial<PathEdge>): PathEdge => ({
  id: 'e', from: 'a', to: 'b', distanceM: 720, slopePct: 0, surface: 'gravel', mud: 0, lit: true, stepFree: true, kind: 'lane', line: [[0, 0], [1, 0]], ...o,
});

describe('edge weights', () => {
  it('uses distance and pace on flat, dry, lit ground', () => {
    expect(edgeMinutes(edge({}), false, easy)).toBeCloseTo(10);
    expect(edgeMinutes(edge({}), false, { ...easy, pace: 'easy' })).toBeCloseTo(14.4);
  });
  it('is slower uphill, and slower uphill than back down', () => {
    const hill = edge({ slopePct: 12 });
    expect(edgeMinutes(hill, false, easy)).toBeGreaterThan(edgeMinutes(hill, true, easy));
    expect(edgeMinutes(hill, true, easy)).toBeGreaterThanOrEqual(10);
    expect(slopeFactor(0)).toBe(1);
  });
  it('adds time for mud only where the path gets muddy and the ground is wet', () => {
    const muddy = edge({ mud: 1 });
    expect(edgeMinutes(muddy, false, easy)).toBeCloseTo(10);
    expect(edgeMinutes(muddy, false, { ...easy, ground: 'damp' })).toBeCloseTo(13);
    expect(edgeMinutes(muddy, false, { ...easy, ground: 'muddy' })).toBeCloseTo(18);
    expect(edgeMinutes(edge({ mud: 0 }), false, { ...easy, ground: 'muddy' })).toBeCloseTo(10);
  });
  it('adds time on unlit paths only after dark', () => {
    expect(edgeMinutes(edge({ lit: false }), false, easy)).toBeCloseTo(10);
    expect(edgeMinutes(edge({ lit: false }), false, { ...easy, dark: true })).toBeCloseTo(12.5);
    expect(edgeMinutes(edge({}), false, { ...easy, dark: true })).toBeCloseTo(10);
  });
  it('is cautious about mud and light where a path is unchecked', () => {
    const unknown = edge({ slopePct: null, mud: null, lit: null, stepFree: null });
    expect(edgeMinutes(unknown, false, easy)).toBeCloseTo(10);
    expect(edgeMinutes(unknown, false, { ...easy, dark: true, ground: 'muddy' })).toBeCloseTo(10 * 1.4 * 1.25);
    expect(edgeMinutes(unknown, false, { ...easy, stepFreeOnly: true })).toBe(Infinity);
  });
  it('rules out steps when step-free is on', () => {
    expect(edgeMinutes(edge({ stepFree: false }), false, { ...easy, stepFreeOnly: true })).toBe(Infinity);
  });
});

describe('routes', () => {
  const short = edge({ id: 'short', to: 'c', distanceM: 100, mud: 1, stepFree: false });
  const one = edge({ id: 'one', to: 'b', distanceM: 80 });
  const two = edge({ id: 'two', from: 'b', to: 'c', distanceM: 60 });
  const ids = (c: WalkConditions) => findRoute([short, one, two], 'a', 'c', c)?.steps.map((s) => s.edge.id);

  it('follows path distance, and changes route when conditions do', () => {
    expect(ids(easy)).toEqual(['short']);
    expect(ids({ ...easy, ground: 'muddy' })).toEqual(['one', 'two']);
    expect(ids({ ...easy, stepFreeOnly: true })).toEqual(['one', 'two']);
  });
  it('says so when there is no way through', () => {
    expect(findRoute([short], 'a', 'c', { ...easy, stepFreeOnly: true })).toBeNull();
    expect(findRoute([short], 'a', 'nowhere', easy)).toBeNull();
  });
  it('rounds up, and is zero to the same place', () => {
    expect(findRoute([one], 'a', 'b', easy)!.minutes).toBe(2);
    expect(findRoute([one], 'a', 'a', easy)!.minutes).toBe(0);
  });
  it('places a walker along the path in the direction of travel', () => {
    const back = findRoute([edge({})], 'b', 'a', easy)!;
    expect(pointAlong(back, 2.5)![0]).toBeCloseTo(0.75);
  });
  it('works out darkness from the time you leave', () => {
    const routeAt = makeRouter([edge({ lit: false })], [], easy);
    expect(routeAt('a', 'b', Date.parse('2026-12-28T12:00:00+10:00'))!.minutes).toBe(10);
    expect(routeAt('a', 'b', Date.parse('2026-12-28T21:00:00+10:00'))!.minutes).toBe(13);
  });
});

describe('bundled map', () => {
  const data = readBundle();
  it('joins every venue on the path map to every other', () => {
    for (const v of data.venues) if (v.node) expect(findRoute(data.edges, 'gates', v.node, easy), v.name).not.toBeNull();
  });
  it('gives no walking time to places that are not on it', () => {
    const routeAt = makeRouter(data.edges, data.venues, easy);
    expect(data.venues.filter((v) => !v.node).map((v) => v.id).sort()).toEqual(['chill', 'hill', 'loop', 'roam', 'sound']);
    expect(routeAt('amphi', 'hill', 0)).toBeUndefined();
    expect(routeAt('atelier', 'loft', 0)).toMatchObject({ minutes: 0, steps: [] });
  });
  it('never calls an unchecked path step-free', () => {
    expect(stepsAreMapped(data.edges)).toBe(false);
    expect(makeRouter(data.edges, data.venues, { ...easy, stepFreeOnly: true })('amphi', 'luna', 0)).toBeNull();
  });
  it('has edges and events that point at real places', () => {
    const nodes = new Set([...data.venues.map((v) => v.node), ...data.junctions.map((j) => j.id)]);
    for (const e of data.edges) expect(nodes.has(e.from) && nodes.has(e.to), e.id).toBe(true);
    for (const e of data.events) expect(data.venues.some((v) => v.id === e.venueId) && data.days.includes(festivalDay(Date.parse(e.start))) && Date.parse(e.end) > Date.parse(e.start), e.id).toBe(true);
    expect(new Set(data.events.map((e) => e.id)).size).toBe(data.events.length);
  });
});
