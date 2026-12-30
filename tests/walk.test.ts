import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { readBundle } from '../src/lib/bundle';
import { newKey, readRecord, writeRecord } from '../src/lib/live';
import { decodeShared, encodeCrew, mergeCrew } from '../src/lib/share';
import { BADGES, COLOURS, CREATURES, DRAGONFLIES, FIREFLY, MAX_DRAGONFLIES, badgesOf, countDragonfly, dragonfliesIn, pointsOf, rarity, tally, toggleSpotted, withColour } from '../src/lib/walk';
import type { CrewLobby, CrewMember } from '../src/types';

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

describe('the game', () => {
  const all = CREATURES.map((c) => c.id);
  const player = (id: string, finds: string[]) => ({ id, name: id, colour: 0, finds });
  it('gives more for what people report less often', () => {
    const [often, sometimes, rarely] = ['crow', 'jewel', 'fuscous'].map((id) => rarity(CREATURES.find((c) => c.id === id)!).points);
    expect([often, sometimes, rarely]).toEqual([10, 20, 50]);
    expect(pointsOf(['crow', 'fuscous', 'crow', 'from-a-later-version'])).toBe(60);
  });
  it('has badges that can all be won, and none to start with', () => {
    expect(badgesOf([])).toEqual([]);
    expect(badgesOf(all)).toHaveLength(BADGES.length);
    expect(badgesOf(['crow']).map((b) => b.id)).toEqual(['first']);
  });
  it('keeps every find and badge from when there were 13 creatures', () => {
    const first = ['tiger', 'birdwing', 'joseph', 'slug', 'chequered', 'fuscous', 'yellow', 'cornelian', 'moonbeam', 'crow', 'orchard', 'jewel', 'cruria'];
    expect(tally([player('ana', first)])).toMatchObject({ points: 320, count: 13 });
    expect(badgesOf(first).map((b) => b.id)).toEqual(['first', 'rainbow', 'moths', 'twins', 'rare', 'all']);
    const second = all.filter((id) => !['ochre', 'beetle'].includes(id));
    expect(second).toHaveLength(27);
    expect(badgesOf(second)).toHaveLength(BADGES.length);
  });
  it('adds a crew up, counting each creature once, and leaves out whoever hasn’t found it', () => {
    const t = tally([player('ana', ['crow']), player('bo', ['crow', 'fuscous']), player('cy', [])]);
    expect(t.scores.map((p) => p.id)).toEqual(['bo', 'ana']);
    expect(t).toMatchObject({ points: 70, count: 2 });
  });
  it('gives a point for every dragonfly, and takes a slip back', () => {
    const two = countDragonfly(countDragonfly({}, 'blue', 1), 'other', 1);
    expect(pointsOf(['crow'], dragonfliesIn(two))).toBe(12);
    expect(dragonfliesIn(countDragonfly(countDragonfly(two, 'blue', -1), 'blue', -1))).toBe(1);
    expect(dragonfliesIn(countDragonfly({ blue: MAX_DRAGONFLIES }, 'blue', 1))).toBe(MAX_DRAGONFLIES);
    expect(tally([{ ...player('ana', []), dragonflies: 3 }]).points).toBe(3);
    for (const d of DRAGONFLIES) if (d.photo) expect(existsSync(`src/data/walk/${d.photo.file}.webp`)).toBe(true);
  });
  it('doubles the whole score for a firefly, once, without counting it as a creature', () => {
    expect(pointsOf(['crow', FIREFLY, FIREFLY], 3)).toBe(26);
    expect(pointsOf(toggleSpotted(['crow', FIREFLY], FIREFLY), 3)).toBe(13);
    expect(tally([player('ana', ['crow', FIREFLY]), player('bo', ['slug'])])).toMatchObject({ points: 30, count: 2 });
    expect(badgesOf([FIREFLY])).toEqual([]);
    expect(CREATURES.some((c) => c.id === FIREFLY)).toBe(false);
  });
  it('starts at a gate that every map shows', () => {
    expect(readBundle().venues.find((v) => v.id === 'gateb')?.at).toBeTruthy();
  });
});

describe('finds in live updates', () => {
  const now = Date.parse('2026-12-28T12:00:00+10:00');
  const me: CrewMember = { id: 'ana', name: 'Ana', colour: 1, picks: [], updatedAt: now };
  const crew: CrewLobby = { id: 'crew1', name: 'Mob', members: [me], key: newKey() };
  const mail = { pub: 'A'.repeat(87), boxes: [] };
  const read = (finds?: string[], dragonflies?: number) => {
    const r = readRecord(writeRecord(crew, me, [], [], now, mail, finds && { finds, dragonflies }), 'crew1', 'ana', now);
    if (!('member' in r)) return 'left';
    return dragonflies === undefined ? r.member.finds : [r.member.finds, r.member.dragonflies];
  };
  it('arrive, including when the last one is taken back', () => {
    expect(read(['crow', 'slug'])).toEqual(['crow', 'slug']);
    expect(read([])).toEqual([]);
    const all = [...CREATURES.map((c) => c.id), FIREFLY];
    expect(read(all)).toEqual(all);
    expect(read()).toBeUndefined();
    expect(read(['crow'], 12)).toEqual([['crow'], 12]);
    expect(read([], 0)).toEqual([[], undefined]);
  });
  it('are not in the code a crew shows, and scanning one does not forget them', () => {
    const got = decodeShared(encodeCrew({ ...crew, members: [{ ...me, finds: ['crow'], updatedAt: now + 5000 }] }, [], now), now + 9000);
    if (got.type !== 'crew') throw new Error('not a crew');
    expect(got.lobby.members[0]!.finds).toBeUndefined();
    expect(mergeCrew({ ...crew, members: [{ ...me, finds: ['crow'] }] }, got.lobby, 'bo').members[0]).toMatchObject({ finds: ['crow'], updatedAt: now + 5000 });
  });
});
