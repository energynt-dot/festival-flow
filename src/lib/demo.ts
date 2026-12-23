import type { CrewLobby, CrewMember } from '../types';

/** A made-up crew for looking around. Your own days have clashes on purpose. */
export function demoCrew(myId: string, now: number): CrewLobby {
  const picks = (slots: string) => [...'012345'].flatMap((day) => [...slots].map((slot) => ({ eventId: day + slot })));
  const member = (id: string, name: string, colour: number, slots: string): CrewMember => ({ id, name, colour, picks: picks(slots), updatedAt: now });
  return {
    id: 'sample',
    name: 'Sample crew',
    members: [member(myId, 'You', 0, '257bcfhi'), member('asha', 'Asha', 1, '489dgil'), member('theo', 'Theo', 2, '36aejm')],
  };
}
