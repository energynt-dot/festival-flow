import type { Event, LonLat, Pick, Venue } from '../types';
import { type Route, type RouteAt, pointAlong } from './graph';
import { MIN } from './time';

/** A pick with its place and times filled in. */
export interface Stop {
  key: string;
  venueId: string;
  title: string;
  start: number;
  end: number;
  eventId?: string;
  dropIn?: boolean;
}

/** ok: buffer kept. tight: you make it, minus some buffer. late: the walk is longer than the gap. unmapped: no walking time is known. */
export type Fit = 'ok' | 'tight' | 'unmapped' | 'late' | 'overlap' | 'no-route';

export interface Leg {
  from: Stop;
  to: Stop;
  gapMin: number;
  /** Zero when the fit is `no-route` or `unmapped`. */
  walkMin: number;
  /** Minutes left after the walk. Negative means you arrive late by that much. */
  spareMin: number;
  fit: Fit;
  route: Route | null;
}

const RANK: Fit[] = ['ok', 'tight', 'unmapped', 'late', 'no-route', 'overlap'];
export const worst = (fits: Fit[]): Fit => fits.reduce((a, b) => (RANK.indexOf(b) > RANK.indexOf(a) ? b : a), 'ok');

export const pickKey = (p: Pick) => ('eventId' in p ? p.eventId : `${p.venueId}@${p.start}`);

export function resolvePicks(picks: Pick[], events: Map<string, Event>, venues: Map<string, Venue>) {
  const stops: Stop[] = [];
  let unknown = 0;
  for (const p of picks) {
    if ('eventId' in p) {
      const e = events.get(p.eventId);
      if (e) stops.push({ key: e.id, eventId: e.id, venueId: e.venueId, title: e.title, start: Date.parse(e.start), end: Date.parse(e.end), dropIn: e.dropIn });
      else unknown++;
    } else if (venues.has(p.venueId)) stops.push({ key: pickKey(p), ...p });
    else unknown++;
  }
  return { stops: stops.sort((a, b) => a.start - b.start || a.end - b.end), unknown };
}

export function makeLeg(from: Stop, to: Stop, bufferMin: number, routeAt: RouteAt): Leg {
  const gapMin = (to.start - from.end) / MIN;
  const same = from.venueId === to.venueId;
  const route = same ? null : routeAt(from.venueId, to.venueId, Math.min(from.end, to.start));
  const walkMin = route?.minutes ?? 0;
  const spareMin = gapMin - walkMin;
  const fit: Fit =
    gapMin < 0 ? 'overlap'
    : same ? 'ok'
    : route === undefined ? 'unmapped'
    : !route ? 'no-route'
    : spareMin < 0 ? 'late'
    : spareMin < bufferMin ? 'tight'
    : 'ok';
  return { from, to, gapMin, walkMin, spareMin, fit, route: route ?? null };
}

/**
 * One leg into each stop, measured from the earlier stop that ends last. Measuring from the stop
 * just before would miss a long session that is still running. Drop-ins are left out: you come and go.
 */
export function planLegs(stops: Stop[], bufferMin: number, routeAt: RouteAt): Leg[] {
  const sorted = stops.filter((s) => !s.dropIn).sort((a, b) => a.start - b.start || a.end - b.end);
  const legs: Leg[] = [];
  let busy = sorted[0];
  for (const stop of sorted.slice(1)) {
    legs.push(makeLeg(busy!, stop, bufferMin, routeAt));
    if (stop.end >= busy!.end) busy = stop;
  }
  return legs;
}

/** How a session you haven't picked would fit with the ones you have. */
export function fitCandidate(candidate: Stop, stops: Stop[], bufferMin: number, routeAt: RouteAt) {
  if (candidate.dropIn) return { fit: 'ok' as Fit, leg: null, clashWith: null };
  const others = stops.filter((s) => s.key !== candidate.key && !s.dropIn);
  const overlaps = others.filter((s) => s.start < candidate.end && candidate.start < s.end);
  if (overlaps.length) return { fit: 'overlap' as Fit, leg: null, clashWith: overlaps[0]! };
  const legs = planLegs([...others, candidate], bufferMin, routeAt).filter((l) => l.from.key === candidate.key || l.to.key === candidate.key);
  const fit = worst(legs.map((l) => l.fit));
  return { fit, leg: legs.find((l) => l.fit === fit) ?? null, clashWith: null };
}

export type Whereabouts = { state: 'at' | 'walking' | 'waiting'; stop: Stop; at: LonLat | null } | null;

/** Where a plan puts someone at a given time. It is the plan, not a live location. */
export function whereAt(t: number, all: Stop[], legs: Leg[], venues: Map<string, Venue>): Whereabouts {
  const stops = all.filter((s) => !s.dropIn);
  const stop = [...stops].reverse().find((s) => s.start <= t);
  const inbound = legs.find((l) => {
    const leaves = Math.min(l.from.end, l.to.start);
    return l.route?.steps.length && t >= leaves && t < leaves + l.walkMin * MIN;
  });
  if (inbound) {
    const leaves = Math.min(inbound.from.end, inbound.to.start);
    const at = pointAlong(inbound.route!, (t - leaves) / MIN);
    if (at) return { state: 'walking', stop: inbound.to, at };
  }
  if (!stop) return null;
  if (t < stop.end) return { state: 'at', stop, at: venues.get(stop.venueId)!.at };
  const next = stops.find((s) => s.start > t);
  return next ? { state: 'waiting', stop: next, at: venues.get(next.venueId)!.at } : null;
}
