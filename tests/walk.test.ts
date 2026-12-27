import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { COLOURS, CREATURES, toggleSpotted, withColour } from '../src/lib/walk';

describe('the Butterfly Walk guide', () => {
  it('has every photo in the app, so it works with no internet', () => {
    for (const c of CREATURES) for (const p of [c.photo, ...(c.second ? [c.second] : [])]) expect(existsSync(`src/data/walk/${p.file}.webp`), p.file).toBe(true);
  });
  it('finds something for every colour, and every creature by a colour', () => {
    for (const [colour] of COLOURS) expect(withColour(colour).length).toBeGreaterThan(0);
    expect(CREATURES.every((c) => c.colours.length)).toBe(true);
    expect(withColour(null)).toHaveLength(CREATURES.length);
    expect(new Set(CREATURES.map((c) => c.id)).size).toBe(CREATURES.length);
  });
  it('ticks a creature off, and takes the tick back', () => {
    expect(toggleSpotted([], 'slug')).toEqual(['slug']);
    expect(toggleSpotted(['slug', 'crow'], 'slug')).toEqual(['crow']);
  });
});
