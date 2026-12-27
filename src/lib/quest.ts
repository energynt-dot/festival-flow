import type { Event, FestivalData } from '../types';

/** What the programme calls the festival's live quest game. */
const GAME = 'Champions of the Arena';

/** A place on the quest map. `at` is how far across and down it is, from 0 to 1. */
export interface QuestPlace { name: string; at: [number, number]; near: string }

// Names, homes and characters are from the quest map at the festival, "The Known Lands of Woodfordia".
export const GUILDS = [
  { id: 'paladins', name: 'Prideful Paladins', short: 'Paladins', colour: '#1d4fb8', line: 'Fit, fierce and fond of a mirror.', home: { name: 'The Gym', at: [0.795, 0.685], near: 'between Pineapple Lounge and Bluestown' } },
  { id: 'rogues', name: 'Wrathful Rogues', short: 'Rogues', colour: '#a82025', line: 'Sneaky thieves who take what they need.', home: { name: 'The Den', at: [0.306, 0.356], near: 'just past Amphigrande' } },
  { id: 'druids', name: 'Dramatic Druids', short: 'Druids', colour: '#1c6a3d', line: 'Forest protectors, tired of everyone’s mess.', home: { name: 'The Grove', at: [0.897, 0.439], near: 'on the east side, south of Arbour' } },
  { id: 'wizards', name: 'Weeping Wizards', short: 'Wizards', colour: '#6a3aa6', line: 'Know too much, and still want more power.', home: { name: 'The Trembling Tower', at: [0.535, 0.172], near: 'south-west of Parlour' } },
  { id: 'inventors', name: 'Inquisitive Inventors', short: 'Inventors', colour: '#8a4b08', line: 'Spent 500 years in a crystal. A bit mad now.', home: { name: 'The Work-shop', at: [0.628, 0.275], near: 'beside Luna' } },
] as const satisfies { home: QuestPlace; [key: string]: unknown }[];
export type GuildId = (typeof GUILDS)[number]['id'];

export const PLACES: QuestPlace[] = [
  { name: 'Hoarder’s Hall', at: [0.498, 0.543], near: 'west of Village Green' },
  { name: 'The Archive', at: [0.431, 0.556], near: 'beside Hoarder’s Hall' },
  { name: 'The Arena', at: [0.563, 0.579], near: 'beside Hoarder’s Hall' },
  { name: 'Mad Madi’s Mending House', at: [0.467, 0.574], near: 'beside Hoarder’s Hall' },
  { name: 'House of Heartless', at: [0.6, 0.57], near: 'across the creek from Hoarder’s Hall' },
];

/** The guild someone chose. Anything this version doesn't know counts as none. */
export const guildOf = (id: string | undefined) => GUILDS.find((g) => g.id === id);

/** Every quest session in the programme, in order. */
export const questSessions = (data: Pick<FestivalData, 'events'>): Event[] =>
  data.events.filter((e) => e.title === GAME || e.with === GAME).sort((a, b) => Date.parse(a.start) - Date.parse(b.start));

/** The session that is on, or else the next one. Undefined once the final is over. */
export const nextQuest = (sessions: Event[], now: number) => sessions.find((e) => Date.parse(e.end) > now);
