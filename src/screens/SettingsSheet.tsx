import { Choice, Sheet } from '../components/ui';
import { db } from '../db';
import { leaveLobby, saveSettings, useApp } from '../state';
import { useState } from 'react';

export function SettingsSheet({ onClose }: { onClose: () => void }) {
  const app = useApp();
  const { settings: s } = app;
  const [sure, setSure] = useState(false);
  return (
    <Sheet title="Walking and display" onClose={onClose}>
      <Choice label="Ground today" value={s.ground} onChange={(ground) => saveSettings({ ground })} options={[['dry', 'Dry'], ['damp', 'Damp'], ['muddy', 'Muddy']]} />
      <Choice label="Pace" value={s.pace} onChange={(pace) => saveSettings({ pace })} options={[['easy', 'Easy, or with kids'], ['steady', 'Steady'], ['brisk', 'Brisk']]} />
      <Choice label="Spare time to keep after each walk" value={s.bufferMin} onChange={(bufferMin) => saveSettings({ bufferMin })} options={[[0, 'None'], [5, '5 min'], [10, '10 min'], [15, '15 min']]} />
      <label className="flex min-h-11 items-center gap-3 font-semibold">
        <input id="step-free" type="checkbox" className="size-6 accent-brand" checked={s.stepFreeOnly} onChange={(e) => saveSettings({ stepFreeOnly: e.target.checked })} />
        Only step-free paths
      </label>
      <Choice label="Screen" value={s.theme} onChange={(theme) => saveSettings({ theme })} options={[['auto', 'Black after 7 pm'], ['day', 'Day'], ['night', 'Night']]} />
      <p className="text-soft">Step-free paths, slopes and lighting are placeholders in this sample map. Don’t rely on them at the festival yet.</p>
      <div className="flex gap-2 border-t border-line pt-4">
        <button className="btn grow" onClick={async () => (onClose(), await leaveLobby(app))}>Leave crew</button>
        <button className={`btn grow ${sure ? 'btn-main' : ''}`} onClick={async () => {
          if (!sure) return setSure(true);
          await db.delete();
          location.reload();
        }}>{sure ? 'Tap again to delete' : 'Delete my data'}</button>
      </div>
    </Sheet>
  );
}
