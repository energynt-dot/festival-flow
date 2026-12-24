/**
 * Moves to a new version of the app as soon as it has downloaded. Phones keep an installed app open
 * for days, so it also looks for one each time you come back. Without signal nothing happens.
 */
export function keepUpToDate() {
  const sw = navigator.serviceWorker;
  if (!sw) return;
  let ready = false;
  const busy = () => document.querySelector('dialog[open]') || document.activeElement?.matches('input, select');
  const move = () => ready && (document.hidden || !busy()) && location.reload();
  if (sw.controller) sw.addEventListener('controllerchange', () => ((ready = true), move()));
  document.addEventListener('visibilitychange', () => {
    move();
    if (!document.hidden) sw.getRegistration().then((r) => r?.update()).catch(() => undefined);
  });
}
