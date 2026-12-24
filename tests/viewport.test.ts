import { expect, it } from 'vitest';
import { fit, frame } from '../src/lib/viewport';

const size = { w: 400, h: 500 };

it('shows the whole map, centred, before anyone zooms', () => {
  const f = frame({ zoom: 1, cx: null, cy: 0 }, size, 400, 600);
  expect(f.vh).toBeGreaterThanOrEqual(600);
  expect(f.left + f.vw / 2).toBeCloseTo(200);
  expect(f.top + f.vh / 2).toBeCloseTo(300);
});
it('stays centred at full size however far it is dragged', () => {
  const f = frame({ zoom: 1, cx: 9999, cy: -9999 }, size, 400, 600);
  expect([f.left + f.vw / 2, f.top + f.vh / 2]).toEqual([200, 300]);
});
it('never loses the map off screen when zoomed in', () => {
  for (const zoom of [1.2, 2, 8])
    for (const [cx, cy] of [[-1e6, -1e6], [1e6, 1e6]] as const) {
      const f = frame({ zoom, cx, cy }, size, 400, 600);
      expect(Math.min(f.left + f.vw, 400) - Math.max(f.left, 0)).toBeGreaterThan(f.vw * 0.5);
      expect(Math.min(f.top + f.vh, 600) - Math.max(f.top, 0)).toBeGreaterThan(f.vh * 0.5);
    }
});
it('fits one part of the map, and never goes further out than all of it', () => {
  const f = frame(fit([100, 100, 200, 300], size, 1000, 1000), size, 1000, 1000);
  expect([f.left + f.vw / 2, f.top + f.vh / 2]).toEqual([150, 200]);
  expect(f.vw).toBeGreaterThanOrEqual(100);
  expect(f.vh).toBeCloseTo(220);
  expect(fit([-500, -500, 2000, 2000], size, 1000, 1000).zoom).toBe(1);
});
