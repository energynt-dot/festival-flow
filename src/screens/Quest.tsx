import { useEffect, useRef, useState } from 'react';
import { GuildArt } from '../components/GuildArt';
import { QUEST_MAP, QuestMap } from '../components/QuestMap';
import { SessionSheet } from '../components/SessionSheet';
import { GUILDS, PLACES, type QuestPlace, guildOf, nextQuest, questSessions } from '../lib/quest';
import { clock, dayLabel, festivalDay } from '../lib/time';
import { saveSettings, useApp } from '../state';
import type { Event } from '../types';

const STEPS = [
  ['Find someone in costume', 'About 20 characters roam the festival. Tell any of them “I would like to play”.'],
  ['Do your first quest', 'It’s a short one. You don’t need to register, pay or have a guild.'],
  ['Get your adventurer’s heart', 'After that first quest, buy it from the Archivist at the Archive, beside Hoarder’s Hall. No price is listed, so ask.'],
  ['Explore the guilds', 'Solve their puzzles to earn quest money, and spend it on relics that make you stronger.'],
  ['Duel in the arena', 'It’s beside Hoarder’s Hall too. Climb the leaderboard, because the top players from each guild meet in the final.'],
];

function Guild({ onFind }: { onFind: (place: QuestPlace) => void }) {
  const { settings } = useApp();
  const [choosing, setChoosing] = useState(false);
  const mine = guildOf(settings.guild);
  const choose = (guild: string) => (setChoosing(false), scrollTo(0, 0), saveSettings({ guild }));

  if (choosing) return (
    <section className="space-y-3">
      <h2 className="text-2xl">Which guild?</h2>
      <ul className="space-y-2">
        {GUILDS.map((g) => (
          <li key={g.id}>
            <button onClick={() => choose(g.id)} aria-pressed={g === mine} className="flex w-full items-end gap-3 overflow-hidden rounded-2xl pl-2 pr-4 text-left text-white" style={{ background: g.colour }}>
              <GuildArt id={g.id} className="size-24 shrink-0" />
              <span className="self-center py-2"><span className="block font-sign text-xl font-bold leading-tight">{g.name}</span>{g.line}</span>
            </button>
          </li>
        ))}
      </ul>
      <button className="btn w-full" onClick={() => (mine ? setChoosing(false) : choose('wait'))}>{mine ? `Stay with the ${mine.short}` : 'Not yet, I’m still wondering'}</button>
    </section>
  );

  if (mine) return (
    <section className="flex items-end gap-2 overflow-hidden rounded-2xl pl-5 text-white" style={{ background: mine.colour }}>
      <div className="min-w-0 grow self-center py-4">
        <p>Your guild</p>
        <h2 className="text-3xl">{mine.name}</h2>
        <p>Home is {mine.home.name}, {mine.home.near}.</p>
        <div className="flex flex-wrap gap-x-4">
          {QUEST_MAP && <button className="min-h-11 font-semibold underline underline-offset-4" onClick={() => onFind(mine.home)}>Find it</button>}
          <button className="min-h-11 font-semibold underline underline-offset-4" onClick={() => setChoosing(true)}>Change guild</button>
        </div>
      </div>
      <GuildArt id={mine.id} className="w-[38%] max-w-56 shrink-0" />
    </section>
  );

  const wondering = settings.guild === 'wait';
  return (
    <section className="space-y-3 rounded-2xl bg-panel p-5">
      <h2 className="text-3xl">{wondering ? 'Still wondering' : 'Are you ready to join a guild?'}</h2>
      <p>{wondering ? 'No rush. You can start questing without one, meet all the guilds, and choose here when you’re ready.' : 'You don’t need one to start questing.'}</p>
      <div className="grid grid-cols-5 gap-1" aria-hidden>{GUILDS.map((g) => <span key={g.id} className="overflow-hidden rounded-b-full rounded-t-lg px-0.5 pb-3 pt-1" style={{ background: g.colour }}><GuildArt id={g.id} className="w-full" /></span>)}</div>
      <button className="btn btn-main w-full" onClick={() => setChoosing(true)}>{wondering ? 'I’m ready to join a guild' : 'Yes, I’m ready'}</button>
      {!wondering && <button className="btn w-full" onClick={() => choose('wait')}>Not yet, I’m still wondering</button>}
    </section>
  );
}

/** The festival's live quest game: joining a guild, how to play, and when. */
export function Quest() {
  const { data, now, venues } = useApp();
  const [openId, setOpenId] = useState<string | null>(null);
  const [target, setTarget] = useState<{ place: QuestPlace } | null>(null);
  const map = useRef<HTMLElement>(null);
  const find = (place: QuestPlace) => {
    setTarget({ place });
    map.current?.scrollIntoView({ block: 'start' });
  };
  useEffect(() => {
    map.current?.querySelector('[aria-pressed=true]')?.scrollIntoView({ block: 'nearest', inline: 'center' });
  }, [target]);
  const sessions = questSessions(data);
  const next = nextQuest(sessions, now);
  const when = (e: Event) => {
    const { week, date } = dayLabel(festivalDay(Date.parse(e.start)));
    return `${week} ${date}, ${clock(Date.parse(e.start))} to ${clock(Date.parse(e.end))}`;
  };
  const on = next && Date.parse(next.start) <= now;
  return (
    <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl">Champions of the Arena</h1>
          <p className="mt-1">A live quest game all over the festival. Solve puzzles, level up, then duel for the title.</p>
        </div>
        <Guild onFind={find} />
        {next ? (
          <button className="block w-full rounded-2xl bg-warn p-5 text-left text-on-warn" aria-haspopup="dialog" onClick={() => setOpenId(next.id)}>
            <span className="block font-sign text-2xl font-bold leading-tight">{on ? `On now until ${clock(Date.parse(next.end))}` : 'Next quest'}</span>
            <span className="block font-semibold">{next.title}{!on && `: ${when(next)}`}</span>
            <span className="block">{next.venueId === 'roam' ? 'Look for anyone in costume around the festival.' : `Meet at ${venues.get(next.venueId)!.name}.`}</span>
          </button>
        ) : <p className="rounded-2xl bg-panel p-5 text-lg font-bold">The game is over for this festival.</p>}
      </div>
      <div className="space-y-8">
        {QUEST_MAP && (
          <section ref={map} className="space-y-3 pt-2">
            <h2 className="text-2xl">The quest map</h2>
            <div role="group" aria-label="Find on the map" className="scroller -mx-4 flex gap-1.5 px-4">
              {[...GUILDS.map((g) => ({ label: g.short, place: g.home as QuestPlace })), ...PLACES.map((place) => ({ label: place.name, place }))].map(({ label, place }) => (
                <button key={label} aria-pressed={target?.place === place} onClick={() => setTarget({ place })} className={`min-h-11 shrink-0 rounded-lg px-3 font-medium ${target?.place === place ? 'bg-ink text-bg' : 'bg-panel'}`}>{label}</button>
              ))}
            </div>
            <p role="status" className="min-h-6">{target ? <><b>{target.place.name}</b> is {target.place.near}.</> : 'Tap a name to find it, or pinch to zoom.'}</p>
            <QuestMap target={target} />
            <p className="text-[15px] text-soft">Map artwork by the makers of Champions of the Arena. Straightened from a photo of the one at the festival.</p>
          </section>
        )}
        <section>
          <h2 className="text-2xl">How to play</h2>
          <ol className="mt-2 list-decimal space-y-2 pl-6 marker:font-bold">{STEPS.map(([title, text]) => <li key={title}><b>{title}.</b> {text}</li>)}</ol>
          <p className="mt-3 text-soft">Ages 13 and up can play alone. Under 13s need a responsible adult with them.</p>
        </section>
        <section>
          <h2 className="text-2xl">When and where</h2>
          <ul>
            {sessions.map((e) => (
              <li key={e.id} className={`border-b border-line ${Date.parse(e.end) <= now ? 'opacity-55' : ''}`}>
                <button className="min-h-14 w-full py-2 text-left" aria-haspopup="dialog" onClick={() => setOpenId(e.id)}>
                  <b className="block underline decoration-soft decoration-1 underline-offset-4">{e.title}</b>
                  {when(e)}. {venues.get(e.venueId)!.name}
                </button>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-soft">Tap one to add it to your day. The guild portraits were drawn for this app. Your guild stays on this phone.</p>
        </section>
      </div>
      {openId && <SessionSheet id={openId} onClose={() => setOpenId(null)} />}
    </div>
  );
}
