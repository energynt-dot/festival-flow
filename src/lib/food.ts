import type { FestivalData, LonLat, Menu, Pin, Shop } from '../types';
import { plain } from './programme';

/** What its marker says: the number on the festival's map, a star when someone added it, or a question mark. */
export const markOf = (shop: Shop) => (shop.added ? '★' : shop.unlisted ? '?' : `${shop.no}`);

/** The shops, with any pins you moved where you put them. */
export const placeShops = (shops: Shop[], spots: Record<number, LonLat> = {}) =>
  shops.map((s) => (spots[s.no] ? { ...s, at: spots[s.no]!, moved: true } : s));

/** Food places people added, ready to go on the map. Their numbers are below zero, only to tell them apart. */
export const addedShops = (pins: Pin[]): Shop[] => pins.map((p, i) => ({ no: -1 - i, name: p.label, at: p.at, where: p.food, added: p }));

export const menuOf = (shop: Shop, menus: Menu[]) => menus.find((m) => m.shop === shop.no);

const words = (menu: Menu) =>
  menu.sections.flatMap((s) => [s.name, ...s.items.flatMap((i) => [i, ...(i.options ?? [])]).flatMap((i) => [i.name, i.detail ?? '', ...(i.tags ?? [])])]).join(' ');

/** Shops, and menus nobody has matched to a shop yet, that have every word searched for in their name or menu. */
export function findFood(data: Pick<FestivalData, 'shops' | 'menus'>, search: string) {
  const wanted = plain(search).split(/\s+/);
  const has = (text: string) => wanted.every((word) => plain(text).includes(word));
  return {
    shops: data.shops.filter((s) => {
      const menu = menuOf(s, data.menus);
      return has(`${markOf(s)} ${s.name} ${s.where ?? ''} ${menu ? words(menu) : ''}`);
    }),
    loose: data.menus.filter((m) => m.shop === null && has(`${m.title} ${words(m)}`)),
  };
}
