import { Choice, Sheet } from '../components/ui';
import { db } from '../db';
import { LIVE_URL, SAMPLE, leaveLobby, saveSettings, sendGoodbyes, useApp } from '../state';
import { CHECK_INS_END } from '../lib/checkins';
import { CLOSED, GUEST } from '../lib/closed';
import { stepsAreMapped } from '../lib/graph';
import { Version } from '../components/Version';
import { useState } from 'react';

export function SettingsSheet({ onClose }: { onClose: () => void }) {
  const app = useApp();
  const { settings: s } = app;
  const steps = stepsAreMapped(app.data.edges);
  const [sure, setSure] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const leave = async () => (onClose(), await leaveLobby(app));
  if (leaving) return (
    <Sheet title={`Leave ${app.lobby.name}?`} onClose={() => setLeaving(false)}>
      {CLOSED ? <p>The app has closed, so you can’t come back or join another crew. You won’t be able to look back at your picks or pins.</p> : <>
        <p>Your picks and your own bookings stay on this phone, and come with you to your next crew.</p>
        <p>Pins and bookings your crew sent you are removed. To come back, you’ll need their code.</p>
      </>}
      <button className="btn btn-main w-full" onClick={() => setLeaving(false)}>Stay</button>
      <button className="btn w-full" onClick={leave}>Leave crew</button>
    </Sheet>
  );
  return (
    <Sheet title="Walking and display" onClose={onClose}>
      <Choice label="Ground today" value={s.ground} onChange={(ground) => saveSettings({ ground })} options={[['dry', 'Dry'], ['damp', 'Damp'], ['muddy', 'Muddy']]} />
      <Choice label="Pace" value={s.pace} onChange={(pace) => saveSettings({ pace })} options={[['easy', 'Easy, or with kids'], ['steady', 'Steady'], ['brisk', 'Brisk']]} />
      <Choice label="Spare time to keep after each walk" value={s.bufferMin} onChange={(bufferMin) => saveSettings({ bufferMin })} options={[[0, 'None'], [5, '5 min'], [10, '10 min'], [15, '15 min']]} />
      <label className={`flex min-h-11 items-center gap-3 font-semibold ${steps ? '' : 'opacity-60'}`}>
        <input id="step-free" type="checkbox" className="size-6 accent-brand" disabled={!steps} checked={steps && s.stepFreeOnly} onChange={(e) => saveSettings({ stepFreeOnly: e.target.checked })} />
        Only step-free paths
      </label>
      <Choice label="Screen" value={s.theme} onChange={(theme) => saveSettings({ theme })} options={[['auto', 'Black after 7 pm'], ['day', 'Day'], ['night', 'Night']]} />
      {LIVE_URL && app.lobby.key && app.now < CHECK_INS_END && (
        <label className="flex min-h-11 items-center gap-3 font-semibold">
          <input id="live" type="checkbox" className="size-6 accent-brand" checked={s.live !== false} onChange={(e) => saveSettings({ live: e.target.checked })} />
          Live updates. If you turn this off, your crew keeps what they last got
        </label>
      )}
      <p className="text-soft">Walks follow the lanes on the printed festival map. It doesn’t show hills, lights or steps, so {steps ? 'some paths are unchecked' : 'step-free routes are off until someone checks the paths'}. After dark, times allow for unlit paths. Accessible shuttles and buggies: ask at INFOlogy.</p>
      <div className="border-t border-line pt-4"><Version /></div>
      <div className="flex gap-2 border-t border-line pt-4">
        {app.lobby.id !== GUEST && <button className="btn grow" onClick={() => (app.lobby.id === SAMPLE ? leave() : setLeaving(true))}>Leave crew</button>}
        <button className={`btn grow ${sure ? 'btn-main' : ''}`} onClick={async () => {
          if (!sure) return setSure(true);
          if (app.lobby.id !== GUEST) await leaveLobby(app);
          await Promise.race([sendGoodbyes().catch(() => undefined), new Promise((done) => setTimeout(done, 3000))]);
          await db.delete();
          location.reload();
        }}>{sure ? 'Tap again to delete' : 'Delete my data'}</button>
      </div>
    </Sheet>
  );
}
