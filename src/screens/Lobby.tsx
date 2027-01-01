import { useState } from 'react';
import { DayPlan, LegNote, isClash } from '../components/DayPlan';
import { Version } from '../components/Version';
import { Bookings, NextBooking } from '../components/Bookings';
import { Invites } from '../components/Invites';
import { ProfileFields } from '../components/ProfileFields';
import { ShareCode } from '../components/ShareCode';
import { Choice, DayTabs, Dot, Sheet, VenueSelect } from '../components/ui';
import { CHECK_INS_END } from '../lib/checkins';
import { CLOSED } from '../lib/closed';
import { type Profile, face, joinName, randomAvatar, splitName } from '../lib/profile';
import { encodeCrew } from '../lib/share';
import { clock, dayStart, festivalDay } from '../lib/time';
import { LIVE_URL, SAMPLE, checkIn, checkOut, onDay, rename, turnOnLive, useApp } from '../state';

const HOUR_PX = 58;

/** Everyone's day side by side, one column each. */
function Board({ onOpen }: { onOpen: (memberId: string) => void }) {
  const { plans, day, now, venues } = useApp();
  const rows = plans.map((p) => ({ ...p, ...onDay(p, day) }));
  const all = rows.flatMap((r) => r.stops);
  const base = dayStart(day);
  const hourOf = (ms: number) => (ms - base) / 36e5;
  const from = all.length ? Math.floor(Math.min(...all.map((s) => hourOf(s.start)))) : 5;
  const to = all.length ? Math.ceil(Math.max(...all.map((s) => hourOf(s.end)))) : 13;
  const y = (ms: number) => (hourOf(ms) - from) * HOUR_PX;
  const hours = Array.from({ length: to - from + 1 }, (_, i) => base + (from + i) * 36e5);
  const showNow = festivalDay(now) === day && hourOf(now) >= from && hourOf(now) <= to;

  return (
    <div className="scroller -mx-4 px-4">
      <div className="grid min-w-full" style={{ gridTemplateColumns: `3.1rem repeat(${rows.length}, minmax(6rem, 1fr))` }}>
        <span />
        {rows.map((r) => (
          <button key={r.member.id} onClick={() => onOpen(r.member.id)} className="mx-0.5 mb-2 min-h-11 truncate rounded-lg px-2 font-bold" style={{ background: `var(--m${r.member.colour})`, color: 'var(--on-m)' }}>
            {splitName(r.member.name).avatar} {splitName(r.member.name).name}
          </button>
        ))}
        <div className="relative" style={{ height: (to - from) * HOUR_PX + 20 }}>
          {hours.map((h) => <span key={h} className="absolute -translate-y-1/2 text-[13px] text-soft" style={{ top: y(h) }}>{clock(h).replace(':00', '')}</span>)}
        </div>
        {rows.map((r, col) => (
          <div key={r.member.id} className="relative" style={{ height: (to - from) * HOUR_PX + 20 }}>
            {hours.map((h) => <span key={h} className="absolute inset-x-0 border-t border-line" style={{ top: y(h) }} />)}
            {!r.stops.length && <p className="absolute inset-x-1 top-3 text-center text-[15px] text-soft">No picks yet</p>}
            {r.stops.map((s) => {
              const leg = r.legs.find((l) => l.to.key === s.key);
              const height = Math.max(25, ((s.end - s.start) / 36e5) * HOUR_PX - 3);
              const bad = leg && isClash(leg);
              return (
                <button key={s.key} onClick={() => onOpen(r.member.id)} className={`absolute inset-x-0.5 overflow-hidden rounded-md border-l-[6px] px-1.5 ${s.dropIn ? 'z-0 border-dashed bg-bg' : 'bg-panel'} text-left text-[14px] font-semibold leading-[1.15]`}
                  style={{ top: y(s.start), height, borderColor: `var(--m${r.member.colour})`, ...(bad && { background: 'var(--warn)', color: 'var(--on-warn)' }) }}
                  aria-label={`${splitName(r.member.name).name}: ${venues.get(s.venueId)!.name}, ${clock(s.start)} to ${clock(s.end)}${bad ? ', clash' : ''}`}>
                  {venues.get(s.venueId)!.name}
                  {height > 48 && <span className="block text-[13px] font-normal">{clock(s.start)}</span>}
                </button>
              );
            })}
            {showNow && <span className="absolute inset-x-0 z-10 h-[3px] bg-brand" style={{ top: y(now) }}>{col === 0 && <span className="absolute -left-11 -top-2.5 bg-bg text-[13px] font-bold text-brand">Now</span>}</span>}
          </div>
        ))}
      </div>
    </div>
  );
}

/** Your avatar and name, and the way to change them. */
function Me() {
  const app = useApp();
  const now = splitName(app.me.name);
  const [draft, setDraft] = useState<Profile | null>(null);
  return (
    <>
      <button className="flex min-h-14 w-full items-center gap-3 rounded-lg bg-panel px-3 py-2 text-left" onClick={() => setDraft({ ...now, avatar: now.avatar ?? randomAvatar() })}>
        <span className="grid size-10 shrink-0 place-items-center rounded-full text-[22px] font-bold leading-none" style={{ background: `var(--m${app.me.colour})`, color: 'var(--on-m)' }}>{face(app.me.name)}</span>
        <span className="min-w-0 grow truncate text-lg font-bold">{now.name}</span>
        <span className="shrink-0 font-semibold text-brand underline underline-offset-4">{now.avatar ? 'Change' : 'Go undercover'}</span>
      </button>
      {draft && (
        <Sheet title="Your avatar and name" onClose={() => setDraft(null)}>
          <form className="space-y-4" onSubmit={async (e) => {
            e.preventDefault();
            await rename(app, joinName(draft));
            setDraft(null);
          }}>
            <ProfileFields id="profile-name" value={draft} onChange={setDraft} />
            <button className="btn btn-main w-full" disabled={!draft.name.trim()}>Save</button>
          </form>
        </Sheet>
      )}
    </>
  );
}

function CheckIns() {
  const app = useApp();
  const { checkIns, plans, me, now, venues, say, live } = app;
  const [open, setOpen] = useState(false);
  const [venueId, setVenueId] = useState('amphi');
  const [hours, setHours] = useState(2);
  const mine = checkIns.find((c) => c.id === me.id);
  const over = now >= CHECK_INS_END;
  return (
    <section className="space-y-3">
      <h2 className="text-2xl">Checked in</h2>
      {checkIns.length ? (
        <ul className="space-y-2">
          {checkIns.map((c) => {
            const m = plans.find((p) => p.member.id === c.id)?.member;
            return m && (
              <li key={c.id} className="flex items-center gap-3">
                <Dot colour={m.colour}>{face(m.name)}</Dot>
                <span><b>{splitName(m.name).name}</b> at {venues.get(c.venueId)!.name}, {clock(c.at)}. Disappears {clock(c.expiresAt)}.</span>
              </li>
            );
          })}
        </ul>
      ) : <p className="text-soft">{over ? 'Check-ins ended with the festival, after 2 January.' : 'Nobody is checked in. Your place stays private unless you check in.'}</p>}
      <div className="flex gap-2">
        <button className="btn grow" disabled={over} onClick={() => setOpen(true)}>{mine ? 'Change my check-in' : 'Check in'}</button>
        {mine && <button className="btn grow" onClick={() => checkOut(app)}>Check out</button>}
      </div>
      {open && (
        <Sheet title="Check in" onClose={() => setOpen(false)}>
          <label className="block"><span className="mb-1 block font-semibold">Where are you?</span><VenueSelect id="check-venue" value={venueId} onChange={setVenueId} /></label>
          <Choice label="Show it for" value={hours} onChange={setHours} options={[[1, '1 hour'], [2, '2 hours'], [4, '4 hours']]} />
          <p className="text-soft">{live ? 'Your crew sees this live when you both have internet.' : 'Your crew sees this the next time they scan or open your crew code.'} All check-ins are deleted after 2 January.</p>
          <button className="btn btn-main w-full" onClick={async () => {
            say((await checkIn(app, venueId, hours)) ? live ? 'Checked in.' : 'Checked in. Share your crew code to pass it on.' : 'Check-ins have ended.');
            setOpen(false);
          }}>Check in</button>
        </Sheet>
      )}
    </section>
  );
}

function LiveUpdates({ onShare }: { onShare: () => void }) {
  const app = useApp();
  const { live, lobby, now } = app;
  if (!LIVE_URL || lobby.id === SAMPLE) return null;
  if (now >= CHECK_INS_END) return lobby.key ? (
    <section className="space-y-3">
      <h2 className="text-2xl">Live updates</h2>
      <p className="text-soft">These ended with the festival, after 2 January. Everything your phone already had is still here, and you can still swap plans with a code.</p>
    </section>
  ) : null;
  return (
    <section className="space-y-3">
      <h2 className="text-2xl">Live updates</h2>
      {live ? (
        <p role="status">{live === 'live' ? <><b>On.</b> Your crew’s changes show up here by themselves.</> : <><b>Waiting for internet.</b> Your changes are saved here, and go out when it’s back.</>}</p>
      ) : (
        <>
          <p className="text-soft">{lobby.key ? 'Off on this phone.' : 'See each other’s changes without scanning, when you have internet.'} Names, picks and check-ins are locked so only people with your crew’s link can read them.</p>
          <button className="btn w-full" onClick={async () => {
            const first = !lobby.key;
            await turnOnLive(app);
            if (first) onShare();
          }}>Turn on live updates</button>
        </>
      )}
    </section>
  );
}

export function Lobby({ onScan, onPaste, onPick }: { onScan: () => void; onPaste: () => void; onPick: () => void }) {
  const { plans, me, day, lobby, checkIns, now, live } = useApp();
  const [sharing, setSharing] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const mine = plans.find((p) => p.member.id === me.id);
  const clashes = mine ? onDay(mine, day).legs.filter(isClash) : [];
  const opened = plans.find((p) => p.member.id === openId);
  const openedDay = opened && onDay(opened, day);
  return (
    <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_20rem]">
      <section className="space-y-4">
        <Me />
        {!CLOSED && <Invites />}
        <NextBooking />
        <DayTabs />
        {clashes.length > 0 && (
          <div className="space-y-2">
            <h2 className="text-xl">{clashes.length === 1 ? 'One clash in your day' : `${clashes.length} clashes in your day`}</h2>
            {clashes.map((l) => (
              <div key={l.to.key}><p className="mb-1 font-semibold">{l.from.title} to {l.to.title}</p><LegNote leg={l} /></div>
            ))}
          </div>
        )}
        <Board onOpen={setOpenId} />
        {!CLOSED && <button className="btn btn-main w-full" onClick={onPick}>Pick where you’ll be</button>}
      </section>
      <div className="space-y-8">
        <Bookings onPaste={onPaste} />
        <LiveUpdates onShare={() => setSharing(true)} />
        <section className="space-y-3">
          <h2 className="text-2xl">{live && !CLOSED ? 'Add people, or swap with no internet' : 'Swap plans'}</h2>
          <p className="text-soft">{CLOSED && 'For people already in your crew. '}Show your code, then scan theirs. It needs no internet, and carries everyone’s latest picks that your phone knows.</p>
          <div className="flex gap-2">
            <button className="btn grow" onClick={() => setSharing(true)}>Show my code</button>
            <button className="btn grow" onClick={onScan}>Scan a code</button>
          </div>
        </section>
        {!CLOSED && <CheckIns />}
        <Version />
      </div>
      {sharing && (
        <Sheet title={CLOSED ? `${lobby.name}’s plans` : `Join ${lobby.name}`} onClose={() => setSharing(false)}>
          <ShareCode code={encodeCrew(lobby, checkIns, now)} />
          <p className="text-soft">Anyone with this code can see the crew’s names, picks and current check-ins{live ? ', now and as they change. Only send it to your crew. Anyone who joined before live updates were on needs to open it once' : ''}.</p>
        </Sheet>
      )}
      {opened && openedDay && (
        <Sheet title={`${splitName(opened.member.name).name}’s day`} onClose={() => setOpenId(null)}>
          {openedDay.stops.length ? <DayPlan {...openedDay} colour={opened.member.colour} /> : <p>No picks for this day yet.</p>}
          {opened.unknown > 0 && <p className="text-soft">{opened.unknown} of their picks are not in this phone’s programme.</p>}
        </Sheet>
      )}
    </div>
  );
}
