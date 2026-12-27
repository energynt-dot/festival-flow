import 'fake-indexeddb/auto';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { FestivalDb, db, keepTrying, start } from '../src/db';
import { togglePick } from '../src/state';
import type { CrewLobby, Settings } from '../src/types';

const lobby: CrewLobby = { id: 'crew1', name: 'Hill Mob', members: [{ id: 'me', name: 'me', colour: 1, picks: [{ eventId: 'old' }], updatedAt: 1 }] };
const mine = { lobby, settings: { memberId: 'me' } as Settings };
const picks = async () => (await db.lobbies.get('crew1'))!.members[0]!.picks.map((p) => 'eventId' in p && p.eventId);
/** Makes the phone refuse to save this many times. */
const refuse = (times: number) => {
  const put = IDBObjectStore.prototype.put;
  vi.spyOn(IDBObjectStore.prototype, 'put').mockImplementation(function (this: IDBObjectStore, ...args) {
    if (times-- > 0) throw new DOMException('full', 'QuotaExceededError');
    return put.apply(this, args);
  });
};

beforeEach(async () => {
  await start();
  await db.lobbies.put(structuredClone(lobby));
});
afterEach(async () => {
  vi.restoreAllMocks();
  db.close();
  await new FestivalDb().delete();
});

it('saves a pick on the second try, keeping the others', async () => {
  const say = vi.fn();
  refuse(1);
  expect(await togglePick({ ...mine, say }, { eventId: 'new' })).toBe(true);
  expect(await picks()).toEqual(['old', 'new']);
  expect(say).not.toHaveBeenCalled();
});
it('says so when the phone will not save, and loses nothing', async () => {
  const say = vi.fn();
  refuse(99);
  expect(await togglePick({ ...mine, say }, { eventId: 'new' })).toBe(false);
  expect(say.mock.calls[0]![0]).toContain('QuotaExceededError');
  expect(await picks()).toEqual(['old']);
});
it('does not undo a pick whose first try worked but was reported as failed', async () => {
  let first = true;
  const real = db.lobbies.where.bind(db.lobbies);
  vi.spyOn(db.lobbies, 'where').mockImplementation(((key: string) => {
    const where = real(key);
    const { equals } = where;
    where.equals = (v) => {
      const c = equals.call(where, v);
      const { modify } = c;
      c.modify = ((f: never) => modify.call(c, f).then((n: number) => {
        if (first) throw (first = false, new Error('cut off'));
        return n;
      })) as typeof c.modify;
      return c;
    };
    return where;
  }) as never);
  expect(await togglePick(mine, { eventId: 'new' })).toBe(true);
  expect(first).toBe(false);
  expect(await picks()).toEqual(['old', 'new']);
});
it('says so when this phone is missing from its own crew', async () => {
  const say = vi.fn();
  expect(await togglePick({ ...mine, settings: { memberId: 'gone' } as Settings, say }, { eventId: 'new' })).toBe(false);
  expect(say).toHaveBeenCalledOnce();
});
it('returns what was written', async () => expect(await keepTrying(() => Promise.resolve(3))).toBe(3));
