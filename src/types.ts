export type Kind = 'music' | 'talks' | 'yoga' | 'circus' | 'kids' | 'lake' | 'arts' | 'service';
export type LonLat = [number, number];

/** A place you can go to. */
export interface Venue {
  id: string;
  name: string;
  kind: Kind;
  /** Null when it is not on the festival's map. */
  at: LonLat | null;
  /** Its node in the path graph. Null when no path to it is known, so no walking time can be given. */
  node: string | null;
  /** Main venues keep their name on the map when space is short. */
  big: boolean;
  /** One name for several rooms that share a spot on the map. */
  mapLabel?: string;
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
  /** `included`: no price is printed. `unknown`: it must be booked but no price is printed. */
  cost: 'included' | 'extra' | 'unknown';
  priceAud?: number;
  priceUnit?: string;
  bookOnline?: boolean;
  ages?: string;
  with?: string;
  workshop?: boolean;
  /** Open for hours, come and go. Never clashes. */
  dropIn?: boolean;
  seasonCampersOnly?: boolean;
  note?: string;
}

/** One walkable stretch between two nodes. Null means nobody has checked it yet. */
export interface PathEdge {
  id: string;
  from: string;
  to: string;
  distanceM: number;
  /** Positive is uphill going from `from` to `to`. */
  slopePct: number | null;
  surface: 'sealed' | 'gravel' | 'grass' | 'dirt' | null;
  /** 0 never gets muddy, 1 turns to slop */
  mud: number | null;
  lit: boolean | null;
  stepFree: boolean | null;
  /** A lane on the map, or the last few steps to a venue. */
  kind: 'lane' | 'door';
  /** Outside the festival zone, on the way to a campground. */
  camp?: boolean;
  /** Set on walks worth naming on the map. */
  name?: string;
  line: LonLat[];
}

/** A camp or meeting point. `nodeId` is the path point it joins the graph at. */
export interface Pin {
  id: string;
  label: string;
  at: LonLat;
  nodeId: string;
  createdAt: number;
  /** Set on a food place someone added: what they said about it, which can be empty. It shows on the Food map. */
  food?: string;
  /** The crew that sees this pin through live updates. Unset: it stays on this phone. */
  lobbyId?: string;
  /** The crew member it came from through live updates. Unset: it is yours. */
  by?: string;
}

/** A swim or a programme session you have a ticket for. It stays on this phone and is never part of what a crew shares. */
export interface Booking {
  /** The programme session's own id, or a random one for a swim. */
  id: string;
  title: string;
  /** Who it is for, such as "2 adults". */
  tickets: string;
  /** The name of whoever shared it with you. Unset: it is yours. */
  from?: string;
  /** The crew member it came from through live updates. Their phone keeps it up to date. */
  by?: string;
  /** Where the tickets open. Whoever has it may be able to use them, so it is only shared when asked. */
  link?: string;
  /** What each ticket's QR code says, read from a screenshot so it can be shown with no internet. Shared like the link. */
  codes?: string[];
  /** A screenshot whose code couldn't be read. It stays on this phone. */
  picture?: string;
  /** Crew members it goes to through live updates. */
  to?: string[];
  /** Which of them also get the link and the codes. */
  linkTo?: string[];
  /** Null until you say, because the booking email doesn't. */
  day: string | null;
  /** You checked the day against the ticket. */
  sure?: boolean;
  /** "HH:MM", Queensland time. */
  start: string;
  end: string;
}

/** Either a programme session, or your own "be at this venue at this time". */
export type Pick = { eventId: string } | { venueId: string; start: number; end: number; title: string };

export interface CrewMember {
  id: string;
  name: string;
  colour: number;
  picks: Pick[];
  /** Which of their picks they invite the crew to, by `pickKey`. Only live updates carry it. */
  invites?: string[];
  updatedAt: number;
  /** What they spotted on the Butterfly Walk, from live updates. Unset: their phone hasn't said. Your own are in Settings. */
  finds?: string[];
  /** How many dragonflies they counted, sent along with `finds`. */
  dragonflies?: number;
}

export interface CrewLobby {
  id: string;
  name: string;
  members: CrewMember[];
  /** Unlocks the crew's live updates. Only travels in crew codes. Unset: the crew shares by code only. */
  key?: string;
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

/** This phone's own pair of keys, for bookings sent to one person. */
export interface Seal {
  pub: string;
  /** Never leaves the phone. */
  secret: string;
}

export interface Settings {
  id: 'me';
  memberId: string;
  lobbyId: string | null;
  theme: 'auto' | 'day' | 'night';
  ground: Ground;
  pace: Pace;
  stepFreeOnly: boolean;
  bufferMin: number;
  /** The map shows the campgrounds as well as the festival zone. */
  camping?: boolean;
  /** Where you put food shops' pins, by shop number. Only on this phone. */
  shopSpots?: Record<number, LonLat>;
  /** The campground you are in. With one chosen, the map leaves the others out. */
  camp?: string;
  /** Crew pins you removed from this phone, by `pinKey`. */
  hiddenPins?: string[];
  /** False: this phone sends and receives nothing by itself. */
  live?: boolean;
  /** The quest guild you chose, or `wait` for "not yet". Unset: you haven't been asked. Only on this phone. */
  guild?: string;
  /** Creatures you ticked off on the Butterfly Walk. Goes to your crew through live updates. */
  spotted?: string[];
  /** Dragonflies you counted, by kind. Your crew gets the total. */
  dragonflies?: Record<string, number>;
  /** Invites you answered, by `pickKey`. Only on this phone. */
  answered?: string[];
  seal?: Seal;
  /** The first public key each crew member's phone sent. A later one is ignored, because it may not be theirs. */
  seals?: Record<string, string>;
  /** The last festival whose closing message you read. */
  closed?: string;
  /** Crews you left that haven't been told yet. */
  goodbyes?: { key: string; at: number }[];
}

export interface Area {
  id: string;
  kind: 'ground' | 'water' | 'trees' | 'camp';
  /** Outside the festival zone. Only drawn while camping is on. */
  camp?: boolean;
  /** Campgrounds only. */
  name?: string;
  ring: LonLat[];
}

/** A food stall, numbered as on the festival's map. */
export interface Shop {
  no: number;
  name: string;
  /** Null when it is out in the camping areas, off the map, or nobody has said where it is. */
  at: LonLat | null;
  /** Someone added it, rather than the festival. */
  added?: Pin;
  /** You put its pin here, on this phone. */
  moved?: boolean;
  /** Where to look, when the map alone doesn't say. */
  where?: string;
  /** We can't match it to a number on the festival's map, so `no` is ours and never shown. */
  unlisted?: boolean;
}

export interface MenuItem {
  name: string;
  /** As printed, such as "$16". Missing when the board gives none. */
  price?: string;
  detail?: string;
  tags?: ('Vegan' | 'Vegetarian' | 'Gluten free')[];
  options?: Omit<MenuItem, 'price' | 'options'>[];
}

/** What a stall's menu board said on the day someone photographed it. */
export interface Menu {
  id: string;
  /** The stall's number. Null until someone says which stall it is. */
  shop: number | null;
  title: string;
  /** The day of the photo, such as "2026-12-25". */
  seen: string;
  /** What the board says about all of it, such as an allergy warning. Shown above the dishes. */
  note?: string;
  sections: { name: string; hours?: string; items: MenuItem[] }[];
}

/** A short summary, in our own words, of what the printed programme says. */
export interface About {
  /** Who it describes, when that is a performer and not the session itself. */
  name?: string;
  text: string;
  /** Page of the programme PDF that has the full description. */
  page: number;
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
  /** Drawn with the campgrounds, as a line. */
  creeks: { id: string; name: string; line: LonLat[] }[];
  shops: Shop[];
  menus: Menu[];
  /** What is officially open on a day the programme has no sessions for. */
  dayNotes: Record<string, { text: string[]; source: string } | undefined>;
  /** Street acts with only a part of the day printed. */
  untimed: { day: string; where: string; period: string; acts: string[] }[];
  /** Things you can pay for that are not sessions, such as lake swims. */
  extras: { title: string; venueId: string; detail: string; hours: string; pricesAud: Record<string, number> }[];
  /** What each session (by event id) and street act (by name) is about. */
  descriptions: { source: string; about: Record<string, About>; events: Record<string, number[]>; acts: Record<string, number> };
}
