import type { LonLat } from '../types';

export interface Fix {
  at: LonLat;
  accuracyM: number;
  time: number;
}

type Locator = Pick<Geolocation, 'getCurrentPosition'>;

/**
 * One location reading a minute rather than a continuous watch, to save battery. It skips readings
 * while the screen is off, and stops by itself after ten minutes. Nothing is stored or sent.
 */
export function pollGps(
  geo: Locator,
  onFix: (f: Fix) => void,
  onStop: (why: 'denied' | 'timeout') => void,
  { everyMs = 60_000, forMs = 600_000, visible = () => document.visibilityState === 'visible' } = {},
) {
  let stopped = false;
  const started = Date.now();
  const stop = () => {
    stopped = true;
    clearInterval(timer);
  };
  const read = () => {
    if (Date.now() - started >= forMs) {
      stop();
      return onStop('timeout');
    }
    if (!visible()) return;
    geo.getCurrentPosition(
      (p) => !stopped && onFix({ at: [p.coords.longitude, p.coords.latitude], accuracyM: p.coords.accuracy, time: p.timestamp }),
      (e) => {
        if (e.code !== 1 || stopped) return; // a missed reading is fine, a refusal is final
        stop();
        onStop('denied');
      },
      { enableHighAccuracy: false, maximumAge: everyMs / 2, timeout: 20_000 },
    );
  };
  const timer = setInterval(read, everyMs);
  read();
  return stop;
}
