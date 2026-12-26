import { useSyncExternalStore } from 'react';
import { clock, dayLabel } from './time';

/** Says when a version was published, such as "26 Dec, 10:54 am". */
export function versionName(build: string) {
  const ms = Date.parse(build);
  return `${dayLabel(new Date(ms + 10 * 36e5).toISOString().slice(0, 10)).date}, ${clock(ms)}`;
}

/**
 * latest: nothing newer is known. found: there is a newer version, and it may still be downloading.
 * updating: you asked for it now. failed: it didn't arrive in time.
 */
export type UpdateState = 'latest' | 'found' | 'updating' | 'failed';

const LOOK_AGAIN_MS = 10 * 6e4;
const GIVE_UP_MS = 9e4;
let state: UpdateState = 'latest';
let arrived = false; // the new version is on the phone, and only needs the page to reload
const ears = new Set<() => void>();
const set = (next: UpdateState) => {
  state = next;
  for (const tell of ears) tell();
};
export const useUpdate = () => useSyncExternalStore((tell) => (ears.add(tell), () => void ears.delete(tell)), () => state);

const REOPENED_MS = 5 * 6e4;
const busy = () => document.querySelector('dialog[open]') || document.activeElement?.matches('input');
let left: number | null = null; // when the app went off screen
/** Only when you ask, or when you come back after a while. Never under someone who is reading. */
const move = (reopened = false) => {
  if (arrived && (state === 'updating' || (reopened && !busy()))) location.reload();
};

/** Asks the website which version it has, going around every saved copy. Without internet nothing happens. */
export async function lookForUpdate(): Promise<'newer' | 'same' | 'offline'> {
  try {
    const r = await fetch(`./version.json?${Date.now()}`, { cache: 'no-store', signal: AbortSignal.timeout(15_000) });
    const { build } = (await r.json()) as { build: string };
    if (!(Date.parse(build) > Date.parse(__BUILD__))) return 'same';
  } catch {
    return 'offline';
  }
  if (state === 'latest') set('found');
  void navigator.serviceWorker?.getRegistration().then((r) => r?.update()).catch(() => undefined);
  return 'newer';
}

/** Moves to the new version even if a sheet is open. Only the page reloads: what you saved is kept elsewhere and stays. */
export async function updateNow() {
  set('updating');
  if (arrived) return move();
  setTimeout(() => state === 'updating' && set('failed'), GIVE_UP_MS);
  try {
    const r = await navigator.serviceWorker.getRegistration();
    await r!.update();
    // Nothing on its way means the new version is already here, and this page is the only old part.
    if (!r!.installing && !r!.waiting) location.reload();
  } catch {
    set('failed');
  }
}

/** Phones keep an installed app open for days, so it looks on opening, on coming back, and every ten minutes. */
export function keepUpToDate() {
  const sw = navigator.serviceWorker;
  if (!sw) return;
  if (sw.controller) sw.addEventListener('controllerchange', () => {
    arrived = true;
    if (state === 'latest' || state === 'failed') set('found');
    move();
  });
  const look = () => document.hidden || void lookForUpdate();
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) return void (left = Date.now());
    move(left !== null && Date.now() - left >= REOPENED_MS); // a quick look at another app, or choosing a photo, doesn't count
    look();
  });
  addEventListener('online', look);
  setInterval(look, LOOK_AGAIN_MS);
  look();
}
