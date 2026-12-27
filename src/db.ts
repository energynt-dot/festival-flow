import Dexie, { type Table } from 'dexie';
import { DATA_VERSION, readBundle } from './lib/bundle';
import { isLive } from './lib/checkins';
import { newId } from './lib/share';
import type { Booking, CrewCheckIn, CrewLobby, FestivalData, Pin, Settings } from './types';

export class FestivalDb extends Dexie {
  festival!: Table<{ id: 'current'; version: string; data: FestivalData }, string>;
  pins!: Table<Pin, string>;
  lobbies!: Table<CrewLobby, string>;
  checkIns!: Table<CrewCheckIn, string>;
  settings!: Table<Settings, string>;
  bookings!: Table<Booking, string>;

  constructor(options?: { indexedDB: IDBFactory; IDBKeyRange: typeof IDBKeyRange }) {
    super('festival-flow', options);
    this.version(1).stores({ festival: 'id', pins: 'id', lobbies: 'id', checkIns: 'id, lobbyId', settings: 'id' });
    this.version(2).stores({ bookings: 'id' });
  }
}

export let db: FestivalDb;

const firstSettings = (): Settings => ({
  id: 'me', memberId: newId(), lobbyId: null, theme: 'auto', ground: 'dry', pace: 'steady', stepFreeOnly: false, bufferMin: 5,
});

/** The programme and map from IndexedDB, filled from the bundle. Never touches the network. */
export async function loadFestival(store: FestivalDb): Promise<FestivalData> {
  const saved = await store.festival.get('current').catch(() => undefined);
  if (saved?.version === DATA_VERSION && saved.data?.venues?.length && saved.data.edges?.length) return saved.data;
  const data = readBundle();
  // A full disk must not stop the app opening: the bundle is already in memory.
  await store.festival.put({ id: 'current', version: DATA_VERSION, data }).catch(() => undefined);
  return data;
}

export const dropExpiredCheckIns = (store: FestivalDb, now: number) => store.checkIns.filter((c) => !isLive(c, now)).delete();

const SLOW_MS = 4_000;
const inTime = <T>(work: PromiseLike<T>) =>
  new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new DOMException('Storage did not answer.', 'TimeoutError')), SLOW_MS);
    work.then(resolve, reject).then(() => clearTimeout(timer));
  });

/**
 * Saves something that matters, trying twice. Phones can cut an app off from its storage after hours in
 * the background, or run out of room. In between it opens storage again, and gives up the saved copy of
 * the programme, which is also in the app itself. `write` may run twice, so it must set a result, not flip one.
 */
export async function keepTrying<T>(write: () => PromiseLike<T>): Promise<T> {
  try {
    return await inTime(write());
  } catch {
    db.close({ disableAutoOpen: false });
    await inTime(db.open());
    await inTime(db.festival.clear()).catch(() => undefined);
    return inTime(write());
  }
}

/** What to tell someone whose phone would not save. The name at the end says why, for whoever they ask. */
export function notSaved(e: unknown) {
  const { name, inner } = (e ?? {}) as { name?: string; inner?: { name?: string } };
  return `Your phone didn’t save that. Close the app fully and open it again. If it keeps happening, free up some space on the phone. (${inner?.name ?? name ?? 'Unknown'})`;
}

/**
 * Opens storage. Where the browser refuses IndexedDB (some private windows), it runs the same
 * database in memory, so the app still works but forgets on close: `saved` is false.
 */
export async function start(open: () => FestivalDb = () => new FestivalDb()) {
  let saved = true;
  try {
    db = open();
    await db.open();
    await db.settings.count();
  } catch {
    saved = false;
    const fake = await import('fake-indexeddb');
    db = new FestivalDb({ indexedDB: fake.indexedDB, IDBKeyRange: fake.IDBKeyRange });
    await db.open();
  }
  if (!(await db.settings.get('me'))) await db.settings.put(firstSettings());
  await dropExpiredCheckIns(db, Date.now());
  return { festival: await loadFestival(db), saved };
}
