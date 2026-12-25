import { describe, expect, it } from 'vitest';
import { readBundle } from '../src/lib/bundle';
import { findFood, menuOf, placeShops } from '../src/lib/food';
import type { FestivalData, Menu } from '../src/types';

const data = readBundle();
const falafel = data.menus.find((m) => m.id === 'falafel')!;
const matched: Pick<FestivalData, 'shops' | 'menus'> = { shops: data.shops, menus: [{ ...falafel, shop: 6 } as Menu] };

describe('food shops', () => {
  it('come with the bundle, numbered as printed, with 1 and 2 as the one place they are', () => {
    expect(data.shops.filter((s) => !s.unlisted).map((s) => s.no)).toEqual(Array.from({ length: 49 }, (_, i) => i + 2));
  });
  it('each have their own spot on the map, or say where they are', () => {
    const placed = data.shops.filter((s) => s.at);
    expect(new Set(placed.map((s) => s.at!.join())).size).toBe(placed.length);
    expect(data.shops.filter((s) => !s.at && !s.where)).toEqual([]);
  });
});

it('puts a moved pin where you put it, and leaves the rest alone', () => {
  const at: [number, number] = [152.7812, -26.9255];
  const moved = placeShops(data.shops, { 101: at });
  expect(moved.find((s) => s.no === 101)).toMatchObject({ at, moved: true });
  expect(moved.filter((s) => s.no !== 101)).toEqual(data.shops.filter((s) => s.no !== 101));
});

describe('menus', () => {
  it('only belong to shops that exist, one each', () => {
    const owners = data.menus.flatMap((m) => m.shop ?? []);
    expect(new Set(owners).size).toBe(owners.length);
    for (const no of owners) expect(data.shops.some((s) => s.no === no)).toBe(true);
  });
  it('open from their shop', () => {
    expect(menuOf(matched.shops.find((s) => s.no === 6)!, matched.menus)!.id).toBe('falafel');
    expect(menuOf(matched.shops.find((s) => s.no === 7)!, matched.menus)).toBeUndefined();
  });
});

describe('searching', () => {
  it('finds shops by name or by dish', () => {
    expect(findFood(data, 'jerrys').shops.map((s) => s.no)).toEqual([19]);
    expect(findFood(matched, 'vegan baklawa').shops.map((s) => s.no)).toEqual([6]);
    expect(findFood(matched, '').shops.length).toBe(data.shops.length);
    expect(findFood(data, '101').shops).toEqual([]);
  });
  it('lists a menu on its own only until it has a shop', () => {
    expect(findFood({ ...data, menus: [{ ...falafel, shop: null }] }, 'petra').loose).toHaveLength(1);
    expect(findFood(matched, 'petra').loose).toEqual([]);
  });
});
