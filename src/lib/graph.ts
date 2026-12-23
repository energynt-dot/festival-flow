import type { Ground, LonLat, Pace, PathEdge } from '../types';
import { isDark } from './time';

export interface WalkConditions {
  ground: Ground;
  dark: boolean;
  stepFreeOnly: boolean;
  pace: Pace;
}

export interface Step {
  edge: PathEdge;
  reversed: boolean;
  minutes: number;
}

export interface Route {
  steps: Step[];
  /** Rounded up, so a buffer is never flattered. */
  minutes: number;
  distanceM: number;
  unlit: boolean;
  muddy: boolean;
}

// These factors are reasoned guesses, not measurements. Tune them after walking the site.
const METRES_PER_MIN: Record<Pace, number> = { easy: 50, steady: 72, brisk: 88 };
const MUD_DRAG: Record<Ground, number> = { dry: 0, damp: 0.3, muddy: 0.8 };
const UNLIT_AT_NIGHT = 1.25;

/** Tobler's hiking function, scaled so flat ground is 1 and never quicker than flat. */
export function slopeFactor(slopePct: number) {
  const s = slopePct / 100;
  return Math.max(1, Math.exp(3.5 * (Math.abs(s + 0.05) - 0.05)));
}

/** Minutes to walk one edge, or Infinity when it can't be used. */
export function edgeMinutes(edge: PathEdge, reversed: boolean, c: WalkConditions) {
  if (c.stepFreeOnly && !edge.stepFree) return Infinity;
  const slope = slopeFactor(reversed ? -edge.slopePct : edge.slopePct);
  const mud = 1 + edge.mud * MUD_DRAG[c.ground];
  const light = c.dark && !edge.lit ? UNLIT_AT_NIGHT : 1;
  return (edge.distanceM / METRES_PER_MIN[c.pace]) * slope * mud * light;
}

/** Quickest walk along paths (Dijkstra). Null when no usable path joins the two places. */
export function findRoute(edges: PathEdge[], from: string, to: string, c: WalkConditions): Route | null {
  const best = new Map<string, number>([[from, 0]]);
  const via = new Map<string, { node: string; step: Step }>();
  const done = new Set<string>();

  while (true) {
    let node: string | undefined;
    for (const [id, cost] of best) if (!done.has(id) && (node === undefined || cost < best.get(node)!)) node = id;
    if (node === undefined) return null;
    if (node === to) break;
    done.add(node);
    for (const edge of edges) {
      const reversed = edge.to === node;
      if (!reversed && edge.from !== node) continue;
      const next = reversed ? edge.from : edge.to;
      const minutes = edgeMinutes(edge, reversed, c);
      const cost = best.get(node)! + minutes;
      if (cost < (best.get(next) ?? Infinity)) {
        best.set(next, cost);
        via.set(next, { node, step: { edge, reversed, minutes } });
      }
    }
  }

  const steps: Step[] = [];
  for (let n = to; n !== from; ) {
    const v = via.get(n)!;
    steps.unshift(v.step);
    n = v.node;
  }
  return {
    steps,
    minutes: Math.max(0, Math.ceil(best.get(to)! - 1e-9)),
    distanceM: steps.reduce((sum, s) => sum + s.edge.distanceM, 0),
    unlit: c.dark && steps.some((s) => !s.edge.lit),
    muddy: c.ground !== 'dry' && steps.some((s) => s.edge.mud >= 0.5),
  };
}

export const stepLine = (s: Step): LonLat[] => (s.reversed ? [...s.edge.line].reverse() : s.edge.line);
export const routeLine = (r: Route): LonLat[] => r.steps.flatMap((s, i) => stepLine(s).slice(i ? 1 : 0));

/** Where someone is after `minutes` of a walk. */
export function pointAlong(route: Route, minutes: number): LonLat | null {
  let left = minutes;
  for (const step of route.steps) {
    const line = stepLine(step);
    if (left <= step.minutes) {
      const pos = (left / step.minutes) * (line.length - 1);
      const i = Math.min(Math.floor(pos), line.length - 2);
      const [a, b, t] = [line[i]!, line[i + 1]!, pos - i];
      return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
    }
    left -= step.minutes;
  }
  const last = route.steps.at(-1);
  return last ? stepLine(last).at(-1)! : null;
}

export type RouteAt = (from: string, to: string, leavingAt: number) => Route | null;

/** A router for one crew member's settings. It works out darkness from when they set off. */
export function makeRouter(edges: PathEdge[], c: Omit<WalkConditions, 'dark'>): RouteAt {
  const cache = new Map<string, Route | null>();
  return (from, to, leavingAt) => {
    const dark = isDark(leavingAt);
    const key = `${from}>${to}>${dark}`;
    if (!cache.has(key)) cache.set(key, findRoute(edges, from, to, { ...c, dark }));
    return cache.get(key)!;
  };
}

