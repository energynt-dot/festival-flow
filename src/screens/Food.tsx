import { useMemo, useState } from 'react';
import { MapView } from '../components/MapView';
import { ShareCode } from '../components/ShareCode';
import { Sheet, ShowCrew } from '../components/ui';
import { db } from '../db';
import { addedShops, findFood, markOf, menuOf, placeShops } from '../lib/food';
import { isFull } from '../lib/live';
import { splitName } from '../lib/profile';
import { MAX_FOOD_NOTE, encodePin, nearestNode, newId } from '../lib/share';
import { dayLabel, isDark } from '../lib/time';
import { removePin, saveSettings, useApp } from '../state';
import type { LonLat, Menu, MenuItem, Pin, Shop } from '../types';

const Item = ({ item }: { item: MenuItem }) => (
  <li className="border-t border-line py-2.5">
    <p className="flex justify-between gap-3 font-semibold"><span>{item.name}</span><span className="shrink-0 tabular-nums">{item.price}</span></p>
    {item.tags && <p className="text-[15px] font-semibold text-brand">{item.tags.join(', ')}</p>}
    {item.detail && <p className="text-soft">{item.detail}</p>}
    {item.options && (
      <ul className="mt-1 space-y-1">
        {item.options.map((o) => <li key={o.name}><b>{o.name}</b>{o.detail && `: ${o.detail}`}{o.tags && <span className="font-semibold text-brand"> {o.tags.join(', ')}</span>}</li>)}
      </ul>
    )}
  </li>
);

function MenuBoard({ menu }: { menu: Menu }) {
  const { week, date } = dayLabel(menu.seen);
  return (
    <>
      {menu.note && <p className="rounded-lg bg-panel p-3">{menu.note}</p>}
      {menu.sections.map((s) => (
        <section key={s.name}>
          <h3 className="text-xl">{s.name}</h3>
          {s.hours && <p className="text-soft">{s.hours}</p>}
          <ul className="mt-2">{s.items.map((i) => <Item key={i.name} item={i} />)}</ul>
        </section>
      ))}
      <p className="text-soft">Typed from a photo taken {week} {date}. Prices and dishes can change. Check with the stall if you have an allergy.</p>
    </>
  );
}

/** Waits for a closing sheet, which hands focus back to the list and scrolls to it. */
const toMap = () => setTimeout(() => scrollTo(0, 0), 50);

/** A food place being added or changed. `at` is null while you choose its spot on the map. */
interface Draft { was?: Pin; at: LonLat | null; name: string; about: string; show: boolean }

export function Food() {
  const { data, now, settings, say, foodPins, pins, plans, lobby, live } = useApp();
  const [search, setSearch] = useState('');
  const [open, setOpen] = useState<{ shop?: Shop; menu?: Menu } | null>(null);
  const [target, setTarget] = useState<{ at: LonLat } | null>(null);
  const [moving, setMoving] = useState<Shop | null>(null);
  const placed = useMemo(() => placeShops(data.shops, settings.shopSpots), [data, settings.shopSpots]);
  const everything = useMemo(() => [...addedShops(foodPins), ...placed], [foodPins, placed]);
  const { shops: found, loose } = useMemo(() => findFood({ shops: everything, menus: data.menus }, search), [data, everything, search]);
  const added = found.filter((s) => s.added);
  const shops = found.filter((s) => !s.added);
  const withMenu = useMemo(() => new Set(data.menus.flatMap((m) => m.shop ?? [])), [data]);
  const bright = useMemo(() => new Set([...withMenu, ...everything.flatMap((s) => (s.added ? s.no : []))]), [withMenu, everything]);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [sharing, setSharing] = useState<Pin | null>(null);
  const picking = draft !== null && !draft.at;
  const who = (p: Pin) => (p.by ? splitName(plans.find((x) => x.member.id === p.by)?.member.name ?? 'your crew').name : 'you');
  const full = isFull([...pins, ...foodPins], lobby.id);
  const show = (shop: Shop) => setOpen({ shop, menu: menuOf(shop, data.menus) });

  const showOnMap = (shop: Shop) => {
    setTarget(shop.at && { at: shop.at });
    setSearch('');
    setOpen(null);
    toMap();
  };
  const move = async (shop: Shop, at: LonLat) => {
    await saveSettings({ shopSpots: { ...settings.shopSpots, [shop.no]: at } });
    setMoving({ ...shop, at, moved: true });
    setTarget({ at });
  };
  const putBack = async (shop: Shop) => {
    const { [shop.no]: _, ...rest } = settings.shopSpots ?? {};
    await saveSettings({ shopSpots: rest });
    setTarget(null);
    setOpen(null);
    say(`${shop.name} is back where it was.`);
  };
  const pick = (d: Draft) => {
    setDraft(d);
    setMoving(null);
    setSearch('');
    setOpen(null);
    toMap();
  };
  const save = async (d: Draft) => {
    const pin: Pin = {
      id: d.was?.id ?? newId(), label: d.name.trim(), food: d.about.trim(), at: d.at!, nodeId: nearestNode(d.at!, data), createdAt: d.was?.createdAt ?? Date.now(),
      ...(live ? d.show && { lobbyId: lobby.id } : d.was?.lobbyId && { lobbyId: d.was.lobbyId }),
    };
    await db.pins.put(pin);
    setDraft(null);
    setTarget({ at: pin.at });
    say(live && pin.lobbyId ? `Saved. ${lobby.name} will see it when you have internet.` : 'Saved on this phone.');
  };
  const remove = async (p: Pin) => {
    await removePin(p);
    setOpen(null);
    setTarget(null);
    say(p.by ? `${p.label} is gone from your phone. ${who(p)} still has it.` : `${p.label} deleted.`);
  };
  const copySpot = async (shop: Shop) => {
    const text = `${shop.name} (${shop.no}) is at ${shop.at!.map((n) => n.toFixed(6)).join(', ')}`;
    say(await navigator.clipboard.writeText(text).then(() => 'Copied.', () => text));
  };

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_22rem]">
      <section className="space-y-3">
        {moving ? (
          <div className="flex items-center justify-between gap-3">
            <p role="status" className="font-semibold">{moving.moved ? `${moving.name} is here now. Tap again to adjust it.` : `Zoom in, then tap where ${moving.name} is.`}</p>
            <button className="btn btn-main shrink-0" onClick={() => setMoving(null)}>{moving.moved ? 'Done' : 'Cancel'}</button>
          </div>
        ) : picking ? (
          <div className="flex items-center justify-between gap-3">
            <p role="status" className="font-semibold">Zoom in, then tap where {draft.name || 'the food'} is.</p>
            <button className="btn btn-main shrink-0" onClick={() => setDraft(null)}>Cancel</button>
          </div>
        ) : (
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-2xl">Food map</h2>
            <button className="btn btn-main shrink-0" onClick={() => pick({ at: null, name: '', about: '', show: !full })}>Add a place</button>
          </div>
        )}
        <MapView
          data={data} dark={isDark(now)} camping={false} shops={found.length ? found : everything} withMenu={bright} onShop={show} onTap={moving ? (at) => void move(moving, at) : picking ? (at) => setDraft({ ...draft, at }) : undefined} target={target}
          className="-mx-4 h-[min(52dvh,34rem)] lg:mx-0 lg:h-[calc(100dvh-14rem)] lg:min-h-96 lg:rounded-2xl"
        />
        <p className="text-soft">Numbers match the festival’s printed map. Zoom in to see them all, and tap one to open it.{withMenu.size > 0 && ' Pink ones have a menu.'}{foodPins.length > 0 && ' Stars were added by you or your crew.'}</p>
      </section>
      <aside className="space-y-4">
        <input id="food-search" type="search" className="field" aria-label="Search shops and dishes" placeholder="Search shops and dishes" value={search} onChange={(e) => setSearch(e.target.value)} />
        {added.length > 0 && (
          <section>
            <h2 className="text-xl">Added by you and your crew</h2>
            <ul className="mt-2">
              {added.map((s) => (
                <li key={s.added!.id}>
                  <button className="flex min-h-12 w-full items-center gap-3 border-t border-line py-2 text-left" onClick={() => setOpen({ shop: s })}>
                    <span className="grid size-7 shrink-0 place-items-center rounded-full bg-brand text-[14px] font-bold text-on-brand">{markOf(s)}</span>
                    <span className="min-w-0 grow"><b className="block">{s.name}</b>{s.where && <span className="block truncate text-soft">{s.where}</span>}</span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}
        {loose.length > 0 && (
          <section>
            <h2 className="text-xl">Menus we haven’t matched to a shop</h2>
            <ul className="mt-2 space-y-2">
              {loose.map((menu) => <li key={menu.id}><button className="btn w-full justify-between text-left" onClick={() => setOpen({ menu })}>{menu.title}<span className="shrink-0 text-brand">Menu</span></button></li>)}
            </ul>
          </section>
        )}
        <section>
          <h2 className="text-xl">Shops</h2>
          <ul className="mt-2">
            {shops.map((s) => (
              <li key={s.no}>
                <button className="flex min-h-12 w-full items-center gap-3 border-t border-line py-2 text-left font-semibold" onClick={() => show(s)}>
                  <span className={`grid size-7 shrink-0 place-items-center rounded-full text-[14px] font-bold ${withMenu.has(s.no) ? 'bg-brand text-on-brand' : 'bg-ink text-bg'}`}>{markOf(s)}</span>
                  <span className="grow">{s.name}</span>
                  {withMenu.has(s.no) && <span className="text-brand">Menu</span>}
                </button>
              </li>
            ))}
          </ul>
          {!shops.length && <p className="text-soft">{loose.length || added.length ? 'None of the festival’s shops match that.' : 'Nothing matches that. Most shops don’t have a menu here yet.'}</p>}
        </section>
      </aside>
      {open?.shop?.added && (
        <Sheet title={open.shop.name} onClose={() => setOpen(null)}>
          {open.shop.where && <p className="whitespace-pre-line break-words">{open.shop.where}</p>}
          <p className="text-soft">Added by {who(open.shop.added)}.{!open.shop.added.by && (live && open.shop.added.lobbyId === lobby.id ? ` ${lobby.name} can see it.` : ' Only on this phone.')}</p>
          <button className="btn w-full" onClick={() => showOnMap(open.shop!)}>Show on the map</button>
          <div className="flex flex-wrap gap-2">
            {!open.shop.added.by && <button className="btn grow" onClick={() => {
              const was = open.shop!.added!;
              setOpen(null);
              setDraft({ was, at: was.at, name: was.label, about: was.food ?? '', show: was.lobbyId === lobby.id });
            }}>Change</button>}
            <button className="btn grow" onClick={() => (setSharing(open.shop!.added!), setOpen(null))}>Send</button>
            <button className="btn grow" onClick={() => remove(open.shop!.added!)}>{open.shop.added.by ? 'Remove' : 'Delete'}</button>
          </div>
        </Sheet>
      )}
      {draft?.at && (
        <Sheet title={draft.was ? 'Change this place' : 'Add a food place'} onClose={() => setDraft(null)}>
          <form className="space-y-4" onSubmit={(e) => (e.preventDefault(), save(draft))}>
            <label className="block"><span className="mb-1 block font-semibold">Name</span>
              <input id="food-name" className="field" maxLength={24} placeholder="Falafel van" value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} /></label>
            <label className="block"><span className="mb-1 block font-semibold">What’s good, and prices (optional)</span>
              <textarea id="food-about" className="field" rows={4} maxLength={MAX_FOOD_NOTE} value={draft.about} onChange={(e) => setDraft({ ...draft, about: e.target.value })} /></label>
            {live ? <ShowCrew name={lobby.name} on={draft.show} onChange={(show) => setDraft({ ...draft, show })} full={full && draft.was?.lobbyId !== lobby.id} />
              : <p className="text-soft">Live updates are off for this crew, so this stays on your phone. You can still send it to someone.</p>}
            {draft.was && <button type="button" className="btn w-full" onClick={() => pick({ ...draft, at: null })}>Move it on the map</button>}
            <button className="btn btn-main w-full" disabled={!draft.name.trim()}>Save</button>
          </form>
        </Sheet>
      )}
      {sharing && <Sheet title={sharing.label} onClose={() => setSharing(null)}><ShareCode code={encodePin(sharing)} level="M" /></Sheet>}
      {open && !open.shop?.added && (
        <Sheet title={open.shop?.name ?? open.menu!.title} onClose={() => setOpen(null)}>
          {!open.shop && <p className="font-semibold">We don’t know which shop this is yet, so it isn’t on the map.</p>}
          {open.menu ? <MenuBoard menu={open.menu} /> : <p className="text-soft">No menu for this shop yet.</p>}
          {open.shop && (
            <details className="border-t-2 border-line">
              <summary className="min-h-12 cursor-pointer py-3 font-semibold">{open.shop.at ? 'Pin and location' : 'Location: not on the map yet'}</summary>
              <div className="space-y-3 pb-1">
                <p>{open.shop.unlisted ? 'Not matched to a number on the festival map.' : `Number ${open.shop.no} on the festival map.`} {open.shop.where}</p>
                {open.shop.at && <button className="btn w-full" onClick={() => showOnMap(open.shop!)}>Show on the map</button>}
                <button className="btn w-full" onClick={() => (setMoving({ ...open.shop!, moved: false }), showOnMap(open.shop!))}>{open.shop.at ? 'Move this pin' : 'Put it on the map'}</button>
                {open.shop.moved && (
                  <>
                    <p className="text-soft">You placed this pin. Only this phone shows it here.</p>
                    <div className="flex gap-2">
                      <button className="btn grow" onClick={() => copySpot(open.shop!)}>Copy its spot</button>
                      <button className="btn grow" onClick={() => putBack(open.shop!)}>Undo the move</button>
                    </div>
                  </>
                )}
              </div>
            </details>
          )}
        </Sheet>
      )}
    </div>
  );
}
