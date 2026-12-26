import 'fake-indexeddb/auto';
import Dexie from 'dexie';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FestivalDb, db, dropExpiredCheckIns, loadFestival, start } from '../src/db';
import { readBundle } from '../src/lib/bundle';
import { CHECK_INS_END, isLive, makeCheckIn } from '../src/lib/checkins';
import { pollGps } from '../src/lib/gps';
import { decodeShared, encodeCrew, encodePin, mergeCrew } from '../src/lib/share';
import type { CrewLobby, CrewMember, Pin } from '../src/types';

const network = vi.fn(() => Promise.reject(new TypeError('Failed to fetch')));
beforeEach(() => {
  network.mockClear();
  vi.stubGlobal('fetch', network);
  vi.stubGlobal('XMLHttpRequest', network);
});
afterEach(async () => {
  expect(network).not.toHaveBeenCalled();
  vi.useRealTimers();
  db?.close();
  await new FestivalDb().delete();
});

const now = Date.parse('2026-12-28T12:00:00+10:00');
const member = (id: string, o: Partial<CrewMember> = {}): CrewMember => ({ id, name: id, colour: 1, picks: [], updatedAt: now, ...o });
const crew = (...members: CrewMember[]): CrewLobby => ({ id: 'crew1', name: 'Hill Mob', members });

describe('with no network', () => {
  it('opens for the first time from the bundle and saves it to IndexedDB', async () => {
    const { festival, saved } = await start();
    expect(saved).toBe(true);
    expect(festival.venues.some((v) => v.name === 'Lake Gkula')).toBe(true);
    expect((await db.festival.get('current'))!.data.edges.length).toBe(festival.edges.length);
    expect(Object.keys((await db.festival.get('current'))!.data.descriptions.events).length).toBeGreaterThan(1500);
  });
  it('opens again from the saved copy, keeping who you are', async () => {
    await start();
    const { memberId } = (await db.settings.get('me'))!;
    db.close();
    await start();
    expect((await db.settings.get('me'))!.memberId).toBe(memberId);
  });
  it('keeps your crew when a phone moves on from the version before swims', async () => {
    const old = new Dexie('festival-flow');
    old.version(1).stores({ festival: 'id', pins: 'id', lobbies: 'id', checkIns: 'id, lobbyId', settings: 'id' });
    await old.table('lobbies').put(crew(member('ana')));
    old.close();
    expect((await start()).saved).toBe(true);
    expect((await db.lobbies.get('crew1'))!.members[0]!.id).toBe('ana');
    expect(await db.bookings.count()).toBe(0);
  });
  it('replaces an old or damaged saved copy', async () => {
    await start();
    await db.festival.put({ id: 'current', version: 'old', data: {} as never });
    expect((await loadFestival(db)).venues.length).toBeGreaterThan(0);
  });
  it('still opens when the phone refuses to store anything', async () => {
    const { festival, saved } = await start(() => {
      throw new Error('IndexedDB blocked');
    });
    expect(saved).toBe(false);
    expect(festival.events.length).toBeGreaterThan(0);
    await db.lobbies.put(crew(member('me')));
    expect(await db.lobbies.count()).toBe(1);
  });
});

describe('sharing by QR or link', () => {
  it('carries a crew with its picks and check-ins', () => {
    const own = { venueId: 'lake', start: now, end: now + 36e5, title: 'Swim 🏊 é' };
    const lobby = crew(member('ana', { picks: [{ eventId: '1a' }, own] }));
    const check = makeCheckIn('ana', 'crew1', 'blue', 2, now)!;
    const link = `https://example.org/app/#${encodeCrew(lobby, [check], now)}`;
    expect(decodeShared(link, now)).toEqual({ type: 'crew', lobby, checkIns: [check] });
  });
  it('fits a crew of eight with twenty picks each in one QR code', () => {
    const picks = readBundle().events.slice(0, 20).map((e) => ({ eventId: e.id }));
    const code = encodeCrew(crew(...Array.from({ length: 8 }, (_, i) => member(`person${i}`, { picks }))), [], now);
    expect(code.length).toBeLessThan(2300);
  });
  it('keeps a camp pin short and within about a metre', () => {
    const pin: Pin = { id: 'x', label: 'Our camp', at: [152.780123, -26.920456], nodeId: 'camp', createdAt: now };
    const code = encodePin(pin);
    expect(code.length).toBeLessThan(80);
    const got = decodeShared(code, now);
    if (got.type !== 'pin') throw new Error('expected a pin');
    expect(got.pin).toMatchObject({ label: 'Our camp', nodeId: 'camp' });
    expect(Math.abs(got.pin.at[0] - pin.at[0])).toBeLessThan(1e-5);
  });
  it('refuses junk', () => {
    const bad = (v: unknown) => `c.${btoa(JSON.stringify(v))}`.replace(/=+$/, '');
    for (const code of ['', 'hello', 'c.!!!', 'c.AAAA', bad({}), bad([2, 'crew1', 'x', [['a b', 'n', 0, 0, [''], 0]]]), bad([2, 'crew1', 'x', 'nope']), bad([1, 'crew1', 'x', []])])
      expect(() => decodeShared(code, now), code).toThrow();
  });
  it('takes the newest picks for others and never overwrites your own', () => {
    const mine = crew(member('me', { name: 'Me' }), member('bo', { name: 'old', updatedAt: 1 }));
    const theirs = crew(member('me', { name: 'Hacked', updatedAt: now + 1 }), member('bo', { name: 'new', updatedAt: 2 }), member('cy'));
    expect(mergeCrew(mine, theirs, 'me').members.map((m) => m.name)).toEqual(['Me', 'new', 'cy']);
    expect(mergeCrew(theirs, mine, 'cy').members.find((m) => m.id === 'bo')!.name).toBe('new');
  });
});

describe('check-ins', () => {
  it('expire after the time chosen, and never outlive 2 January', () => {
    const c = makeCheckIn('me', 'crew1', 'blue', 2, now)!;
    expect(isLive(c, now + 7.1e6)).toBe(true);
    expect(isLive(c, now + 7.2e6)).toBe(false);
    expect(makeCheckIn('me', 'crew1', 'blue', 8, CHECK_INS_END - 36e5)!.expiresAt).toBe(CHECK_INS_END);
    expect(makeCheckIn('me', 'crew1', 'blue', 1, CHECK_INS_END)).toBeNull();
  });
  it('ignore a long expiry claimed by another phone', () => {
    expect(isLive({ id: 'a', lobbyId: 'crew1', venueId: 'blue', at: now, expiresAt: now + 1e12 }, now + 13 * 36e5)).toBe(false);
  });
  it('are deleted from the phone once expired', async () => {
    await start();
    await db.checkIns.put(makeCheckIn('me', 'crew1', 'blue', 1, now)!);
    await dropExpiredCheckIns(db, now + 36e5);
    expect(await db.checkIns.count()).toBe(0);
  });
});

describe('GPS', () => {
  const fix = { coords: { longitude: 1, latitude: 2, accuracy: 9 }, timestamp: 0 } as GeolocationPosition;
  it('reads once a minute, skips while hidden, and stops after ten minutes', () => {
    vi.useFakeTimers();
    let visible = true;
    const getCurrentPosition = vi.fn((ok: PositionCallback) => ok(fix));
    const onStop = vi.fn();
    pollGps({ getCurrentPosition }, () => {}, onStop, { visible: () => visible });
    vi.advanceTimersByTime(59_000);
    expect(getCurrentPosition).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(1_000);
    expect(getCurrentPosition).toHaveBeenCalledTimes(2);
    visible = false;
    vi.advanceTimersByTime(180_000);
    expect(getCurrentPosition).toHaveBeenCalledTimes(2);
    vi.advanceTimersByTime(600_000);
    expect(onStop).toHaveBeenCalledExactlyOnceWith('timeout');
  });
  it('stops for good when refused', () => {
    vi.useFakeTimers();
    const getCurrentPosition = vi.fn((_: PositionCallback, no?: PositionErrorCallback | null) => no?.({ code: 1 } as GeolocationPositionError));
    const onStop = vi.fn();
    pollGps({ getCurrentPosition }, () => {}, onStop, { visible: () => true });
    vi.advanceTimersByTime(300_000);
    expect(getCurrentPosition).toHaveBeenCalledTimes(1);
    expect(onStop).toHaveBeenCalledWith('denied');
  });
});
