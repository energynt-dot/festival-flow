import { type PointerEvent as ReactPointerEvent, useEffect, useMemo, useRef, useState } from 'react';
import type { FestivalData, LonLat, Pin } from '../types';
import { kindPath } from './icons';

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
/** Venues whose name reads better below the marker. */
const LABEL_BELOW = new Set(['camp', 'aid', 'cirq', 'pine']);

export function MapView({ data, dark, traces = [], stops = [], people = [], pins = [], me, onTap, className = '' }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 360, h: 420 });
  const [view, setView] = useState({ zoom: 1, x: 0, y: 0 });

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

  const k = Math.max(W / size.w, (H + 20) / size.h) / view.zoom; // metres per screen pixel
  const [vw, vh] = [size.w * k, size.h * k];
  const clamp = (v: number, span: number, full: number) => (span >= full ? 0 : Math.max(-(full - span) / 2, Math.min((full - span) / 2, v)));
  const left = W / 2 - vw / 2 + clamp(view.x, vw, W);
  const top = H / 2 - vh / 2 + clamp(view.y, vh, H + 20);
  const zoomTo = (f: number) => setView((v) => ({ ...v, zoom: Math.max(1, Math.min(5, v.zoom * f)) }));

  const touches = useRef(new Map<number, { x: number; y: number }>());
  const moved = useRef(0);
  const down = (e: ReactPointerEvent) => {
    if (!touches.current.size) moved.current = 0;
    touches.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const move = (e: ReactPointerEvent) => {
    const was = touches.current.get(e.pointerId);
    if (!was) return;
    const is = { x: e.clientX, y: e.clientY };
    moved.current += Math.hypot(is.x - was.x, is.y - was.y);
    const other = [...touches.current].find(([id]) => id !== e.pointerId)?.[1];
    touches.current.set(e.pointerId, is);
    if (other) {
      moved.current = 99;
      zoomTo(Math.hypot(is.x - other.x, is.y - other.y) / Math.max(1, Math.hypot(was.x - other.x, was.y - other.y)));
    } else {
      setView((v) => ({
        ...v,
        x: clamp(clamp(v.x, vw, W) - (is.x - was.x) * k, vw, W),
        y: clamp(clamp(v.y, vh, H + 20) - (is.y - was.y) * k, vh, H + 20),
      }));
    }
  };
  const up = (e: ReactPointerEvent) => {
    if (!touches.current.delete(e.pointerId) || e.type === 'pointercancel') return;
    if (!touches.current.size && moved.current < 8 && onTap) {
      const r = box.current!.getBoundingClientRect();
      onTap(back(left + (e.clientX - r.left) * k, top + (e.clientY - r.top) * k));
    }
  };

  const path = (line: LonLat[]) => line.map((p, i) => `${i ? 'L' : 'M'}${xy(p).map((n) => n.toFixed(1)).join(' ')}`).join('');
  const px = (n: number) => n * k;
  const text = { fontSize: px(13), fontWeight: 650, fill: 'var(--ink)', stroke: 'var(--halo)', strokeWidth: px(3.5), paintOrder: 'stroke', strokeLinejoin: 'round' as const };
  const atVenue = new Map<string, Marker[]>();
  for (const s of stops) atVenue.set(s.at.join(), [...(atVenue.get(s.at.join()) ?? []), s]);

  return (
    <div ref={box} className={`relative overflow-hidden bg-bg ${className}`}>
      <svg
        width={size.w} height={size.h} viewBox={`${left} ${top} ${vw} ${vh}`}
        className="absolute inset-0 touch-none select-none"
        role="img" aria-label="Festival map"
        onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}
      >
        {data.areas.map((a) => <path key={a.id} d={`${path(a.ring)}Z`} fill={`var(--map-${a.kind})`} />)}
        {data.edges.map((e) => <path key={e.id} d={path(e.line)} fill="none" stroke="var(--map-edge)" strokeWidth={px(6)} strokeLinecap="round" />)}
        {data.edges.map((e) => (
          <path key={e.id} d={path(e.line)} fill="none" stroke="var(--map-path)" strokeWidth={px(e.surface === 'sealed' ? 4.5 : 3)} strokeLinecap="round"
            opacity={dark && !e.lit ? 0.5 : 1} strokeDasharray={e.stepFree ? undefined : `${px(1)} ${px(6)}`} />
        ))}
        {traces.map((t) => (
          <path key={t.key} d={path(t.line)} transform={`translate(${px(t.shift)} ${px(t.shift)})`} fill="none" stroke={`var(--m${t.colour})`}
            strokeWidth={px(5)} strokeLinecap="round" strokeLinejoin="round" strokeDasharray={t.broken ? `${px(2)} ${px(9)}` : undefined} />
        ))}
        {data.venues.map((v) => {
          const [x, y] = xy(v.at);
          const mine = atVenue.get(v.at.join()) ?? [];
          const below = LABEL_BELOW.has(v.id);
          const edge = x < 110 ? 'start' : x > W - 110 ? 'end' : 'middle';
          const tx = edge === 'start' ? x - px(11) : edge === 'end' ? x + px(11) : x;
          return (
            <g key={v.id}>
              <circle cx={x} cy={y} r={px(11)} fill="var(--ink)" stroke="var(--halo)" strokeWidth={px(1.5)} />
              <path d={kindPath(v.kind)} transform={`translate(${x - px(7)} ${y - px(7)}) scale(${px(14) / 24})`} fill="none" stroke="var(--bg)" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" />
              <text x={tx} y={below ? y + px(25) : y - px(16)} textAnchor={edge} {...text}>{v.name}</text>
              {mine.map((s, i) => {
                const cx = x + px((i - (mine.length - 1) / 2) * 21);
                const cy = below ? y - px(20) : y + px(20);
                return (
                  <g key={s.key}>
                    <circle cx={cx} cy={cy} r={px(10)} fill={s.warn ? 'var(--warn)' : `var(--m${s.colour})`} stroke="var(--halo)" strokeWidth={px(1.5)} />
                    <text x={cx} y={cy + px(4.5)} textAnchor="middle" fontSize={px(13)} fontWeight={800} fill={s.warn ? 'var(--on-warn)' : 'var(--on-m)'}>{s.label}</text>
                  </g>
                );
              })}
            </g>
          );
        })}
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
      <div className="absolute bottom-3 right-2 grid gap-1.5">
        <button className="btn size-11 p-0 text-xl" aria-label="Zoom in" onClick={() => zoomTo(1.5)}>+</button>
        <button className="btn size-11 p-0 text-xl" aria-label="Zoom out" onClick={() => zoomTo(1 / 1.5)}>−</button>
      </div>
    </div>
  );
}
