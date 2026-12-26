import descriptionsJson from '../data/descriptions.json';
import mapJson from '../data/map.json';
import menusJson from '../data/menus.json';
import programmeJson from '../data/programme.json';
import type { Area, Event, FestivalData, LonLat, Menu, PathEdge, Shop, Venue } from '../types';

/** Changes whenever any bundled file does, so phones refresh their saved copy. */
export const DATA_VERSION = `${mapJson.version}.${programmeJson.version}.${menusJson.version}.${descriptionsJson.version}`;

interface MapFeature {
  geometry: { coordinates: unknown } | null;
  properties: Record<string, unknown> & { layer: string; id: string };
}

/** Turns the GeoJSON map and programme JSON that ship inside the app into typed data. */
export function readBundle(): FestivalData {
  const features = mapJson.features as unknown as MapFeature[];
  const layer = (name: string) => features.filter((f) => f.properties.layer === name);
  return {
    sample: programmeJson.sample,
    surveyed: mapJson.surveyed,
    days: programmeJson.festival.days,
    events: programmeJson.events as Event[],
    venues: layer('venue').map((f) => {
      const { layer: _, ...rest } = f.properties;
      return { ...rest, at: f.geometry?.coordinates ?? null } as unknown as Venue;
    }),
    junctions: layer('junction').map((f) => ({ id: f.properties.id, at: f.geometry!.coordinates as LonLat })),
    edges: layer('path').map((f) => {
      const { layer: _, ...rest } = f.properties;
      return { ...rest, line: f.geometry!.coordinates } as unknown as PathEdge;
    }),
    areas: layer('area').map((f) => ({ id: f.properties.id, kind: f.properties.kind as Area['kind'], ...(f.properties.camp ? { camp: true } : {}), ...(f.properties.name ? { name: f.properties.name as string } : {}), ring: (f.geometry!.coordinates as LonLat[][])[0]! })),
    shops: layer('shop').map((f) => {
      const { layer: _, id: __, ...rest } = f.properties;
      return { ...rest, at: f.geometry?.coordinates ?? null } as unknown as Shop;
    }),
    menus: menusJson.menus as Menu[],
    creeks: layer('creek').map((f) => ({ id: f.properties.id, name: f.properties.name as string, line: f.geometry!.coordinates as LonLat[] })),
    dayNotes: programmeJson.dayNotes,
    untimed: programmeJson.untimed,
    extras: programmeJson.extras,
    descriptions: { source: descriptionsJson.source, about: descriptionsJson.about, events: descriptionsJson.events, acts: descriptionsJson.acts },
  };
}
