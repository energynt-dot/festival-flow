import { expect, it } from 'vitest';
import { readBundle } from '../src/lib/bundle';

it('lets you check in at Tinlids as a whole, joined to a path point older versions know', () => {
  const data = readBundle();
  const spot = data.venues.find((v) => v.id === 'tinlids')!;
  expect(spot).toMatchObject({ name: 'Tinlids (kids area)', kind: 'kids', node: 'tin4' });
  expect(spot.at).not.toBeNull();
  expect(data.junctions.some((j) => j.id === spot.node)).toBe(true);
});
