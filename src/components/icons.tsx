import type { Kind } from '../types';

const PATHS: Record<Kind, string> = {
  music: 'M9 18V5l11-2v13M9 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0zm11-2a3 3 0 1 1-6 0 3 3 0 0 1 6 0z',
  talks: 'M4 4h16v12h-9l-5 4v-4H4zM8 8h8M8 12h5',
  yoga: 'M12 6a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM12 8v7M12 10l-7 5M12 10l7 5M3 20c4 0 6-2 9-5 3 3 5 5 9 5z',
  circus: 'M3 11c5-1 8-4 9-8 1 4 4 7 9 8zM5 11v10h14V11M12 11v10',
  kids: 'M12 14a6 6 0 1 0 0-12 6 6 0 0 0 0 12zM12 14c-2 3 2 4 0 8',
  lake: 'M3 9c3-3 6-3 9 0s6 3 9 0M3 15c3-3 6-3 9 0s6 3 9 0',
  arts: 'M12 3a9 9 0 1 0 0 18c2 0 2-1.5 1.5-2.5s0-2.5 1.5-2.5h2.5a4 4 0 0 0 3.5-4c0-5-4-9-9-9zM7.5 12v.01M9.5 7.5v.01M14.5 7.5v.01',
  service: 'M12 3l9 8h-3v9h-4v-6h-4v6H6v-9H3z',
};
export const KIND_NAME: Record<Kind, string> = {
  music: 'Music', talks: 'Talks', yoga: 'Yoga', circus: 'Circus', kids: 'Kids', lake: 'Lake Gkula', arts: 'Arts', service: 'Around the site',
};

/** Filled, in a box 100 wide and 62 high. */
export const BUTTERFLY = 'M50 22C40 2 12-4 1 4c0 20 14 30 30 30-12 4-16 14-10 24 12 4 25-6 29-20 4 14 17 24 29 20 6-10 2-20-10-24 16 0 30-10 30-30C88-4 60 2 50 22z';

const Svg = ({ d, size = 20 }: { d: string; size?: number }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" aria-hidden className="shrink-0">
    <path d={d} />
  </svg>
);
export const KindIcon = ({ kind, size }: { kind: Kind; size?: number }) => <Svg d={PATHS[kind]} size={size} />;
export const kindPath = (kind: Kind) => PATHS[kind];

const UI = {
  lobby: 'M8 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM1.5 20c0-4 3-6 6.5-6s6.5 2 6.5 6M16 4.500a3.5 3.5 0 0 1 0 6.500M18 14c3 .5 4.5 3 4.5 6',
  pick: 'M4 5h16v16H4zM4 10h16M8 2v5M16 2v5M8.5 15.500l2.5 2.5 4.5-4.5',
  map: 'M3 6l6-3 6 3 6-3v15l-6 3-6-3-6 3zM9 3v15M15 6v15',
  food: 'M7 3v18M4 3v5a3 3 0 0 0 6 0V3M17 21v-7M17 14c-2 0-3-2-3-5.500S15.500 3 17 3s3 2 3 5.500-1 5.500-3 5.500z',
  pins: 'M12 22s7-7 7-12a7 7 0 1 0-14 0c0 5 7 12 7 12zM12 12.500a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z',
  quest: 'M12 2.500l8 3v6c0 5-3.500 8.500-8 10-4.500-1.500-8-5-8-10v-6zM12 7v9M8.500 10.500h7',
  settings: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 9.500a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5zM9 19.500a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z',
  fit: 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5',
  close: 'M5 5l14 14M19 5L5 19',
  play: 'M7 4l13 8-13 8z',
  pause: 'M8 4v16M16 4v16',
  walk: 'M13 5.500a1.7 1.7 0 1 0 0-3.4 1.7 1.7 0 0 0 0 3.400zM12.5 8l-1.5 6 4 3 1 5M11 14l-2 4-3 3.500M12.5 8L8 10v4M12.5 8l3 3.5 3.5.5',
  warn: 'M12 3l10 18H2zM12 10v5M12 18v.01',
  me: 'M12 2v4M12 18v4M2 12h4M18 12h4M12 17a5 5 0 1 0 0-10 5 5 0 0 0 0 10z',
};
export const Icon = ({ name, size }: { name: keyof typeof UI; size?: number }) => <Svg d={UI[name]} size={size} />;
