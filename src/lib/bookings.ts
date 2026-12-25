import type { Booking, Pick } from '../types';
import { MIN, atTime } from './time';

/** Swims start the day before the programme does. */
export const BOOKING_DAYS = ['2026-12-26', '2026-12-27', '2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', '2027-01-01'];
/** How long before a booking the app starts reminding you. */
export const REMIND_MIN = 90;

export const bookingTime = (b: Booking) => (b.day ? { start: atTime(b.day, b.start), end: atTime(b.day, b.end) } : null);

/** What is still to come, soonest first. Bookings with no day come first, since they need one. */
export function upcoming(bookings: Booking[], now: number) {
  const start = (b: Booking) => bookingTime(b)?.start ?? 0;
  return bookings.filter((b) => (bookingTime(b)?.end ?? Infinity) > now).sort((a, b) => start(a) - start(b) || a.start.localeCompare(b.start));
}

export const dueSoon = (bookings: Booking[], now: number) =>
  upcoming(bookings, now).filter((b) => b.day && bookingTime(b)!.start - now <= REMIND_MIN * MIN);

/** The same time as one of your own picks. Tickets are left out, because crews see picks. */
export function asPick(b: Booking): Pick | null {
  const t = bookingTime(b);
  return t && { venueId: 'lake', ...t, title: b.title };
}

const stamp = (ms: number) => new Date(ms).toISOString().replace(/[-:]|\.\d+/g, '');

/** Opens Google Calendar with the event filled in. Its own reminder is the calendar's usual one. */
export function googleCalendarLink(b: Booking) {
  const t = bookingTime(b)!;
  const q = new URLSearchParams({ action: 'TEMPLATE', text: b.title, dates: `${stamp(t.start)}/${stamp(t.end)}`, details: b.tickets, location: 'Lake Gkula, Woodfordia' });
  return `https://calendar.google.com/calendar/render?${q}`;
}

/** A calendar file with reminders an hour and a quarter of an hour before, for phones without Google Calendar. */
export function calendarFile(b: Booking, now: number) {
  const t = bookingTime(b)!;
  const text = (s: string) => s.replace(/[\\;,]/g, '\\$&').replace(/\r?\n/g, ' ');
  const alarm = (min: number) => ['BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${text(b.title)}`, `TRIGGER:-PT${min}M`, 'END:VALARM'];
  return [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Feeling I Might//EN', 'BEGIN:VEVENT', `UID:${b.id}@festival-flow`, `DTSTAMP:${stamp(now)}`,
    `DTSTART:${stamp(t.start)}`, `DTEND:${stamp(t.end)}`, `SUMMARY:${text(b.title)}`, `DESCRIPTION:${text(b.tickets)}`, 'LOCATION:Lake Gkula\\, Woodfordia',
    ...alarm(60), ...alarm(15), 'END:VEVENT', 'END:VCALENDAR', '',
  ].join('\r\n');
}
