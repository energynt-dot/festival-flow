import type { Booking, CrewCheckIn, CrewLobby, CrewMember, FestivalData, Pick, Pin } from '../types';
import { BOOKING_DAYS, forPerson, ticketLink } from './bookings';
import { isLive } from './checkins';
import { pickKey } from './clash';
import { isKey } from './live';
import { MAX_BOXES, type Mail, isPub } from './seal';
import { MAX_CODES, isCode } from './tickets';
import { MIN } from './time';

// A share code is a letter and base64url JSON: `c.…` for a crew, `p.…` for a pin, `b.…` for your own
// bookings. It travels in the
// part of a link after #, which browsers never send to a server. Times are minutes from EPOCH.
const EPOCH = Date.parse('2026-12-01T00:00:00+10:00');
const VERSION = 2;
export const MAX_MEMBERS = 20;
export const MAX_FOOD_NOTE = 300;
const MAX = { members: MAX_MEMBERS, picks: 200, name: 24, title: 80, food: MAX_FOOD_NOTE, bookings: 20, invites: 20, code: 40_000 };
/** The most one person's own code can be, so it fits in their live record and phones on an older version can read it. */
const MAX_OWN = 12_000;

const mins = (ms: number) => Math.round((ms - EPOCH) / MIN);
const fromMins = (m: number) => EPOCH + m * MIN;

const pack = (value: unknown) => {
  const bytes = new TextEncoder().encode(JSON.stringify(value));
  return btoa(String.fromCharCode(...bytes)).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
};
const unpack = (s: string): unknown =>
  JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(s.replaceAll('-', '+').replaceAll('_', '/')), (c) => c.charCodeAt(0))));

/** What someone spotted in the butterfly game. */
export type Finds = { finds?: string[]; dragonflies?: number };

export const newId = () => Array.from(crypto.getRandomValues(new Uint8Array(6)), (b) => (b % 36).toString(36)).join('');

/** Picks in the order a code lists them: sessions, then your own. */
const inCodeOrder = (picks: Pick[]) => [...picks.filter((p) => 'eventId' in p), ...picks.filter((p) => !('eventId' in p))];
/** Where someone's invites sit in that list. Finished ones that no longer fit are the first to go. */
const inviteSpots = (m: CrewMember) => {
  const keys = inCodeOrder(m.picks).map(pickKey);
  return (m.invites ?? []).map((k) => keys.indexOf(k)).filter((i) => i >= 0).slice(-MAX.invites);
};
/** Stands in for a butterfly game nobody has found, so what comes after it keeps its place. */
const NO_FINDS = '-';

export function encodeCrew(lobby: CrewLobby, checkIns: CrewCheckIn[], now: number, mail?: Mail, finds?: Finds) {
  const invites = lobby.members.length === 1 ? inviteSpots(lobby.members[0]!) : [];
  const live = new Map(checkIns.filter((c) => c.lobbyId === lobby.id && isLive(c, now)).map((c) => [c.id, c]));
  return `c.${pack([
    VERSION,
    lobby.id,
    lobby.name,
    lobby.members.map((m) => {
      const c = live.get(m.id);
      const sessions = m.picks.flatMap((p) => ('eventId' in p ? [p.eventId] : []));
      const own = m.picks.flatMap((p) => ('eventId' in p ? [] : [[p.venueId, mins(p.start), (p.end - p.start) / MIN, p.title]]));
      const picks = [sessions.join('.'), ...own]; // one string, to keep the QR code small
      return [m.id, m.name, m.colour, Math.floor(m.updatedAt / 1000), picks, c ? [c.venueId, mins(c.at), mins(c.expiresAt)] : 0];
    }),
    ...(lobby.key ? [lobby.key] : []),
    // Phones on an older version read past this.
    ...(lobby.key && mail ? [[mail.pub, ...mail.boxes], ...(finds ? [[...(finds.finds ?? []), ...(finds.dragonflies ? [`d${finds.dragonflies}`] : [])].join('.')] : invites.length ? [NO_FINDS] : []), ...(invites.length ? [invites] : [])] : []),
  ])}`;
}

export const encodePin = (p: Pin) =>
  `p.${pack([VERSION, p.label, Math.round(p.at[0] * 1e5), Math.round(p.at[1] * 1e5), p.nodeId, ...(p.food === undefined ? [] : [p.food])])}`; // phones on an older version read past the food note

/** Only for whoever you hand it to: bookings are never part of a crew code or live updates. Leave out `from` for your own phone. */
export const encodeBookings = (bookings: Booking[], from?: string) =>
  `b.${pack([VERSION, bookings.map((b) => [b.id, b.title, b.tickets, b.start, b.end, b.day ?? 0, ...(b.link || b.codes ? [b.link ?? 0] : []), ...(b.codes ? [b.codes] : [])]), ...(from ? [from, bookings.filter((b) => b.sure).map((b) => b.id)] : [])])}`;

/** Whether the bookings this phone sends still leave room in its live record for its picks. */
export const fitsLive = (bookings: Booking[]) =>
  bookings.reduce((size, b) => size + (b.to ?? []).reduce((n, id) => n + encodeBookings([forPerson(b, id)]).length * 1.8, 0), 0) < 8_500; // locking and packing again add about 80%, and 200 picks need about 1,500

export const isReadable = (code: string) => code.length <= MAX_OWN;

/** Whether someone's picks can still reach the rest of their crew. */
export const canShare = (lobby: CrewLobby, me: CrewMember) =>
  me.picks.length <= MAX.picks && isReadable(encodeCrew({ ...lobby, members: [me] }, [], 0));

export type Shared = { type: 'crew'; lobby: CrewLobby; checkIns: CrewCheckIn[]; mail?: Mail } | { type: 'pin'; pin: Pin } | { type: 'bookings'; bookings: Booking[] };

// Codes come from other people's phones, so every field is checked before it is used.
const fail = (): never => {
  throw new Error('That code is not one from this app.');
};
const text = (v: unknown, max: number) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, max) : fail());
const id = (v: unknown) => (typeof v === 'string' && /^[a-z0-9]{1,12}$/.test(v) ? v : fail());
const int = (v: unknown, lo: number, hi: number) => (Number.isInteger(v) && (v as number) >= lo && (v as number) <= hi ? (v as number) : fail());
const list = (v: unknown, max: number): unknown[] => (Array.isArray(v) && v.length <= max ? v : fail());
const time = (v: unknown) => (typeof v === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(v) ? v : fail());
const YEAR = 525_600;

function readOwnPick(v: unknown): Pick {
  const [venueId, start, length, title] = list(v, 4);
  const from = fromMins(int(start, 0, YEAR));
  return { venueId: id(venueId), start: from, end: from + int(length, 1, 1440) * MIN, title: text(title, MAX.title) };
}

function readPicks(v: unknown): Pick[] {
  const [sessions, ...own] = list(v, MAX.picks + 1);
  if (typeof sessions !== 'string') return fail();
  const ids = list(sessions ? sessions.split('.') : [], MAX.picks);
  return [...ids.map((s) => ({ eventId: id(s) })), ...own.map(readOwnPick)];
}

function readMail(v: unknown): Mail {
  const [pub, ...boxes] = list(v, MAX_BOXES + 1);
  return { pub: isPub(pub) ? pub : fail(), boxes: boxes.map((b) => text(b, MAX.code)) };
}

// `crow.slug.d12` is two creatures and twelve dragonflies. The first version of the game reads past the count.
function readFinds(v: unknown): Finds {
  const parts = typeof v === 'string' ? v.split('.') : fail();
  const count = parts.find((f) => /^d\d{1,4}$/.test(f));
  return { finds: parts.filter((f) => /^[a-z]{1,12}$/.test(f)).slice(0, 40), ...(count && { dragonflies: +count.slice(1) }) };
}

/** Reads a code, or any link or text that contains one. */
export function decodeShared(input: string, now: number): Shared {
  const found = /(?:^|#|\s)([cpb])\.([A-Za-z0-9_-]+)\s*$/.exec(input.trim());
  if (!found || input.length > MAX.code) return fail();
  let body: unknown[];
  try {
    body = list(unpack(found[2]!), 10);
  } catch {
    return fail();
  }
  if (body[0] !== VERSION) throw new Error('That code came from a different version of the app. Update both phones when you have internet.');

  if (found[1] === 'p') {
    const [, label, lon, lat, nodeId, about] = body;
    const food = about === undefined ? {} : { food: typeof about === 'string' ? about.trim().slice(0, MAX.food) : fail() };
    const at: Pin['at'] = [int(lon, -180e5, 180e5) / 1e5, int(lat, -90e5, 90e5) / 1e5];
    return { type: 'pin', pin: { id: newId(), label: text(label, MAX.name), at, nodeId: id(nodeId), createdAt: now, ...food } };
  }

  if (found[1] === 'b') {
    const from = body[2] === undefined ? {} : { from: text(body[2], MAX.name) };
    const sure = body[3] === undefined ? [] : list(body[3], MAX.bookings); // phones on an older version read past this
    const bookings = list(body[1], MAX.bookings).map((raw): Booking => {
      const [bid, title, tickets, start, end, day, link, codes] = list(raw, 8);
      const opens = typeof link === 'string' ? ticketLink(link) : null;
      return {
        id: id(bid), title: text(title, MAX.title), tickets: text(tickets, MAX.title), start: time(start), end: time(end),
        day: day === 0 ? null : BOOKING_DAYS.includes(day as string) ? (day as string) : fail(),
        ...(sure.includes(bid) && { sure: true }),
        ...(opens && { link: opens }),
        ...(codes !== undefined && { codes: list(codes, MAX_CODES).map((c) => (isCode(c) ? c : fail())) }),
        ...from,
      };
    });
    return { type: 'bookings', bookings };
  }

  const lobbyId = id(body[1]);
  const checkIns: CrewCheckIn[] = [];
  const members = list(body[3], MAX.members).map((raw): CrewMember => {
    const [mid, name, colour, updated, picks, check] = list(raw, 6);
    const memberId = id(mid);
    if (check) {
      const [venueId, at, expiresAt] = list(check, 3);
      const c = { id: memberId, lobbyId, venueId: id(venueId), at: fromMins(int(at, 0, YEAR)), expiresAt: fromMins(int(expiresAt, 0, YEAR)) };
      if (isLive(c, now)) checkIns.push(c);
    }
    return {
      id: memberId,
      name: text(name, MAX.name),
      colour: int(colour, 0, 7),
      // A phone with a fast clock must not be able to block later updates.
      updatedAt: Math.min(int(updated, 0, 1e10) * 1000, now),
      picks: readPicks(picks),
    };
  });
  const key = body[4] === undefined ? {} : { key: isKey(body[4]) ? body[4] : fail() };
  const mail = body[5] === undefined ? {} : { mail: readMail(body[5]) };
  // Only a live record has this, and it is about the one person in it.
  if (body[6] !== undefined && body[6] !== NO_FINDS && members.length === 1) Object.assign(members[0]!, readFinds(body[6]));
  if (body[7] !== undefined && members.length === 1) {
    const { picks } = members[0]!;
    members[0]!.invites = list(body[7], MAX.invites).map((i) => pickKey(picks[int(i, 0, picks.length - 1)]!));
  }
  return { type: 'crew', lobby: { id: lobbyId, name: text(body[2], MAX.name), members, ...key }, checkIns, ...mail };
}

/** Scanned codes and older phones don't say what someone spotted, which is no reason to forget it. */
export const keepFinds = (m: CrewMember, known?: CrewMember): CrewMember => (!m.finds && known?.finds ? { ...m, finds: known.finds, ...(known.dragonflies && { dragonflies: known.dragonflies }) } : m);

/** Newest version of each person wins, except that nobody else's phone can change your own picks. */
export function mergeCrew(mine: CrewLobby, theirs: CrewLobby, myId: string): CrewLobby {
  const members = new Map(mine.members.map((m) => [m.id, m]));
  for (const m of theirs.members) {
    const known = members.get(m.id);
    if (m.id !== myId && (!known || m.updatedAt > known.updatedAt)) members.set(m.id, { ...keepFinds(m, known), ...(known?.invites && !m.invites && { invites: known.invites }) }); // scanned codes don't say who invited you to what
  }
  // Two phones may each have turned live updates on. Every phone settles on the same key.
  const key = [mine.key, theirs.key].filter((k) => k !== undefined).sort()[0];
  return { ...mine, ...(key && { key }), members: [...members.values()].slice(0, MAX.members) };
}

/** The colour the fewest crew members use. */
export function freeColour(members: CrewMember[]) {
  const used = (c: number) => members.filter((m) => m.colour === c).length;
  return [0, 1, 2, 3, 4, 5, 6, 7].reduce((a, b) => (used(b) < used(a) ? b : a), 0);
}

/** Two people who joined from the same code can pick the same colour. Whoever's id sorts first keeps it, so every phone agrees. */
export function tellApart(members: CrewMember[]): CrewMember[] {
  const seen: CrewMember[] = [];
  for (const m of [...members].sort((a, b) => (a.id < b.id ? -1 : 1))) {
    const taken = seen.some((s) => s.colour === m.colour);
    seen.push(taken ? { ...m, colour: freeColour([...members, ...seen]) } : m);
  }
  return members.map((m) => seen.find((s) => s.id === m.id)!);
}

export function nearestNode(at: Pin['at'], data: FestivalData) {
  const venues = data.venues.flatMap((v) => (v.at && v.node ? [{ id: v.node, at: v.at }] : []));
  return [...venues, ...data.junctions].reduce((a, b) => (gap(at, b.at) < gap(at, a.at) ? b : a)).id;
}
// Only used to choose which path point a pin joins. Walk times always come from the path graph.
const gap = (a: Pin['at'], b: Pin['at']) => ((a[0] - b[0]) * Math.cos((a[1] * Math.PI) / 180)) ** 2 + (a[1] - b[1]) ** 2;

/** The campground a spot is in, if any. */
export function campAt([x, y]: Pin['at'], data: FestivalData) {
  const inside = (ring: Pin['at'][]) => ring.reduce((odd, [x2, y2], i) => {
    const [x1, y1] = ring.at(i - 1)!;
    return y1 > y !== y2 > y && x < x1 + ((y - y1) / (y2 - y1)) * (x2 - x1) ? !odd : odd;
  }, false);
  return data.areas.find((a) => a.kind === 'camp' && inside(a.ring))?.name;
}
