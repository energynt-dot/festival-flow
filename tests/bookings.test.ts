import { expect, it } from 'vitest';
import { asPick, bookingTime, calendarFile, dueSoon, googleCalendarLink, upcoming } from '../src/lib/bookings';
import { decodeShared, encodeBookings } from '../src/lib/share';
import type { Booking } from '../src/types';

// Made up: the repository is public, so no real booking belongs here.
const swim: Booking = { id: 'aaa', title: 'Swim at Lake Gkula', tickets: '1 adult, 1 youth', day: '2026-12-29', start: '10:00', end: '10:50' };
const at = (t: string) => Date.parse(`2026-12-29T${t}:00+10:00`);

it('comes through a link unchanged, with or without a day', () => {
  const list = [swim, { ...swim, id: 'bbb', day: null }];
  expect(decodeShared(`https://example.org/#${encodeBookings(list)}`, 0)).toEqual({ type: 'bookings', bookings: list });
});
it('refuses times and days that make no sense', () => {
  for (const bad of [{ start: '25:00' }, { end: 'noon' }, { day: '2027-06-01' }]) expect(() => decodeShared(encodeBookings([{ ...swim, ...bad }]), 0)).toThrow('not one from this app');
});
it('reminds from 90 minutes before until the end', () => {
  const due = (t: string) => dueSoon([swim, { ...swim, id: 'bbb', day: null }], at(t)).map((b) => b.id);
  expect(due('08:29')).toEqual([]);
  expect(due('08:30')).toEqual(['aaa']);
  expect(due('10:49')).toEqual(['aaa']);
  expect(due('10:50')).toEqual([]);
});
it('lists bookings that need a day first, then the soonest, and drops finished ones', () => {
  const list = [{ ...swim, id: 'late', start: '15:00', end: '15:50' }, swim, { ...swim, id: 'none', day: null }];
  expect(upcoming(list, at('09:00')).map((b) => b.id)).toEqual(['none', 'aaa', 'late']);
  expect(upcoming(list, at('12:00')).map((b) => b.id)).toEqual(['none', 'late']);
});
it('uses Queensland time in the calendar, whatever the phone is set to', () => {
  expect(bookingTime(swim)!.start).toBe(at('10:00'));
  expect(googleCalendarLink(swim)).toContain('dates=20261229T000000Z%2F20261229T005000Z');
  const file = calendarFile(swim, 0);
  expect(file).toContain('DTSTART:20261229T000000Z\r\n');
  expect(file).toContain('DESCRIPTION:1 adult\\, 1 youth');
  expect(file.match(/TRIGGER:-PT(60|15)M/g)).toHaveLength(2);
});
it('never puts who the tickets are for in what the crew sees', () => {
  expect(JSON.stringify(asPick(swim))).not.toContain('adult');
  expect(asPick({ ...swim, day: null })).toBeNull();
});
