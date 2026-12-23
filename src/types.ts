export type Kind = 'music' | 'talks' | 'yoga' | 'circus' | 'kids' | 'lake' | 'service';
export type LonLat = [number, number];

/** A place you can go to. Its `id` is also its node in the path graph. */
export interface Venue {
  id: string;
  name: string;
  kind: Kind;
  at: LonLat;
}

/** A session in the programme. Import it by name: it shadows the DOM's own `Event`. */
export interface Event {
  id: string;
  title: string;
  venueId: string;
  kind: Kind;
  /** ISO time with the Queensland offset, +10:00 */
  start: string;
  end: string;
}

/** One walkable stretch between two nodes (venues or junctions). */
export interface PathEdge {
  id: string;
  from: string;
  to: string;
  distanceM: number;
  /** Positive is uphill going from `from` to `to`. */
  slopePct: number;
  surface: 'sealed' | 'gravel' | 'grass' | 'dirt';
  /** 0 never gets muddy, 1 turns to slop */
  mud: number;
  lit: boolean;
  stepFree: boolean;
  line: LonLat[];
}

/** A camp or meeting point. `nodeId` is the path point it joins the graph at. */
export interface Pin {
  id: string;
  label: string;
  at: LonLat;
  nodeId: string;
  createdAt: number;
}

/** Either a programme session, or your own "be at this venue at this time". */
export type Pick = { eventId: string } | { venueId: string; start: number; end: number; title: string };

export interface CrewMember {
  id: string;
  name: string;
  colour: number;
  picks: Pick[];
  updatedAt: number;
}

export interface CrewLobby {
  id: string;
  name: string;
  members: CrewMember[];
}

/** Opt-in "I'm here". Always expires. One per member: `id` is the member's id. */
export interface CrewCheckIn {
  id: string;
  lobbyId: string;
  venueId: string;
  at: number;
  expiresAt: number;
}

export type Ground = 'dry' | 'damp' | 'muddy';
export type Pace = 'easy' | 'steady' | 'brisk';

export interface Settings {
  id: 'me';
  memberId: string;
  lobbyId: string | null;
  theme: 'auto' | 'day' | 'night';
  ground: Ground;
  pace: Pace;
  stepFreeOnly: boolean;
  bufferMin: number;
}

export interface Area {
  id: string;
  kind: 'ground' | 'water' | 'trees';
  ring: LonLat[];
}

export interface FestivalData {
  sample: boolean;
  surveyed: boolean;
  days: string[];
  venues: Venue[];
  events: Event[];
  edges: PathEdge[];
  junctions: { id: string; at: LonLat }[];
  areas: Area[];
}
