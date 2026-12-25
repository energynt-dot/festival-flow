import { describe, expect, it } from 'vitest';
import { readBundle } from '../src/lib/bundle';
import { campPaths, myCamp, pinKey } from '../src/lib/camps';
import { makeRouter } from '../src/lib/graph';
import { campAt, decodeShared, encodePin, nearestNode } from '../src/lib/share';
import type { LonLat, Pin, Settings } from '../src/types';

const data = readBundle();
const camps = data.areas.filter((a) => a.kind === 'camp');
const middle = (ring: LonLat[]): LonLat => [ring.reduce((s, p) => s + p[0], 0) / ring.length, ring.reduce((s, p) => s + p[1], 0) / ring.length];
const routeAt = makeRouter(data.edges, data.venues, { ground: 'dry', pace: 'steady', stepFreeOnly: false });
const noon = Date.parse('2026-12-28T12:00:00+10:00');
const walk = (camp: string, to: string) => routeAt(nearestNode(middle(camps.find((a) => a.name === camp)!.ring), data), to, noon)!.minutes;

describe('camping', () => {
  it('has a walk along paths from every campground to a stage', () => {
    for (const a of camps) expect(walk(a.name!, 'luna'), a.name).toBeGreaterThan(0);
  });
  it('is close to the walking times the festival gives volunteers', () => {
    // Prairies and Meadows about 15 min, Cloudland and Grand Canyon about 5, all to the edge of the precinct.
    for (const camp of ['The Prairies', 'The Meadows']) expect(Math.abs(walk(camp, 'bobs') - 15), camp).toBeLessThanOrEqual(5);
    expect(walk('Cloudland', 'pine')).toBeLessThanOrEqual(9);
    expect(walk('Grand Canyon', 'amphi')).toBeLessThanOrEqual(9);
  });
  it('knows which campground a pin is in, also after it is shared', () => {
    const at = middle(camps.find((a) => a.name === 'Tent City')!.ring);
    const got = decodeShared(encodePin({ id: 'a', label: 'Our camp', at, nodeId: nearestNode(at, data), createdAt: 0 }), noon);
    if (got.type !== 'pin') throw new Error('expected a pin');
    expect(campAt(got.pin.at, data)).toBe('Tent City');
    expect(campAt(data.venues.find((v) => v.id === 'luna')!.at!, data)).toBeUndefined();
  });
});

describe('your own campground', () => {
  const settings = { id: 'me' } as Settings;
  const pin = (name: string, o: Partial<Pin> = {}): Pin => ({ id: name, label: 'Our camp', at: middle(camps.find((a) => a.name === name)!.ring), nodeId: 'gates', createdAt: 0, ...o });
  it('comes from your camp pin until you choose one, never from a crew member’s pin', () => {
    expect(myCamp(settings, [pin('Tent City')], data)?.name).toBe('Tent City');
    expect(myCamp(settings, [pin('Tent City', { by: 'asha' })], data)).toBeUndefined();
    expect(myCamp({ ...settings, camp: 'cloudland' }, [pin('Tent City')], data)?.name).toBe('Cloudland');
    expect(myCamp({ ...settings, camp: '' }, [pin('Tent City')], data)).toBeUndefined();
  });
  it('always has a path into the festival', () => {
    for (const a of camps) {
      const ids = campPaths(a, data);
      const paths = data.edges.filter((e) => ids.has(e.id));
      expect(paths.some((e) => e.camp), a.name).toBe(true);
      expect(paths.some((e) => !e.camp), a.name).toBe(true);
    }
  });
  it('shows the Butterfly Walk with the campgrounds beside it, and not with far ones', () => {
    const walk = data.edges.filter((e) => e.name === 'Butterfly Walk').map((e) => e.id);
    expect(walk).toHaveLength(3);
    const shown = (name: string) => walk.filter((id) => campPaths(camps.find((a) => a.name === name)!, data).has(id)).length;
    expect(shown('Butterfly Valley')).toBe(3);
    expect(shown('Rivendell')).toBe(0);
  });
  it('remembers a removed crew pin when its place in the list changes', () => {
    expect(pinKey(pin('Tent City', { id: 'asha.0', by: 'asha' }))).toBe(pinKey(pin('Tent City', { id: 'asha.3', by: 'asha' })));
    expect(pinKey(pin('Tent City', { by: 'theo' }))).not.toBe(pinKey(pin('Tent City', { by: 'asha' })));
  });
});
