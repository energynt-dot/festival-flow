import { useEffect, useRef } from 'react';
import { useBack } from '../lib/back';
import { CHECK_INS_END } from '../lib/checkins';
import { LIVE_URL } from '../state';

/** The festival this message closes. Kept in settings once read, so next year's can be shown again. */
export const FESTIVAL = '2026-27';

// Four photos of the closing fire, lined up on its arch so that fading between them makes it burn.
const files = import.meta.glob<string>('../data/closing/*.webp', { eager: true, query: '?url', import: 'default' });
const fire = Object.keys(files).sort().map((name) => files[name]!);

/** Fills the screen once, when the app is next opened after the festival. Always black, like the night it happened. */
export function Closing({ now, hasCrew, onClose }: { now: number; hasCrew: boolean; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useBack(true, onClose);
  useEffect(() => {
    const d = ref.current!;
    if (!d.open) d.showModal();
    d.focus(); // opening it focuses the button, which scrolls the fire off a small screen
    d.scrollTop = 0;
    return () => d.close();
  }, []);
  return (
    <dialog
      ref={ref}
      tabIndex={-1}
      aria-labelledby="closing-title"
      onCancel={(e) => (e.preventDefault(), onClose())}
      onClose={() => ref.current && !ref.current.open && onClose()} // some phones close it without asking first
      className="closing m-0 h-dvh max-h-none w-screen max-w-none overflow-y-auto p-0"
    >
      <div className="mx-auto flex min-h-full max-w-xl flex-col">
        <div role="img" aria-label="The closing fire: flames over an arch, above a small burning house" className="closing-fire relative min-h-64 grow basis-[52dvh]">
          {fire.map((src, i) => <img key={src} src={src} alt="" className="absolute inset-0 size-full object-cover object-[50%_30%]" style={{ animationDelay: `${i * -2}s` }} />)}
        </div>
        <div className="space-y-4 px-6 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
          <h1 id="closing-title" className="text-[clamp(1.6rem,8.4vw,3rem)]"><span className="block">The fire has burned.</span> <span className="block">The year is new.</span></h1>
          <p className="text-lg">Thanks for wandering, brothers, sisters and butterflies. Every maybe, every detour, every “feeling I might…” made this festival.</p>
          <p className="text-lg font-semibold">Let go of what’s done. Carry the spark home.</p>
          <button className="closing-go min-h-12 w-full rounded-[0.6rem] px-4 text-lg font-bold" onClick={onClose}>{hasCrew ? 'Back to our crew' : 'Open the app'}</button>
          <p className="closing-note text-[15px]">
            Your picks, pins and map are still on this phone.
            {LIVE_URL && hasCrew && (now < CHECK_INS_END ? ' Live updates stop at the end of 2 January.' : ' Live updates have stopped.')}
          </p>
        </div>
      </div>
    </dialog>
  );
}
