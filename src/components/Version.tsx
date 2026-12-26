import { useState } from 'react';
import { lookForUpdate, updateNow, useUpdate, versionName } from '../lib/update';

const KEEPS = 'Your picks, pins and bookings stay on this phone.';

/** Shown at the top of every screen while a newer version is waiting. */
export function UpdateBar() {
  const state = useUpdate();
  if (state === 'latest') return null;
  return (
    <div role="status" className="flex items-center gap-3 border-b border-line bg-ink px-4 py-2 text-bg">
      <p className="min-w-0 grow">
        {state === 'found' && <><b>There’s a newer version.</b> {KEEPS}</>}
        {state === 'updating' && <><b>Downloading the new version.</b> Keep the app open. It restarts by itself.</>}
        {state === 'failed' && <><b>The new version didn’t finish downloading.</b> This one still works. Try again with better internet.</>}
      </p>
      {state !== 'updating' && <button className="min-h-11 shrink-0 rounded-lg bg-bg px-4 font-bold text-ink" onClick={updateNow}>{state === 'found' ? 'Update now' : 'Try again'}</button>}
    </div>
  );
}

const SAY = { newer: 'There’s a newer version. Tap Update now at the top.', same: 'You have the newest version.', offline: 'Couldn’t check. Try again when you have internet.' };

/** Which version this phone is running, and a way to check for another. */
export function Version() {
  const [answer, setAnswer] = useState('');
  if (__PREVIEW__) return null;
  return (
    <div className="space-y-2 text-center">
      <p>Version: <b>{versionName(__BUILD__)}</b></p>
      <button className="btn w-full" onClick={async () => {
        setAnswer('Checking…');
        setAnswer(SAY[await lookForUpdate()]);
      }}>Check for an update</button>
      <p role="status">{answer}</p>
    </div>
  );
}
