import { useState } from 'react';
import { db } from '../db';
import { BOOKING_DAYS, asPick, bookingTime, calendarFile, dueSoon, googleCalendarLink, placeFor, sessionFor, upcoming } from '../lib/bookings';
import { pickKey } from '../lib/clash';
import { newId } from '../lib/share';
import { MIN, clock, dayLabel } from '../lib/time';
import { togglePick, useApp } from '../state';
import type { Booking } from '../types';
import { KindIcon } from './icons';
import { Sheet } from './ui';

const dayName = (day: string) => `${dayLabel(day).week} ${dayLabel(day).date}`;
const hours = (b: Booking) => {
  const t = bookingTime({ ...b, day: b.day ?? BOOKING_DAYS[0]! })!;
  return `${clock(t.start)} to ${clock(t.end)}`;
};

export function DaySelect({ id, value, onChange }: { id: string; value: string | null; onChange: (day: string) => void }) {
  return (
    <select id={id} className="field" value={value ?? ''} onChange={(e) => onChange(e.target.value)}>
      <option value="" disabled>Choose the day</option>
      {BOOKING_DAYS.map((d) => <option key={d} value={d}>{dayName(d)}</option>)}
    </select>
  );
}

/** Leaves out a place that the title already names. */
const where = (b: Booking, place: string) => (b.title.includes(place) ? b.title : `${b.title}, ${place}`);

export const BookingLine = ({ b, place }: { b: Booking; place: string }) => (
  <span className="block min-w-0">
    <b className="block text-lg">{b.day ? `${dayName(b.day)}, ` : ''}{hours(b)}</b>
    <span className="block">{where(b, place)}. {b.tickets}.</span>
  </span>
);

/** Stays at the top of every screen from 90 minutes before a booking until it ends. */
export function BookingReminder() {
  const { bookings, events, venues, now } = useApp();
  return dueSoon(bookings, now).map((b) => {
    const t = bookingTime(b)!;
    const min = Math.ceil((t.start - now) / MIN);
    return (
      <p key={b.id} role="status" className="border-b border-line bg-warn px-4 py-2 text-center font-semibold text-on-warn">
        {where(b, placeFor(b, events, venues))}, {b.tickets}: {min > 0 ? `${clock(t.start)}, in ${min} min` : `on now, until ${clock(t.end)}`}
      </p>
    );
  });
}

function addToCalendar(b: Booking, place: string) {
  if (/Android/i.test(navigator.userAgent)) return void window.open(googleCalendarLink(b, place), '_blank', 'noopener');
  const url = URL.createObjectURL(new Blob([calendarFile(b, place, Date.now())], { type: 'text/calendar' }));
  const a = Object.assign(document.createElement('a'), { href: url, download: 'booking.ics' });
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

function EditBooking({ booking, onClose }: { booking: Booking; onClose: () => void }) {
  const app = useApp();
  const [b, setB] = useState(booking);
  const saved = app.bookings.find((x) => x.id === booking.id);
  const session = sessionFor(b, app.events); // its day and time come from the programme
  const pick = saved && asPick(saved, app.events);
  const inMyDay = Boolean(pick && app.me.picks.some((p) => pickKey(p) === pickKey(pick)));
  const ready = b.tickets.trim() && b.day && b.start && b.end && b.end > b.start;
  const save = async () => {
    if (inMyDay && !session) await togglePick(app, pick!); // it moves with the booking
    const next = { ...b, tickets: b.tickets.trim() };
    await db.bookings.put(next);
    if (inMyDay && !session) await togglePick(app, asPick(next, app.events)!);
    onClose();
  };
  return (
    <Sheet title={session ? b.title : saved ? 'Your swim' : 'Add a swim'} onClose={onClose}>
      <form className="space-y-4" onSubmit={(e) => (e.preventDefault(), save())}>
        <label className="block"><span className="mb-1 block font-semibold">Tickets</span>
          <input id="booking-tickets" className="field" maxLength={80} placeholder="2 adults" value={b.tickets} onChange={(e) => setB({ ...b, tickets: e.target.value })} /></label>
        {session ? <p>{dayName(b.day!)}, {hours(b)}, at {placeFor(b, app.events, app.venues)}.</p> : <>
        <label className="block"><span className="mb-1 block font-semibold">Day</span><DaySelect id="booking-day" value={b.day} onChange={(day) => setB({ ...b, day })} /></label>
        <div className="grid grid-cols-2 gap-3">
          <label className="block"><span className="mb-1 block font-semibold">Starts</span><input id="booking-start" type="time" className="field" value={b.start} onChange={(e) => setB({ ...b, start: e.target.value })} /></label>
          <label className="block"><span className="mb-1 block font-semibold">Ends</span><input id="booking-end" type="time" className="field" value={b.end} onChange={(e) => setB({ ...b, end: e.target.value })} /></label>
        </div>
        </>}
        <button className="btn btn-main w-full" disabled={!ready}>Save</button>
      </form>
      {saved && (
        <div className="space-y-2 border-t border-line pt-4">
          {pick && <button className="btn w-full" onClick={() => togglePick(app, pick)}>{inMyDay ? 'Take out of my day' : 'Add to my day'}</button>}
          {pick && <p className="text-[15px] text-soft">In your day, it shows on the map and warns you if a walk won’t fit. Your crew sees the time, but not the tickets.</p>}
          <button className="btn w-full" onClick={async () => {
            if (inMyDay) await togglePick(app, pick!);
            await db.bookings.delete(saved.id);
            onClose();
          }}>Delete {session ? 'booking' : 'swim'}</button>
        </div>
      )}
    </Sheet>
  );
}

/** The next booking, near the top of the Lobby. It jumps to the whole list. */
export function NextBooking() {
  const { bookings, events, now } = useApp();
  const [next, ...rest] = upcoming(bookings, now);
  if (!next) return null;
  return (
    <button className="flex min-h-14 w-full items-center gap-3 rounded-lg bg-panel px-3 py-2 text-left" onClick={() => document.getElementById('bookings')?.scrollIntoView({ behavior: 'smooth' })}>
      <span className="text-brand"><KindIcon kind={sessionFor(next, events)?.kind ?? 'lake'} size={28} /></span>
      <span className="min-w-0 grow"><b className="block">{next.day ? `${dayName(next.day)}, ` : ''}{hours(next)}</b>{next.title}, {next.tickets}{rest.length > 0 && `. ${rest.length} more ${rest.length === 1 ? 'booking' : 'bookings'}`}</span>
    </button>
  );
}

export function Bookings() {
  const { bookings, events, venues, now } = useApp();
  const [open, setOpen] = useState<Booking | null>(null);
  const list = upcoming(bookings, now);
  return (
    <section id="bookings" className="scroll-mt-4 space-y-3">
      <h2 className="text-2xl">Your bookings</h2>
      {list.length > 0 ? (
        <>
          <ul>
            {list.map((b) => (
              <li key={b.id} className="space-y-2 border-t border-line py-3">
                <BookingLine b={b} place={placeFor(b, events, venues)} />
                <div className="flex gap-2">
                  {b.day && <button className="btn grow" onClick={() => addToCalendar(b, placeFor(b, events, venues))}>Remind me</button>}
                  <button className={`btn grow ${b.day ? '' : 'btn-main'}`} onClick={() => setOpen(b)}>{b.day ? 'Change' : 'Choose the day'}</button>
                </div>
              </li>
            ))}
          </ul>
          <p className="text-[15px] text-soft">“Remind me” adds it to your phone’s calendar, which can alert you when this app is closed. This list isn’t your ticket, so download your tickets before you go.</p>
        </>
      ) : <p className="text-soft">Swims and workshops you’ve booked. They stay on this phone, and your crew can’t see them.</p>}
      <button className="btn w-full" onClick={() => setOpen({ id: newId(), title: 'Swim at Lake Gkula', tickets: '', day: null, start: '', end: '' })}>Add a swim</button>
      {open && <EditBooking booking={open} onClose={() => setOpen(null)} />}
    </section>
  );
}
