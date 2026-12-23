import 'fake-indexeddb/auto';
import { liveQuery } from 'dexie';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FestivalDb, db, start } from '../src/db';
import { makeCheckIn } from '../src/lib/checkins';
import { goLive, newKey, openRoom, readRecord, writeGoodbye, writeRecord } from '../src/lib/live';
import { decodeShared, encodeCrew, mergeCrew } from '../src/lib/share';
import { applyRecord, leaveLobby, togglePick } from '../src/state';
import type { CrewLobby, CrewMember, Pin } from '../src/types';

const now = Date.parse('2026-12-28T12:00:00+10:00');
const member = (id: string, o: Partial<CrewMember> = {}): CrewMember => ({ id, name: id, colour: 1, picks: [], updatedAt: now, ...o });
const crew = (...members: CrewMember[]): CrewLobby => ({ id: 'crew1', name: 'Hill Mob', members });
const pin = (id: string, o: Partial<Pin> = {}): Pin => ({ id, label: id, at: [152.78, -26.92], nodeId: 'camp', createdAt: now, ...o });

beforeEach(() => void vi.useFakeTimers({ now, toFake: ['Date'] }));
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('locked records', () => {
  it('open only with the crew’s key, and only for the person they belong to', async () => {
    const key = newKey();
    const [mine, same, other] = await Promise.all([openRoom(key), openRoom(key), openRoom(newKey())]);
    const record = await mine.lock('ana', 'Ana is at Blue Lotus');
    expect(mine.path).toMatch(/^[a-f0-9]{32}$/);
    expect(record).not.toContain('Ana');
    expect(await same.unlock('ana', record)).toBe('Ana is at Blue Lotus');
    await expect(same.unlock('bo', record)).rejects.toThrow();
    await expect(other.unlock('ana', record)).rejects.toThrow();
    expect(other.path).not.toBe(mine.path);
  });
  it('carry your picks and check-in, and only the pins you chose to share', () => {
    const me = member('ana', { picks: [{ eventId: '1a' }] });
    const check = makeCheckIn('ana', 'crew1', 'blue', 2, now)!;
    const pins = [pin('private'), pin('shared', { lobbyId: 'crew1' }), pin('other', { lobbyId: 'crew2' }), pin('theirs', { lobbyId: 'crew1', by: 'bo' })];
    const got = readRecord(writeRecord(crew(me, member('bo')), me, [check], pins, now), 'crew1', 'ana', now);
    expect(got).toMatchObject({ member: me, checkIn: check, pins: [{ label: 'shared', by: 'ana', lobbyId: 'crew1' }] });
    expect((got as { pins: Pin[] }).pins).toHaveLength(1);
  });
  it('are refused when they claim to be someone else', () => {
    const text = writeRecord(crew(member('ana')), member('ana'), [], [], now);
    expect(() => readRecord(text, 'crew1', 'bo', now)).toThrow();
    expect(() => readRecord(text, 'crew2', 'ana', now)).toThrow();
    expect(() => readRecord('{}', 'crew1', 'ana', now)).toThrow();
  });
  it('get their key from crew codes, and phones with two keys settle on one', () => {
    const [a, b] = [newKey(), newKey()].sort() as [string, string];
    const code = encodeCrew({ ...crew(member('ana')), key: a }, [], now);
    const got = decodeShared(code, now);
    expect(got.type === 'crew' && got.lobby.key).toBe(a);
    expect(mergeCrew({ ...crew(), key: a }, { ...crew(), key: b }, 'x').key).toBe(a);
    expect(mergeCrew({ ...crew(), key: b }, { ...crew(), key: a }, 'x').key).toBe(a);
    expect(mergeCrew(crew(), { ...crew(), key: b }, 'x').key).toBe(b);
  });
});

describe('a record from the crew', () => {
  const from = (m: CrewMember, pins: Pin[] = []) => writeRecord(crew(m), m, [], pins, Date.now());
  const apply = (id: string, text: string) => applyRecord('crew1', 'me', id, text);
  const names = async () => (await db.lobbies.get('crew1'))!.members.map((m) => m.name);
  beforeEach(async () => {
    await start();
    await db.lobbies.put(crew(member('me'), member('bo')));
  });
  afterEach(async () => {
    db.close();
    await new FestivalDb().delete();
  });

  it('adds people and takes the later of two changes in the same second', async () => {
    await apply('cy', from(member('cy')));
    await apply('bo', from(member('bo', { name: 'one', updatedAt: now + 100 })));
    await apply('bo', from(member('bo', { name: 'two', updatedAt: now + 200 })));
    expect(await names()).toEqual(['me', 'two', 'cy']);
  });
  it('is ignored when a scanned code was newer, or when it claims to be you', async () => {
    await apply('bo', from(member('bo', { name: 'old', updatedAt: now - 5000 })));
    await apply('me', from(member('me', { name: 'Hacked' })));
    expect(await names()).toEqual(['me', 'bo']);
  });
  it('replaces their pins, and leaving removes them with everything they shared', async () => {
    await db.pins.put(pin('mine'));
    await apply('bo', from(member('bo'), [pin('a', { lobbyId: 'crew1' }), pin('b', { lobbyId: 'crew1' })]));
    expect(await db.pins.count()).toBe(3);
    await apply('bo', from(member('bo'), [pin('a', { lobbyId: 'crew1' })]));
    expect(await db.pins.count()).toBe(2);
    await apply('bo', writeGoodbye(now));
    expect(await names()).toEqual(['me']);
    expect((await db.pins.toArray()).map((p) => p.id)).toEqual(['mine']);
  });
  it('is never sent for a crew you are halfway out of', async () => {
    const settings = { ...(await db.settings.get('me'))!, memberId: 'me', lobbyId: 'crew1' };
    await db.settings.put(settings);
    await db.checkIns.put(makeCheckIn('me', 'crew1', 'blue', 2, now)!);
    const seen: string[] = [];
    const watch = liveQuery(async () => `${(await db.settings.get('me'))!.lobbyId} ${await db.checkIns.count()}`).subscribe((v) => void seen.push(v));
    await vi.waitFor(() => expect(seen).toEqual(['crew1 1']));
    await leaveLobby({ settings, lobby: crew(member('me')) });
    await vi.waitFor(() => expect(seen.at(-1)).toBe('null 0'));
    watch.unsubscribe();
    expect(seen).toEqual(['crew1 1', 'null 0']);
  });
  it('does not stop picks being saved with no signal', async () => {
    const settings = { ...(await db.settings.get('me'))!, memberId: 'me' };
    await togglePick({ settings, lobby: { ...crew(member('me')), key: newKey() } }, { eventId: '1a' });
    expect((await db.lobbies.get('crew1'))!.members[0]!.picks).toEqual([{ eventId: '1a' }]);
  });
});

describe('the connection', () => {
  class FakeSource extends EventTarget {
    static all: FakeSource[] = [];
    onerror: (() => void) | null = null;
    closed = false;
    constructor() {
      super();
      FakeSource.all.push(this);
    }
    close() {
      this.closed = true;
    }
    put(path: string, data: unknown) {
      this.dispatchEvent(new MessageEvent('put', { data: JSON.stringify({ path, data }) }));
    }
  }
  const setup = async () => {
    vi.useRealTimers();
    FakeSource.all = [];
    const sent: string[] = [];
    let online = true;
    const room = await openRoom(newKey());
    vi.stubGlobal('EventSource', FakeSource);
    vi.stubGlobal('fetch', vi.fn(async (_: string, o: { body: string }) => {
      if (!online) throw new TypeError('Failed to fetch');
      sent.push(await room.unlock('me', JSON.parse(o.body)));
      return { ok: true };
    }));
    const onRecord = vi.fn(async () => {});
    const onStatus = vi.fn();
    const live = goLive({ url: 'https://x', room, memberId: 'me', onRecord, onStatus });
    return { room, sent, live, onRecord, onStatus, last: () => FakeSource.all.at(-1)!, setOnline: (v: boolean) => (online = v) };
  };

  it('sends nothing until it hears the server, then sends only what differs', async () => {
    const t = await setup();
    t.live.say('v1');
    expect(t.sent).toEqual([]);
    t.last().put('/', { me: await t.room.lock('me', 'v1'), bo: await t.room.lock('bo', 'hi'), junk: 'x.y' });
    await vi.waitFor(() => expect(t.onStatus).toHaveBeenLastCalledWith('live'));
    expect(t.sent).toEqual([]);
    expect(t.onRecord.mock.calls).toEqual([['bo', 'hi']]);
    t.live.say('v2');
    await vi.waitFor(() => expect(t.sent).toEqual(['v2']));
    t.live.stop();
  });
  it('sends the latest change once signal returns', async () => {
    const t = await setup();
    t.last().put('/', null);
    t.setOnline(false);
    t.live.say('v1');
    await vi.waitFor(() => expect(t.last().closed).toBe(true));
    expect(t.onStatus).toHaveBeenLastCalledWith('waiting');
    t.live.say('v2');
    t.setOnline(true);
    t.live.wake();
    t.last().put('/', null);
    await vi.waitFor(() => expect(t.sent).toEqual(['v2']));
    t.live.stop();
    expect(t.last().closed).toBe(true);
  });
});
