import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { QuestPlace } from '../lib/quest';

// The map is the quest makers' artwork, so the file is not in the repository. Without it, the app leaves the map out.
const files = import.meta.glob<string>('../data/quest-map.webp', { eager: true, query: '?url', import: 'default' });
export const QUEST_MAP = Object.values(files)[0];

const CLOSE_UP = 3.2;
const CLOSEST = 6;
const keepIn = (zoom: number) => Math.min(CLOSEST, Math.max(1, zoom));

/** The quest's own map. It scrolls inside its frame, and zooms by pinch, tap or button. */
export function QuestMap({ target }: { target: { place: QuestPlace } | null }) {
  const box = useRef<HTMLDivElement>(null);
  const [zoom, setZoom] = useState(1);
  const live = useRef(1);
  /** The spot on the map (0 to 1) to hold at a point in the frame (pixels) once the new size is drawn. */
  const hold = useRef<{ at: readonly [number, number]; x: number; y: number } | null>(null);

  const zoomTo = (next: number, at: readonly [number, number], x: number, y: number) => {
    hold.current = { at, x, y };
    live.current = keepIn(next);
    setZoom(live.current);
    place();
  };
  const place = () => {
    const b = box.current, h = hold.current;
    if (!b || !h) return;
    const map = b.firstElementChild as HTMLElement;
    map.style.width = `${live.current * 100}%`;
    b.scrollLeft = h.at[0] * map.offsetWidth - h.x;
    b.scrollTop = h.at[1] * map.offsetHeight - h.y;
  };
  useLayoutEffect(place, [zoom]);

  const under = (x: number, y: number) => {
    const b = box.current!, map = b.firstElementChild as HTMLElement;
    return [(b.scrollLeft + x) / map.offsetWidth, (b.scrollTop + y) / map.offsetHeight] as const;
  };
  const middle = (next: number) => {
    const b = box.current!, x = b.clientWidth / 2, y = b.clientHeight / 2;
    zoomTo(next, under(x, y), x, y);
  };

  useEffect(() => {
    const b = box.current!;
    if (target) zoomTo(CLOSE_UP, target.place.at, b.clientWidth / 2, b.clientHeight / 2);
  }, [target]);

  // React listens to touches passively, which would let the phone zoom the whole page instead.
  useEffect(() => {
    const b = box.current!;
    let start: { apart: number; zoom: number; at: readonly [number, number] } | null = null;
    const read = (e: TouchEvent) => {
      const [p, q] = [e.touches[0]!, e.touches[1]!], r = b.getBoundingClientRect();
      return { apart: Math.hypot(p.clientX - q.clientX, p.clientY - q.clientY), x: (p.clientX + q.clientX) / 2 - r.left, y: (p.clientY + q.clientY) / 2 - r.top };
    };
    const down = (e: TouchEvent) => {
      if (e.touches.length !== 2) return void (start = null);
      const { apart, x, y } = read(e);
      start = { apart, zoom: live.current, at: under(x, y) };
    };
    const move = (e: TouchEvent) => {
      if (e.touches.length !== 2 || !start) return;
      e.preventDefault();
      const { apart, x, y } = read(e);
      zoomTo((start.zoom * apart) / Math.max(1, start.apart), start.at, x, y);
    };
    b.addEventListener('touchstart', down, { passive: true });
    b.addEventListener('touchmove', move, { passive: false });
    b.addEventListener('touchend', down, { passive: true });
    return () => {
      b.removeEventListener('touchstart', down);
      b.removeEventListener('touchmove', move);
      b.removeEventListener('touchend', down);
    };
  }, []);

  return (
    <div className="relative -mx-4 lg:mx-0">
      <div ref={box} tabIndex={0} role="region" aria-label="Quest map" className="h-[min(72dvh,142vw)] touch-pan-x touch-pan-y overflow-auto bg-[#eed9b5] lg:h-[70dvh] lg:rounded-2xl"
        onClick={(e) => {
          if (live.current > 1) return;
          const r = box.current!.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
          zoomTo(CLOSE_UP, under(x, y), x, y);
        }}>
        <div className="relative" style={{ width: `${zoom * 100}%` }}>
          <img src={QUEST_MAP} width={2000} height={2840} draggable={false} className="block h-auto w-full" alt="The Known Lands of Woodfordia, a hand-drawn map with the five guilds, Hoarder’s Hall, the Archive and the Arena." />
          {target && <span className="pointer-events-none absolute size-11 -translate-x-1/2 -translate-y-1/2 rounded-full border-4 border-[#b3123f]" style={{ left: `${target.place.at[0] * 100}%`, top: `${target.place.at[1] * 100}%` }} />}
        </div>
      </div>
      <div className="absolute bottom-3 right-3 flex gap-2">
        <button className="btn size-12 p-0 text-2xl" aria-label="Zoom out" disabled={zoom <= 1} onClick={() => middle(live.current / 1.6)}>−</button>
        <button className="btn size-12 p-0 text-2xl" aria-label="Zoom in" disabled={zoom >= CLOSEST} onClick={() => middle(live.current * 1.6)}>+</button>
      </div>
    </div>
  );
}
