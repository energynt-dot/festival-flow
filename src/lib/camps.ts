import type { Area, FestivalData, LonLat, Pin, Settings } from '../types';
import { findRoute } from './graph';
import { campAt, nearestNode } from './share';

export const campgrounds = (data: FestivalData) => data.areas.filter((a) => a.kind === 'camp').sort((a, b) => a.name!.localeCompare(b.name!));

/** The campground you chose, or else the one your own pin is in. An empty choice means all of them. */
export function myCamp(settings: Settings, pins: Pin[], data: FestivalData): Area | undefined {
  if (settings.camp !== undefined) return data.areas.find((a) => a.id === settings.camp);
  const names = pins.filter((p) => !p.by).map((p) => campAt(p.at, data));
  return data.areas.find((a) => a.kind === 'camp' && names.includes(a.name));
}

/** How near a campground a named walk must pass, or a path must start or end, to be shown with it, in metres. */
const NEARBY_M = 60;
const AT_CAMP_M = 25;
const metres = (a: LonLat, b: LonLat) => Math.hypot((a[0] - b[0]) * Math.cos((a[1] * Math.PI) / 180), a[1] - b[1]) * 111_320;

/** The paths you would walk between a campground and the main venues, and any path or named walk beside it. */
export function campPaths(camp: Area, data: FestivalData) {
  const middle: Pin['at'] = [0, 1].map((i) => camp.ring.reduce((sum, p) => sum + p[i]!, 0) / camp.ring.length) as Pin['at'];
  const start = nearestNode(middle, data);
  const steps = data.venues.filter((v) => v.big && v.node)
    .flatMap((v) => findRoute(data.edges, start, v.node!, { ground: 'dry', dark: false, stepFreeOnly: false, pace: 'steady' })?.steps ?? []);
  const passes = (line: LonLat[], within: number) => line.some((p) => camp.ring.some((q) => metres(p, q) < within));
  const walks = new Set(data.edges.filter((e) => e.name && passes(e.line, NEARBY_M)).map((e) => e.name));
  const beside = data.edges.filter((e) => (e.name ? walks.has(e.name) : passes([e.line[0]!, e.line.at(-1)!], AT_CAMP_M)));
  return new Set([...steps.map((s) => s.edge.id), ...beside.map((e) => e.id)]);
}

/** A crew pin's id depends on its place in a list, so it is remembered by what it says instead. */
export const pinKey = (p: Pin) => `${p.by}|${p.label}|${p.at.join()}`;
