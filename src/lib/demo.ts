import type { CrewLobby, CrewMember, FestivalData, Kind } from '../types';
import { festivalDay } from './time';

/** A made-up crew for looking around, built from real sessions. Each of your days has one clash on purpose. */
export function demoCrew(data: FestivalData, myId: string, now: number): CrewLobby {
  const mapped = new Map(data.venues.map((v) => [v.id, v.node]));
  const fixed = data.events
    .filter((e) => !e.dropIn && !e.seasonCampersOnly && mapped.get(e.venueId))
    .map((e) => ({ ...e, from: Date.parse(e.start), to: Date.parse(e.end) }))
    .sort((a, b) => a.from - b.from || a.id.localeCompare(b.id));

  const member = (id: string, name: string, colour: number, kinds: Kind[], clash: boolean): CrewMember => {
    const picks = data.days.flatMap((day) => {
      const today = fixed.filter((e) => festivalDay(e.from) === day);
      const chosen: typeof today = [];
      for (const kind of kinds) {
        const free = (chosen.at(-1)?.to ?? 0) + 40 * 6e4;
        const next = today.find((e) => e.kind === kind && e.from >= free);
        if (next) chosen.push(next);
      }
      // Something that starts the moment an earlier pick ends, somewhere else.
      const tooSoon = clash && chosen.flatMap((c, i) =>
        today.filter((e) => e.from === c.to && e.to <= (chosen[i + 1]?.from ?? Infinity) && mapped.get(e.venueId) !== mapped.get(c.venueId))).at(-1);
      if (tooSoon) chosen.push(tooSoon);
      return chosen.map((e) => ({ eventId: e.id }));
    });
    return { id, name, colour, picks, updatedAt: now };
  };
  return {
    id: 'sample',
    name: 'Sample crew',
    members: [
      member(myId, 'You 🦘', 0, ['yoga', 'talks', 'circus', 'music', 'music'], true),
      member('asha', 'Asha 🦜', 1, ['kids', 'arts', 'talks', 'music', 'circus'], false),
      member('theo', 'Theo 🐙', 2, ['music', 'music', 'arts', 'music', 'music', 'music'], false),
    ],
  };
}
