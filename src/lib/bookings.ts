import type { Booking, Event, Pick, Venue } from '../types';
import { MIN, atTime } from './time';

/** Swims start the day before the programme does. */
export const BOOKING_DAYS = ['2026-12-26', '2026-12-27', '2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', '2027-01-01'];
/** How long before a booking the app starts reminding you. */
export const REMIND_MIN = 90;

/** The programme session a booking is for. A lake swim has none. */
export const sessionFor = (b: Booking, events: Map<string, Event>) => events.get(b.id.split('.').at(-1)!);

/** Swim emails leave out the day, so it is only a guess until someone looks at the ticket. A session's day is the programme's. */
export const dayUnchecked = (b: Booking, events: Map<string, Event>) => Boolean(b.day) && !b.sure && !sessionFor(b, events);

export const placeFor = (b: Booking, events: Map<string, Event>, venues: Map<string, Venue>) =>
  venues.get(sessionFor(b, events)?.venueId ?? 'lake')?.name ?? '';

const TICKET_SITES = ['woodfordia.flicket.io', 'woodfordfolkfestivalworkshops.com', 'mail.google.com'];
/** The ticket sellers, or your own mail. A link can come from someone else, so it may not lead anywhere else. */
export function ticketLink(input: string): string | null {
  try {
    const url = new URL(input.trim());
    return url.protocol === 'https:' && TICKET_SITES.includes(url.host) && !url.username && url.href.length <= 300 ? url.href : null;
  } catch {
    return null;
  }
}
/** An email only opens for whoever owns the inbox. */
export const isEmail = (b: Booking) => Boolean(b.link?.startsWith('https://mail.google.com/'));

/** What someone else gets: nothing about who else has it, and the way in only when you say so. */
export function toShare(b: Booking, withTickets: boolean): Booking {
  const { id, title, tickets, day, start, end, link, codes, sure } = b;
  return { id, title, tickets, day, start, end, ...(sure && { sure }), ...(withTickets && link && !isEmail(b) && { link }), ...(withTickets && codes?.length && { codes }) };
}
export const hasTickets = (b: Booking) => {
  const { link, codes } = toShare(b, true);
  return Boolean(link || codes);
};
export const forPerson = (b: Booking, id: string) => toShare(b, Boolean(b.linkTo?.includes(id)));

export const bookingTime = (b: Booking) => (b.day ? { start: atTime(b.day, b.start), end: atTime(b.day, b.end) } : null);

/** What is still to come, soonest first. Bookings with no day come first, since they need one. */
export function upcoming(bookings: Booking[], now: number) {
  const start = (b: Booking) => bookingTime(b)?.start ?? 0;
  return bookings.filter((b) => (bookingTime(b)?.end ?? Infinity) > now).sort((a, b) => start(a) - start(b) || a.start.localeCompare(b.start));
}

/** Finished ones, latest first. They are only put out of the way, in case the day or time was wrong. */
export const past = (bookings: Booking[], now: number) =>
  bookings.filter((b) => b.day && bookingTime(b)!.end <= now).sort((a, b) => bookingTime(b)!.start - bookingTime(a)!.start);

export const dueSoon = (bookings: Booking[], now: number) =>
  upcoming(bookings, now).filter((b) => b.day && bookingTime(b)!.start - now <= REMIND_MIN * MIN);

/** The same session or time as one of your own picks. Tickets are left out, because crews see picks. */
export function asPick(b: Booking, events: Map<string, Event>): Pick | null {
  const session = sessionFor(b, events);
  if (session) return { eventId: session.id };
  const t = bookingTime(b);
  return t && { venueId: 'lake', ...t, title: b.title };
}

const stamp = (ms: number) => new Date(ms).toISOString().replace(/[-:]|\.\d+/g, '');

/** Opens Google Calendar with the event filled in. Its own reminder is the calendar's usual one. */
export function googleCalendarLink(b: Booking, place: string) {
  const t = bookingTime(b)!;
  const q = new URLSearchParams({ action: 'TEMPLATE', text: b.title, dates: `${stamp(t.start)}/${stamp(t.end)}`, details: b.tickets, location: `${place}, Woodfordia` });
  return `https://calendar.google.com/calendar/render?${q}`;
}

/** A calendar file with reminders an hour and a quarter of an hour before, for phones without Google Calendar. */
export function calendarFile(b: Booking, place: string, now: number) {
  const t = bookingTime(b)!;
  const text = (s: string) => s.replace(/[\\;,]/g, '\\$&').replace(/\r?\n/g, ' ');
  const alarm = (min: number) => ['BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${text(b.title)}`, `TRIGGER:-PT${min}M`, 'END:VALARM'];
  return [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Feeling I Might//EN', 'BEGIN:VEVENT', `UID:${b.id}@festival-flow`, `DTSTAMP:${stamp(now)}`,
    `DTSTART:${stamp(t.start)}`, `DTEND:${stamp(t.end)}`, `SUMMARY:${text(b.title)}`, `DESCRIPTION:${text(b.tickets)}`, `LOCATION:${text(`${place}, Woodfordia`)}`,
    ...alarm(60), ...alarm(15), 'END:VEVENT', 'END:VCALENDAR', '',
  ].join('\r\n');
}
