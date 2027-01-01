import { CHECK_INS_END } from '../lib/checkins';
import { LIVE_URL } from '../state';

// Four photos of the closing fire, lined up on its arch so that fading between them makes it burn.
const files = import.meta.glob<string>('../data/closing/*.webp', { eager: true, query: '?url', import: 'default' });
const fire = Object.keys(files).sort().map((name) => files[name]!);

/** The first page, every time the app opens. Always black, like the night it happened. */
export const Closing = ({ now, hasCrew, onEnter }: { now: number; hasCrew: boolean; onEnter: () => void }) => (
  <main className="closing mx-auto flex min-h-dvh flex-col">
    <div className="mx-auto flex w-full max-w-xl grow flex-col">
      <div role="img" aria-label="The closing fire: flames over an arch, above a small burning house" className="closing-fire relative min-h-64 grow basis-[52dvh]">
        {fire.map((src, i) => <img key={src} src={src} alt="" className="absolute inset-0 size-full object-cover object-[50%_30%]" style={{ animationDelay: `${i * -2}s` }} />)}
      </div>
      <div className="space-y-4 px-6 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
        <h1 className="text-[clamp(1.6rem,8.4vw,3rem)]"><span className="block">The fire has burned.</span> <span className="block">The year is new.</span></h1>
        <p className="text-lg">Thanks for wandering, brothers, sisters and butterflies. Every maybe, every detour, every “feeling I might…” made this festival.</p>
        <p className="text-lg font-semibold">Let go of what’s done. Carry the spark home.</p>
        <button className="closing-go min-h-12 w-full rounded-[0.6rem] px-4 text-lg font-bold" onClick={onEnter}>Look back</button>
        <p className="closing-note text-[15px]">
          {hasCrew ? 'Your crew’s picks, pins and map are still on this phone.' : 'The programme and maps are still here.'}
          {LIVE_URL && hasCrew && (now < CHECK_INS_END ? ' Live updates stop at the end of 2 January.' : ' Live updates have stopped.')}
        </p>
      </div>
    </div>
  </main>
);
