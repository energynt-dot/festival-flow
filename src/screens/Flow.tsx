import { useEffect, useMemo, useRef, useState } from 'react';
import { DayPlan, isClash } from '../components/DayPlan';
import { type Marker, MapView, type Trace } from '../components/MapView';
import { Icon } from '../components/icons';
import { DayTabs, Dot } from '../components/ui';
import { myCamp } from '../lib/camps';
import { CLOSED, GUEST } from '../lib/closed';
import { whereAt } from '../lib/clash';
import { type Fix, pollGps } from '../lib/gps';
import { routeLine } from '../lib/graph';
import { face, splitName } from '../lib/profile';
import { MIN, clock, dayStart, festivalDay, isDark } from '../lib/time';
import { onDay, saveSettings, useApp } from '../state';

export function Flow({ onWalk }: { onWalk: () => void }) {
  const { data, plans, me, lobby, day, venues, pins, now, say, settings } = useApp();
  const guest = lobby.id === GUEST;
  const camp = useMemo(() => myCamp(settings, pins, data), [settings, pins, data]);
  const [who, setWho] = useState<string>(me.id);
  const [playing, setPlaying] = useState(false);
  const rows = useMemo(() => plans.map((p) => ({ ...p, ...onDay(p, day) })), [plans, day]);
  const shown = who === 'all' ? rows : rows.filter((r) => r.member.id === who);
  const one = who === 'all' ? undefined : shown[0];

  // The slider covers the day that is on screen, in five-minute steps.
  const all = shown.flatMap((r) => r.stops);
  const base = dayStart(day);
  const from = all.length ? Math.min(...all.map((s) => s.start)) - 15 * MIN : base + 2 * 36e5;
  const to = all.length ? Math.max(...all.map((s) => s.end)) : base + 20 * 36e5;
  const [picked, setPicked] = useState<number | null>(null);
  const live = festivalDay(now) === day && now >= from && now <= to;
  const t = Math.min(to, Math.max(from, picked ?? (live ? now : all[0]?.start ?? from)));
  useEffect(() => (setPicked(null), setPlaying(false)), [day, who]);
  const last = useRef(t);
  last.current = t;
  useEffect(() => {
    if (!playing) return;
    const timer = setInterval(() => {
      const next = last.current + 3 * MIN;
      setPicked(Math.min(next, to));
      if (next >= to) setPlaying(false);
    }, 90);
    return () => clearInterval(timer);
  }, [playing, to]);

  const traces: Trace[] = shown.flatMap((r, i) =>
    r.legs.flatMap((l) => l.route?.steps.length ? [{ key: `${r.member.id}${l.to.key}`, colour: r.member.colour, line: routeLine(l.route), broken: isClash(l), shift: (i - (shown.length - 1) / 2) * 5 }] : []),
  );
  const stops: Marker[] = useMemo(() => one ? one.stops.flatMap((s, i) => {
    const at = venues.get(s.venueId)!.at;
    return at ? [{
    key: s.key, at, colour: one.member.colour, label: `${i + 1}`, warn: one.legs.some((l) => l.to.key === s.key && isClash(l)),
    }] : [];
  }) : [], [one, venues]);
  const places = shown.flatMap((r) => {
    const w = whereAt(t, r.stops, r.legs, venues);
    return w ? [{ r, w }] : [];
  });

  const [gps, setGps] = useState(false);
  const [fix, setFix] = useState<Fix | null>(null);
  useEffect(() => {
    if (!gps) return setFix(null);
    if (!navigator.geolocation) return say('This phone or browser has no location.'), setGps(false);
    return pollGps(navigator.geolocation, setFix, (why) => {
      say(why === 'denied' ? 'Location is turned off for this app.' : 'Location stopped after 10 minutes to save battery.');
      setGps(false);
    });
  }, [gps, say]);

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_22rem]">
      <section className="space-y-3">
        {!guest && <><DayTabs />
        <div role="group" aria-label="Whose day" className="scroller -mx-4 flex gap-1.5 px-4">
          {plans.map(({ member: m }) => (
            <button key={m.id} aria-pressed={who === m.id} onClick={() => setWho(m.id)} className={`flex min-h-11 shrink-0 items-center gap-2 rounded-lg px-3 font-semibold ${who === m.id ? 'bg-ink text-bg' : 'bg-panel'}`}>
              <Dot colour={m.colour}>{face(m.name)}</Dot>{splitName(m.name).name}
            </button>
          ))}
          {plans.length > 1 && <button aria-pressed={who === 'all'} onClick={() => setWho('all')} className={`min-h-11 shrink-0 rounded-lg px-4 font-semibold ${who === 'all' ? 'bg-ink text-bg' : 'bg-panel'}`}>Everyone</button>}
        </div></>}
        <MapView
          data={data} dark={isDark(t)} camping={settings.camping ?? false} camp={camp} onCamping={(camping) => saveSettings({ camping })} traces={traces} stops={stops} pins={pins} onWalk={onWalk} me={data.surveyed ? fix?.at : null}
          people={places.flatMap(({ r, w }) => (w.at ? [{ key: r.member.id, at: w.at, colour: r.member.colour, label: face(r.member.name) }] : []))}
          className="-mx-4 h-[clamp(20rem,calc(100dvh-24.5rem),34rem)] lg:mx-0 lg:h-[calc(100dvh-20rem)] lg:min-h-96 lg:rounded-2xl"
        />
        {!guest && <><div className="flex items-center gap-3">
          <button className="btn btn-main size-12 shrink-0 p-0" disabled={!all.length} aria-label={playing ? 'Pause' : 'Play the day'}
            onClick={() => { if (!playing && t >= to) setPicked(from); setPlaying(!playing); }}><Icon name={playing ? 'pause' : 'play'} /></button>
          <input type="range" className="h-11 min-w-0 grow accent-brand" aria-label="Time of day" aria-valuetext={clock(t)} min={from} max={to} step={MIN} value={t} onChange={(e) => (setPlaying(false), setPicked(+e.target.value))} />
          <output className="w-24 shrink-0 whitespace-nowrap text-right text-lg font-bold tabular-nums">{clock(t)}</output>
        </div>
        <ul className="min-h-7 space-y-1">
          {places.map(({ r, w }) => (
            <li key={r.member.id}><b>{splitName(r.member.name).name}</b> {w.state === 'walking' ? 'walking to' : w.state === 'waiting' ? 'free, next at' : 'at'} {venues.get(w.stop.venueId)!.name}{w.state === 'waiting' && `, ${clock(w.stop.start)}`}</li>
          ))}
        </ul>
        <p className="text-soft">These are plans, not live locations. {data.edges.some((e) => e.stepFree === false) && 'Dotted paths have steps. '}A broken trace is a walk that won’t fit.</p></>}
        {!CLOSED && <button className="btn w-full" aria-pressed={gps} onClick={() => setGps(!gps)}><Icon name="me" />{gps ? 'Stop using my location' : 'Show me on the map'}</button>}
        {gps && <p role="status">{!fix ? 'Getting a location…' : data.surveyed ? `Accurate to about ${Math.round(fix.accuracyM)} m, updated ${clock(fix.time)}. Checks once a minute.`
          : `Your phone has a location, accurate to about ${Math.round(fix.accuracyM)} m. This map is drawn from the printed one and isn’t matched to GPS yet, so your dot is hidden rather than shown in the wrong place.`}</p>}
      </section>
      {!guest && <aside className="space-y-3">
        {one ? (
          <>
            <h2 className="text-2xl">{one.member.id === me.id ? 'Your day' : `${splitName(one.member.name).name}’s day`}</h2>
            {one.stops.length ? <DayPlan stops={one.stops} legs={one.legs} colour={one.member.colour} /> : <p className="text-soft">No picks for this day yet, so there is nothing to trace.</p>}
          </>
        ) : <p className="text-soft">Choose one person to see their numbered stops.</p>}
      </aside>}
    </div>
  );
}
