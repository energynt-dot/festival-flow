import { describe, expect, it } from 'vitest';
import { readBundle } from '../src/lib/bundle';
import { addedShops, findFood, markOf, menuOf, placeShops } from '../src/lib/food';
import { isFull, readRecord, writeRecord } from '../src/lib/live';
import { MAX_FOOD_NOTE, decodeShared, encodePin } from '../src/lib/share';
import type { CrewMember, FestivalData, Menu, Pin } from '../src/types';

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
  it('put Goodies at the stall the festival lists under that name', () => {
    const menu = data.menus.find((m) => m.id === 'goodies')!;
    expect(data.shops.find((s) => s.no === menu.shop)!.name).toBe('Goodies');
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

describe('food places people add', () => {
  const now = Date.parse('2026-12-28T12:00:00+10:00');
  const at: Pin['at'] = [152.7812, -26.9255];
  const pin = (o: Partial<Pin> = {}): Pin => ({ id: 'x', label: 'Falafel van', at, nodeId: 'gates', createdAt: now, food: 'Wraps $15 🧆', ...o });
  const ana: CrewMember = { id: 'ana', name: 'Ana', colour: 1, picks: [], updatedAt: now };
  const crew = { id: 'crew1', name: 'Hill Mob', members: [ana] };
  const read = (pins: Pin[]) => {
    const text = writeRecord(crew, ana, [], pins, now);
    const got = readRecord(text, 'crew1', 'ana', now);
    return { text, pins: 'pins' in got ? got.pins : [] };
  };

  it('keep what was said about them in a code, even when that is nothing', () => {
    for (const food of ['Wraps $15 🧆', '']) {
      const got = decodeShared(encodePin(pin({ food })), now);
      expect(got.type === 'pin' && got.pin.food).toBe(food);
    }
    const plain = decodeShared(encodePin(pin({ food: undefined })), now);
    expect(plain.type === 'pin' && 'food' in plain.pin).toBe(false);
  });
  it('reach the crew only when shown to them', () => {
    expect(read([pin(), pin({ lobbyId: 'crew1', label: 'Shown' })]).pins).toMatchObject([{ label: 'Shown', food: 'Wraps $15 🧆', by: 'ana' }]);
  });
  it('never make a record too big for the server to take', () => {
    const many = Array.from({ length: 20 }, (_, i) => pin({ id: `p${i}`, lobbyId: 'crew1', food: '🧆'.repeat(MAX_FOOD_NOTE / 2) }));
    const { text, pins } = read(many);
    expect((text.length + 16) * (4 / 3) + 40).toBeLessThan(30_000);
    expect(pins.length).toBeGreaterThan(10);
    expect(isFull(many, 'crew1')).toBe(true);
    expect(isFull(many.slice(1), 'crew1')).toBe(false);
  });
  it('go on the food map with a star, and can be searched', () => {
    const shops = [...addedShops([pin(), pin({ id: 'y', label: 'Taco cart' })]), ...data.shops];
    expect(new Set(shops.map((s) => s.no)).size).toBe(shops.length);
    expect(markOf(shops[0]!)).toBe('★');
    expect(findFood({ shops, menus: [] }, 'taco').shops.map((s) => s.name)).toEqual(['Taco cart']);
    expect(findFood({ shops, menus: [] }, 'wraps').shops).toHaveLength(2);
  });
});
