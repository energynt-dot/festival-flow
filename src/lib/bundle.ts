import mapJson from '../data/map.json';
import programmeJson from '../data/programme.json';
import type { Area, Event, FestivalData, Kind, LonLat, PathEdge } from '../types';

/** Changes whenever either bundled file does, so phones refresh their saved copy. */
export const DATA_VERSION = `${mapJson.version}.${programmeJson.version}`;

interface MapFeature {
  geometry: { coordinates: unknown };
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
    venues: layer('venue').map((f) => ({ id: f.properties.id, name: f.properties.name as string, kind: f.properties.kind as Kind, at: f.geometry.coordinates as LonLat })),
    junctions: layer('junction').map((f) => ({ id: f.properties.id, at: f.geometry.coordinates as LonLat })),
    edges: layer('path').map((f) => {
      const { layer: _, ...rest } = f.properties;
      return { ...rest, line: f.geometry.coordinates } as unknown as PathEdge;
    }),
    areas: layer('area').map((f) => ({ id: f.properties.id, kind: f.properties.kind as Area['kind'], ring: (f.geometry.coordinates as LonLat[][])[0]! })),
  };
}
