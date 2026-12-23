import { useLiveQuery } from 'dexie-react-hooks';
import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { db, dropExpiredCheckIns } from './db';
import { isLive, makeCheckIn } from './lib/checkins';
import { type Leg, type Stop, pickKey, planLegs, resolvePicks } from './lib/clash';
import { type RouteAt, makeRouter, stepsAreMapped } from './lib/graph';
import { freeColour, mergeCrew } from './lib/share';
import type { Shared } from './lib/share';
import { festivalDay } from './lib/time';
import type { CrewCheckIn, CrewLobby, CrewMember, Event, FestivalData, Pick, Pin, Settings, Venue } from './types';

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
  routeAt: RouteAt;
  now: number;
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
    return {
      settings,
      lobby: settings.lobbyId ? ((await db.lobbies.get(settings.lobbyId)) ?? null) : null,
      checkIns: await db.checkIns.where('lobbyId').equals(settings.lobbyId ?? '').toArray(),
      pins: await db.pins.toArray(),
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
  useEffect(() => void dropExpiredCheckIns(db, now), [now]);
  if (!stored) return null;
  const checkIns = stored.checkIns.filter((c) => isLive(c, now) && venues.has(c.venueId));
  return { ...stored, checkIns, data, venues, events, plans, routeAt, now };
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
    me.updatedAt = Date.now();
  });
type Mine = { lobby: CrewLobby; settings: Settings };

export const togglePick = (s: Mine, pick: Pick) =>
  changeMe(s, (me) => {
    const key = pickKey(pick);
    const without = me.picks.filter((p) => pickKey(p) !== key);
    me.picks = without.length < me.picks.length ? without : [...me.picks, pick];
  });

export const saveSettings = (change: Partial<Settings>) => db.settings.update('me', change);

export async function checkIn(s: Mine, venueId: string, hours: number) {
  const c = makeCheckIn(s.settings.memberId, s.lobby.id, venueId, hours, Date.now());
  if (!c) return false;
  await db.checkIns.put(c);
  await changeMe(s, () => {});
  return true;
}
export async function checkOut(s: Mine) {
  await db.checkIns.delete(s.settings.memberId);
  await changeMe(s, () => {});
}

/** Starts a crew, or joins one from a code. Your picks come with you when you change crew. */
export async function enterLobby(settings: Settings, theirs: CrewLobby, myName: string, previous: CrewLobby | null) {
  const mine = await db.lobbies.get(theirs.id);
  const others = theirs.members.filter((m) => m.id !== settings.memberId);
  const lobby = mine ? mergeCrew(mine, theirs, settings.memberId) : { ...theirs, members: others };
  const before = [previous, mine].flatMap((l) => l?.members ?? []).find((m) => m.id === settings.memberId);
  const me: CrewMember = { id: settings.memberId, name: myName, colour: freeColour(others), picks: before?.picks ?? [], updatedAt: Date.now() };
  const members = [me, ...lobby.members.filter((m) => m.id !== me.id)];
  await db.transaction('rw', db.lobbies, db.settings, async () => {
    await db.lobbies.put({ ...lobby, members });
    await db.settings.update('me', { lobbyId: theirs.id });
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

export async function leaveLobby(s: Mine) {
  await db.checkIns.where('lobbyId').equals(s.lobby.id).delete();
  await saveSettings({ lobbyId: null });
}

export const shareLink = (code: string) => (__PREVIEW__ ? code : `${location.origin}${location.pathname}#${code}`);
