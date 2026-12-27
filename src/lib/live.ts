import type { CrewCheckIn, CrewLobby, CrewMember, Pin } from '../types';
import type { Mail } from './seal';
import { type Finds, decodeShared, encodeCrew, encodePin, isReadable } from './share';
import { toBytes, toText, utf8 } from './text';

// Live updates between phones that have signal. Each phone writes one record, its own, to
// crews/<room>/<member>, and listens to the whole room. Records are locked with the crew's key,
// which only travels in crew codes, so the server sees neither the key nor anything inside.
// Speaks the Firebase Realtime Database REST and streaming protocol.

const KEY = /^[A-Za-z0-9_-]{22}$/;
export const MAX_PINS = 20;
/** The server refuses records of 30,000 characters or more, and locking adds a third. */
const MAX_RECORD = 22_000;
const SILENCE_MS = 75_000; // the server says something at least every 30 seconds or so
const RETRY_MS = [3_000, 10_000, 30_000, 60_000];

export const newKey = () => toText(crypto.getRandomValues(new Uint8Array(16)));
export const isKey = (v: unknown): v is string => typeof v === 'string' && KEY.test(v);

export interface Room {
  path: string;
  lock: (memberId: string, text: string) => Promise<string>;
  /** Throws if the record was not locked with this key, for this member. */
  unlock: (memberId: string, record: string) => Promise<string>;
}

export async function openRoom(key: string): Promise<Room> {
  const hash = async (use: string) => new Uint8Array(await crypto.subtle.digest('SHA-256', utf8(`festival-flow ${use} ${key}`)));
  const path = Array.from((await hash('room')).slice(0, 16), (b) => b.toString(16).padStart(2, '0')).join('');
  const secret = await crypto.subtle.importKey('raw', await hash('lock'), 'AES-GCM', false, ['encrypt', 'decrypt']);
  const how = (iv: Uint8Array<ArrayBuffer>, memberId: string) => ({ name: 'AES-GCM', iv, additionalData: utf8(memberId) });
  return {
    path,
    async lock(memberId, text) {
      const iv = crypto.getRandomValues(new Uint8Array(12));
      return `${toText(iv)}.${toText(new Uint8Array(await crypto.subtle.encrypt(how(iv, memberId), secret, utf8(text))))}`;
    },
    async unlock(memberId, record) {
      const [iv = '', body = ''] = record.split('.');
      return new TextDecoder().decode(await crypto.subtle.decrypt(how(toBytes(iv), memberId), secret, toBytes(body)));
    },
  };
}

/** Whether you already show your crew as many pins as a record holds. */
export const isFull = (pins: Pin[], lobbyId: string) => pins.filter((p) => !p.by && p.lobbyId === lobbyId).length >= MAX_PINS;

/** What one phone tells its crew: its owner's picks and check-in, the pins they chose to share, and locked bookings. */
export function writeRecord(lobby: CrewLobby, me: CrewMember, checkIns: CrewCheckIn[], pins: Pin[], now: number, mail?: Mail, finds?: Finds) {
  const mine = pins.filter((p) => !p.by && p.lobbyId === lobby.id).slice(0, MAX_PINS);
  const write = (m?: Mail) => encodeCrew({ id: lobby.id, name: lobby.name, members: [me], key: lobby.key }, checkIns, now, m, finds);
  const full = write(mail);
  const crew = isReadable(full) ? full : write(mail && { ...mail, boxes: [] }); // picks matter most
  const codes: string[] = [];
  let size = crew.length + 4;
  for (const code of mine.map(encodePin)) {
    size += code.length + 3;
    if (size > MAX_RECORD) break; // better to leave out a pin than to have everything refused
    codes.push(code);
  }
  return JSON.stringify([crew, ...codes]);
}
export const writeGoodbye = (now: number) => JSON.stringify({ left: now });

export type LiveRecord = { left: number } | { member: CrewMember; checkIn: CrewCheckIn | null; pins: Pin[]; mail?: Mail };

/** Records come from other phones, so they get the same checks as a scanned code. */
export function readRecord(text: string, lobbyId: string, memberId: string, now: number): LiveRecord {
  const body: unknown = JSON.parse(text);
  if (!Array.isArray(body)) {
    const left = (body as { left?: unknown } | null)?.left;
    if (typeof left !== 'number') throw new Error('Not a crew record.');
    return { left: Math.min(left, now) };
  }
  const [crew, ...codes] = body.slice(0, MAX_PINS + 1).map((code) => decodeShared(String(code), now));
  const member = crew?.type === 'crew' && crew.lobby.id === lobbyId && crew.lobby.members.length === 1 ? crew.lobby.members[0]! : null;
  if (crew?.type !== 'crew' || member?.id !== memberId) throw new Error('Not this person’s record.');
  const pins = codes.flatMap((c, i) => (c.type === 'pin' ? [{ ...c.pin, id: `${memberId}.${i}`, lobbyId, by: memberId }] : []));
  return { member, checkIn: crew.checkIns[0] ?? null, pins, ...(crew.mail && { mail: crew.mail }) };
}

export const send = async (url: string, room: Room, memberId: string, text: string, stopped?: AbortSignal) => {
  const body = JSON.stringify(await room.lock(memberId, text));
  const giveUp = new AbortController(); // AbortSignal.any would leave out phones from before 2024
  const stop = () => giveUp.abort();
  const timer = setTimeout(stop, 20_000);
  if (stopped?.aborted) stop();
  stopped?.addEventListener('abort', stop);
  try {
    const r = await fetch(`${url}/crews/${room.path}/${memberId}.json?print=silent`, { method: 'PUT', body, signal: giveUp.signal });
    if (!r.ok) throw new Error(`Live updates refused the change (${r.status}).`);
  } finally {
    clearTimeout(timer);
    stopped?.removeEventListener('abort', stop);
  }
};

/** `live`: listening, and nothing waiting to go out. */
export type LiveStatus = 'waiting' | 'live';

interface Options {
  url: string;
  room: Room;
  memberId: string;
  /** Called one at a time, in the order the server sent them, for everyone but you. */
  onRecord: (memberId: string, text: string) => Promise<void>;
  onStatus: (s: LiveStatus) => void;
}

/**
 * Keeps one crew in step while the app is open. `say` sets what the crew should know about you.
 * After any gap the server repeats the whole room, so a phone catches up without remembering
 * what it missed, and sends its own record again if the server's copy differs.
 */
export function goLive({ url, room, memberId, onRecord, onStatus }: Options) {
  let source: EventSource | null = null;
  let silence: ReturnType<typeof setTimeout> | undefined;
  let again: ReturnType<typeof setTimeout> | undefined;
  let tries = 0;
  let over = false;
  let sending = false;
  let want: string | null = null;
  let have: string | null | undefined; // the server's copy of our record. undefined: not known
  let queue = Promise.resolve();
  const stopped = new AbortController();

  const status = () => !over && onStatus(source && have !== undefined && have === want ? 'live' : 'waiting');

  const drop = () => {
    source?.close();
    source = null;
    have = undefined;
    clearTimeout(silence);
  };
  const retry = () => {
    if (over) return;
    drop();
    status();
    clearTimeout(again);
    again = setTimeout(connect, RETRY_MS[Math.min(tries++, RETRY_MS.length - 1)]);
  };
  const heard = () => {
    clearTimeout(silence);
    silence = setTimeout(retry, SILENCE_MS);
  };

  async function push() {
    if (sending || over || want === null || have === undefined || have === want) return status();
    sending = true;
    status();
    const text = want;
    const via = source;
    try {
      await send(url, room, memberId, text, stopped.signal);
      if (source === via && have !== undefined) have = text;
    } catch {
      if (source === via) retry();
    }
    sending = false;
    if (!over) void push();
  }

  async function take(id: string, record: unknown, via: EventSource) {
    if (over || typeof record !== 'string') return;
    // One bad record must not hide everyone else's.
    const text = await room.unlock(id, record).catch(() => null);
    if (over || source !== via) return;
    if (id !== memberId) {
      if (text !== null) await onRecord(id, text).catch(() => undefined);
    } else if (have === undefined) have = text;
  }

  function connect() {
    clearTimeout(again);
    if (over) return;
    drop();
    const via = new EventSource(`${url}/crews/${room.path}.json`);
    source = via;
    heard();
    const changed = (e: MessageEvent<string>) => {
      heard();
      queue = queue.then(async () => {
        if (over || source !== via) return;
        const { path, data } = JSON.parse(e.data) as { path: string; data: unknown };
        const records = path === '/' ? Object.entries(data ?? {}) : [[path.slice(1), data] as const];
        for (const [id, record] of records) await take(id, record, via);
        if (over || source !== via) return;
        if (path === '/' && have === undefined) have = null;
        tries = 0;
        void push();
      }).catch(retry);
    };
    via.addEventListener('put', changed);
    via.addEventListener('patch', changed);
    via.addEventListener('keep-alive', heard);
    via.addEventListener('cancel', retry);
    // The browser's own retry gives up on some errors, so ours replaces it.
    via.onerror = () => source === via && retry();
  }

  connect();
  return {
    say(text: string) {
      want = text;
      void push();
    },
    /** Signal may be back: try now instead of waiting for the next retry. */
    wake() {
      if (source && have !== undefined) return;
      tries = 0;
      connect();
    },
    /** The phone says it has no signal: stop trusting the open connection. */
    lost: retry,
    stop() {
      over = true;
      stopped.abort();
      drop();
      clearTimeout(again);
    },
  };
}
