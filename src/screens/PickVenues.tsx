import { memo, useDeferredValue, useMemo, useState } from 'react';
import { DayPlan, legText } from '../components/DayPlan';
import { KIND_NAME, KindIcon } from '../components/icons';
import { ActSheet, BookLink, SessionSheet } from '../components/SessionSheet';
import { DayTabs, Dot, Sheet, VenueSelect } from '../components/ui';
import { CLOSED, GUEST } from '../lib/closed';
import { type Stop, fitCandidate } from '../lib/clash';
import { BOOKING, costText, eventTags, matches, respell } from '../lib/programme';
import { face, splitName } from '../lib/profile';
import type { CostFilter } from '../lib/programme';
import { MIN, atTime, clock, dayLabel, festivalDay } from '../lib/time';
import { onDay, togglePick, useApp } from '../state';
import type { CrewMember, Event, Kind } from '../types';

function OwnPlan({ onClose }: { onClose: () => void }) {
  const app = useApp();
  const [venueId, setVenueId] = useState('amphi');
  const [time, setTime] = useState('15:00');
  const [length, setLength] = useState(60);
  const [title, setTitle] = useState('');
  const save = async () => {
    const start = atTime(app.day, time);
    const key = `${venueId}@${start}`;
    if (!app.plans.find((p) => p.member.id === app.me.id)?.stops.some((s) => s.key === key))
      await togglePick(app, { venueId, start, end: start + length * MIN, title: title.trim() || 'Meet here' });
    onClose();
  };
  return (
    <Sheet title="Add your own" onClose={onClose}>
      <form className="space-y-4" onSubmit={(e) => (e.preventDefault(), save())}>
        <label className="block"><span className="mb-1 block font-semibold">Venue</span><VenueSelect id="own-venue" value={venueId} onChange={setVenueId} /></label>
        <div className="grid grid-cols-2 gap-3">
          <label className="block"><span className="mb-1 block font-semibold">From</span><input id="own-time" type="time" required className="field" value={time} onChange={(e) => setTime(e.target.value)} /></label>
          <label className="block"><span className="mb-1 block font-semibold">For</span>
            <select id="own-length" className="field" value={length} onChange={(e) => setLength(+e.target.value)}>
              {[15, 30, 45, 60, 75, 90, 120, 180].map((n) => <option key={n} value={n}>{n} min</option>)}
            </select></label>
        </div>
        <label className="block"><span className="mb-1 block font-semibold">What’s on (optional)</span><input id="own-title" className="field" maxLength={40} value={title} onChange={(e) => setTitle(e.target.value)} /></label>
        <button className="btn btn-main w-full">Add to my day</button>
      </form>
    </Sheet>
  );
}

interface RowProps { e: Event; venue: string; time: string; picked: boolean; going: CrewMember[]; note: string; level: 'bad' | 'tight' | 'ok'; onToggle: (id: string) => void; onOpen: (id: string) => void }

// There are about 270 sessions a day, so a row redraws only when something in it changes.
const Row = memo(function Row({ e, venue, time, picked, going, note, level, onToggle, onOpen }: RowProps) {
  const tags = eventTags(e);
  return (
    <li className="flex items-center gap-3 border-b border-line py-3 [contain-intrinsic-size:auto_110px] [content-visibility:auto]">
      <KindIcon kind={e.kind} />
      <div className="min-w-0 grow leading-snug">
        <button className="block min-h-11 w-full text-left" aria-haspopup="dialog" onClick={() => onOpen(e.id)}>
          <span className="block text-[17px] font-bold underline decoration-soft decoration-1 underline-offset-4">{e.title}</span>
          {e.with && <span className="block text-[15px]">{e.with}</span>}
          <span className="block">{venue}, {time}</span>
          <span className="mt-0.5 block text-[15px]"><b>{costText(e)}</b>{tags.length > 0 && `. ${tags.join('. ')}`}</span>
        </button>
        {e.bookOnline && <BookLink to={BOOKING.workshops}>Check places and book</BookLink>}
        {e.note && <p className="text-[15px] text-soft">{e.note}</p>}
        {note && <p className={`mt-1 text-[15px] ${level === 'bad' ? 'inline-block rounded bg-warn px-1.5 py-0.5 font-medium text-on-warn' : level === 'tight' ? 'font-semibold' : 'text-soft'}`}>{note}</p>}
        {going.length > 0 && <p className="mt-1.5 flex gap-1" aria-label={`Going: ${going.map((m) => splitName(m.name).name).join(', ')}`}>{going.map((m) => <Dot key={m.id} colour={m.colour}>{face(m.name)}</Dot>)}</p>}
      </div>
      {CLOSED ? picked && <span className="shrink-0 font-bold text-brand">Picked</span> : <button aria-pressed={picked} aria-label={`${picked ? 'Picked' : 'Pick'} ${e.title}`} onClick={() => onToggle(e.id)} className={`btn min-w-20 shrink-0 px-3 ${picked ? 'btn-main' : ''}`}>{picked ? 'Picked' : 'Pick'}</button>}
    </li>
  );
}, (a, b) => a.e === b.e && a.picked === b.picked && a.note === b.note && a.level === b.level && a.onToggle === b.onToggle && a.onOpen === b.onOpen && a.going.map((m) => m.id + m.name).join() === b.going.map((m) => m.id + m.name).join());

export function PickVenues() {
  const app = useApp();
  const { data, day, setDay, plans, me, venues, routeAt, settings, now, lobby, say } = app;
  const [kind, setKind] = useState<Kind | 'all'>('all');
  const [cost, setCost] = useState<CostFilter>('any');
  const [venueId, setVenueId] = useState('');
  const [typed, setTyped] = useState('');
  const [earlier, setEarlier] = useState(CLOSED);
  const [adding, setAdding] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const [act, setAct] = useState<string | null>(null);
  const asked = useDeferredValue(typed);
  const guess = useMemo(() => {
    const any = { search: asked, kind: 'all', cost: 'any', venueId: '' } as const;
    if (!asked.trim() || data.events.some((e) => matches(e, venues.get(e.venueId)!.name, any))) return null;
    const search = respell(asked, data.events, (id) => venues.get(id)!.name);
    return search && data.events.some((e) => matches(e, venues.get(e.venueId)!.name, { ...any, search })) ? search : null;
  }, [data, venues, asked]);
  const search = guess ?? asked;
  const mine = plans.find((p) => p.member.id === me.id)!;
  const today = useMemo(() => onDay(mine, day), [mine, day]);
  const filtering = Boolean(search.trim() || venueId || kind !== 'all' || cost !== 'any');

  const found = useMemo(() => {
    const byDay = new Map<string, { e: Event; start: number; end: number }[]>(data.days.map((d) => [d, []]));
    for (const e of data.events)
      if (matches(e, venues.get(e.venueId)!.name, { search, kind, cost, venueId })) {
        const start = Date.parse(e.start);
        byDay.get(festivalDay(start))?.push({ e, start, end: Date.parse(e.end) });
      }
    for (const list of byDay.values()) list.sort((a, b) => a.start - b.start || a.e.title.localeCompare(b.e.title));
    return byDay;
  }, [data, venues, search, kind, cost, venueId]);

  const all = found.get(day) ?? [];
  const past = all.filter((x) => x.end <= now);
  const shown = earlier ? all : all.filter((x) => x.end > now);
  const list = shown.length || !past.length ? shown : all; // a day that is over still shows its sessions
  const hours = new Map<number, typeof list>(); // Map.groupBy would leave out phones from before 2024
  for (const x of list) {
    const hour = Math.floor(x.start / 36e5) * 36e5;
    hours.set(hour, [...(hours.get(hour) ?? []), x]);
  }
  const elsewhere = filtering ? data.days.filter((d) => d !== day && found.get(d)!.length) : [];
  const noProgramme = !data.events.some((e) => festivalDay(Date.parse(e.start)) === day);
  const note = data.dayNotes[day];
  const toggle = useMemo(() => (id: string) => void togglePick({ lobby, settings, say }, { eventId: id }), [lobby.id, settings.memberId, say]);
  const swims = kind === 'lake' || venueId === 'lake' ? data.extras : [];
  const street = !filtering || kind === 'arts' ? data.untimed.filter((u) => u.day === day) : [];

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
      <section className="space-y-4">
        <DayTabs />
        <input id="search" type="search" aria-label="Search acts, workshops and venues" placeholder="Search acts, workshops, venues" className="field" value={typed} onChange={(e) => setTyped(e.target.value)} />
        <div role="group" aria-label="Type" className="scroller -mx-4 flex gap-1.5 px-4">
          {(['all', 'music', 'talks', 'yoga', 'circus', 'kids', 'arts', 'lake'] as const).map((k) => (
            <button key={k} aria-pressed={k === kind} onClick={() => setKind(k)} className={`flex min-h-11 shrink-0 items-center gap-1.5 rounded-lg px-3 font-medium ${k === kind ? 'bg-ink text-bg' : 'bg-panel'}`}>
              {k !== 'all' && <KindIcon kind={k} size={18} />}{k === 'all' ? 'Everything' : KIND_NAME[k]}
            </button>
          ))}
        </div>
        <div className="grid grid-cols-2 gap-2">
          <select id="cost" aria-label="Cost" className="field" value={cost} onChange={(e) => setCost(e.target.value as CostFilter)}>
            <option value="any">Free and paid</option>
            <option value="included">Included in ticket</option>
            <option value="paid">Costs extra</option>
            <option value="workshops">All workshops</option>
            <option value="free-workshops">Included workshops</option>
            <option value="paid-workshops">Paid workshops</option>
          </select>
          <select id="venue" aria-label="Venue" className="field" value={venueId} onChange={(e) => setVenueId(e.target.value)}>
            <option value="">All venues</option>
            {data.venues.filter((v) => data.events.some((e) => e.venueId === v.id)).sort((a, b) => a.name.localeCompare(b.name)).map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
          </select>
        </div>
        {noProgramme ? (
          <div className="space-y-3 rounded-lg bg-panel p-4">
            <p role="status" className="text-lg font-bold">No sessions are published for {dayLabel(day).week} {dayLabel(day).date}.</p>
            {note && (
              <div>
                <h3>Open that day</h3>
                <ul className="list-disc pl-5">{note.text.map((t) => <li key={t}>{t}</li>)}</ul>
                <p className="mt-1 text-[15px] text-soft">{note.source}</p>
              </div>
            )}
            {!CLOSED && <>
              <p>You can still plan it: add a venue and a time, and your crew will see it.</p>
              <button className="btn btn-main w-full" onClick={() => setAdding(true)}>Add your own venue and time</button>
            </>}
          </div>
        ) : <p role="status" className="text-soft">{all.length} {all.length === 1 ? 'session' : 'sessions'} on {dayLabel(day).week} {dayLabel(day).date}. “Included” means no price is printed. Tap a title to read about it.</p>}
        {guess && <p role="status" className="font-semibold">Nothing is spelt “{asked.trim()}”. Showing “{guess}”.</p>}
        {elsewhere.length > 0 && (
          <p className="flex flex-wrap items-center gap-1.5">Also on{elsewhere.map((d) => <button key={d} className="min-h-11 rounded-lg bg-panel px-3 font-semibold" onClick={() => setDay(d)}>{dayLabel(d).week} ({found.get(d)!.length})</button>)}</p>
        )}
        {!CLOSED && list === shown && past.length > 0 && <button className="btn w-full" onClick={() => setEarlier(!earlier)}>{earlier ? 'Hide finished sessions' : `Show ${past.length} finished sessions`}</button>}
        {(cost === 'paid' || cost === 'paid-workshops') && (
          <div className="rounded-lg bg-panel p-3">
            <p>Paid workshops can sell out, and this app can’t tell. Check before you count on one.</p>
            <BookLink to={BOOKING.workshops}>Festival workshops page</BookLink>
          </div>
        )}
        {swims.map((x) => (
          <div key={x.title} className="rounded-lg bg-panel p-3">
            <p className="font-bold">{x.title}</p>
            <p>{x.detail} {x.hours}.</p>
            <p>{Object.entries(x.pricesAud).map(([who, aud]) => `${who} $${aud}`).join(', ')}.</p>
            <BookLink to={BOOKING.swims}>Book a swim</BookLink>
          </div>
        ))}
        {[...hours].map(([hour, rows]) => (
          <div key={hour}>
            <h2 className="border-b-2 border-ink pb-1 text-xl">{clock(hour).replace(':00', '')}</h2>
            <ul>
              {rows.map(({ e, start, end }) => {
                const stop: Stop = { key: e.id, eventId: e.id, venueId: e.venueId, title: e.title, start, end, dropIn: e.dropIn };
                const check = fitCandidate(stop, today.stops, settings.bufferMin, routeAt);
                const leg = check.leg;
                const note = CLOSED ? '' : check.clashWith ? `Overlaps ${check.clashWith.title}.`
                  : leg ? `${leg.to.key === e.id ? `From ${leg.from.title}: ` : `Then ${leg.to.title}: `}${legText(leg, settings.stepFreeOnly)}` : '';
                return (
                  <Row key={e.id} e={e} venue={venues.get(e.venueId)!.name} time={`${clock(start)} to ${clock(end)}`} picked={mine.stops.some((s) => s.key === e.id)}
                    going={plans.filter((p) => p.stops.some((s) => s.key === e.id)).map((p) => p.member)} note={note}
                    level={check.fit === 'ok' || check.fit === 'unmapped' ? 'ok' : check.fit === 'tight' ? 'tight' : 'bad'} onToggle={toggle} onOpen={setOpenId} />
                );
              })}
            </ul>
          </div>
        ))}
        {!list.length && !noProgramme && <p className="py-6 text-center text-lg">{elsewhere.length || !asked.trim() ? 'Nothing matches on this day. Try another day, or clear a filter.' : `Nothing found for “${asked.trim()}”. Check the spelling, or clear a filter.`}</p>}
        {street.length > 0 && (
          <div className="space-y-2">
            <h2 className="border-b-2 border-ink pb-1 text-xl">On the streets, no set time</h2>
            {street.map((u) => (
              <div key={u.period}>
                <h3>{u.period}</h3>
                <ul className="flex flex-wrap gap-x-4">
                  {u.acts.map((a) => <li key={a}><button className="min-h-11 text-left underline decoration-soft decoration-1 underline-offset-4" aria-haspopup="dialog" onClick={() => setAct(a)}>{a}</button></li>)}
                </ul>
              </div>
            ))}
          </div>
        )}
      </section>
      {lobby.id !== GUEST && <aside className="space-y-3 max-lg:order-first lg:sticky lg:top-6 lg:self-start">
        <details open={today.stops.length > 0 && matchMedia('(min-width: 1024px)').matches} className="space-y-3">
          <summary className="cursor-pointer py-1 text-xl font-bold">Your day: {today.stops.length} {today.stops.length === 1 ? 'pick' : 'picks'}</summary>
          {today.stops.length ? (
            <DayPlan {...today} colour={me.colour} onRemove={CLOSED ? undefined : (s) => togglePick(app, s.eventId ? { eventId: s.eventId } : s)} />
          ) : <p className="text-soft">Nothing picked for this day yet.</p>}
          {!CLOSED && <button className="btn w-full" onClick={() => setAdding(true)}>Add your own venue and time</button>}
        </details>
      </aside>}
      {openId && <SessionSheet id={openId} onClose={() => setOpenId(null)} />}
      {act && <ActSheet name={act} onClose={() => setAct(null)} />}
      {adding && <OwnPlan onClose={() => setAdding(false)} />}
    </div>
  );
}
