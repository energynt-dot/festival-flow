import { useLiveQuery } from 'dexie-react-hooks';
import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { db, dropExpiredCheckIns, keepTrying, notSaved } from './db';
import { CHECK_INS_END, isLive, makeCheckIn } from './lib/checkins';
import { type Leg, type Stop, pickKey, planLegs, resolvePicks } from './lib/clash';
import { pinKey } from './lib/camps';
import { type RouteAt, makeRouter, stepsAreMapped } from './lib/graph';
import { keepFinds, tellApart, canShare, decodeShared, encodeBookings, freeColour, MAX_MEMBERS, mergeCrew } from './lib/share';
import type { Finds, Shared } from './lib/share';
import { dragonfliesIn } from './lib/walk';
import { type Mail, newSeal, openMine, sealFor } from './lib/seal';
import { type LiveStatus, goLive, newKey, openRoom, readRecord, send, writeGoodbye, writeRecord } from './lib/live';
import { forPerson } from './lib/bookings';
import { festivalDay } from './lib/time';
import type { Booking, CrewCheckIn, CrewLobby, CrewMember, Event, FestivalData, Pick, Pin, Seal, Settings, Venue } from './types';

export interface MemberPlan {
  member: CrewMember;
  stops: Stop[];
  legs: Leg[];
  unknown: number;
}

export interface AppState {
  data: FestivalData;
  venues: Map<string, Venue>;
  events: Map<string, Event>;
  settings: Settings;
  lobby: CrewLobby;
  me: CrewMember;
  plans: MemberPlan[];
  checkIns: CrewCheckIn[];
  pins: Pin[];
  /** Food places that you or your crew added. They are pins too, but show on the Food map instead. */
  foodPins: Pin[];
  bookings: Booking[];
  routeAt: RouteAt;
  now: number;
  /** Null when this crew or phone isn't using live updates. */
  live: LiveStatus | null;
  day: string;
  setDay: (d: string) => void;
  say: (message: string) => void;
}

export const AppContext = createContext<AppState | null>(null);
export const useApp = () => useContext(AppContext)!;

export function useNow(everyMs = 30_000) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), everyMs);
    return () => clearInterval(timer);
  }, [everyMs]);
  return now;
}

/** Everything the screens read. `lobby` is null until you start or join a crew. */
export function useAppData(data: FestivalData) {
  const now = useNow();
  const stored = useLiveQuery(async () => {
    const settings = (await db.settings.get('me'))!;
    const lobby = settings.lobbyId ? await db.lobbies.get(settings.lobbyId) : undefined;
    return {
      settings,
      lobby: lobby ? { ...lobby, members: tellApart(lobby.members) } : null,
      checkIns: await db.checkIns.where('lobbyId').equals(settings.lobbyId ?? '').toArray(),
      pins: await db.pins.filter((p) => !p.by || (p.lobbyId === settings.lobbyId && !settings.hiddenPins?.includes(pinKey(p)))).toArray(),
      bookings: await db.bookings.toArray(),
    };
  });
  const venues = useMemo(() => new Map(data.venues.map((v) => [v.id, v])), [data]);
  const events = useMemo(() => new Map(data.events.map((e) => [e.id, e])), [data]);
  const { ground, pace, stepFreeOnly, bufferMin } = stored?.settings ?? {};
  const routeAt = useMemo(
    () => makeRouter(data.edges, data.venues, { ground: ground ?? 'dry', pace: pace ?? 'steady', stepFreeOnly: (stepFreeOnly ?? false) && stepsAreMapped(data.edges) }),
    [data, ground, pace, stepFreeOnly],
  );
  const plans = useMemo(
    () =>
      (stored?.lobby?.members ?? []).map((member): MemberPlan => {
        const { stops, unknown } = resolvePicks(member.picks, events, venues);
        return { member, stops, unknown, legs: planLegs(stops, bufferMin ?? 5, routeAt) };
      }),
    [stored?.lobby, events, venues, bufferMin, routeAt],
  );
  const all = stored?.pins;
  const pins = useMemo(() => all?.filter((p) => p.food === undefined) ?? [], [all]);
  const foodPins = useMemo(() => all?.filter((p) => p.food !== undefined) ?? [], [all]);
  useEffect(() => void dropExpiredCheckIns(db, now), [now]);
  if (!stored) return null;
  const checkIns = stored.checkIns.filter((c) => isLive(c, now) && venues.has(c.venueId));
  return { ...stored, pins, foodPins, checkIns, data, venues, events, plans, routeAt, now };
}

export const onDay = (plan: MemberPlan, day: string) => {
  const stops = plan.stops.filter((s) => festivalDay(s.start) === day);
  return { stops, legs: plan.legs.filter((l) => festivalDay(l.to.start) === day && festivalDay(l.from.start) === day) };
};

const changeMe = (s: Mine, change: (me: CrewMember) => void) =>
  db.lobbies.where('id').equals(s.lobby.id).modify((lobby) => {
    const me = lobby.members.find((m) => m.id === s.settings.memberId);
    if (!me) return;
    change(me);
    me.updatedAt = Math.max(Date.now(), me.updatedAt + 1);
  });
/** Empty: live updates are not set up, and crews share by code only. */
export const LIVE_URL = __PREVIEW__ ? '' : (import.meta.env.VITE_LIVE_URL ?? '').replace(/\/+$/, '');

export const SAMPLE = 'sample';

type Mine = { lobby: CrewLobby; settings: Settings };

/** Adds a pick, or takes it out. Says so if there are more than a crew's phones can be sent. */
export async function togglePick(s: Mine & { say?: (message: string) => void }, pick: Pick) {
  let full = false;
  let adding: boolean | undefined; // decided once, so trying again can't undo it
  const change = () => changeMe(s, (me) => {
    const key = pickKey(pick);
    const without = me.picks.filter((p) => pickKey(p) !== key);
    adding ??= without.length === me.picks.length;
    const picks = adding ? [...without, pick] : without;
    full = picks.length > me.picks.length && !canShare(s.lobby, { ...me, picks });
    if (full) return;
    me.picks = picks;
    if (me.invites) me.invites = me.invites.filter((k) => picks.some((p) => pickKey(p) === k));
  });
  try {
    await keepTrying(change);
    if (adding === undefined) throw new DOMException('This phone has lost the crew.', 'NotFoundError');
  } catch (e) {
    s.say?.(notSaved(e));
    return false;
  }
  if (full) s.say?.('You have as many picks as the app can share. Take one out first.');
  return !full;
}

/** Asks the crew along to one of your picks, adding it first if need be. False when there is no room for it. */
export async function invite(s: Mine & { say?: (message: string) => void }, pick: Pick) {
  const key = pickKey(pick);
  const picks = (await db.lobbies.get(s.lobby.id))?.members.find((m) => m.id === s.settings.memberId)?.picks ?? [];
  if (!picks.some((p) => pickKey(p) === key) && !(await togglePick(s, pick))) return false;
  await changeMe(s, (me) => void (me.invites = [...(me.invites ?? []).filter((k) => k !== key), key]));
  return true;
}
export const uninvite = (s: Mine, key: string) => changeMe(s, (me) => void (me.invites = me.invites?.filter((k) => k !== key)));
/** Yes or no, it isn't asked again: not even when you say yes and later take the pick out. */
export const answerInvite = (key: string) => db.settings.where('id').equals('me').modify((s) => void (s.answered = [...(s.answered ?? []), key]));

/** Saves bookings from a link. Opening the same link again keeps the day you chose and who you share with, and someone else's never replaces your own. */
export const saveBookings = (bookings: Booking[]) =>
  db.transaction('rw', db.bookings, async () => {
    for (const b of bookings) {
      const known = await db.bookings.get(b.id);
      if (known && !known.from && b.from) continue;
      const { from: _, ...kept }: Partial<Booking> = known ?? {};
      if (b.day && b.day !== kept.day) delete kept.sure;
      await db.bookings.put({ ...kept, ...b, day: b.day ?? known?.day ?? null });
    }
  });

export const rename = (s: Mine, name: string) => changeMe(s, (me) => void (me.name = name));

export const saveSettings = (change: Partial<Settings>) => db.settings.update('me', change);

/** Deletes your own pin. A crew member's pin is theirs, so it only goes from this phone. */
export const removePin = (p: Pin) =>
  p.by
    ? db.settings.where('id').equals('me').modify((s) => void (s.hiddenPins = [...(s.hiddenPins ?? []), pinKey(p)]))
    : db.pins.delete(p.id);

export async function checkIn(s: Mine, venueId: string, hours: number) {
  const c = makeCheckIn(s.settings.memberId, s.lobby.id, venueId, hours, Date.now());
  if (!c) return false;
  await db.transaction('rw', db.checkIns, db.lobbies, async () => {
    await db.checkIns.put(c);
    await changeMe(s, () => {});
  });
  return true;
}
export async function checkOut(s: Mine) {
  await db.transaction('rw', db.checkIns, db.lobbies, async () => {
    await db.checkIns.delete(s.settings.memberId);
    await changeMe(s, () => {});
  });
}

/** Starts a crew, or joins one from a code. Your picks come with you when you change crew. */
export async function enterLobby(settings: Settings, theirs: CrewLobby, myName: string, previous: CrewLobby | null) {
  const mine = await db.lobbies.get(theirs.id);
  const others = theirs.members.filter((m) => m.id !== settings.memberId);
  const lobby = mine ? mergeCrew(mine, theirs, settings.memberId) : { ...theirs, members: others };
  // Also finds the picks of someone who left a crew first. The sample crew's picks are made up, so they stay there.
  const before = [previous, ...(await db.lobbies.toArray())].flatMap((l) => (l && l.id !== SAMPLE ? l.members : []))
    .filter((m) => m.id === settings.memberId).sort((a, b) => b.updatedAt - a.updatedAt)[0];
  const me: CrewMember = { id: settings.memberId, name: myName, colour: freeColour(others), picks: before?.picks ?? [], updatedAt: Date.now() };
  const members = [me, ...lobby.members.filter((m) => m.id !== me.id)];
  await db.transaction('rw', db.lobbies, db.settings, db.pins, db.bookings, async () => {
    if (previous && previous.id !== theirs.id) await sayGoodbye(previous);
    await db.lobbies.put({ ...lobby, members });
    const { goodbyes } = (await db.settings.get('me'))!;
    await db.settings.update('me', { lobbyId: theirs.id, goodbyes: goodbyes?.filter((g) => g.key !== lobby.key) });
  });
}

/** Folds a scanned crew into the one you're in. */
export async function updateLobby(s: Mine, shared: Extract<Shared, { type: 'crew' }>) {
  await db.transaction('rw', db.lobbies, db.checkIns, async () => {
    const mine = (await db.lobbies.get(s.lobby.id))!;
    const merged = mergeCrew(mine, shared.lobby, s.settings.memberId);
    for (const m of shared.lobby.members) {
      const kept = merged.members.find((x) => x.id === m.id);
      if (m.id === s.settings.memberId || !kept || m.updatedAt < kept.updatedAt) continue;
      const theirs = shared.checkIns.find((c) => c.id === m.id);
      await (theirs ? db.checkIns.put(theirs) : db.checkIns.delete(m.id));
    }
    await db.lobbies.put(merged);
  });
}

/** Notes that a crew should be told you left, and forgets the pins and bookings shared either way. */
async function sayGoodbye(lobby: CrewLobby) {
  const { goodbyes = [] } = (await db.settings.get('me'))!;
  if (LIVE_URL && lobby.key) await db.settings.update('me', { goodbyes: [...goodbyes, { key: lobby.key, at: Date.now() }] });
  await db.pins.filter((p) => Boolean(p.by) && p.lobbyId === lobby.id).delete();
  await db.bookings.filter((b) => Boolean(b.by)).delete();
  await db.bookings.toCollection().modify((b) => {
    delete b.to;
    delete b.linkTo;
  });
}

/** Tells crews you left. Any that can't be reached stay on the list for next time. */
export async function sendGoodbyes(url = LIVE_URL) {
  const { memberId, goodbyes = [] } = (await db.settings.get('me'))!;
  for (const g of goodbyes) {
    if (Date.now() < CHECK_INS_END) await send(url, await openRoom(g.key), memberId, writeGoodbye(g.at));
    await db.settings.where('id').equals('me').modify((s) => void (s.goodbyes = s.goodbyes?.filter((x) => x.key !== g.key)));
  }
}

async function readBookings(mine: Seal, mail: Mail, from: CrewMember, myId: string, now: number): Promise<Booking[]> {
  try {
    const code = await openMine(mine, mail, from.id, myId);
    const got = code === null ? null : decodeShared(code, now);
    return got?.type === 'bookings' ? got.bookings.map((b) => ({ ...b, id: `${from.id}.${b.id}`, from: from.name, by: from.id })) : [];
  } catch {
    return []; // a bad box must not hide the rest of their record
  }
}

/** Locks each booking for the people it goes to, and nobody else. */
export async function sealBookings(seal: Seal, myId: string, people: { id: string; pub: string; bookings: Booking[] }[], myName: string): Promise<Mail> {
  const boxes = await Promise.all(people.map((p) => sealFor(seal, p.pub, myId, p.id, encodeBookings(p.bookings, myName))));
  return { pub: seal.pub, boxes: boxes.sort() }; // sorted, so the order gives nothing away
}

/** Sets who gets a booking through live updates, and whether they can open its tickets. */
export const sendTo = (b: Booking, people: string[], withTickets: boolean): Booking => {
  const others = (b.linkTo ?? []).filter((id) => !people.includes(id));
  return { ...b, to: [...new Set([...(b.to ?? []), ...people])], linkTo: withTickets ? [...others, ...people] : others };
};
export const sendBookings = (ids: string[], people: string[], withTickets = false) =>
  db.bookings.where('id').anyOf(ids).modify((b) => void Object.assign(b, sendTo(b, people, withTickets)));
export const confirmDay = (id: string) => db.bookings.where('id').equals(id).modify((b) => void (b.sure = true));
export const stopSending = (id: string) => db.bookings.where('id').equals(id).modify((b) => {
  delete b.to;
  delete b.linkTo;
});

/** Folds one person's live record into the crew you're in. Nobody can change your own. */
export async function applyRecord(lobbyId: string, myId: string, memberId: string, text: string) {
  const now = Date.now();
  if (memberId === myId) return;
  const r = readRecord(text, lobbyId, memberId, now);
  const mail = 'left' in r ? undefined : r.mail;
  const settings = (await db.settings.get('me'))!;
  const trusted = mail && (settings.seals?.[memberId] ?? mail.pub) === mail.pub;
  const bookings = trusted && settings.seal && 'member' in r ? await readBookings(settings.seal, mail, r.member, myId, now) : [];
  await db.transaction('rw', db.lobbies, db.checkIns, db.pins, db.bookings, db.settings, async () => {
    const lobby = await db.lobbies.get(lobbyId);
    if (!lobby) return;
    const known = lobby.members.find((m) => m.id === memberId);
    // Codes keep whole seconds, so two changes in one second look the same age. The later one to arrive wins.
    const age = (ms: number) => Math.floor(ms / 1000);
    if (known && age('left' in r ? r.left : r.member.updatedAt) < age(known.updatedAt)) return;
    await db.pins.filter((p) => p.by === memberId && p.lobbyId === lobbyId).delete();
    await db.bookings.filter((b) => b.by === memberId).delete();
    if ('left' in r) {
      await db.checkIns.delete(memberId);
      await db.lobbies.put({ ...lobby, members: lobby.members.filter((m) => m.id !== memberId) });
      return;
    }
    if (!known && lobby.members.length >= MAX_MEMBERS) return;
    await db.lobbies.put({ ...lobby, members: known ? lobby.members.map((m) => (m.id === memberId ? keepFinds(r.member, known) : m)) : [...lobby.members, r.member] });
    await (r.checkIn ? db.checkIns.put(r.checkIn) : db.checkIns.delete(memberId));
    await db.pins.bulkPut(r.pins);
    await db.bookings.bulkPut(bookings);
    if (trusted) await db.settings.where('id').equals('me').modify((s) => void (s.seals = { [memberId]: mail.pub, ...s.seals }));
  });
}

export const turnOnLive = async (s: Mine) => {
  await db.lobbies.where('id').equals(s.lobby.id).modify((l) => void (l.key ??= newKey()));
  await saveSettings({ live: true });
};

/** Undefined until you find the butterfly game, so nothing is sent before then. */
export const findsOf = ({ spotted, dragonflies }: { spotted?: string[]; dragonflies?: Record<string, number> }): Finds | undefined =>
  spotted || dragonflies ? { finds: spotted ?? [], dragonflies: dragonfliesIn(dragonflies) } : undefined;

/** Keeps the crew in step while the app is on screen. Everything else works the same without it. */
export function useLive(app: { settings: Settings; lobby: CrewLobby | null; checkIns: CrewCheckIn[]; pins: Pin[]; foodPins: Pin[]; bookings: Booking[]; now: number } | null): LiveStatus | null {
  const [status, setStatus] = useState<LiveStatus>('waiting');
  const [link, setLink] = useState<ReturnType<typeof goLive> | null>(null);
  const [visible, setVisible] = useState(() => document.visibilityState === 'visible');
  const lobby = app?.lobby;
  const me = lobby?.members.find((m) => m.id === app?.settings.memberId);
  const memberId = app?.settings.memberId;
  const lobbyId = lobby?.id;
  const key = LIVE_URL && app && app.settings.live !== false && app.now < CHECK_INS_END ? lobby?.key : undefined;
  const seal = app?.settings.seal;
  // What goes to whom, as text, so it is only locked again when something in it changes.
  const outbox = key && lobby && seal
    ? JSON.stringify(lobby.members.flatMap((m) => {
        const pub = app!.settings.seals?.[m.id];
        const bookings = app!.bookings.filter((b) => !b.by && b.to?.includes(m.id)).map((b) => forPerson(b, m.id));
        return pub && m.id !== memberId && bookings.length ? [{ id: m.id, pub, bookings }] : [];
      }))
    : null;
  const myName = me?.name;
  const [mail, setMail] = useState<{ outbox: string; mail: Mail } | null>(null);
  const text = key && lobby && me && mail && mail.outbox === outbox ? writeRecord(lobby, me, app!.checkIns, [...app!.pins, ...app!.foodPins], app!.now, mail.mail, findsOf(app!.settings)) : null;

  useEffect(() => {
    if (key && !seal) void newSeal().then((s) => db.settings.where('id').equals('me').modify((x) => void (x.seal ??= s)));
  }, [key, seal]);
  useEffect(() => {
    if (!outbox || !seal || !memberId) return;
    let over = false;
    void sealBookings(seal, memberId, JSON.parse(outbox), myName ?? '').then((m) => !over && setMail({ outbox, mail: m }));
    return () => void (over = true);
  }, [outbox, seal?.pub, memberId, myName]);

  useEffect(() => {
    const seen = () => setVisible(document.visibilityState === 'visible');
    document.addEventListener('visibilitychange', seen);
    return () => document.removeEventListener('visibilitychange', seen);
  }, []);

  useEffect(() => {
    if (!key || !lobbyId || !memberId || !visible) return;
    let over = false;
    let live: ReturnType<typeof goLive> | undefined;
    const wake = () => live?.wake();
    const lost = () => live?.lost();
    addEventListener('online', wake);
    addEventListener('offline', lost);
    void openRoom(key).then((room) => {
      if (over) return;
      live = goLive({ url: LIVE_URL, room, memberId, onStatus: setStatus, onRecord: (id, t) => applyRecord(lobbyId, memberId, id, t) });
      setLink(live);
    });
    return () => {
      over = true;
      removeEventListener('online', wake);
      removeEventListener('offline', lost);
      live?.stop();
      setLink(null);
      setStatus('waiting');
    };
  }, [key, lobbyId, memberId, visible]);

  useEffect(() => {
    if (link && text) link.say(text);
  }, [link, text]);

  // Tried on opening, on leaving a crew, and every half minute while any are waiting.
  const waiting = LIVE_URL && app?.settings.goodbyes?.length ? app.now : 0;
  useEffect(() => {
    if (waiting) void sendGoodbyes().catch(() => undefined);
  }, [waiting]);

  return key ? status : null;
}

export async function leaveLobby(s: Mine) {
  // All at once, so live updates never sees a half-left crew and sends it after the goodbye.
  await db.transaction('rw', db.settings, db.pins, db.checkIns, db.bookings, async () => {
    await sayGoodbye(s.lobby);
    await db.checkIns.where('lobbyId').equals(s.lobby.id).delete();
    await saveSettings({ lobbyId: null });
  });
}

export const shareLink = (code: string) => (__PREVIEW__ ? code : `${location.origin}${location.pathname}#${code}`);
