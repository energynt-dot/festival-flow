import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { db, start } from '../src/db';
import { readBundle } from '../src/lib/bundle';
import { GUILDS, PLACES, guildOf, nextQuest, questSessions } from '../src/lib/quest';
import { saveSettings } from '../src/state';

const at = (t: string) => Date.parse(`${t}:00+10:00`);
const sessions = questSessions(readBundle());

describe('the quest', () => {
  it('runs from the opening to the final, both at Hoarder’s Hall', () => {
    expect(sessions).toHaveLength(8);
    expect(sessions[0]).toMatchObject({ title: 'Opening Act', venueId: 'hoard' });
    expect(sessions.at(-1)).toMatchObject({ title: 'Championship of Champions', venueId: 'hoard' });
  });
  it('says what is on, what is next, and when it is over', () => {
    expect(nextQuest(sessions, at('2026-12-27T14:10'))?.title).toBe('Opening Act');
    expect(nextQuest(sessions, at('2026-12-27T14:30'))?.start).toBe('2026-12-27T14:30:00+10:00');
    expect(nextQuest(sessions, at('2026-12-28T20:00'))?.start).toBe('2026-12-29T14:00:00+10:00');
    expect(nextQuest(sessions, at('2027-01-01T18:00'))).toBeUndefined();
  });
  it('puts every guild and place on the map', () => {
    for (const { at } of [...GUILDS.map((g) => g.home), ...PLACES]) for (const n of at) expect(n > 0 && n < 1).toBe(true);
  });
  it('starts everyone with no guild, and remembers "not yet" and a choice', async () => {
    await start();
    const saved = async () => (await db.settings.get('me'))!.guild;
    expect(await saved()).toBeUndefined();
    await saveSettings({ guild: 'wait' });
    expect(await saved()).toBe('wait');
    expect(guildOf(await saved())).toBeUndefined();
    await saveSettings({ guild: 'druids' });
    expect(guildOf(await saved())?.name).toBe('Dramatic Druids');
    expect(guildOf('elves')).toBeUndefined();
  });
});
