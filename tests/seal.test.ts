import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { FestivalDb, db, start } from '../src/db';
import { newKey, readRecord, writeRecord } from '../src/lib/live';
import { type Mail, newSeal, openMine } from '../src/lib/seal';
import { decodeShared, fitsLive } from '../src/lib/share';
import { applyRecord, leaveLobby, sealBookings, sendBookings, stopSending } from '../src/state';
import type { Booking, CrewLobby, CrewMember, Seal } from '../src/types';

// Made up: the repository is public, so no real booking belongs here.
const swim: Booking = { id: 'aaa', title: 'Swim at Lake Gkula', tickets: '1 adult', day: '2026-12-29', start: '10:00', end: '10:50' };
const member = (id: string): CrewMember => ({ id, name: id, colour: 1, picks: [], updatedAt: Date.now() });
const crew: CrewLobby = { id: 'crew1', name: 'Hill Mob', key: newKey(), members: ['ana', 'bo', 'cy'].map(member) };
const [ana, bo, cy, fake] = (await Promise.all([1, 2, 3, 4].map(newSeal))) as [Seal, Seal, Seal, Seal];
const forBo = (...bookings: Booking[]) => sealBookings(ana, 'ana', [{ id: 'bo', pub: bo.pub, bookings }], 'ana');
const record = (mail: Mail) => writeRecord(crew, member('ana'), [], [], Date.now(), mail);

describe('a booking sent to one person', () => {
  it('opens for them, and not for the rest of the crew, even with the crew’s key', async () => {
    const text = record(await forBo(swim));
    const r = readRecord(text, 'crew1', 'ana', Date.now());
    const mail = 'member' in r ? r.mail! : (null as never);
    expect(decodeShared((await openMine(bo, mail, 'ana', 'bo'))!, 0)).toEqual({ type: 'bookings', bookings: [{ ...swim, from: 'ana' }] });
    expect(await openMine(cy, mail, 'ana', 'cy')).toBeNull();
    expect(await openMine(cy, mail, 'ana', 'bo')).toBeNull();
    const plain = Buffer.from(JSON.parse(text)[0].slice(2), 'base64url').toString();
    expect(plain).toContain(ana.pub);
    for (const secret of ['Swim', 'adult', ana.secret]) expect(plain).not.toContain(secret);
  });
  it('is locked the same way each time, so nothing is sent again until it changes', async () => {
    expect(await forBo(swim)).toEqual(await forBo(swim));
    expect((await forBo({ ...swim, tickets: '2 adults' })).boxes).not.toEqual((await forBo(swim)).boxes);
  });
  it('never makes a record too long to read, and says when there is too much to send', () => {
    const boxes = Array.from({ length: 19 }, () => 'x'.repeat(900));
    expect(readRecord(record({ pub: ana.pub, boxes }), 'crew1', 'ana', Date.now())).toMatchObject({ member: { id: 'ana' }, mail: { boxes: [] } });
    const to = (n: number) => Array.from({ length: n }, (_, i) => `p${i}`);
    expect(fitsLive([{ ...swim, to: to(19) }])).toBe(true);
    expect(fitsLive(Array.from({ length: 10 }, () => ({ ...swim, to: to(19) })))).toBe(false);
  });
});

describe('on the phone', () => {
  const as = async (id: string, seal: Seal) => {
    await start();
    await db.settings.update('me', { memberId: id, lobbyId: 'crew1', seal });
    await db.lobbies.put(crew);
  };
  const got = async () => (await db.bookings.toArray()).map((b) => [b.by ?? 'me', b.from, b.tickets]);
  beforeEach(() => as('bo', bo));
  afterEach(async () => {
    db.close();
    await new FestivalDb().delete();
  });

  it('arrives beside your own, follows changes, and goes when they stop', async () => {
    await db.bookings.put({ ...swim, tickets: 'mine' });
    await applyRecord('crew1', 'bo', 'ana', record(await forBo(swim)));
    expect((await got()).sort()).toEqual([['ana', 'ana', '1 adult'], ['me', undefined, 'mine']]);
    await applyRecord('crew1', 'bo', 'ana', record(await forBo({ ...swim, tickets: '2 adults' })));
    expect(await got()).toContainEqual(['ana', 'ana', '2 adults']);
    await applyRecord('crew1', 'bo', 'ana', record({ pub: ana.pub, boxes: [] }));
    expect(await got()).toEqual([['me', undefined, 'mine']]);
  });
  it('keeps the first key someone’s phone sent, so nobody can swap it later', async () => {
    await applyRecord('crew1', 'bo', 'ana', record({ pub: ana.pub, boxes: [] }));
    const forged = await sealBookings(fake, 'ana', [{ id: 'bo', pub: bo.pub, bookings: [swim] }], 'ana');
    await applyRecord('crew1', 'bo', 'ana', record(forged));
    expect((await db.settings.get('me'))!.seals).toEqual({ ana: ana.pub });
    expect(await got()).toEqual([]);
  });
  it('is forgotten both ways when you leave the crew', async () => {
    await db.bookings.put({ ...swim, id: 'own' });
    await sendBookings(['own'], ['cy', 'ana']);
    await sendBookings(['own'], ['cy']);
    expect((await db.bookings.get('own'))!.to).toEqual(['cy', 'ana']);
    await applyRecord('crew1', 'bo', 'ana', record(await forBo(swim)));
    await leaveLobby({ settings: (await db.settings.get('me'))!, lobby: crew });
    expect(await db.bookings.toArray()).toEqual([{ ...swim, id: 'own' }]);
    await stopSending('own');
  });
});
