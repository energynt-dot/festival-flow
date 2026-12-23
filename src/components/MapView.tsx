import { type PointerEvent as ReactPointerEvent, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { FestivalData, LonLat, Pin, Venue } from '../types';
import { type Point, type View, frame } from '../lib/viewport';
import { Icon, kindPath } from './icons';

export interface Trace { key: string; colour: number; line: LonLat[]; broken: boolean; shift: number }
export interface Marker { key: string; at: LonLat; colour: number; label: string; warn?: boolean }

interface Props {
  data: FestivalData;
  dark: boolean;
  traces?: Trace[];
  /** Numbered stops, drawn under their venue. */
  stops?: Marker[];
  /** Crew members at the chosen time. */
  people?: Marker[];
  pins?: Pin[];
  me?: LonLat | null;
  onTap?: (at: LonLat) => void;
  className?: string;
}

const M = 111_320;
const NONE: never[] = [];
const MAX_ZOOM = 8;
/** Pixels a finger can wander and still count as a tap. */
const TAP_SLOP = 8;

export function MapView({ data, dark, traces = NONE, stops = NONE, people = NONE, pins = NONE, me, onTap, className = '' }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 360, h: 420 });
  const [view, setView] = useState<View>({ zoom: 1, cx: null, cy: 0 });

  useEffect(() => {
    const ro = new ResizeObserver(([e]) => e!.contentRect.width && setSize({ w: e!.contentRect.width, h: e!.contentRect.height }));
    ro.observe(box.current!);
    return () => ro.disconnect();
  }, []);

  // Longitude and latitude to metres from the top left of the site.
  const { xy, back, W, H } = useMemo(() => {
    const pts = data.areas.flatMap((a) => a.ring);
    const [west, east] = [Math.min(...pts.map((p) => p[0])), Math.max(...pts.map((p) => p[0]))];
    const [south, north] = [Math.min(...pts.map((p) => p[1])), Math.max(...pts.map((p) => p[1]))];
    const kx = M * Math.cos((north * Math.PI) / 180);
    return {
      xy: (p: LonLat) => [(p[0] - west) * kx, (north - p[1]) * M] as const,
      back: (x: number, y: number): LonLat => [west + x / kx, north - y / M],
      W: (east - west) * kx,
      H: (north - south) * M,
    };
  }, [data]);

  const { k, left, top, vw, vh, zoom } = frame(view, size, W, H);

  // While fingers are down, the drawn map is only moved and stretched, which a phone can do smoothly.
  // It is redrawn at the new size, with its names laid out afresh, once they lift.
  const svg = useRef<SVGSVGElement>(null);
  const live = useRef<View | null>(null);
  const fingers = useRef(new Map<number, Point>());
  const travel = useRef(0);
  const lastTap = useRef({ time: 0, x: 0, y: 0 });
  const settle = useRef<ReturnType<typeof setTimeout>>(undefined);

  /** Zooms by `by` while keeping the place under `from` under `to`. Both are pixels from the map's corner. */
  const nudge = (from: Point, to: Point, by: number) => {
    const now = frame(live.current ?? view, size, W, H);
    const next = Math.max(1, Math.min(MAX_ZOOM, now.zoom * by));
    const k2 = (now.k * now.zoom) / next;
    const [x, y] = [now.left + from.x * now.k, now.top + from.y * now.k];
    live.current = { zoom: next, cx: x - to.x * k2 + (size.w * k2) / 2, cy: y - to.y * k2 + (size.h * k2) / 2 };
    const f = frame(live.current, size, W, H);
    svg.current!.style.transform = `translate(${(left - f.left) / f.k}px, ${(top - f.top) / f.k}px) scale(${k / f.k})`;
  };
  const redraw = () => {
    clearTimeout(settle.current);
    if (!live.current) return;
    const f = frame(live.current, size, W, H);
    live.current = null;
    setView({ zoom: f.zoom, cx: f.left + f.vw / 2, cy: f.top + f.vh / 2 });
  };
  useLayoutEffect(() => {
    if (!live.current) svg.current!.style.transform = '';
  }, [view]);
  useEffect(() => () => clearTimeout(settle.current), []);

  const middle = { x: size.w / 2, y: size.h / 2 };
  const step = (by: number) => (nudge(middle, middle, by), redraw());
  const spot = (e: { clientX: number; clientY: number }): Point => {
    const r = box.current!.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };
  /** The point between the fingers, and how far apart they are. */
  const grip = () => {
    const [a, b] = [...fingers.current.values()];
    return b ? { at: { x: (a!.x + b.x) / 2, y: (a!.y + b.y) / 2 }, apart: Math.hypot(a!.x - b.x, a!.y - b.y) } : { at: a!, apart: 0 };
  };

  const down = (e: ReactPointerEvent) => {
    if (fingers.current.size >= 2) return;
    if (!fingers.current.size) travel.current = 0;
    else travel.current = 99; // two fingers are never a tap
    fingers.current.set(e.pointerId, spot(e));
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const move = (e: ReactPointerEvent) => {
    if (!fingers.current.has(e.pointerId)) return;
    const was = grip();
    fingers.current.set(e.pointerId, spot(e));
    const is = grip();
    travel.current += Math.hypot(is.at.x - was.at.x, is.at.y - was.at.y);
    if (travel.current >= TAP_SLOP) nudge(was.at, is.at, was.apart > 20 && is.apart > 20 ? is.apart / was.apart : 1);
  };
  const up = (e: ReactPointerEvent) => {
    if (!fingers.current.delete(e.pointerId) || fingers.current.size) return;
    redraw();
    if (travel.current >= TAP_SLOP || e.type === 'pointercancel') return;
    const at = spot(e);
    if (onTap) return onTap(back(left + at.x * k, top + at.y * k));
    const again = e.timeStamp - lastTap.current.time < 350 && Math.hypot(at.x - lastTap.current.x, at.y - lastTap.current.y) < 30;
    lastTap.current = again ? { time: 0, x: 0, y: 0 } : { time: e.timeStamp, ...at };
    if (again) (nudge(at, at, 2), redraw());
  };

  // React's own wheel handler can't stop the page scrolling, so this one is added by hand.
  const wheel = useRef<(e: WheelEvent) => void>(() => {});
  wheel.current = (e) => {
    e.preventDefault();
    const at = spot(e);
    nudge(at, at, Math.exp(-Math.max(-60, Math.min(60, e.deltaY)) / 250));
    clearTimeout(settle.current);
    settle.current = setTimeout(redraw, 150);
  };
  useEffect(() => {
    const el = box.current!;
    const listen = (e: WheelEvent) => wheel.current(e);
    el.addEventListener('wheel', listen, { passive: false });
    return () => el.removeEventListener('wheel', listen);
  }, []);

  const path = (line: LonLat[]) => line.map((p, i) => `${i ? 'L' : 'M'}${xy(p).map((n) => n.toFixed(1)).join(' ')}`).join('');
  const px = (n: number) => n * k;
  const text = { fontSize: px(13), fontWeight: 650, fill: 'var(--ink)', stroke: 'var(--halo)', strokeWidth: px(3.5), paintOrder: 'stroke', strokeLinejoin: 'round' as const };

  // One marker per spot. Names are placed one by one, most useful first, and left out where they
  // would cover something. Zooming in makes room for the rest.
  const spots = useMemo(() => {
    const seen = new Map<string, { v: Venue; name: string; x: number; y: number; r: number; mine: Marker[] }>();
    for (const v of data.venues) {
      if (!v.at || seen.has(v.at.join())) continue;
      const [x, y] = xy(v.at);
      const mine = stops.filter((s) => s.at.join() === v.at!.join());
      seen.set(v.at.join(), { v, name: v.mapLabel ?? v.name.replace(' (Tinlids)', ''), x, y, r: v.big || mine.length || zoom >= 2 ? 11 : 5, mine });
    }
    const list = [...seen.values()].sort((a, b) => +!!b.mine.length - +!!a.mine.length || +b.v.big - +a.v.big);
    type Box = [number, number, number, number];
    const hits = ([x0, y0, x1, y1]: Box) => taken.some((t) => x0 < t[2] && t[0] < x1 && y0 < t[3] && t[1] < y1);
    const taken: Box[] = list.filter((s) => s.r > 8).flatMap(({ x, y, r, mine }): Box[] => [
      [x - r * k, y - r * k, x + r * k, y + r * k],
      ...(mine.length ? [[x - mine.length * 10.5 * k, y + r * k, x + mine.length * 10.5 * k, y + (r + 20) * k] as Box] : []),
    ]);
    return list.flatMap((spot) => {
      const { x, y, r, name, mine } = spot;
      if (r <= 8) {
        const dot: Box = [x - r * k, y - r * k, x + r * k, y + r * k];
        if (hits(dot)) return []; // hidden until you zoom in
        taken.push(dot);
      }
      const w = (name.length * 7 + 4) * k;
      const gap = (r + 4) * k;
      const places = [
        { x, y: y - gap, anchor: 'middle', box: [x - w / 2, y - gap - 12 * k, x + w / 2, y - gap + 3 * k] },
        { x, y: y + gap + 10 * k, anchor: 'middle', box: [x - w / 2, y + gap - 2 * k, x + w / 2, y + gap + 13 * k] },
        { x: x + gap, y: y + 4.5 * k, anchor: 'start', box: [x + gap, y - 7 * k, x + gap + w, y + 8 * k] },
        { x: x - gap, y: y + 4.5 * k, anchor: 'end', box: [x - gap - w, y - 7 * k, x - gap, y + 8 * k] },
      ] as { x: number; y: number; anchor: 'middle' | 'start' | 'end'; box: Box }[];
      const label = places.find(({ box }, i) => !(i === 1 && mine.length) && box[0] > -30 * k && box[2] < W + 30 * k && box[1] > 0 && box[3] < H && !hits(box));
      if (label) taken.push(label.box);
      return [{ ...spot, label }];
    });
  }, [data, stops, xy, k, W, H, zoom]);

  return (
    <div ref={box} className={`relative overflow-hidden bg-bg ${className}`}>
      <svg
        ref={svg}
        width={size.w} height={size.h} viewBox={`${left} ${top} ${vw} ${vh}`}
        className="absolute inset-0 origin-top-left touch-none select-none overflow-visible"
        role="img" aria-label="Festival map"
        onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}
      >
        {data.areas.map((a) => <path key={a.id} d={`${path(a.ring)}Z`} fill={`var(--map-${a.kind})`} />)}
        {data.edges.map((e) => <path key={e.id} d={path(e.line)} fill="none" stroke="var(--map-edge)" strokeWidth={px(e.kind === 'door' ? 3.5 : 6)} strokeLinecap="round" />)}
        {data.edges.map((e) => (
          <path key={e.id} d={path(e.line)} fill="none" stroke="var(--map-path)" strokeWidth={px(e.kind === 'door' ? 1.5 : 4)} strokeLinecap="round"
            opacity={dark && e.lit === false ? 0.5 : 1} strokeDasharray={e.stepFree !== false ? undefined : `${px(1)} ${px(6)}`} />
        ))}
        {traces.map((t) => (
          <path key={t.key} d={path(t.line)} transform={`translate(${px(t.shift)} ${px(t.shift)})`} fill="none" stroke={`var(--m${t.colour})`}
            strokeWidth={px(5)} strokeLinecap="round" strokeLinejoin="round" strokeDasharray={t.broken ? `${px(2)} ${px(9)}` : undefined} />
        ))}
        {spots.map(({ v, name, x, y, r, mine, label }) => (
          <g key={v.id}>
            <circle cx={x} cy={y} r={px(r)} fill="var(--ink)" stroke="var(--halo)" strokeWidth={px(1.5)} />
            {r > 8 && <path d={kindPath(v.kind)} transform={`translate(${x - px(7)} ${y - px(7)}) scale(${px(14) / 24})`} fill="none" stroke="var(--bg)" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" />}
            {label && <text x={label.x} y={label.y} textAnchor={label.anchor} {...text}>{name}</text>}
            {mine.map((s, i) => {
              const cx = x + px((i - (mine.length - 1) / 2) * 21);
              const cy = y + px(r + 10);
              return (
                <g key={s.key}>
                  <circle cx={cx} cy={cy} r={px(10)} fill={s.warn ? 'var(--warn)' : `var(--m${s.colour})`} stroke="var(--halo)" strokeWidth={px(1.5)} />
                  <text x={cx} y={cy + px(4.5)} textAnchor="middle" fontSize={px(13)} fontWeight={800} fill={s.warn ? 'var(--on-warn)' : 'var(--on-m)'}>{s.label}</text>
                </g>
              );
            })}
          </g>
        ))}
        {pins.map((p) => {
          const [x, y] = xy(p.at);
          return (
            <g key={p.id}>
              <path d="M0 0C-3-5-8-9-8-15a8 8 0 1 1 16 0c0 6-5 10-8 15z" transform={`translate(${x} ${y}) scale(${k})`} fill="var(--warn)" stroke="#000" strokeWidth={1.5} />
              <text x={x} y={y + px(14)} textAnchor="middle" {...text}>{p.label}</text>
            </g>
          );
        })}
        {me && <circle cx={xy(me)[0]} cy={xy(me)[1]} r={px(8)} fill="#1a8cff" stroke="#fff" strokeWidth={px(3)} />}
        {people.map((p) => {
          const [x, y] = xy(p.at);
          const near = people.filter((q) => Math.hypot(xy(q.at)[0] - x, xy(q.at)[1] - y) < px(12));
          const cx = x + px((near.indexOf(p) - (near.length - 1) / 2) * 25);
          return (
            <g key={p.key}>
              <circle cx={cx} cy={y} r={px(13)} fill={`var(--m${p.colour})`} stroke="var(--ink)" strokeWidth={px(2.5)} />
              <text x={cx} y={y + px(5)} textAnchor="middle" fontSize={px(14)} fontWeight={800} fill="var(--on-m)">{p.label}</text>
            </g>
          );
        })}
      </svg>
      <div className="absolute bottom-3 left-2 grid gap-1.5">
        <button className="btn size-11 p-0 text-xl" aria-label="Zoom in" disabled={zoom >= MAX_ZOOM} onClick={() => step(1.6)}>+</button>
        <button className="btn size-11 p-0 text-xl" aria-label="Zoom out" disabled={zoom <= 1} onClick={() => step(1 / 1.6)}>−</button>
        {zoom > 1 && <button className="btn size-11 p-0" aria-label="Show the whole map" onClick={() => setView({ zoom: 1, cx: null, cy: 0 })}><Icon name="fit" /></button>}
      </div>
    </div>
  );
}
