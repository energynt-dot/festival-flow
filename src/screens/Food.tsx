import { useMemo, useState } from 'react';
import { MapView } from '../components/MapView';
import { Sheet } from '../components/ui';
import { findFood, markOf, menuOf, placeShops } from '../lib/food';
import { dayLabel, isDark } from '../lib/time';
import { saveSettings, useApp } from '../state';
import type { LonLat, Menu, MenuItem, Shop } from '../types';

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

export function Food() {
  const { data, now, settings, say } = useApp();
  const [search, setSearch] = useState('');
  const [open, setOpen] = useState<{ shop?: Shop; menu?: Menu } | null>(null);
  const [target, setTarget] = useState<{ at: LonLat } | null>(null);
  const [moving, setMoving] = useState<Shop | null>(null);
  const placed = useMemo(() => placeShops(data.shops, settings.shopSpots), [data, settings.shopSpots]);
  const { shops, loose } = useMemo(() => findFood({ shops: placed, menus: data.menus }, search), [data, placed, search]);
  const withMenu = useMemo(() => new Set(data.menus.flatMap((m) => m.shop ?? [])), [data]);
  const show = (shop: Shop) => setOpen({ shop, menu: menuOf(shop, data.menus) });

  const showOnMap = (shop: Shop) => {
    setTarget(shop.at && { at: shop.at });
    setSearch('');
    setOpen(null);
    scrollTo(0, 0);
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
        ) : <h2 className="text-2xl">Food map</h2>}
        <MapView
          data={data} dark={isDark(now)} camping={false} shops={shops.length ? shops : placed} withMenu={withMenu} onShop={show} onTap={moving ? (at) => void move(moving, at) : undefined} target={target}
          className="-mx-4 h-[min(52dvh,34rem)] lg:mx-0 lg:h-[calc(100dvh-14rem)] lg:min-h-96 lg:rounded-2xl"
        />
        <p className="text-soft">Numbers match the festival’s printed map. Zoom in to see them all, and tap one to open it.{withMenu.size > 0 && ' Pink ones have a menu.'}</p>
      </section>
      <aside className="space-y-4">
        <input id="food-search" type="search" className="field" aria-label="Search shops and dishes" placeholder="Search shops and dishes" value={search} onChange={(e) => setSearch(e.target.value)} />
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
          {!shops.length && <p className="text-soft">{loose.length ? 'No named shops match that.' : 'Nothing matches that. Most shops don’t have a menu here yet.'}</p>}
        </section>
      </aside>
      {open && (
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
