import 'fake-indexeddb/auto';
import { describe, expect, it, vi } from 'vitest';
import { db, start } from '../src/db';
import { demoCrew } from '../src/lib/demo';
import { readBundle } from '../src/lib/bundle';
import { tellApart, canShare, decodeShared, encodeCrew } from '../src/lib/share';
import { SAMPLE, enterLobby, leaveLobby, togglePick } from '../src/state';
import type { CrewLobby } from '../src/types';

const crew = (id: string): CrewLobby => ({ id, name: id, members: [] });
const now = async () => {
  const settings = (await db.settings.get('me'))!;
  const lobby = (await db.lobbies.get(settings.lobbyId ?? '')) ?? null;
  return { settings, lobby: lobby!, picks: lobby?.members.find((m) => m.id === settings.memberId)?.picks };
};

describe('leaving a crew', () => {
  it('keeps your picks for the next one, but never the sample crew’s', async () => {
    const { festival } = await start();
    await enterLobby((await now()).settings, crew('one'), 'Me', null);
    await togglePick(await now(), { eventId: festival.events[0]!.id });
    await db.bookings.put({ id: 'swim', title: 'Swim', tickets: '1', day: '2026-12-28', start: '10:00', end: '11:00', codes: ['made-up'] });
    await leaveLobby(await now());

    const { settings } = await now();
    await db.lobbies.put(demoCrew(festival, settings.memberId, Date.now() + 1e6));
    await db.settings.update('me', { lobbyId: SAMPLE });
    const sample = await now();
    await enterLobby(sample.settings, crew('two'), 'Me', sample.lobby);
    expect((await now()).picks).toEqual([{ eventId: festival.events[0]!.id }]);
    expect((await db.bookings.get('swim'))?.codes).toEqual(['made-up']);
  });
});

describe('people who joined from the same code', () => {
  const person = (id: string, colour: number) => ({ id, name: id, colour, picks: [], updatedAt: 0 });
  const colours = (list: ReturnType<typeof person>[]) => Object.fromEntries(tellApart(list).map((m) => [m.id, m.colour]));
  it('get different colours, the same on every phone', () => {
    const list = [person('c', 1), person('a', 0), person('b', 1), person('d', 1)];
    expect(new Set(Object.values(colours(list))).size).toBe(4);
    expect(colours([...list].reverse())).toEqual(colours(list));
    expect(colours(list)).toMatchObject({ a: 0, b: 1 });
  });
  it('settle once everyone has sent the colour they show', () => {
    const list = [person('c', 1), person('b', 1), person('a', 1)];
    expect(tellApart(tellApart(list))).toEqual(tellApart(list));
  });
});

describe('a lot of picks', () => {
  const events = readBundle().events;
  it('still reach the crew past 80, and the app says so at the most it can send', async () => {
    await start();
    await enterLobby((await now()).settings, crew('big'), 'Me', null);
    const { settings } = await now();
    const fill = (n: number) => db.lobbies.where('id').equals('big').modify((l) => void (l.members[0]!.picks = events.slice(0, n).map((e) => ({ eventId: e.id }))));
    await fill(199);
    const say = vi.fn();
    await togglePick({ ...(await now()), say }, { eventId: events[199]!.id });
    const full = await now();
    expect(full.picks).toHaveLength(200);
    expect(say).not.toHaveBeenCalled();
    const read = decodeShared(encodeCrew(full.lobby, [], Date.now()), Date.now());
    expect(read.type === 'crew' && read.lobby.members[0]!.picks).toHaveLength(200);
    await togglePick({ ...full, settings, say }, { eventId: events[200]!.id });
    expect((await now()).picks).toHaveLength(200);
    expect(say).toHaveBeenCalledOnce();
    await togglePick({ ...full, settings, say }, { eventId: events[0]!.id });
    expect((await now()).picks).toHaveLength(199);
  });
  it('are refused sooner when they are long ones of your own', () => {
    const picks = Array.from({ length: 200 }, (_, i) => ({ venueId: 'amphi', start: Date.parse('2026-12-28T10:00:00+10:00') + i * 6e4, end: Date.parse('2026-12-28T11:00:00+10:00') + i * 6e4, title: 'x'.repeat(40) }));
    const me = { id: 'a', name: 'A', colour: 0, updatedAt: 0, picks };
    expect(canShare(crew('x'), me)).toBe(false);
    expect(canShare(crew('x'), { ...me, picks: picks.slice(0, 80) })).toBe(true);
  });
});
