import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { readBundle } from '../src/lib/bundle';
import { newKey, readRecord, writeRecord } from '../src/lib/live';
import { decodeShared, encodeCrew, mergeCrew } from '../src/lib/share';
import { BADGES, COLOURS, CREATURES, badgesOf, pointsOf, rarity, tally, toggleSpotted, withColour } from '../src/lib/walk';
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
  it('adds a crew up, counting each creature once, and leaves out whoever hasn’t found it', () => {
    const t = tally([player('ana', ['crow']), player('bo', ['crow', 'fuscous']), player('cy', [])]);
    expect(t.scores.map((p) => p.id)).toEqual(['bo', 'ana']);
    expect(t).toMatchObject({ points: 70, count: 2 });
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
  const read = (finds?: string[]) => {
    const r = readRecord(writeRecord(crew, me, [], [], now, mail, finds), 'crew1', 'ana', now);
    return 'member' in r ? r.member.finds : 'left';
  };
  it('arrive, including when the last one is taken back', () => {
    expect(read(['crow', 'slug'])).toEqual(['crow', 'slug']);
    expect(read([])).toEqual([]);
    expect(read()).toBeUndefined();
  });
  it('are not in the code a crew shows, and scanning one does not forget them', () => {
    const got = decodeShared(encodeCrew({ ...crew, members: [{ ...me, finds: ['crow'], updatedAt: now + 5000 }] }, [], now), now + 9000);
    if (got.type !== 'crew') throw new Error('not a crew');
    expect(got.lobby.members[0]!.finds).toBeUndefined();
    expect(mergeCrew({ ...crew, members: [{ ...me, finds: ['crow'] }] }, got.lobby, 'bo').members[0]).toMatchObject({ finds: ['crow'], updatedAt: now + 5000 });
  });
});
