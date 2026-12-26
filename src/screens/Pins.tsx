import { useMemo, useState } from 'react';
import { MapView } from '../components/MapView';
import { ShareCode } from '../components/ShareCode';
import { Sheet, ShowCrew, VenueSelect } from '../components/ui';
import { db } from '../db';
import { campgrounds, myCamp } from '../lib/camps';
import { isFull } from '../lib/live';
import { splitName } from '../lib/profile';
import { encodePin, campAt, nearestNode, newId } from '../lib/share';
import { isDark } from '../lib/time';
import { removePin, saveSettings, useApp } from '../state';
import type { LonLat, Pin } from '../types';

export function Pins({ onScan }: { onScan: () => void }) {
  const { data, pins, foodPins, routeAt, now, venues, say, live, lobby, plans, settings } = useApp();
  const from = (p: Pin) => splitName(plans.find((x) => x.member.id === p.by)?.member.name ?? 'your crew').name;
  const [spot, setSpot] = useState<LonLat | null>(null);
  const [label, setLabel] = useState('Meet here');
  const [showCrew, setShowCrew] = useState(false);
  const camps = useMemo(() => campgrounds(data), [data]);
  const camp = useMemo(() => myCamp(settings, pins, data), [settings, pins, data]);
  const [placing, setPlacing] = useState(false); // you chose a campground, and your tent comes next
  const place = (at: LonLat) => {
    setLabel(placing || campAt(at, data) ? 'Our camp' : 'Meet here');
    setShowCrew(false);
    setSpot(at);
  };
  const where = (at: LonLat) => {
    const name = campAt(at, data);
    return name ? `, in ${name}` : '';
  };
  const showCamping = (camping: boolean) => {
    setPlacing(false);
    return saveSettings({ camping });
  };
  const [sharing, setSharing] = useState<Pin | null>(null);
  const [to, setTo] = useState('amphi');
  const [opened, setOpened] = useState<Pin | null>(null);
  const remove = async (p: Pin) => {
    await removePin(p);
    setOpened(null);
    say(p.by ? `${p.label} is gone from your phone. ${from(p)} still has it.` : `${p.label} deleted.`);
  };
  const about = (p: Pin) => {
    const route = routeAt(p.nodeId, to, now);
    return <p><b>{p.label}</b>{p.by && ` from ${from(p)}`}{where(p.at)}. {route ? `${route.minutes} min to ${venues.get(to)!.name} from the nearest path.` : `Walking time to ${venues.get(to)!.name} isn’t known.`}</p>;
  };
  const buttons = (p: Pin) => (
    <div className="flex gap-2">
      <button className="btn grow" onClick={() => (setOpened(null), setSharing(p))}>Share</button>
      <button className="btn grow" onClick={() => remove(p)}>{p.by ? 'Remove' : 'Delete'}</button>
    </div>
  );
  const full = isFull([...pins, ...foodPins], lobby.id);
  const save = async () => {
    const pin: Pin = { id: newId(), label: label.trim(), at: spot!, nodeId: nearestNode(spot!, data), createdAt: Date.now(), ...(live && showCrew && { lobbyId: lobby.id }) };
    await db.pins.put(pin);
    setSpot(null);
    if (pin.lobbyId) say(`${lobby.name} will see ${pin.label} when you have internet.`);
    else setSharing(pin);
    if (placing || campAt(pin.at, data)) await showCamping(false); // camp is set, so back to the festival zone
  };
  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
      <section className="space-y-3">
        <p className="text-lg font-semibold" role="status">{placing ? 'Now tap where your tent is.' : 'Tap the map to add a pin. Tap a pin to share or delete it.'}</p>
        <label className="block"><span className="mb-1 block font-semibold">Where are you camped?</span>
          <select id="camp" className="field" value={camp?.id ?? ''} onChange={async (e) => {
            const chosen = e.target.value; // the menu shows the old choice again while this saves
            await saveSettings({ camp: chosen, camping: true });
            setPlacing(Boolean(chosen));
          }}>
            <option value="">Show every campground</option>
            {camps.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
          </select></label>
        <MapView data={data} dark={isDark(now)} pins={pins} onTap={place} onPin={setOpened} camping={settings.camping ?? false} camp={camp} onCamping={showCamping} focus={placing ? camp?.ring : null} className="-mx-4 h-[min(50dvh,34rem)] lg:mx-0 lg:h-[calc(100dvh-14rem)] lg:min-h-96 lg:rounded-2xl" />
      </section>
      <aside className="space-y-4">
        <h2 className="text-2xl">Your pins</h2>
        {pins.length > 0 ? (
          <>
            <label className="block"><span className="mb-1 block font-semibold">Walk from each pin to</span><VenueSelect id="pin-to" value={to} onChange={setTo} /></label>
            <ul>
              {pins.map((p) => (
                  <li key={p.id} className="space-y-2 border-t border-line py-3">
                    {about(p)}
                    {buttons(p)}
                    {live && !p.by && (
                      <ShowCrew name={lobby.name} on={p.lobbyId === lobby.id} full={full} onChange={(on) => db.pins.update(p.id, { lobbyId: on ? lobby.id : undefined })} />
                    )}
                  </li>
              ))}
            </ul>
          </>
        ) : <p className="text-soft">No pins yet. They stay on this phone unless you share one.</p>}
        {settings.hiddenPins && settings.hiddenPins.length > 0 && <button className="btn w-full" onClick={() => saveSettings({ hiddenPins: [] })}>Bring back removed crew pins</button>}
        <button className="btn w-full" onClick={onScan}>Scan or paste a pin</button>
      </aside>
      {spot && (
        <Sheet title="Name this pin" onClose={() => setSpot(null)}>
          <form className="space-y-4" onSubmit={(e) => (e.preventDefault(), save())}>
            {campAt(spot, data) && <p>This spot is in {campAt(spot, data)}.</p>}
            <input id="pin-label" aria-label="Pin name" className="field" maxLength={24} value={label} onChange={(e) => setLabel(e.target.value)} />
            {live && <ShowCrew name={lobby.name} on={showCrew} onChange={setShowCrew} full={full} />}
            <button className="btn btn-main w-full" disabled={!label.trim()}>Save pin</button>
          </form>
        </Sheet>
      )}
      {opened && <Sheet title={opened.label} onClose={() => setOpened(null)}>{about(opened)}{buttons(opened)}</Sheet>}
      {sharing && <Sheet title={sharing.label} onClose={() => setSharing(null)}><ShareCode code={encodePin(sharing)} level="M" /></Sheet>}
    </div>
  );
}
