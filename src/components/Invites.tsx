import { useState } from 'react';
import { CLOSED } from '../lib/closed';
import { type Stop, pickKey, resolvePicks } from '../lib/clash';
import { alsoGoing, stopPick, waitingInvites } from '../lib/invites';
import { BOOKING } from '../lib/programme';
import { face, splitName } from '../lib/profile';
import { clock, dayLabel, festivalDay } from '../lib/time';
import { SAMPLE, answerInvite, invite, togglePick, uninvite, useApp } from '../state';
import type { CrewMember, Pick } from '../types';
import { BookLink } from './SessionSheet';
import { Dot, Sheet } from './ui';

const names = (people: CrewMember[]) => {
  const all = people.map((m) => splitName(m.name).name);
  return all.length > 1 ? `${all.slice(0, -1).join(', ')} and ${all.at(-1)}` : (all[0] ?? '');
};
const when = (s: Stop) => {
  const { week, date } = dayLabel(festivalDay(s.start));
  return `${week} ${date}, ${clock(s.start)} to ${clock(s.end)}`;
};
const what = (s: Stop, place: string) => (s.title.includes(place) ? s.title : `${s.title}, ${place}`);

/** One tap marks a pick as an invite, adding it to your picks first if it isn't there. */
export function InviteButton({ pick, check, small }: { pick: Pick; /** Shown first, when the day still needs checking. */ check?: { day: string; confirm: () => unknown; change: () => void }; small?: boolean }) {
  const app = useApp();
  const { me, plans, lobby, live, events, venues, say, now } = app;
  const [open, setOpen] = useState<'check' | 'sent' | null>(null);
  const key = pickKey(pick);
  const stop = resolvePicks([pick], events, venues).stops[0];
  if (CLOSED || !stop || stop.end <= now) return null;
  const invited = Boolean(me.invites?.includes(key));
  const going = alsoGoing(plans, me.id, key);
  const alone = lobby.members.length < 2 || lobby.id === SAMPLE;
  const send = async () => setOpen((await invite(app, pick)) ? 'sent' : null);
  const place = venues.get(stop.venueId)!.name;
  const text = `Want to come? ${what(stop, place)}, ${when(stop)}. ${live && !alone ? 'The invite is in your Lobby in Feeling I Might…' : 'I’m planning with Feeling I Might…'}`;
  const url = __PREVIEW__ ? '' : `${location.origin}${location.pathname}`;
  const message = async () => {
    try {
      if ('share' in navigator) await navigator.share({ text, ...(url && { url }) });
      else {
        await (navigator as Navigator).clipboard.writeText(`${text} ${url}`.trim());
        say('Copied. Paste it into a message.');
      }
    } catch {
      // They closed the phone's share screen.
    }
  };
  return (
    <>
      <button className={small ? 'block min-h-11 text-left font-semibold text-brand underline underline-offset-4' : 'btn w-full'} onClick={() => (invited ? setOpen('sent') : check ? setOpen('check') : void send())}>
        {!invited ? 'Invite crew' : going.length ? `Crew invited. ${names(going)} coming` : 'Crew invited'}
      </button>
      {open === 'check' && check && (
        <Sheet title={`Is it ${check.day}?`} onClose={() => setOpen(null)}>
          <p>The email didn’t say which day, so check your ticket before you invite people.</p>
          <button className="btn btn-main w-full" onClick={async () => {
            await check.confirm();
            await send();
          }}>Yes, invite crew</button>
          <button className="btn w-full" onClick={() => (setOpen(null), check.change())}>Change day</button>
        </Sheet>
      )}
      {open === 'sent' && (
        <Sheet title={alone || !live ? 'Tell your crew' : 'Crew invited'} onClose={() => setOpen(null)}>
          <p><b>{what(stop, place)}</b><br />{when(stop)}</p>
          <p>{alone ? 'Nobody else is in your crew yet, so send this as a message.'
            : !live ? 'It’s in your picks. Live updates are off, so send this as a message.'
            : `${lobby.name} will see the invite in their Lobby when they open the app with internet${live === 'live' ? '' : '. It goes out once you have internet too'}. It doesn’t include your tickets.`}</p>
          {going.length > 0 && <p><b>Coming:</b> {names(going)}.</p>}
          <button className="btn btn-main w-full" onClick={message}>{alone || !live ? 'Send a message' : 'Message them too'}</button>
          <button className="btn w-full" onClick={() => setOpen(null)}>Done</button>
          <button className="btn w-full" onClick={async () => {
            await uninvite(app, key);
            setOpen(null);
            say('Invite cancelled. It’s still in your picks.');
          }}>Cancel invite</button>
        </Sheet>
      )}
    </>
  );
}

/** Invites from your crew, at the top of the Lobby until you answer. */
export function Invites() {
  const app = useApp();
  const { plans, me, settings, now, events, venues, say } = app;
  return waitingInvites(plans, me.id, settings.answered ?? [], now).map(({ stop, from }) => {
    const ownTicket = stop.eventId ? events.get(stop.eventId)?.bookOnline : stop.venueId === 'lake' && /swim/i.test(stop.title);
    return (
      <section key={stop.key} aria-label="Invite" className="space-y-3 rounded-lg border-2 border-brand p-3">
        <p className="flex items-center gap-2 font-semibold">{from.map((m) => <Dot key={m.id} colour={m.colour}>{face(m.name)}</Dot>)}<span>{names(from)} {from.length > 1 ? 'invite' : 'invites'} you</span></p>
        <p className="leading-snug"><b className="block text-lg">{what(stop, venues.get(stop.venueId)!.name)}</b>{when(stop)}</p>
        {ownTicket && <div className="text-[15px]"><p>You need your own ticket for this one.</p><BookLink to={stop.eventId ? BOOKING.workshops : BOOKING.swims}>Book</BookLink></div>}
        <div className="flex gap-2">
          <button className="btn btn-main grow" onClick={async () => {
            if (!(await togglePick(app, stopPick(stop)))) return;
            await answerInvite(stop.key);
            say(`Added to your picks. ${names(from)} will see you’re coming.`);
          }}>Add to my picks</button>
          <button className="btn" onClick={() => answerInvite(stop.key)}>No thanks</button>
        </div>
      </section>
    );
  });
}
