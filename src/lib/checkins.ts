import type { CrewCheckIn } from '../types';

/** Midnight at the end of 2 January 2027, Queensland time. No check-in outlives this. */
export const CHECK_INS_END = Date.parse('2027-01-03T00:00:00+10:00');
const MAX_HOURS = 12;

export function makeCheckIn(memberId: string, lobbyId: string, venueId: string, hours: number, now: number): CrewCheckIn | null {
  if (now >= CHECK_INS_END) return null;
  const expiresAt = Math.min(now + Math.min(hours, MAX_HOURS) * 36e5, CHECK_INS_END);
  return { id: memberId, lobbyId, venueId, at: now, expiresAt };
}

/** The caps apply to check-ins that came from other phones too, whatever expiry they claim. */
export const isLive = (c: CrewCheckIn, now: number) =>
  now < c.expiresAt && now < CHECK_INS_END && now < c.at + MAX_HOURS * 36e5 && c.at <= now + 6e5;
