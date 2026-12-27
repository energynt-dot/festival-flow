import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FestivalDb, db, start } from '../src/db';
import { type Stop, pickKey } from '../src/lib/clash';
import { waitingInvites } from '../src/lib/invites';
import { newKey, readRecord, writeRecord } from '../src/lib/live';
import { mergeCrew } from '../src/lib/share';
import { applyRecord, invite, togglePick, uninvite } from '../src/state';
import type { CrewLobby, CrewMember, Pick, Settings } from '../src/types';

const now = Date.parse('2026-12-28T12:00:00+10:00');
const swim: Pick = { venueId: 'lake', start: now + 36e5, end: now + 69e5, title: 'Swim at Lake Gkula' };
const talk: Pick = { eventId: '12a' };
const member = (id: string, o: Partial<CrewMember> = {}): CrewMember => ({ id, name: id, colour: 1, picks: [], updatedAt: now, ...o });
const crew: CrewLobby = { id: 'crew1', name: 'Hill Mob', key: newKey(), members: [member('me'), member('bo')] };
const mail = { pub: 'A'.repeat(87), boxes: [] };
const record = (m: CrewMember, finds?: { finds?: string[] }) => writeRecord(crew, m, [], [], now, mail, finds);
const read = (text: string, id = 'bo') => (readRecord(text, 'crew1', id, now) as { member: CrewMember }).member;

beforeEach(() => void vi.useFakeTimers({ now, toFake: ['Date'] }));
afterEach(() => void vi.useRealTimers());

describe('an invite in a live record', () => {
  it('points at the right pick, whatever order they were picked in', () => {
    const m = read(record(member('bo', { picks: [swim, talk], invites: [pickKey(swim)] })));
    expect(m.invites).toEqual([pickKey(swim)]);
    expect(m.finds).toBeUndefined();
  });
  it('travels with the butterfly game, and without it', () => {
    const m = read(record(member('bo', { picks: [talk], invites: ['12a'] }), { finds: ['crow'] }));
    expect(m).toMatchObject({ invites: ['12a'], finds: ['crow'] });
    expect(read(record(member('bo', { picks: [talk] }))).invites).toBeUndefined();
  });
  it('is left out when its pick has gone', () => {
    expect(read(record(member('bo', { picks: [talk], invites: ['zz'] }))).invites).toBeUndefined();
  });
  it('outlives a scanned code, which says nothing about invites', () => {
    const known = member('bo', { picks: [talk], invites: ['12a'] });
    const scanned = member('bo', { picks: [talk], updatedAt: now + 5000 });
    expect(mergeCrew({ ...crew, members: [known] }, { ...crew, members: [scanned] }, 'me').members[0]!.invites).toEqual(['12a']);
  });
});

describe('waiting invites', () => {
  const stop: Stop = { key: 'k', venueId: 'lake', title: 'Swim', start: now, end: now + 36e5 };
  const plan = (id: string, stops: Stop[], invites?: string[]) => ({ member: member(id, { invites }), stops });
  const count = (mine: Stop[], answered: string[] = [], at = now) => waitingInvites([plan('me', mine), plan('bo', [stop], ['k']), plan('cy', [stop], ['k'])], 'me', answered, at);
  it('join up when two people ask you to the same thing', () => {
    expect(count([]).map((i) => i.from.map((m) => m.id))).toEqual([['bo', 'cy']]);
  });
  it('go once you have the pick, answer, or it is over', () => {
    expect(count([stop])).toEqual([]);
    expect(count([], ['k'])).toEqual([]);
    expect(count([], [], stop.end)).toEqual([]);
  });
  it('need the mark: an ordinary pick invites nobody', () => {
    expect(waitingInvites([plan('me', []), plan('bo', [stop])], 'me', [], now)).toEqual([]);
  });
});

describe('inviting', () => {
  const mine = { lobby: crew, settings: { memberId: 'me' } as Settings };
  const me = async () => (await db.lobbies.get('crew1'))!.members.find((m) => m.id === 'me')!;
  beforeEach(async () => {
    await start();
    await db.lobbies.put(structuredClone(crew));
  });
  afterEach(async () => {
    db.close();
    await new FestivalDb().delete();
  });
  it('adds the pick once, and taking the pick out withdraws the invite', async () => {
    await invite(mine, swim);
    await invite(mine, swim);
    expect(await me()).toMatchObject({ picks: [swim], invites: [pickKey(swim)] });
    await togglePick(mine, swim);
    expect(await me()).toMatchObject({ picks: [], invites: [] });
  });
  it('can be cancelled and keep the pick, here and on the other phones', async () => {
    await invite(mine, talk);
    await uninvite(mine, '12a');
    expect(await me()).toMatchObject({ picks: [talk], invites: [] });
    const bo = async () => (await db.lobbies.get('crew1'))!.members.find((m) => m.id === 'bo')!;
    await applyRecord('crew1', 'me', 'bo', record(member('bo', { picks: [talk], invites: ['12a'] })));
    expect((await bo()).invites).toEqual(['12a']);
    await applyRecord('crew1', 'me', 'bo', record(member('bo', { picks: [talk], updatedAt: now + 1000 })));
    expect((await bo()).invites).toBeUndefined();
  });
});
