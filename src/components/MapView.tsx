import { type PointerEvent as ReactPointerEvent, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { Area, FestivalData, LonLat, Pin, Shop, Venue } from '../types';
import { type Point, type View, fit, frame } from '../lib/viewport';
import { campPaths } from '../lib/camps';
import { markOf } from '../lib/food';
import { BUTTERFLY, Icon, kindPath } from './icons';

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
  onPin?: (pin: Pin) => void;
  /** Puts a butterfly pin where the Butterfly Walk starts, which this opens. The gate is on every map, with camping on or off. */
  onWalk?: () => void;
  /** Food stalls, drawn by number in place of the venues' own markers. */
  shops?: Shop[];
  /** The numbers of the stalls that stand out, because they have a menu or someone added them. */
  withMenu?: Set<number>;
  onShop?: (shop: Shop) => void;
  /** Move close to this spot and ring it. A new object moves the map again. */
  target?: { at: LonLat } | null;
  /** Show the campgrounds too, not only the festival zone. */
  camping: boolean;
  /** While camping is on, the only campground to show. Leave out for all of them. */
  camp?: Area;
  /** Leave out to hide the camping button. */
  onCamping?: (on: boolean) => void;
  /** While camping is on, move to this outline. A new one moves the map again. */
  focus?: LonLat[] | null;
  className?: string;
}

const M = 111_320;
const NONE: never[] = [];
/** How far in the map goes, from the view that fits all the stages. */
const CLOSEST = 8;
/** How far in a spot is shown when it is asked for. */
const CLOSE_UP = 4;
/** Pixels a finger can wander and still count as a tap. */
const TAP_SLOP = 8;

type Box = [number, number, number, number];
interface Label { x: number; y: number; anchor: 'middle' | 'start' | 'end'; box: Box }

/** Where a name can go around a marker: above, below, right, left. `k` is metres per pixel. */
const sides = (x: number, y: number, r: number, w: number, k: number): Label[] => {
  const gap = (r + 4) * k;
  return [
    { x, y: y - gap, anchor: 'middle', box: [x - w / 2, y - gap - 12 * k, x + w / 2, y - gap + 3 * k] },
    { x, y: y + gap + 10 * k, anchor: 'middle', box: [x - w / 2, y + gap - 2 * k, x + w / 2, y + gap + 13 * k] },
    { x: x + gap, y: y + 4.5 * k, anchor: 'start', box: [x + gap, y - 7 * k, x + gap + w, y + 8 * k] },
    { x: x - gap, y: y + 4.5 * k, anchor: 'end', box: [x - gap - w, y - 7 * k, x - gap, y + 8 * k] },
  ];
};

export function MapView({ data, dark, camping, camp, onCamping, traces = NONE, stops = NONE, people = NONE, pins = NONE, me, onTap, onPin, onWalk, shops, withMenu, onShop, target, focus, className = '' }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 360, h: 420 });
  const live = useRef<View | null>(null); // where the fingers have moved it to
  const [view, setView] = useState<View | null>(null); // null is all the stages

  useEffect(() => {
    const ro = new ResizeObserver(([e]) => e!.contentRect.width && setSize({ w: e!.contentRect.width, h: e!.contentRect.height }));
    ro.observe(box.current!);
    return () => ro.disconnect();
  }, []);

  // One campground is shown with only the ground and water around it and the paths that lead to it.
  const areas = useMemo(() => data.areas.filter((a) => !a.camp || (camping && (!camp || a === camp || a.kind === 'ground' || a.kind === 'water'))), [data, camping, camp]);
  const edges = useMemo(() => {
    const mine = camping && camp && campPaths(camp, data);
    return data.edges.filter((e) => !e.camp || (mine ? mine.has(e.id) : camping));
  }, [data, camping, camp]);

  // Longitude and latitude to metres from the top left of what is shown.
  const { xy, back, W, H } = useMemo(() => {
    const pts = [...areas.filter((a) => !(camp && a.camp && a !== camp)).flatMap((a) => a.ring), ...edges.flatMap((e) => e.line)];
    const [west, east] = [Math.min(...pts.map((p) => p[0])), Math.max(...pts.map((p) => p[0]))];
    const [south, north] = [Math.min(...pts.map((p) => p[1])), Math.max(...pts.map((p) => p[1]))];
    const kx = M * Math.cos((north * Math.PI) / 180);
    return {
      xy: (p: LonLat) => [(p[0] - west) * kx, (north - p[1]) * M] as const,
      back: (x: number, y: number): LonLat => [west + x / kx, north - y / M],
      W: (east - west) * kx,
      H: (north - south) * M,
    };
  }, [areas, edges]);

  const fitted = (ring: LonLat[]) => {
    const pts = ring.map(xy);
    const [xs, ys] = [pts.map((p) => p[0]), pts.map((p) => p[1])];
    return fit([Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)], size, W, H);
  };
  const stages = useMemo(() => fitted(data.areas.find((a) => a.id === 'ground')!.ring), [data, size, xy, W, H]);
  const furthestIn = stages.zoom * CLOSEST;
  const { k, left, top, vw, vh, zoom } = frame(view ?? stages, size, W, H);
  const closeness = zoom / stages.zoom;
  const wide = camping && closeness < 0.7; // the campgrounds are in view, and the stages are too small to name
  useEffect(() => {
    live.current = null;
    setView(!camping ? null : focus ? fitted(focus) : { zoom: 1, cx: null, cy: 0 });
  }, [areas, focus]);
  useEffect(() => {
    if (!target) return;
    const [cx, cy] = xy(target.at);
    live.current = null;
    setView({ zoom: stages.zoom * CLOSE_UP, cx, cy });
  }, [target]);

  // While fingers are down, the drawn map is only moved and stretched, which a phone can do smoothly.
  // It is redrawn at the new size, with its names laid out afresh, once they lift.
  const svg = useRef<SVGSVGElement>(null);
  const fingers = useRef(new Map<number, Point>());
  const travel = useRef(0);
  const lastTap = useRef({ time: 0, x: 0, y: 0 });
  const settle = useRef<ReturnType<typeof setTimeout>>(undefined);

  /** Zooms by `by` while keeping the place under `from` under `to`. Both are pixels from the map's corner. */
  const nudge = (from: Point, to: Point, by: number) => {
    const now = frame(live.current ?? view ?? stages, size, W, H);
    const next = Math.max(1, Math.min(furthestIn, now.zoom * by));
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
    if (onTap) return;
    const again = e.timeStamp - lastTap.current.time < 350 && Math.hypot(at.x - lastTap.current.x, at.y - lastTap.current.y) < 30;
    lastTap.current = again ? { time: 0, x: 0, y: 0 } : { time: e.timeStamp, ...at };
    if (again) (nudge(at, at, 2), redraw());
  };

  // Waits for the click, which comes last. Opening a dialog any sooner lets that click land on its
  // backdrop and close it again.
  const click = (e: { clientX: number; clientY: number }) => {
    const at = spot(e);
    if (travel.current >= TAP_SLOP) return;
    const pin = onPin && pins.map((p) => {
      const [x, y] = pinXY(p);
      return { p, px: Math.hypot((x - left) / k - at.x, (y - top) / k - 12 - at.y) };
    }).sort((a, b) => a.px - b.px)[0];
    if (pin && pin.px <= 22) return onPin(pin.p);
    if (walk && Math.hypot((walk[0] - left) / k - at.x, (walk[1] - top) / k - 15 - at.y) <= 24) return onWalk!();
    if (onTap) return onTap(back(left + at.x * k, top + at.y * k));
    const near = (shops ?? []).flatMap((s) => {
      if (!s.at) return [];
      const [x, y] = xy(s.at);
      return [{ s, px: Math.hypot((x - left) / k - at.x, (y - top) / k - at.y) }];
    }).sort((a, b) => a.px - b.px);
    if (!near[0] || near[0].px > 26) return;
    // A tap on a number means that shop, however close its neighbours are.
    const hit = near.find(({ s, px }) => px <= 13 && stalls.marks.some((m) => m.s.no === s.no && m.numbered));
    if (hit) return onShop?.(hit.s);
    // Too close together to be sure which one was meant: move in, so the next tap is.
    if (near[1] && near[1].px - near[0].px < 8 && zoom < furthestIn * 0.7) return nudge(at, at, 2.5), redraw();
    onShop?.(near[0].s);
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

  const gate = onWalk && data.venues.find((v) => v.id === 'gateb')?.at;
  /** Creeks and named walks, each with the first spot along it that is on screen and clear. */
  const lines = useMemo(() => {
    if (!camping) return [];
    const walks = new Map<string, LonLat[]>();
    for (const e of edges) if (e.name && !(gate && e.name === 'Butterfly Walk')) walks.set(e.name, [...(walks.get(e.name) ?? []), ...e.line]);
    return [...data.creeks.map((c) => ({ name: c.name, points: c.line })), ...[...walks].map(([name, points]) => ({ name, points }))];
  }, [data, edges, camping, gate]);

  const path = (line: LonLat[]) => line.map((p, i) => `${i ? 'L' : 'M'}${xy(p).map((n) => n.toFixed(1)).join(' ')}`).join('');
  const px = (n: number) => n * k;
  /** About how wide a name is, in metres. */
  const wordy = (name: string) => (name.length * 7 + 4) * k;
  const text = { fontSize: px(13), fontWeight: 650, fill: 'var(--ink)', stroke: 'var(--halo)', strokeWidth: px(3.5), paintOrder: 'stroke', strokeLinejoin: 'round' as const };

  /** With camping off, a pin outside the festival zone waits at the edge, on the side it is on. */
  const pinXY = (p: Pick<Pin, 'at' | 'label'>) => {
    const [x, y] = xy(p.at);
    const side = Math.min(W / 2, wordy(p.label) / 2 + 4 * k);
    return [Math.max(side, Math.min(W - side, x)), Math.max(26 * k, Math.min(H - 20 * k, y))] as const;
  };

  const walk = gate && pinXY({ at: gate, label: 'Butterfly Walk' });
  /** Its name would cover the venues packed around the gate until there is room. */
  const named = camping || closeness >= 2;

  // One marker per spot. Names are placed one by one, most useful first, and left out where they
  // would cover something. Zooming in makes room for the rest.
  const { spots, campNames, lineNames } = useMemo(() => {
    const seen = new Map<string, { v: Venue; name: string; x: number; y: number; r: number; mine: Marker[] }>();
    for (const v of data.venues) {
      if (!v.at || seen.has(v.at.join())) continue;
      const [x, y] = xy(v.at);
      const mine = stops.filter((s) => s.at.join() === v.at!.join());
      if (v.at === gate && !mine.length) continue; // the butterfly pin stands there
      seen.set(v.at.join(), { v, name: v.mapLabel ?? v.name.replace(' (Tinlids)', ''), x, y, r: mine.length || (!wide && v.big) || closeness >= 2 ? 11 : wide ? 3 : 5, mine });
    }
    const list = [...seen.values()].sort((a, b) => +!!b.mine.length - +!!a.mine.length || +b.v.big - +a.v.big);
    const camps = areas.flatMap((a) => {
      if (!a.name) return [];
      const pts = a.ring.map(xy);
      const [half, x] = [wordy(a.name) / 2, pts.reduce((s, p) => s + p[0], 0) / pts.length];
      return [{ name: a.name, x: Math.max(half + 6 * k, Math.min(W - half - 6 * k, x)), y: pts.reduce((s, p) => s + p[1], 0) / pts.length, tall: Math.max(...pts.map((p) => p[1])) - Math.min(...pts.map((p) => p[1])) }];
    });
    const campBox = (c: { name: string; x: number; y: number }): Box => [c.x - wordy(c.name) / 2, c.y - 8 * k, c.x + wordy(c.name) / 2, c.y + 8 * k];
    const hits = ([x0, y0, x1, y1]: Box) => taken.some((t) => x0 < t[2] && t[0] < x1 && y0 < t[3] && t[1] < y1);
    const taken: Box[] = list.filter((s) => s.r > 8).flatMap(({ x, y, r, mine }): Box[] => [
      [x - r * k, y - r * k, x + r * k, y + r * k],
      ...(mine.length ? [[x - mine.length * 10.5 * k, y + r * k, x + mine.length * 10.5 * k, y + (r + 20) * k] as Box] : []),
    ]);
    for (const p of [...pins, ...(gate ? [{ at: gate, label: named ? 'Butterfly Walk' : '' }] : [])]) {
      const [x, y] = pinXY(p);
      taken.push([x - wordy(p.label) / 2, y - 24 * k, x + wordy(p.label) / 2, y + 17 * k]);
    }
    const campNames = camps.flatMap((c) => {
      const free = [0, -34, 28].filter((dy) => Math.abs(dy * k) < c.tall / 3).map((dy) => ({ ...c, y: c.y + dy * k })).find((at) => !hits(campBox(at)));
      if (free) taken.push(campBox(free));
      return free ? [free] : [];
    });
    const spots = list.flatMap((spot) => {
      const { x, y, r, name, mine } = spot;
      if (r <= 8) {
        const dot: Box = [x - r * k, y - r * k, x + r * k, y + r * k];
        if (hits(dot)) return []; // hidden until you zoom in
        taken.push(dot);
      }
      const w = wordy(name);
      const places = sides(x, y, r, w, k);
      const label = wide && !mine.length ? undefined : places.find(({ box }, i) => !(i === 1 && mine.length) && box[0] > -30 * k && box[2] < W + 30 * k && box[1] > 0 && box[3] < H && !hits(box));
      if (label) taken.push(label.box);
      return [{ ...spot, label }];
    });
    const lineNames = wide ? [] : lines.flatMap(({ name, points }) => {
      const inView = points.map(xy).map(([x, y]) => ({ name, x, y })).filter((p) => {
        const b = campBox(p);
        return b[0] > left && b[2] < left + vw && b[1] > top && b[3] < top + vh && !hits(b);
      });
      const best = inView[Math.floor(inView.length / 2)];
      if (best) taken.push(campBox(best));
      return best ? [best] : [];
    });
    return { spots, campNames, lineNames };
  }, [data, areas, stops, pins, xy, k, W, H, wide, closeness, lines, left, top, vw, vh, gate, named]);

  // Stalls sit in tight rows. Every one gets a dot, then a number and a name wherever there is room.
  const stalls = useMemo(() => {
    const placed = (shops ?? []).flatMap((s) => (s.at ? [{ s, x: xy(s.at)[0], y: xy(s.at)[1], menu: withMenu?.has(s.no) ?? false }] : []))
      .sort((a, b) => +b.menu - +a.menu || a.s.no - b.s.no);
    const taken: Box[] = [];
    const hits = ([x0, y0, x1, y1]: Box) => taken.some((t) => x0 < t[2] && t[0] < x1 && y0 < t[3] && t[1] < y1);
    const marks = placed.map((p) => {
      const [x, y, r] = [p.x, p.y, 11 * k];
      const numbered = !hits([x - r, y - r, x + r, y + r]);
      const size = numbered ? 11 : 4;
      taken.push([x - size * k, y - size * k, x + size * k, y + size * k]);
      return { ...p, numbered };
    });
    const named = <T,>(x: number, y: number, r: number, name: string, item: T) => {
      const label = sides(x, y, r, wordy(name), k).find(({ box }) => box[0] > left && box[2] < left + vw && !hits(box));
      if (label) taken.push(label.box);
      return { ...item, name, label };
    };
    // The main venues are there to find your way by. The General Store is a food shop already.
    const venues = shops ? data.venues.flatMap((v) => (v.big && v.at && v.id !== 'store' ? [named(xy(v.at)[0], xy(v.at)[1], -4, v.name, { id: v.id })] : [])) : [];
    return { marks: marks.map((m) => (closeness >= 2 && m.numbered ? named(m.x, m.y, 11, m.s.name, m) : { ...m, name: m.s.name, label: undefined })), venues };
  }, [data, shops, withMenu, xy, k, left, vw, closeness]);

  return (
    <div ref={box} className={`relative overflow-hidden bg-bg ${className}`}>
      <svg
        ref={svg}
        width={size.w} height={size.h} viewBox={`${left} ${top} ${vw} ${vh}`}
        className="absolute inset-0 origin-top-left touch-none select-none overflow-visible"
        role="img" aria-label={shops ? 'Food map' : 'Festival map'}
        onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onClick={click}
      >
        {areas.map((a) => <path key={a.id} d={`${path(a.ring)}Z`} fill={`var(--map-${a.kind})`} />)}
        {camping && data.creeks.map((c) => <path key={c.id} d={path(c.line)} fill="none" stroke="var(--map-water)" strokeWidth={Math.max(px(3), 5)} strokeLinecap="round" strokeLinejoin="round" />)}
        {edges.map((e) => <path key={e.id} d={path(e.line)} fill="none" stroke="var(--map-edge)" strokeWidth={px(e.kind === 'door' ? 3.5 : 6)} strokeLinecap="round" />)}
        {edges.map((e) => (
          <path key={e.id} d={path(e.line)} fill="none" stroke="var(--map-path)" strokeWidth={px(e.kind === 'door' ? 1.5 : 4)} strokeLinecap="round"
            opacity={dark && e.lit === false ? 0.5 : 1} strokeDasharray={e.stepFree !== false ? undefined : `${px(1)} ${px(6)}`} />
        ))}
        {traces.map((t) => (
          <path key={t.key} d={path(t.line)} transform={`translate(${px(t.shift)} ${px(t.shift)})`} fill="none" stroke={`var(--m${t.colour})`}
            strokeWidth={px(5)} strokeLinecap="round" strokeLinejoin="round" strokeDasharray={t.broken ? `${px(2)} ${px(9)}` : undefined} />
        ))}
        {!shops && spots.map(({ v, name, x, y, r, mine, label }) => (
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
        {stalls.venues.map(({ id, name, label }) => label && <text key={id} x={label.x} y={label.y} textAnchor={label.anchor} {...text} fill="var(--soft)" fontStyle="italic">{name}</text>)}
        {target && <circle cx={xy(target.at)[0]} cy={xy(target.at)[1]} r={px(18)} fill="none" stroke="var(--brand)" strokeWidth={px(4)} />}
        {[...stalls.marks].sort((a, b) => +a.numbered - +b.numbered).map(({ s, x, y, menu, numbered, name, label }) => (
          <g key={s.no}>
            <circle cx={x} cy={y} r={px(numbered ? 11 : 4)} fill={menu ? 'var(--brand)' : 'var(--ink)'} stroke="var(--halo)" strokeWidth={px(1.5)} />
            {numbered && <text x={x} y={y + px(4.5)} textAnchor="middle" fontSize={px(12.5)} fontWeight={800} fill={menu ? 'var(--on-brand)' : 'var(--bg)'}>{markOf(s)}</text>}
            {label && <text x={label.x} y={label.y} textAnchor={label.anchor} {...text}>{name}</text>}
          </g>
        ))}
        {campNames.map((c) => <text key={c.name} x={c.x} y={c.y + px(4.5)} textAnchor="middle" {...text} fontStyle="italic">{c.name}</text>)}
        {lineNames.map((c) => <text key={c.name} x={c.x} y={c.y + px(4.5)} textAnchor="middle" {...text} fontSize={px(12)}>{c.name}</text>)}
        {pins.map((p) => {
          const [x, y] = pinXY(p);
          return (
            <g key={p.id}>
              <path d="M0 0C-3-5-8-9-8-15a8 8 0 1 1 16 0c0 6-5 10-8 15z" transform={`translate(${x} ${y}) scale(${k})`} fill="var(--warn)" stroke="#000" strokeWidth={1.5} />
              <text x={x} y={y + px(14)} textAnchor="middle" {...text}>{p.label}</text>
            </g>
          );
        })}
        {walk && (
          <g>
            <path d="M0 0C-4-6-13-11-13-20a13 13 0 1 1 26 0c0 9-9 14-13 20z" transform={`translate(${walk[0]} ${walk[1]}) scale(${k})`} fill="#7a3db8" stroke="#fff" strokeWidth={1.8} />
            <path d={BUTTERFLY} transform={`translate(${walk[0] - px(9)} ${walk[1] - px(26)}) scale(${px(18) / 100})`} fill="#fff" />
            {named && <text x={walk[0]} y={walk[1] + px(14)} textAnchor="middle" {...text}>Butterfly Walk</text>}
          </g>
        )}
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
      {onWalk && <button className="btn absolute left-2 top-2 not-focus:sr-only" onClick={onWalk}>Butterfly Walk</button>}
      <div className="absolute bottom-3 left-2 grid gap-1.5">
        <button className="btn size-11 p-0 text-xl" aria-label="Zoom in" disabled={zoom >= furthestIn * 0.999} onClick={() => step(1.6)}>+</button>
        <button className="btn size-11 p-0 text-xl" aria-label="Zoom out" disabled={zoom <= 1.001} onClick={() => step(1 / 1.6)}>−</button>
        {view && closeness > 1.001 && <button className="btn size-11 p-0" aria-label="Show all the stages" onClick={() => setView(null)}><Icon name="fit" /></button>}
      </div>
      {onCamping && <button className="btn absolute right-2 top-2" onClick={() => onCamping(!camping)}>{camping ? 'Hide' : 'Show'} {camp ? 'my camp' : 'camping'}</button>}
    </div>
  );
}
