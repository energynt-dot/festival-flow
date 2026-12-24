import { expect, it } from 'vitest';
import { AVATARS, NAME_MAX, face, funkyName, joinName, splitName } from '../src/lib/profile';
import { decodeShared, encodeCrew } from '../src/lib/share';

const now = Date.parse('2026-12-28T12:00:00+10:00');

it('keeps every avatar and the longest name through a crew code, inside its 24 character limit', () => {
  for (const avatar of AVATARS) {
    const stored = joinName({ name: 'x'.repeat(40), avatar });
    const code = encodeCrew({ id: 'c1', name: 'Crew', members: [{ id: 'a', name: stored, colour: 0, picks: [], updatedAt: now }] }, [], now);
    const got = decodeShared(code, now);
    if (got.type !== 'crew') throw new Error('expected a crew');
    expect(splitName(got.lobby.members[0]!.name)).toEqual({ name: 'x'.repeat(NAME_MAX), avatar });
  }
});
it('leaves names from before avatars alone', () => {
  expect(splitName('Steve')).toEqual({ name: 'Steve', avatar: null });
  expect(face('Steve')).toBe('S');
  expect(face('🦜')).toBe('🦜');
  expect(joinName({ name: ' Steve ', avatar: null })).toBe('Steve');
});
it('rolls names that always fit', () => {
  for (const avatar of AVATARS) for (const r of [0, 0.3, 0.6, 0.999]) expect(funkyName(avatar, () => r).length).toBeLessThanOrEqual(NAME_MAX);
});
it('swaps one avatar for another without piling them up', () => {
  const first = joinName({ name: 'Muddy Croc', avatar: AVATARS[0]! });
  expect(joinName({ ...splitName(first), avatar: AVATARS[1]! })).toBe(`Muddy Croc ${AVATARS[1]}`);
});
