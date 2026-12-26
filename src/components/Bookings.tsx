import { useState } from 'react';
import { db } from '../db';
import { BOOKING_DAYS, asPick, bookingTime, calendarFile, dueSoon, googleCalendarLink, isEmail, placeFor, sessionFor, ticketLink, toShare, upcoming } from '../lib/bookings';
import { pickKey } from '../lib/clash';
import { face, splitName } from '../lib/profile';
import { encodeBookings, fitsLive, newId } from '../lib/share';
import { MIN, clock, dayLabel } from '../lib/time';
import { sendBookings, sendTo, stopSending, togglePick, useApp } from '../state';
import type { Booking } from '../types';
import { KindIcon } from './icons';
import { ShareCode } from './ShareCode';
import { Dot, Sheet } from './ui';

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

/** The way to the QR code at the gate, so it stands out. */
const OpenTickets = ({ b }: { b: Booking }) =>
  b.link ? <a className="btn btn-main w-full" href={b.link} target="_blank" rel="noopener noreferrer">{isEmail(b) ? 'Open booking email' : 'Open tickets and QR code'}</a> : null;

/** Leaves out a place that the title already names. */
const where = (b: Booking, place: string) => (b.title.includes(place) ? b.title : `${b.title}, ${place}`);

export const BookingLine = ({ b, place }: { b: Booking; place: string }) => (
  <span className="block min-w-0">
    <b className="block text-lg">{b.day ? `${dayName(b.day)}, ` : ''}{hours(b)}</b>
    <span className="block">{where(b, place)}. {b.tickets}.{b.from && ` From ${splitName(b.from).name}.`}</span>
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
  const badLink = Boolean(b.link?.trim()) && !ticketLink(b.link!);
  const ready = !badLink && b.tickets.trim() && b.day && b.start && b.end && b.end > b.start;
  const save = async () => {
    if (inMyDay && !session) await togglePick(app, pick!); // it moves with the booking
    const { link, ...rest } = b;
    const opens = ticketLink(link ?? '');
    const next: Booking = { ...rest, tickets: b.tickets.trim(), ...(opens && { link: opens }) };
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
        <label className="block"><span className="mb-1 block font-semibold">Ticket link, if you have one</span>
          <input id="booking-link" type="url" inputMode="url" className="field" value={b.link ?? ''} onChange={(e) => setB({ ...b, link: e.target.value })} /></label>
        {badLink && <p>Use the “Access your tickets” link from your booking email.</p>}
        <button className="btn btn-main w-full" disabled={!ready}>Save</button>
      </form>
      {saved && (
        <div className="space-y-2 border-t border-line pt-4">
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

/** Picks are what crews share, so it asks before a private booking becomes one. */
function PickButton({ b, onAsk }: { b: Booking; onAsk: () => void }) {
  const app = useApp();
  const pick = asPick(b, app.events);
  if (!pick) return null;
  const picked = app.me.picks.some((p) => pickKey(p) === pickKey(pick));
  return <button className={`btn w-full ${picked ? 'btn-main' : ''}`} aria-pressed={picked} onClick={() => (picked ? togglePick(app, pick) : onAsk())}>{picked ? 'In my picks. Tap to take out' : 'Add to my picks'}</button>;
}

function AddToPicks({ b, onClose }: { b: Booking; onClose: () => void }) {
  const app = useApp();
  return (
    <Sheet title="Add to my picks?" onClose={onClose}>
      <p><b>{b.title}</b></p>
      <p>Everyone in {app.lobby.name} will be able to see that you’re going, where and when. They won’t see your tickets.</p>
      <p className="text-soft">It goes on your map, and the app warns you if a walk won’t fit.</p>
      <button className="btn btn-main w-full" onClick={async () => {
        await togglePick(app, asPick(b, app.events)!);
        onClose();
      }}>Add to my picks</button>
      <button className="btn w-full" onClick={onClose}>Keep it private</button>
    </Sheet>
  );
}

const tick = 'flex min-h-11 items-center gap-3 border-t border-line pt-3';

/** Sends chosen bookings to chosen crew members, or makes a link for someone else. */
function ShareBookings({ list, onClose }: { list: Booking[]; onClose: () => void }) {
  const { me, lobby, live, bookings, events, venues, say } = useApp();
  const [chosen, setChosen] = useState<string[]>([]);
  const [people, setPeople] = useState<string[]>([]);
  const [withTickets, setWithTickets] = useState(false);
  const others = lobby.members.filter((m) => m.id !== me.id);
  const picked = list.filter((b) => chosen.includes(b.id));
  const flip = (all: string[], id: string) => (all.includes(id) ? all.filter((x) => x !== id) : [...all, id]);
  const tooMany = !fitsLive(bookings.map((b) => (chosen.includes(b.id) ? sendTo(b, people, withTickets) : b)));
  return (
    <Sheet title="Share bookings" onClose={onClose}>
      <h3 className="text-xl">Which ones?</h3>
      {list.map((b) => (
        <label key={b.id} className={tick}>
          <input type="checkbox" className="size-6 shrink-0 accent-brand" checked={chosen.includes(b.id)} onChange={() => setChosen(flip(chosen, b.id))} />
          <BookingLine b={b} place={placeFor(b, events, venues)} />
        </label>
      ))}
      {picked.length > 0 && (
        <>
          {picked.some((b) => toShare(b, true).link) && (
            <>
              <label className={tick}>
                <input id="share-tickets" type="checkbox" className="size-6 shrink-0 accent-brand" checked={withTickets} onChange={(e) => setWithTickets(e.target.checked)} />
                <b>Let them open the tickets too</b>
              </label>
              <p className={withTickets ? 'rounded-lg bg-warn p-3 text-on-warn' : 'text-[15px] text-soft'}>{withTickets ? 'They get your ticket link. Anyone who has it may be able to open or use every ticket in that order, and you can’t take it back.' : 'Without this, they see the time and place but can’t open the tickets.'}</p>
            </>
          )}
          <h3 className="text-xl">Who to?</h3>
          {live && others.length > 0 ? (
            <>
              {others.map((m) => (
                <label key={m.id} className={tick}>
                  <input type="checkbox" className="size-6 shrink-0 accent-brand" checked={people.includes(m.id)} onChange={() => setPeople(flip(people, m.id))} />
                  <Dot colour={m.colour}>{face(m.name)}</Dot><b>{splitName(m.name).name}</b>
                </label>
              ))}
              {tooMany && <p className="rounded-lg bg-warn p-3 text-on-warn">That’s more than the app can send. Choose fewer people or bookings.</p>}
              <button className="btn btn-main w-full" disabled={!people.length || tooMany} onClick={async () => {
                await sendBookings(chosen, people, withTickets);
                say('Shared. It arrives when you’ve both had the app open with internet.');
                onClose();
              }}>{people.length > 1 ? `Send to ${people.length} people` : 'Send'}</button>
              <p className="text-[15px] text-soft">Only the people you tick can read it. They see who the tickets are for, and any changes you make.</p>
            </>
          ) : <p>{others.length ? 'To send to crew members by name, turn on live updates in the Lobby.' : 'Nobody else is in your crew yet.'} You can still send a link.</p>}
          <details open={!live || !others.length} className="border-t border-line pt-3">
            <summary className="min-h-11 cursor-pointer font-semibold">Send a link instead</summary>
            <div className="space-y-3">
              <ShareCode code={encodeBookings(picked.map((b) => toShare(b, withTickets)), me.name)} />
              <p className="text-[15px] text-soft">Anyone with this link can see these bookings, so send it only to people you choose. You can’t take it back, and later changes don’t reach them.</p>
            </div>
          </details>
        </>
      )}
    </Sheet>
  );
}

/** Who a booking goes to, and the way to stop. */
function SharedWith({ b }: { b: Booking }) {
  const { lobby, settings } = useApp();
  const people = lobby.members.filter((m) => b.to?.includes(m.id));
  if (!people.length) return null;
  const names = people.map((m) => splitName(m.name).name + (b.linkTo?.includes(m.id) && b.link && !isEmail(b) ? ' with tickets' : '') + (settings.seals?.[m.id] ? '' : ' (waiting for them to open the app)')).join(', ');
  return (
    <p className="flex items-center gap-3">
      <span className="min-w-0 grow">Shared with {names}.</span>
      <button className="min-h-11 shrink-0 font-semibold text-brand underline underline-offset-4" onClick={() => stopSending(b.id)}>Stop</button>
    </p>
  );
}

/** The next booking, near the top of the Lobby. It jumps to the whole list. */
export function NextBooking() {
  const { bookings, events, now } = useApp();
  const list = upcoming(bookings, now);
  const next = list.find((b) => b.day) ?? list[0];
  if (!next) return null;
  const more = list.length - 1;
  return (
    <div className="space-y-2 rounded-lg bg-panel p-2">
    <button className="flex min-h-14 w-full items-center gap-3 px-1 text-left" onClick={() => document.getElementById('bookings')?.scrollIntoView({ behavior: 'smooth' })}>
      <span className="text-brand"><KindIcon kind={sessionFor(next, events)?.kind ?? 'lake'} size={28} /></span>
      <span className="min-w-0 grow"><b className="block">{next.day ? `${dayName(next.day)}, ` : ''}{hours(next)}</b>{next.title}, {next.tickets}{more > 0 && `. ${more} more ${more === 1 ? 'booking' : 'bookings'}`}</span>
    </button>
    <OpenTickets b={next} />
    </div>
  );
}

export function Bookings({ onPaste }: { onPaste: () => void }) {
  const { bookings, events, venues, now } = useApp();
  const [open, setOpen] = useState<Booking | null>(null);
  const [asking, setAsking] = useState<Booking | null>(null);
  const [sharing, setSharing] = useState(false);
  const list = upcoming(bookings, now);
  const mine = list.filter((b) => !b.by);
  return (
    <section id="bookings" className="scroll-mt-4 space-y-3">
      <h2 className="text-2xl">Your bookings</h2>
      {list.length > 0 ? (
        <>
          <ul>
            {list.map((b) => (
              <li key={b.id} className="space-y-2 border-t border-line py-3">
                <BookingLine b={b} place={placeFor(b, events, venues)} />
                <OpenTickets b={b} />
                <div className="flex gap-2">
                  {b.day && <button className="btn grow" onClick={() => addToCalendar(b, placeFor(b, events, venues))}>Remind me</button>}
                  {!b.by && <button className={`btn grow ${b.day ? '' : 'btn-main'}`} onClick={() => setOpen(b)}>{b.day ? 'Change' : 'Choose the day'}</button>}
                </div>
                <SharedWith b={b} />
                <PickButton b={b} onAsk={() => setAsking(b)} />
              </li>
            ))}
          </ul>
          {mine.length > 0 && <button className="btn w-full" onClick={() => setSharing(true)}>Share with someone</button>}
          <p className="text-[15px] text-soft">“Remind me” adds it to your phone’s calendar, which can alert you when this app is closed. Opening tickets needs internet.</p>
        </>
      ) : <p className="text-soft">Swims and workshops you’ve booked. They stay on this phone, and nobody sees them unless you share them.</p>}
      <button className="btn w-full" onClick={() => setOpen({ id: newId(), title: 'Swim at Lake Gkula', tickets: '', day: null, start: '', end: '' })}>Add a swim</button>
      <button className="btn w-full" onClick={onPaste}>Paste bookings</button>
      {asking && <AddToPicks b={asking} onClose={() => setAsking(null)} />}
      {sharing && <ShareBookings list={mine} onClose={() => setSharing(false)} />}
      {open && <EditBooking booking={open} onClose={() => setOpen(null)} />}
    </section>
  );
}
