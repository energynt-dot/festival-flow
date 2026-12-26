import QRCode from 'qrcode';
import { expect, it } from 'vitest';
import { asPick, bookingTime, calendarFile, dayUnchecked, dueSoon, forPerson, googleCalendarLink, past, placeFor, ticketLink, toShare, upcoming } from '../src/lib/bookings';
import { decodeShared, encodeBookings, encodeCrew } from '../src/lib/share';
import { readBundle } from '../src/lib/bundle';
import { readCodes } from '../src/lib/tickets';
import type { Booking } from '../src/types';

// Made up: the repository is public, so no real booking belongs here.
const swim: Booking = { id: 'aaa', title: 'Swim at Lake Gkula', tickets: '1 adult, 1 youth', day: '2026-12-29', start: '10:00', end: '10:50' };
const data = readBundle();
const [events, venues] = [new Map(data.events.map((e) => [e.id, e])), new Map(data.venues.map((v) => [v.id, v]))];
const at = (t: string) => Date.parse(`2026-12-29T${t}:00+10:00`);

it('comes through a link unchanged, with or without a day', () => {
  const list = [swim, { ...swim, id: 'bbb', day: null }];
  expect(decodeShared(`https://example.org/#${encodeBookings(list)}`, 0)).toEqual({ type: 'bookings', bookings: list });
});
it('says who shared a booking, and takes only the ones chosen', () => {
  const shared = decodeShared(encodeBookings([swim], 'Muddy Croc 🐊'), 0);
  expect(shared).toEqual({ type: 'bookings', bookings: [{ ...swim, from: 'Muddy Croc 🐊' }] });
});
it('keeps bookings and tickets out of the crew code, even once picked', () => {
  const me = { id: 'me', name: 'Muddy Croc 🐊', colour: 0, updatedAt: 0, picks: [asPick(swim, events)!] };
  const code = encodeCrew({ id: 'crew', name: 'Crew', members: [me] }, [], 0);
  expect(Buffer.from(code.slice(2), 'base64url').toString()).not.toMatch(/adult|youth/);
});
it('carries a ticket link on your own phone, and gives it to others only when asked', () => {
  const link = 'https://woodfordia.flicket.io/orders/made-up/tickets';
  const own = { ...swim, link, to: ['bo', 'cy'], linkTo: ['bo'] };
  expect(decodeShared(encodeBookings([{ ...swim, link }]), 0)).toEqual({ type: 'bookings', bookings: [{ ...swim, link }] });
  expect(forPerson(own, 'bo')).toEqual({ ...swim, link });
  expect(forPerson(own, 'cy')).toEqual(swim);
  expect(toShare({ ...swim, link: 'https://mail.google.com/mail/#all/made-up' }, true)).toEqual(swim);
});
it('reads every ticket’s code from one screenshot, and shares codes only when asked', () => {
  const texts = ['MADE-UP-1', 'MADE-UP-2', 'made/up?3'];
  const [width, height] = [400, 1000];
  const data = new Uint8ClampedArray(width * height * 4).fill(255);
  texts.forEach((t, i) => {
    const { modules } = QRCode.create(t, { errorCorrectionLevel: 'M' });
    for (let y = 0; y < modules.size * 6; y++) for (let x = 0; x < modules.size * 6; x++) {
      if (modules.get(Math.floor(y / 6), Math.floor(x / 6))) data.fill(0, ((y + 40 + i * 300) * width + x + 80) * 4, ((y + 40 + i * 300) * width + x + 80) * 4 + 3);
    }
  });
  expect(readCodes({ data, width, height })).toEqual(texts);
  const own = { ...swim, codes: texts, picture: 'data:x', to: ['bo', 'cy'], linkTo: ['bo'] };
  expect(forPerson(own, 'bo')).toEqual({ ...swim, codes: texts });
  expect(forPerson(own, 'cy')).toEqual(swim);
  expect(decodeShared(encodeBookings([forPerson(own, 'bo')]), 0)).toEqual({ type: 'bookings', bookings: [{ ...swim, codes: texts }] });
  expect(() => decodeShared(encodeBookings([{ ...swim, codes: ['x'.repeat(301)] }]), 0)).toThrow();
});
it('opens tickets only at the ticket sellers', () => {
  for (const bad of ['javascript:alert(1)', 'http://woodfordia.flicket.io/x', 'https://woodfordia.flicket.io.example.org/', 'https://a@woodfordia.flicket.io/', 'tickets']) {
    expect(ticketLink(bad), bad).toBeNull();
    expect(decodeShared(encodeBookings([{ ...swim, link: bad }]), 0)).toEqual({ type: 'bookings', bookings: [swim] });
  }
});
it('asks about a swim’s day until someone checks it, and tells the people it is shared with', () => {
  const e = data.events.find((x) => x.bookOnline)!;
  expect(dayUnchecked(swim, events)).toBe(true);
  expect(dayUnchecked({ ...swim, id: e.id }, events)).toBe(false);
  const sent = decodeShared(encodeBookings([toShare({ ...swim, sure: true }, false), { ...swim, id: 'bbb' }], 'ana'), 0);
  expect(sent.type === 'bookings' && sent.bookings.map((b) => dayUnchecked(b, events))).toEqual([false, true]);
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
it('moves a booking to the past the moment it ends, and not before', () => {
  const where = (t: string) => [upcoming([swim], at(t)).length, past([swim], at(t)).length];
  expect(where('10:49')).toEqual([1, 0]);
  expect(where('10:50')).toEqual([0, 1]);
  expect(past([{ ...swim, day: null }], at('10:50'))).toEqual([]);
});
it('uses Queensland time in the calendar, whatever the phone is set to', () => {
  expect(bookingTime(swim)!.start).toBe(at('10:00'));
  expect(googleCalendarLink(swim, 'Lake Gkula')).toContain('dates=20261229T000000Z%2F20261229T005000Z');
  const file = calendarFile(swim, 'Lake Gkula', 0);
  expect(file).toContain('DTSTART:20261229T000000Z\r\n');
  expect(file).toContain('DESCRIPTION:1 adult\\, 1 youth');
  expect(file.match(/TRIGGER:-PT(60|15)M/g)).toHaveLength(2);
});
it('never puts who the tickets are for in what the crew sees', () => {
  expect(JSON.stringify(asPick(swim, events))).not.toContain('adult');
  expect(asPick({ ...swim, day: null }, events)).toBeNull();
});
it('treats a booked session as that session, at its own venue', () => {
  const e = data.events.find((x) => x.workshop && x.bookOnline)!;
  const booked: Booking = { ...swim, id: e.id, title: e.title };
  expect(asPick(booked, events)).toEqual({ eventId: e.id });
  expect(placeFor(booked, events, venues)).toBe(venues.get(e.venueId)!.name);
  expect(placeFor(swim, events, venues)).toBe('Lake Gkula');
  expect(calendarFile(booked, 'Earth, Fire', 0)).toContain('LOCATION:Earth\\, Fire\\, Woodfordia');
});
