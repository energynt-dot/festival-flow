import { useMemo, useState } from 'react';
import { DayPlan, legText } from '../components/DayPlan';
import { KIND_NAME, KindIcon } from '../components/icons';
import { DayTabs, Dot, Sheet, VenueSelect } from '../components/ui';
import { type Stop, fitCandidate } from '../lib/clash';
import { MIN, atTime, clock, festivalDay } from '../lib/time';
import { onDay, togglePick, useApp } from '../state';
import type { Kind } from '../types';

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

export function PickVenues() {
  const app = useApp();
  const { data, day, plans, me, venues, routeAt, settings } = app;
  const [kind, setKind] = useState<Kind | 'all'>('all');
  const [adding, setAdding] = useState(false);
  const mine = plans.find((p) => p.member.id === me.id)!;
  const today = onDay(mine, day);

  const hours = useMemo(() => {
    const list = data.events
      .map((e) => ({ e, start: Date.parse(e.start), end: Date.parse(e.end) }))
      .filter((x) => festivalDay(x.start) === day && (kind === 'all' || x.e.kind === kind))
      .sort((a, b) => a.start - b.start);
    return Map.groupBy(list, (x) => Math.floor(x.start / 36e5) * 36e5);
  }, [data, day, kind]);

  return (
    <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_22rem]">
      <section className="space-y-4">
        <DayTabs />
        <div role="group" aria-label="Type" className="scroller -mx-4 flex gap-1.5 px-4">
          {(['all', 'music', 'talks', 'yoga', 'circus', 'kids', 'lake'] as const).map((k) => (
            <button key={k} aria-pressed={k === kind} onClick={() => setKind(k)} className={`flex min-h-11 shrink-0 items-center gap-1.5 rounded-lg px-3 font-medium ${k === kind ? 'bg-ink text-bg' : 'bg-panel'}`}>
              {k !== 'all' && <KindIcon kind={k} size={18} />}{k === 'all' ? 'Everything' : KIND_NAME[k]}
            </button>
          ))}
        </div>
        {[...hours].map(([hour, list]) => (
          <div key={hour}>
            <h2 className="border-b-2 border-ink pb-1 text-xl">{clock(hour).replace(':00', '')}</h2>
            <ul>
              {list.map(({ e, start, end }) => {
                const stop: Stop = { key: e.id, eventId: e.id, venueId: e.venueId, title: e.title, start, end };
                const picked = mine.stops.some((s) => s.key === e.id);
                const going = plans.filter((p) => p.stops.some((s) => s.key === e.id));
                const check = fitCandidate(stop, today.stops, settings.bufferMin, routeAt);
                const bad = check.fit !== 'ok' && check.fit !== 'tight';
                const note = check.clashWith ? `Overlaps ${check.clashWith.title}.`
                  : check.leg?.route ? `${check.leg.to.key === e.id ? `From ${check.leg.from.title}: ` : `Then ${check.leg.to.title}: `}${legText(check.leg, settings.stepFreeOnly)}`
                  : check.leg && check.fit === 'no-route' ? legText(check.leg, settings.stepFreeOnly) : '';
                return (
                  <li key={e.id} className="flex items-center gap-3 border-b border-line py-3">
                    <KindIcon kind={e.kind} />
                    <div className="min-w-0 grow leading-snug">
                      <p className="text-[17px] font-bold">{venues.get(e.venueId)!.name}</p>
                      <p>{clock(start)} to {clock(end)}, {e.title}</p>
                      {note && <p className={`mt-1 text-[15px] ${bad ? 'inline-block rounded bg-warn px-1.5 py-0.5 font-medium text-on-warn' : check.fit === 'tight' ? 'font-semibold' : 'text-soft'}`}>{note}</p>}
                      {going.length > 0 && <p className="mt-1.5 flex gap-1" aria-label={`Going: ${going.map((p) => p.member.name).join(', ')}`}>{going.map((p) => <Dot key={p.member.id} colour={p.member.colour}>{p.member.name[0]}</Dot>)}</p>}
                    </div>
                    <button aria-pressed={picked} aria-label={`${picked ? 'Picked' : 'Pick'} ${e.title}`} onClick={() => togglePick(app, { eventId: e.id })} className={`btn min-w-20 shrink-0 px-3 ${picked ? 'btn-main' : ''}`}>{picked ? 'Picked' : 'Pick'}</button>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </section>
      <aside className="space-y-4 max-lg:order-first lg:sticky lg:top-20 lg:self-start">
        <details open={today.stops.length > 0 && matchMedia('(min-width: 1024px)').matches} className="space-y-3">
          <summary className="cursor-pointer py-2 text-xl font-bold">Your day: {today.stops.length} {today.stops.length === 1 ? 'pick' : 'picks'}</summary>
          {today.stops.length ? (
            <DayPlan {...today} colour={me.colour} onRemove={(s) => togglePick(app, s.eventId ? { eventId: s.eventId } : s)} />
          ) : <p className="text-soft">Nothing picked for this day yet.</p>}
        </details>
        <button className="btn w-full" onClick={() => setAdding(true)}>Add your own venue and time</button>
      </aside>
      {adding && <OwnPlan onClose={() => setAdding(false)} />}
    </div>
  );
}
