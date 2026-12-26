import { type ReactNode, useEffect, useRef } from 'react';
import { dayLabel } from '../lib/time';
import { useApp } from '../state';
import { useBack } from '../lib/back';
import { Icon } from './icons';

export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useBack(true, onClose);
  useEffect(() => {
    const d = ref.current!;
    if (!d.open) d.showModal();
    return () => d.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={(e) => (e.preventDefault(), onClose())}
      onClose={() => ref.current && !ref.current.open && onClose()} // some phones close it without asking first
      onClick={(e) => e.target === ref.current && onClose()}
      className="m-auto max-h-[92dvh] w-[min(30rem,calc(100vw-1.5rem))] overflow-y-auto rounded-2xl border-2 border-line p-0"
    >
      <div className="space-y-4 p-5">
        <div className="flex items-start justify-between gap-3">
          <h2 className="pt-2 text-2xl">{title}</h2>
          <button className="grid size-11 shrink-0 place-items-center rounded-full" onClick={onClose} aria-label="Close">
            <Icon name="close" />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}

export function DayTabs() {
  const { data, day, setDay } = useApp();
  return (
    <div role="group" aria-label="Day" className="grid grid-cols-7 gap-1">
      {data.days.map((d) => {
        const { week, date } = dayLabel(d);
        const on = d === day;
        return (
          <button key={d} aria-pressed={on} onClick={() => setDay(d)} className={`min-h-12 whitespace-nowrap rounded-lg leading-tight ${on ? 'bg-ink text-bg' : 'bg-panel'}`}>
            <span className="block font-bold">{week}</span>
            <span className="block text-[13px]">{date}</span>
          </button>
        );
      })}
    </div>
  );
}

export function Choice<T extends string | number>({ label, value, options, onChange }: { label: string; value: T; options: [T, string][]; onChange: (v: T) => void }) {
  return (
    <fieldset>
      <legend className="mb-1.5 font-semibold">{label}</legend>
      <div className="flex flex-wrap gap-1.5">
        {options.map(([v, name]) => (
          <button key={v} type="button" aria-pressed={v === value} onClick={() => onChange(v)} className={`min-h-11 rounded-lg px-3.5 font-medium ${v === value ? 'bg-ink text-bg' : 'bg-panel'}`}>
            {name}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

export function VenueSelect({ id, value, onChange }: { id: string; value: string; onChange: (v: string) => void }) {
  const { data } = useApp();
  return (
    <select id={id} className="field" value={value} onChange={(e) => onChange(e.target.value)}>
      {[...data.venues].sort((a, b) => a.name.localeCompare(b.name)).map((v) => (
        <option key={v.id} value={v.id}>{v.name}</option>
      ))}
    </select>
  );
}

export const Dot = ({ colour, children }: { colour: number; children?: ReactNode }) => (
  <span className="inline-grid size-6 shrink-0 place-items-center rounded-full text-[13px] font-bold" style={{ background: `var(--m${colour})`, color: 'var(--on-m)' }}>
    {children}
  </span>
);

/** The choice to let your crew see a pin through live updates. */
export const ShowCrew = ({ name, on, full, onChange }: { name: string; on: boolean; full: boolean; onChange: (on: boolean) => void }) => (
  <label className="flex min-h-11 items-center gap-3 font-semibold">
    <input type="checkbox" className="size-6 shrink-0 accent-brand" checked={on} disabled={full && !on} onChange={(e) => onChange(e.target.checked)} />
    <span>Show to {name}{full && !on && <span className="block font-normal text-soft">You’re showing 20 already. Untick one first.</span>}</span>
  </label>
);
