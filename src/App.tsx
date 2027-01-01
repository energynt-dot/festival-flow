import Dexie from 'dexie';
import { useCallback, useEffect, useRef, useState } from 'react';
import { UpdateBar } from './components/Version';
import { BookingLine, BookingReminder, DaySelect } from './components/Bookings';
import { ReadCode } from './components/ReadCode';
import { ProfileFields } from './components/ProfileFields';
import { Icon } from './components/icons';
import { Sheet } from './components/ui';
import { db, notSaved } from './db';
import { useBack } from './lib/back';
import { CHECK_INS_END } from './lib/checkins';
import { CLOSED, GUEST } from './lib/closed';
import { demoCrew } from './lib/demo';
import { waitingInvites } from './lib/invites';
import { type Profile, freshProfile, joinName, randomAvatar, splitName } from './lib/profile';
import { type Shared, decodeShared, encodeBookings } from './lib/share';
import { festivalDay, isDark } from './lib/time';
import { Closing } from './screens/Closing';
import { Flow } from './screens/Flow';
import { Food } from './screens/Food';
import { Lobby } from './screens/Lobby';
import { PickVenues } from './screens/PickVenues';
import { Pins } from './screens/Pins';
import { Quest } from './screens/Quest';
import { SettingsSheet } from './screens/SettingsSheet';
import { Walk } from './screens/Walk';
import { Welcome } from './screens/Welcome';
import { AppContext, LIVE_URL, SAMPLE, enterLobby, saveBookings, saveSettings, updateLobby, useAppData, useLive } from './state';
import { placeFor, sessionFor } from './lib/bookings';
import type { Booking, FestivalData, Pin } from './types';

const TABS = [['lobby', 'Lobby'], ['pick', 'Pick'], ['map', 'Map'], ['food', 'Food'], ['pins', 'Pins'], ['quest', 'Quest']] as const;
/** The butterfly game is a surprise. Its pin on the Map is the only way in, so nothing else may mention it. */
type Tab = (typeof TABS)[number][0] | 'walk';

export function App({ data, saved }: { data: FestivalData; saved: boolean }) {
  const app = useAppData(data);
  const live = useLive(app);
  const [tab, setTab] = useState<Tab>('lobby');
  const [day, setDay] = useState(() => {
    const today = festivalDay(Date.now());
    return data.days.includes(today) ? today : data.days[0]!;
  });
  // Phones keep the app open overnight, so a new day must not leave it on yesterday's list.
  const today = festivalDay(app?.now ?? Date.now());
  const shownOn = useRef(today);
  useEffect(() => {
    if (shownOn.current === today) return;
    shownOn.current = today;
    if (data.days.includes(today)) setDay(today);
  }, [today, data]);
  const [open, setOpen] = useState<'scan' | 'settings' | null>(null);
  const [joining, setJoining] = useState<Extract<Shared, { type: 'crew' }> | null>(null);
  const [offered, setOffered] = useState<Pin | null>(null);
  const [booked, setBooked] = useState<Booking[] | null>(null);
  const [profile, setProfile] = useState<Profile>({ name: '', avatar: null });
  const [closing, setClosing] = useState(CLOSED);
  const [message, setMessage] = useState('');
  const say = useCallback((m: string) => setMessage(m), []);

  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(() => setMessage(''), Math.max(5000, message.length * 70));
    return () => clearTimeout(timer);
  }, [message]);

  // Anything that failed to save where nobody was watching. Without this a tap would seem to do nothing.
  useEffect(() => {
    const failed = (e: PromiseRejectionEvent) => {
      if (e.reason instanceof Dexie.DexieError) say(notSaved(e.reason));
    };
    addEventListener('unhandledrejection', failed);
    return () => removeEventListener('unhandledrejection', failed);
  }, [say]);

  const theme = app?.settings.theme;
  const night = theme === 'night' || (theme !== 'day' && isDark(app?.now ?? Date.now()));
  useEffect(() => {
    document.documentElement.dataset.mode = night ? 'night' : 'day';
    document.querySelector('meta[name=theme-color]')?.setAttribute('content', night ? '#000000' : '#b3123f');
  }, [night]);

  const settings = app?.settings;
  const lobby = app?.lobby ?? null;
  // From the history, Back leads to the closing page. A page that shows a preview moves through history by itself.
  useBack(CLOSED && !closing && !__PREVIEW__, () => (setClosing(true), scrollTo(0, 0)));
  useBack(tab !== 'lobby' && Boolean(lobby), () => (setTab('lobby'), scrollTo(0, 0)));
  useBack(tab === 'walk', () => (setTab('map'), scrollTo(0, 0)));
  // Asks the phone not to clear what is saved here when it runs low on space. It may say no.
  const keep = Boolean(lobby && lobby.id !== SAMPLE);
  useEffect(() => {
    if (keep) void navigator.storage?.persist?.().catch(() => undefined);
  }, [keep]);
  const receive = useCallback(async (s: Shared) => {
    setOpen(null);
    if (CLOSED && !lobby) return;
    if (CLOSED && s.type === 'crew' && s.lobby.id !== lobby?.id) return say('The festival has finished, so nobody can join a crew now.');
    setClosing(false);
    if (s.type === 'pin') return setOffered(s.pin);
    if (s.type === 'bookings') return setBooked(s.bookings);
    if (lobby && settings && s.lobby.id === lobby.id) {
      await updateLobby({ lobby, settings }, s);
      return say(`${lobby.name} is up to date with that phone.${live ? '' : ' Now show them your code.'}`);
    }
    const mine = lobby?.members.find((m) => m.id === settings?.memberId);
    const before = mine && splitName(mine.name);
    setProfile(before ? { ...before, avatar: before.avatar ?? randomAvatar() } : freshProfile());
    setJoining(s);
  }, [lobby, settings, live, say]);

  // Links can open in a different browser from the one the app was installed with, and each keeps its own data.
  // Pasting works whichever that is. The box to paste into opens when the phone won't share what was copied.
  const paste = async () => {
    try {
      void receive(decodeShared(await navigator.clipboard.readText(), Date.now()));
    } catch {
      setOpen('scan');
    }
  };

  // The preview has no crew of its own, so it borrows the sample one. Leaving that shows what someone new sees.
  const lent = useRef(false);
  useEffect(() => {
    if (!__PREVIEW__ || !app || lent.current) return;
    lent.current = true;
    if (!lobby) void db.lobbies.put(demoCrew(data, app.settings.memberId, Date.now())).then(() => saveSettings({ lobbyId: SAMPLE }));
  }, [app, lobby, data]);

  // Opening a shared link lands here. The code is then removed from the address bar.
  const ready = Boolean(app);
  useEffect(() => {
    if (!ready) return;
    const read = () => {
      if (!/^#[cpb]\./.test(location.hash)) return;
      const hash = location.hash;
      history.replaceState(null, '', location.pathname + location.search);
      try {
        void receive(decodeShared(hash, Date.now()));
      } catch (e) {
        say((e as Error).message);
      }
    };
    read();
    addEventListener('hashchange', read);
    return () => removeEventListener('hashchange', read);
  }, [ready, receive, say]);

  if (!app) return null;
  const mine = lobby?.members.find((m) => m.id === app.settings.memberId);

  const sheets = (
    <>
      {open === 'scan' && <ReadCode onRead={receive} onClose={() => setOpen(null)} />}
      {joining && (
        <Sheet title={`Join ${joining.lobby.name}?`} onClose={() => setJoining(null)}>
          <p>{joining.lobby.members.map((m) => m.name).join(', ') || 'Nobody'} {joining.lobby.members.length === 1 ? 'is' : 'are'} in this crew.{lobby && ` You’ll leave ${lobby.name}.${lobby.id === SAMPLE ? '' : ' Your picks come with you.'}`}</p>
          {LIVE_URL && joining.lobby.key && app.now < CHECK_INS_END && <p className="text-soft">This crew uses live updates. Your name, picks and check-ins go to everyone with the crew’s link when you have internet.</p>}
          <form className="space-y-4" onSubmit={async (e) => {
            e.preventDefault();
            await enterLobby(app.settings, joining.lobby, joinName(profile), lobby);
            await updateLobby({ lobby: joining.lobby, settings: app.settings }, joining);
            setJoining(null);
            say(LIVE_URL && joining.lobby.key && app.now < CHECK_INS_END && app.settings.live !== false ? 'You’re in. They’ll see you once you have internet.' : 'You’re in. Show them your code so they see you too.');
          }}>
            <ProfileFields id="join-name" value={profile} onChange={setProfile} />
            <button className="btn btn-main w-full" disabled={!profile.name.trim()}>Join crew</button>
          </form>
        </Sheet>
      )}
      {offered && (
        <Sheet title={offered.food === undefined ? 'Save this pin?' : 'Save this food place?'} onClose={() => setOffered(null)}>
          <p className="text-lg"><b>{offered.label}</b></p>
          {offered.food && <p className="whitespace-pre-line">{offered.food}</p>}
          <button className="btn btn-main w-full" onClick={async () => {
            await db.pins.put(offered);
            setOffered(null);
            setTab(offered.food === undefined ? 'pins' : 'food');
          }}>Save to my map</button>
        </Sheet>
      )}
      {booked && (
        <Sheet title={booked[0]?.from ? `Save bookings from ${splitName(booked[0].from).name}?` : 'Save these bookings?'} onClose={() => setBooked(null)}>
          <form className="space-y-4" onSubmit={async (e) => {
            e.preventDefault();
            await saveBookings(booked);
            setBooked(null);
            setTab('lobby');
            say(lobby ? 'Saved. They’re under Your bookings, in the Lobby.' : 'Saved. They’re at the top.');
          }}>
            {booked.map((b, i) => (
              <div key={b.id} className="space-y-2">
                <BookingLine b={b} place={placeFor(b, app.events, app.venues)} />
                {!sessionFor(b, app.events) && <label className="block"><span className="mb-1 block font-semibold">Which day?</span>
                  <DaySelect id={`day-${i}`} value={b.day} onChange={(day) => setBooked(booked.map((x) => (x === b || !x.day ? { ...x, day } : x)))} /></label>}
              </div>
            ))}
            <p className="text-soft">They stay on this phone. Nobody sees them unless you share them.</p>
            <button className="btn btn-main w-full">Save to this phone</button>
            {!__PREVIEW__ && !matchMedia('(display-mode: standalone)').matches && (
              <div className="space-y-2 border-t border-line pt-4">
                <p><b>Do you open the app from an icon?</b> This page is a browser, and the two may not share bookings. Copy them, open the app, and tap “Paste bookings” in the Lobby.</p>
                <button type="button" className="btn w-full" onClick={() => navigator.clipboard.writeText(encodeBookings(booked, booked[0]?.from)).then(() => say('Copied. Now open the app and tap Paste bookings.'), () => say('Copying was blocked.'))}>Copy for the app</button>
              </div>
            )}
          </form>
        </Sheet>
      )}
      {message && <div role="status" className="fixed inset-x-3 bottom-24 z-50 mx-auto max-w-md rounded-xl bg-ink px-4 py-3 font-medium text-bg">{message}</div>}
    </>
  );

  if (closing) return <><UpdateBar /><Closing now={app.now} hasCrew={Boolean(mine)} onEnter={() => (setClosing(false), scrollTo(0, 0))} />{sheets}</>;
  if (!CLOSED && (!lobby || !mine)) return <><UpdateBar /><Welcome data={data} settings={app.settings} bookings={app.bookings} events={app.events} venues={app.venues} now={app.now} onScan={() => setOpen('scan')} />{sheets}</>;

  // Without a crew there is only the festival to look back on, so the parts about you are left out.
  const guest = !lobby || !mine;
  const me = mine ?? { id: app.settings.memberId, name: 'You', colour: 0, picks: [], updatedAt: 0 };
  const crew = guest ? { id: GUEST, name: 'Woodford 2026/27', members: [me] } : lobby;
  const plans = guest ? [{ member: me, stops: [], legs: [], unknown: 0 }] : app.plans;
  const tabs = TABS.filter(([id]) => !guest || (id !== 'lobby' && id !== 'pins'));
  const at = tab === 'walk' ? 'map' : guest && tab === 'lobby' ? 'pick' : tab;
  const invites = CLOSED ? 0 : waitingInvites(app.plans, me.id, app.settings.answered ?? [], app.now).length;
  return (
    <AppContext value={{ ...app, plans, live, lobby: crew, me, day, setDay, say }}>
      <UpdateBar />
      <header className="border-b-2 border-line bg-band pt-[env(safe-area-inset-top)] text-on-band">
        <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-3">
          <div className="min-w-0 grow">
            <h1 className="text-[1.45rem] md:text-4xl">Feeling I might…</h1>
            <p className="truncate font-medium">{crew.name}{!guest && `, ${crew.members.length} ${crew.members.length === 1 ? 'person' : 'people'}`}</p>
          </div>
          <button className="grid size-12 shrink-0 place-items-center rounded-full border-2 border-current" aria-label="Walking and display settings" onClick={() => setOpen('settings')}><Icon name="settings" /></button>
        </div>
      </header>
      <div className="bg-panel px-4 text-center text-[15px]">
        <button className="min-h-11 font-semibold underline underline-offset-4" onClick={() => (setClosing(true), scrollTo(0, 0))}>This is history now. Back to the first page</button>
        {!saved && <p className="pb-2">This browser won’t let the app save, so picks are lost when you close it.</p>}
      </div>
      <BookingReminder />
      <main className="mx-auto max-w-6xl px-4 pb-32 pt-4">
        {at === 'lobby' && <Lobby onScan={() => setOpen('scan')} onPaste={paste} onPick={() => setTab('pick')} />}
        {at === 'pick' && <PickVenues />}
        {tab === 'map' && <Flow onWalk={() => (setTab('walk'), scrollTo(0, 0))} />}
        {tab === 'walk' && <><button className="btn mb-4" onClick={() => (setTab('map'), scrollTo(0, 0))}>Back to the map</button><Walk spotted={app.settings.spotted ?? []} onChange={(spotted) => saveSettings({ spotted })} dragonflies={app.settings.dragonflies ?? {}} onCount={(dragonflies) => saveSettings({ dragonflies })} crew={guest || crew.id === SAMPLE ? undefined : { name: crew.name, live: Boolean(live), me, others: crew.members.filter((m) => m.id !== me.id) }} /></>}
        {tab === 'food' && <Food />}
        {tab === 'pins' && <Pins onScan={() => setOpen('scan')} />}
        {tab === 'quest' && <Quest />}
      </main>
      <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-40 border-t-2 border-line bg-bg pb-[env(safe-area-inset-bottom)]">
        <div className="mx-auto grid max-w-lg auto-cols-fr grid-flow-col">
          {tabs.map(([id, label]) => (
            <button key={id} aria-current={at === id ? 'page' : undefined} onClick={() => (setTab(id), scrollTo(0, 0))} className={`grid min-h-16 place-items-center content-center gap-0.5 font-semibold ${at === id ? 'text-brand' : 'text-soft'}`}>
              <span className="relative"><Icon name={id} size={24} />{id === 'lobby' && invites > 0 && <span className="absolute -right-4 -top-1 grid size-5 place-items-center rounded-full bg-brand text-[13px] font-bold text-bg" aria-label={`${invites} ${invites === 1 ? 'invite' : 'invites'}`}>{invites}</span>}</span>{CLOSED && id === 'pick' ? 'Events' : CLOSED && id === 'lobby' ? 'Crew' : label}
            </button>
          ))}
        </div>
      </nav>
      {open === 'settings' && <SettingsSheet onClose={() => setOpen(null)} />}
      {sheets}
    </AppContext>
  );
}
