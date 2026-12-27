import { useEffect, useRef, useState } from 'react';
import { Icon } from '../components/icons';
import { useBack } from '../lib/back';
import { COLOURS, CREATURES, type Colour, type Creature, type Photo, sizeOf, toggleSpotted, withColour } from '../lib/walk';

const files = import.meta.glob<string>('../data/walk/*.webp', { eager: true, query: '?url', import: 'default' });
const src = (p: Photo) => files[`../data/walk/${p.file}.webp`];

const Tick = ({ className = '' }: { className?: string }) => (
  <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth={3.5} strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M5 12.500l5 5 9-11" /></svg>
);

const SHAPE = {
  butterfly: 'M50 22C40 2 12-4 1 4c0 20 14 30 30 30-12 4-16 14-10 24 12 4 25-6 29-20 4 14 17 24 29 20 6-10 2-20-10-24 16 0 30-10 30-30C88-4 60 2 50 22z',
  slug: 'M0 20C2 8 30 2 60 6c22 3 36 8 40 14-10 4-90 4-100 0z',
  bug: 'M0 35C0 12 25 0 55 4c25 4 45 20 45 31S80 62 55 66C25 70 0 58 0 35z',
};
/** The creature drawn to scale beside a phone lying on its side, which is about 15 cm long. */
function Size({ c }: { c: Creature }) {
  const shape = c.what === 'moth' ? 'butterfly' : c.what;
  const k = c.cm / 100;
  return (
    <figure className="flex items-center gap-4">
      <svg viewBox="0 0 15.400 7.600" className="w-36 shrink-0" aria-hidden>
        <rect x=".2" y=".2" width="15" height="7.200" rx="1" fill="var(--panel)" stroke="var(--soft)" strokeWidth=".2" />
        <path d={SHAPE[shape]} fill="var(--brand)" transform={`translate(${7.7 - c.cm / 2} ${3.8 - (shape === 'slug' ? 12 : shape === 'bug' ? 35 : 30) * k}) scale(${k})`} />
      </svg>
      <figcaption><b>{sizeOf(c)}.</b> <span className="text-soft">Shown on a phone, for scale.</span></figcaption>
    </figure>
  );
}

const Credit = ({ p }: { p: Photo }) => (
  <a className="underline underline-offset-2" href={`https://www.inaturalist.org/photos/${p.id}`} target="_blank" rel="noreferrer">{p.by}, {p.licence}</a>
);

function Card({ c, seen, onSeen }: { c: Creature; seen: boolean; onSeen: () => void }) {
  return (
    <article aria-label={c.name} className="flex h-full w-full shrink-0 snap-center snap-always flex-col">
      <div className="min-h-0 grow overflow-y-auto">
        <div className="relative">
          <img src={src(c.photo)} alt={`${c.name}. ${c.look}`} className="aspect-[5/4] w-full object-cover" />
          {c.photo.shows && <span className="absolute bottom-2 left-3 rounded bg-black/75 px-2 py-0.5 text-[15px] text-white">{c.photo.shows}</span>}
        </div>
        <div className="space-y-4 p-5">
          <div>
            <h2 className="text-3xl">{c.name}</h2>
            <p className="italic text-soft">{c.latin}</p>
          </div>
          <p className="text-xl font-semibold leading-snug">{c.look}</p>
          <p>{c.fact}</p>
          <Size c={c} />
          {c.plant && <p><b>Where to look:</b> {c.plant}. It’s the plant on the sign.</p>}
          {c.on && <p><b>Find it on:</b> the {c.on}.</p>}
          {c.second && (
            <figure>
              <img src={src(c.second)} alt={`${c.name}: ${c.second.shows}`} className="aspect-[5/4] w-full rounded-xl object-cover" />
              <figcaption className="mt-1 font-semibold">{c.second.shows}</figcaption>
            </figure>
          )}
          <p className="text-[14px] text-soft">Photo: <Credit p={c.photo} />{c.second && <>. Second photo: <Credit p={c.second} /></>}. Cropped.</p>
        </div>
      </div>
      <div className="border-t border-line p-3">
        <button aria-pressed={seen} onClick={onSeen} className={`btn w-full text-lg ${seen ? 'border-[#1f7a45] bg-[#1f7a45] text-white' : 'btn-main'}`}>
          {seen ? <><Tick className="size-6" />Spotted</> : 'I spotted it'}
        </button>
      </div>
    </article>
  );
}

/** Full-screen cards. Swipe, or use the arrows, to go to the next creature. */
function Cards({ list, first, spotted, onSpot, onClose }: { list: Creature[]; first: number; spotted: string[]; onSpot: (id: string) => void; onClose: () => void }) {
  const box = useRef<HTMLDialogElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState(first);
  useBack(true, onClose);
  useEffect(() => {
    const d = box.current!;
    if (!d.open) d.showModal();
    track.current!.scrollLeft = first * track.current!.clientWidth;
    return () => d.close();
  }, []);
  const go = (i: number) => {
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    track.current!.scrollTo({ left: i * track.current!.clientWidth, behavior: calm ? 'auto' : 'smooth' });
  };
  const arrow = 'grid size-11 place-items-center rounded-full bg-panel text-2xl font-bold disabled:opacity-35';
  return (
    <dialog ref={box} aria-label="Creature cards" onCancel={(e) => (e.preventDefault(), onClose())} onClick={(e) => e.target === box.current && onClose()}
      onKeyDown={(e) => { if (e.key === 'ArrowRight') go(Math.min(at + 1, list.length - 1)); if (e.key === 'ArrowLeft') go(Math.max(at - 1, 0)); }}
      className="m-auto h-dvh max-h-none w-full max-w-none overflow-hidden p-0 sm:h-[min(52rem,94dvh)] sm:w-[28rem] sm:rounded-2xl">
      <div className="flex h-full flex-col">
        <div className="flex items-center gap-2 px-3 pb-2 pt-[max(.5rem,env(safe-area-inset-top))]">
          <button className={arrow} disabled={at === 0} aria-label="Previous creature" onClick={() => go(at - 1)}>‹</button>
          <p className="grow text-center font-semibold" aria-live="polite">{at + 1} of {list.length}</p>
          <button className={arrow} disabled={at === list.length - 1} aria-label="Next creature" onClick={() => go(at + 1)}>›</button>
          <button className="grid size-11 place-items-center" aria-label="Close" onClick={onClose}><Icon name="close" /></button>
        </div>
        <div ref={track} className="scroller flex min-h-0 grow snap-x snap-mandatory" onScroll={(e) => setAt(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))}>
          {list.map((c) => <Card key={c.id} c={c} seen={spotted.includes(c.id)} onSeen={() => onSpot(c.id)} />)}
        </div>
      </div>
    </dialog>
  );
}

/** The Butterfly Walk spotter's guide. */
export function Walk({ spotted, onChange }: { spotted: string[]; onChange: (spotted: string[]) => void }) {
  const [colour, setColour] = useState<Colour | null>(null);
  const [open, setOpen] = useState<number | null>(null);
  const list = withColour(colour);
  const seen = CREATURES.filter((c) => spotted.includes(c.id)).length;
  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-3xl">Butterfly Walk</h1>
        <p className="mt-1">Seen something? Tap the colour you noticed, then the photo that matches.</p>
      </div>
      <div>
        <p role="status" className="font-sign text-xl font-bold">{seen === CREATURES.length ? `You spotted all ${seen}!` : `${seen} of ${CREATURES.length} spotted`}</p>
        <div className="mt-1.5 flex gap-1" aria-hidden>{CREATURES.map((c, i) => <span key={c.id} className={`h-2.5 grow rounded-full ${i < seen ? 'bg-[#1f9d57]' : 'bg-line'}`} />)}</div>
      </div>
      <div role="group" aria-label="What colour was it?" className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
        {COLOURS.map(([id, label, paint]) => (
          <button key={id} aria-pressed={colour === id} onClick={() => setColour(colour === id ? null : id)} className={`flex min-h-12 items-center gap-2.5 rounded-lg px-3 text-left font-semibold leading-tight ${colour === id ? 'bg-ink text-bg' : 'bg-panel'}`}>
            <span className="size-6 shrink-0 rounded-full border-2 border-white shadow-[0_0_0_1px_var(--soft)]" style={{ background: id === 'dark' ? 'linear-gradient(90deg,#161214 50%,#fff 50%)' : paint }} />{label}
          </button>
        ))}
      </div>
      {colour && <button className="btn w-full" onClick={() => setColour(null)}>Show all {CREATURES.length}</button>}
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {list.map((c, i) => (
          <li key={c.id}>
            <button onClick={() => setOpen(i)} aria-haspopup="dialog" className="block w-full text-left">
              <span className="relative block">
                <img src={src(c.photo)} alt="" className="aspect-square w-full rounded-2xl object-cover" />
                {spotted.includes(c.id) && <span className="absolute right-2 top-2 grid size-10 place-items-center rounded-full border-2 border-white bg-[#1f7a45] text-white"><Tick className="size-6" /></span>}
              </span>
              <span className="mt-1.5 block font-semibold leading-tight">{c.name}{spotted.includes(c.id) && <span className="sr-only">, spotted</span>}</span>
            </button>
          </li>
        ))}
      </ul>
      <p className="text-[15px] text-soft">Look, don’t touch, and leave the plants as you found them. Based on the signs along the walk by <a className="underline" href="https://www.earthling.com.au" target="_blank" rel="noreferrer">Earthling Enterprises</a>. The photos are by other people, credited on each card. Sizes are from museum and butterfly guides.</p>
      {open !== null && <Cards list={list} first={open} spotted={spotted} onSpot={(id) => onChange(toggleSpotted(spotted, id))} onClose={() => setOpen(null)} />}
    </div>
  );
}
