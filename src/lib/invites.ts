import type { CrewMember, Pick } from '../types';
import type { Stop } from './clash';

/** An invite is one of your picks with a mark on it, so it holds a place and a time and never a ticket. */
export interface Invite {
  stop: Stop;
  from: CrewMember[];
}

export const stopPick = (s: Stop): Pick => (s.eventId ? { eventId: s.eventId } : { venueId: s.venueId, start: s.start, end: s.end, title: s.title });

/** Invites still waiting for your answer, soonest first. Two people asking you to the same thing make one. */
export function waitingInvites(plans: { member: CrewMember; stops: Stop[] }[], myId: string, answered: string[], now: number): Invite[] {
  const mine = new Set(plans.find((p) => p.member.id === myId)?.stops.map((s) => s.key));
  const found = new Map<string, Invite>();
  for (const { member, stops } of plans) {
    if (member.id === myId) continue;
    for (const stop of stops) {
      if (!member.invites?.includes(stop.key) || mine.has(stop.key) || answered.includes(stop.key) || stop.end <= now) continue;
      const known = found.get(stop.key);
      if (known) known.from.push(member);
      else found.set(stop.key, { stop, from: [member] });
    }
  }
  return [...found.values()].sort((a, b) => a.stop.start - b.stop.start);
}

/** The rest of the crew who have the same pick. */
export const alsoGoing = (plans: { member: CrewMember; stops: Stop[] }[], myId: string, key: string) =>
  plans.filter((p) => p.member.id !== myId && p.stops.some((s) => s.key === key)).map((p) => p.member);
