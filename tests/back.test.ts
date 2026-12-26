import { describe, expect, it, vi } from 'vitest';
import { makeBack } from '../src/lib/back';

/** A browser history that moves a moment after it is asked, like a real one. */
function setup(at = 0) {
  const entries: ({ layer: number } | null)[] = [null, ...Array.from({ length: at }, (_, i) => ({ layer: i + 1 }))];
  let index = at;
  let jobs: (() => void)[] = [];
  const history = {
    get state() { return entries[index]; },
    pushState: (s: { layer: number }) => void entries.splice(++index, Infinity, s),
    go: (n: number) => void jobs.push(() => { index += n; back.moved(); }),
  };
  const back = makeBack(history, (f) => void jobs.push(f));
  const run = () => { while (jobs.length) { const now = jobs; jobs = []; now.forEach((f) => f()); } };
  const press = () => { index--; back.moved(); run(); };
  return { back, run, press, where: () => index };
}

describe('the Back button', () => {
  it('closes the top sheet first, then the tab under it, one press each', () => {
    const s = setup();
    const [tab, sheet] = [vi.fn(), vi.fn()];
    s.back.add({ close: tab });
    s.run();
    s.back.add({ close: sheet });
    s.run();
    expect(s.where()).toBe(2);
    s.press();
    expect([sheet.mock.calls.length, tab.mock.calls.length, s.where()]).toEqual([1, 0, 1]);
    s.press();
    expect([tab.mock.calls.length, s.where()]).toEqual([1, 0]);
  });
  it('leaves nothing behind when a sheet is closed by hand', () => {
    const s = setup();
    const close = s.back.add({ close: vi.fn() });
    s.run();
    close();
    s.run();
    expect(s.where()).toBe(0);
  });
  it('keeps one step when one sheet replaces another', () => {
    const s = setup();
    const close = s.back.add({ close: vi.fn() });
    s.run();
    close();
    s.back.add({ close: vi.fn() });
    s.run();
    expect(s.where()).toBe(1);
  });
  it('clears old steps after the app restarts', () => {
    const s = setup(2);
    s.back.plan();
    s.run();
    expect(s.where()).toBe(0);
  });
});
