import { useState } from 'react';
import type { Leg, Stop } from '../lib/clash';
import { MIN, clock } from '../lib/time';
import { useApp } from '../state';
import { stopPick } from '../lib/invites';
import { Icon } from './icons';
import { InviteButton } from './Invites';
import { SessionSheet } from './SessionSheet';

const mins = (n: number) => (n < 90 ? `${Math.round(n)} min` : `${Math.floor(n / 60)} h${n % 60 ? ` ${Math.round(n % 60)} min` : ''}`);

export function legText(l: Leg, stepFreeOnly: boolean) {
  switch (l.fit) {
    case 'overlap': return `Overlaps ${l.from.title} by ${mins((Math.min(l.from.end, l.to.end) - l.to.start) / MIN)}.`;
    case 'no-route': return stepFreeOnly ? 'No step-free path between these.' : 'No path between these.';
    case 'unmapped': return 'Walk time not known. One of these isn’t on the path map.';
    case 'late': return `${mins(l.walkMin)} walk ${l.gapMin ? `in a ${mins(l.gapMin)} gap` : 'with no gap'}. ${mins(-l.spareMin)} late.`;
    case 'tight': return `Tight: ${mins(l.walkMin)} walk, ${mins(l.spareMin)} to spare.`;
    default: return l.route && !l.route.steps.length ? 'Next door.' : l.route ? `${mins(l.walkMin)} walk, ${mins(l.spareMin)} to spare.` : 'Same venue.';
  }
}
export const isClash = (l: Leg) => l.fit === 'late' || l.fit === 'overlap' || l.fit === 'no-route';

export function LegNote({ leg }: { leg: Leg }) {
  const { settings } = useApp();
  const bad = isClash(leg);
  const extra = [leg.route?.unlit && 'unlit in parts', leg.route?.muddy && 'muddy in parts'].filter(Boolean).join(', ');
  return (
    <p className={`flex items-center gap-2 rounded-lg px-3 py-2 ${bad ? 'bg-warn font-semibold text-on-warn' : leg.fit === 'tight' || leg.fit === 'unmapped' ? 'border-2 border-warn' : 'text-soft'}`}>
      <Icon name={bad ? 'warn' : 'walk'} size={18} />
      <span>{legText(leg, settings.stepFreeOnly)}{extra && leg.fit !== 'overlap' && ` Path is ${extra}.`}</span>
    </p>
  );
}

/** A day as numbered stops with the walk between each. */
export function DayPlan({ stops, legs, colour, onRemove }: { stops: Stop[]; legs: Leg[]; colour: number; onRemove?: (s: Stop) => void }) {
  const { venues } = useApp();
  const [openId, setOpenId] = useState<string | null>(null);
  return (
    <>
      <ol className="space-y-1">
        {stops.map((s, i) => {
          const leg = legs.find((l) => l.to.key === s.key);
          return (
            <li key={s.key} className="space-y-1">
              {leg && <LegNote leg={leg} />}
              <div className="flex items-center gap-3 rounded-lg bg-panel px-3 py-2">
                <span className="grid size-7 shrink-0 place-items-center rounded-full font-bold" style={leg && isClash(leg) ? { background: 'var(--warn)', color: 'var(--on-warn)' } : { background: `var(--m${colour})`, color: 'var(--on-m)' }}>{i + 1}</span>
                <div className="min-w-0 grow leading-snug">
                  <p className="font-semibold">{venues.get(s.venueId)!.name}</p>
                  <p className="text-[15px] text-soft">{s.dropIn && 'Drop in, '}{clock(s.start)} to {clock(s.end)}{!s.eventId && `, ${s.title}`}</p>
                  {s.eventId && <button className="min-h-11 text-left text-[15px] underline decoration-soft decoration-1 underline-offset-4" aria-haspopup="dialog" onClick={() => setOpenId(s.eventId!)}>{s.title}</button>}
                  {onRemove && <InviteButton small pick={stopPick(s)} />}
                </div>
                {onRemove && (
                  <button className="grid size-11 shrink-0 place-items-center" aria-label={`Remove ${s.title}`} onClick={() => onRemove(s)}><Icon name="close" size={18} /></button>
                )}
              </div>
            </li>
          );
        })}
      </ol>
      {openId && <SessionSheet id={openId} onClose={() => setOpenId(null)} />}
    </>
  );
}
