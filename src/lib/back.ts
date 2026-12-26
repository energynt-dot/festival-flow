import { useEffect, useRef } from 'react';

// The phone's Back button closes what is open, then goes back to the Lobby, and only then leaves
// the app. Each thing Back can close adds one entry to the browser's history.

interface Layer { close: () => void }

/** Kept apart from React and the browser so it can be tested. */
export function makeBack(history: Pick<History, 'state' | 'pushState' | 'go'>, later: (f: () => void) => void) {
  const layers: Layer[] = [];
  const at = () => (history.state as { layer?: number } | null)?.layer ?? 0;
  let depth = at(); // above zero after a reload, when nothing is open any more
  let moving = false; // the browser goes back a moment after it is asked
  let planned = false;

  const settle = () => {
    planned = false;
    if (moving) return;
    if (layers.length < depth) {
      moving = true;
      history.go(layers.length - depth);
    } else while (depth < layers.length) history.pushState({ layer: ++depth }, '');
  };
  // Waits a moment, so one sheet replaced by another changes nothing.
  const plan = () => {
    if (planned) return;
    planned = true;
    later(settle);
  };
  return {
    add(layer: Layer) {
      layers.push(layer);
      plan();
      return () => {
        const i = layers.indexOf(layer);
        if (i < 0) return;
        layers.splice(i, 1);
        plan();
      };
    },
    /** The browser moved: by Back, by a link opening, or because we asked. */
    moved() {
      const asked = moving;
      moving = false;
      depth = at();
      if (!asked) while (layers.length > depth) layers.pop()!.close();
      plan();
    },
    plan,
  };
}

const back = typeof window === 'undefined' ? null : makeBack(window.history, (f) => setTimeout(f, 0));
if (back) {
  history.scrollRestoration = 'manual'; // closing a sheet goes back, which must not undo a scroll to the map
  addEventListener('popstate', back.moved);
  back.plan();
}

/** While `open`, the phone's Back button calls `close`. */
export function useBack(open: boolean, close: () => void) {
  const latest = useRef(close);
  latest.current = close;
  useEffect(() => (open ? back?.add({ close: () => latest.current() }) : undefined), [open]);
}
