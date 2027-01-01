import { BOOKING, aboutAct, aboutEvent, costText, eventTags, programmePage } from '../lib/programme';
import { CLOSED } from '../lib/closed';
import { clock, dayLabel, festivalDay } from '../lib/time';
import { togglePick, useApp } from '../state';
import type { About } from '../types';
import { InviteButton } from './Invites';
import { Sheet } from './ui';

export const BookLink = ({ to, children }: { to: string; children: string }) => (
  <a href={to} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center font-semibold text-brand underline underline-offset-4">{children} (needs internet)</a>
);

function Descriptions({ list, title }: { list: About[]; title: string }) {
  const { data } = useApp();
  if (!list.length) return <p className="rounded-lg bg-panel p-3">The printed programme has no description for this one.</p>;
  const pages = [...new Set(list.map((a) => a.page))];
  return (
    <>
      {list.map((a) => (
        <div key={a.text}>
          {a.name && a.name.toLowerCase() !== title.toLowerCase() && <h3 className="text-lg">{a.name}</h3>}
          <p className="text-[17px]">{a.text}</p>
        </div>
      ))}
      <div className="border-t border-line pt-2">
        <p className="text-[15px] text-soft">Shortened from the printed programme.</p>
        {pages.map((p) => <p key={p}><BookLink to={programmePage(data.descriptions.source, p)}>{pages.length > 1 ? `Full text, page ${p - 2}` : 'Read the full text'}</BookLink></p>)}
      </div>
    </>
  );
}

/** Everything known about one session. Opens with no internet. */
export function SessionSheet({ id, onClose }: { id: string; onClose: () => void }) {
  const app = useApp();
  const e = app.data.events.find((x) => x.id === id);
  if (!e) return null;
  const start = Date.parse(e.start);
  const picked = app.plans.find((p) => p.member.id === app.me.id)!.stops.some((s) => s.key === id);
  const day = dayLabel(festivalDay(start));
  return (
    <Sheet title={e.title} onClose={onClose}>
      <div className="leading-snug">
        {e.with && <p className="mb-1">With {e.with}</p>}
        <p className="font-semibold">{app.venues.get(e.venueId)!.name}</p>
        <p>{day.week} {day.date}, {clock(start)} to {clock(Date.parse(e.end))}</p>
        <p>{[costText(e), ...eventTags(e)].join('. ')}</p>
      </div>
      <Descriptions list={aboutEvent(app.data, id)} title={e.title} />
      {e.note && <p className="text-soft">{e.note}</p>}
      {e.bookOnline && <BookLink to={BOOKING.workshops}>Check places and book</BookLink>}
      {CLOSED ? picked && <p className="font-semibold">This was in your picks.</p> : <button aria-pressed={picked} className={`btn w-full ${picked ? '' : 'btn-main'}`} onClick={() => togglePick(app, { eventId: id })}>{picked ? 'Remove from my day' : 'Add to my day'}</button>}
      <InviteButton pick={{ eventId: id }} />
    </Sheet>
  );
}

/** A street act, which has no set time to pick. */
export function ActSheet({ name, onClose }: { name: string; onClose: () => void }) {
  const { data } = useApp();
  return <Sheet title={name} onClose={onClose}><Descriptions list={aboutAct(data, name)} title={name} /></Sheet>;
}
