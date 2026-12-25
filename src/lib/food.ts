import type { FestivalData, Menu, Shop } from '../types';
import { plain } from './programme';

/** What its marker says: the number on the festival's map, or a question mark. */
export const markOf = (shop: Shop) => (shop.unlisted ? '?' : `${shop.no}`);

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
      return has(`${markOf(s)} ${s.name} ${menu ? words(menu) : ''}`);
    }),
    loose: data.menus.filter((m) => m.shop === null && has(`${m.title} ${words(m)}`)),
  };
}
