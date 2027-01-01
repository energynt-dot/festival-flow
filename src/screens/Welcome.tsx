import { useState } from 'react';
import { BookingLine, OpenTickets } from '../components/Bookings';
import { ProfileFields } from '../components/ProfileFields';
import { db } from '../db';
import { CHECK_INS_END } from '../lib/checkins';
import { placeFor, upcoming } from '../lib/bookings';
import { demoCrew } from '../lib/demo';
import { newKey } from '../lib/live';
import { type Profile, freshProfile, joinName } from '../lib/profile';
import { newId } from '../lib/share';
import { LIVE_URL, SAMPLE, enterLobby, saveSettings } from '../state';
import type { Booking, Event, FestivalData, Settings, Venue } from '../types';

interface Props { data: FestivalData; settings: Settings; bookings: Booking[]; events: Map<string, Event>; venues: Map<string, Venue>; now: number; onScan: () => void }

export function Welcome({ data, settings, bookings, events, venues, now, onScan }: Props) {
  const booked = upcoming(bookings, now);
  const [profile, setProfile] = useState<Profile>(freshProfile);
  const [crew, setCrew] = useState('');
  const start = () => enterLobby(settings, { id: newId(), name: crew.trim(), members: [], ...(LIVE_URL && { key: newKey() }) }, joinName(profile), null);
  const sample = async () => {
    await db.lobbies.put(demoCrew(data, settings.memberId, Date.now()));
    await saveSettings({ lobbyId: SAMPLE });
  };
  return (
    <main className="min-h-dvh bg-band text-on-band">
      {booked.length > 0 && (
        <section className="bg-bg px-5 pb-4 pt-[max(1.25rem,env(safe-area-inset-top))] text-ink">
          <div className="mx-auto max-w-5xl">
            <h2 className="text-2xl">Your bookings</h2>
            <ul>{booked.map((b) => <li key={b.id} className="space-y-2 border-b border-line py-3"><BookingLine b={b} place={placeFor(b, events, venues)} /><OpenTickets b={b} /></li>)}</ul>
            <p className="pt-3 text-soft">Start or join a crew to change or share these. Your picks are saved too, and come with you.</p>
          </div>
        </section>
      )}
      <div className="mx-auto grid max-w-5xl gap-8 px-5 pb-10 pt-[max(3rem,env(safe-area-inset-top))] md:grid-cols-2 md:items-center md:pt-20">
        <div>
          <h1 className="text-[clamp(2.75rem,13vw,5rem)] leading-[0.98]">Feeling I might…</h1>
          <p className="mt-4 max-w-[34ch] text-lg">Pick venues by time with your crew at Woodford. See the day on a map, and know if you can walk it. Works with no internet.</p>
          <svg viewBox="0 0 400 120" className="mt-6 w-full max-w-md" aria-hidden>
            <path d="M20 96C90 96 90 30 165 40s70 60 130 40 40-50 80-54" fill="none" stroke="currentColor" strokeWidth="7" strokeLinecap="round" strokeDasharray="1 16" />
            {[[20, 96, '1'], [165, 40, '2'], [295, 80, '3']].map(([x, y, n]) => (
              <g key={n}><circle cx={x} cy={y} r="17" fill="var(--on-band)" /><text x={x} y={+y! + 7} textAnchor="middle" fontSize="20" fontWeight="800" fill="var(--band)">{n}</text></g>
            ))}
            <path d="M375 34c-5-8-14-14-14-23a14 14 0 0 1 28 0c0 9-9 15-14 23z" fill="var(--warn)" />
          </svg>
        </div>
        <div className="space-y-4 rounded-2xl border-2 border-line bg-bg p-5 text-ink">
          <form className="space-y-4" onSubmit={(e) => (e.preventDefault(), start())}>
            <ProfileFields id="my-name" value={profile} onChange={setProfile} />
            <label className="block"><span className="mb-1 block font-semibold">Crew name</span>
              <input id="crew-name" className="field" value={crew} maxLength={24} onChange={(e) => setCrew(e.target.value)} autoComplete="off" /></label>
            <p className="text-[15px] text-soft">No account, email, phone number or photo needed.</p>
            <button className="btn btn-main w-full" disabled={!profile.name.trim() || !crew.trim()}>Start a crew</button>
            {LIVE_URL && now < CHECK_INS_END && <p className="text-[15px] text-soft">With internet, your crew’s changes update live. They’re locked so only people with your crew’s link can read them. You can turn this off in settings.</p>}
          </form>
          <button className="btn w-full" onClick={onScan}>Join with a code</button>
          <button className="min-h-11 w-full font-semibold underline underline-offset-4" onClick={sample}>Look around with a sample crew</button>
        </div>
      </div>
    </main>
  );
}
