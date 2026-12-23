// Writes src/data/map.json and src/data/programme.json. Run with: npm run data
//
// SAMPLE DATA. Venue names are real 2026/27 names. Everything else here (positions, distances,
// slopes, lighting, steps, sessions and times) is made up so the app can be built and tested.
import { writeFileSync } from 'node:fs';

const ANCHOR = { lon: 152.78, lat: -26.92 }; // a rough point near Woodford, not surveyed
const M_LAT = 111_320;
const M_LON = M_LAT * Math.cos((ANCHOR.lat * Math.PI) / 180);
// Layout is in metres: x grows east, y grows south.
const ll = ([x, y]) => [+(ANCHOR.lon + x / M_LON).toFixed(6), +(ANCHOR.lat - y / M_LAT).toFixed(6)];

const venues = [
  ['gate', 'Festival Entrance', 'service', 320, 850],
  ['camp', 'Campgrounds', 'service', 80, 790],
  ['store', 'General Store', 'service', 215, 690],
  ['aid', 'First Aid', 'service', 430, 700],
  ['blue', 'Bluestown', 'music', 190, 585],
  ['craic', 'The Craic', 'music', 455, 600],
  ['lib', 'Library', 'talks', 425, 490],
  ['cirq', 'Cirque', 'circus', 565, 520],
  ['tin', 'Tinlids', 'kids', 75, 510],
  ['green', 'Village Green', 'yoga', 225, 400],
  ['star', 'Stardust Theatre', 'music', 80, 350],
  ['jini', 'Jinibara Gallery', 'talks', 440, 335],
  ['pine', 'Pineapple Lounge', 'music', 570, 375],
  ['amphi', 'Amphigrande', 'music', 170, 170],
  ['hill', 'Hilltop', 'yoga', 370, 130],
  ['lake', 'Lake Gkula', 'lake', 545, 85],
];
const junctions = [
  ['j1', 320, 760], ['j2', 320, 640], ['j3', 330, 450], ['j4', 330, 300],
  ['j5', 500, 430], ['j6', 160, 470], ['j7', 180, 280], ['j8', 480, 250],
];

// from, to, bend [dx,dy], extra distance factor, slope % (+ is uphill from->to), surface, mud 0-1, lit, step-free
const paths = [
  ['gate', 'j1', [0, 0], 1.02, 1, 'sealed', 0, true, true],
  ['camp', 'j1', [0, -25], 1.1, 0, 'gravel', 0.3, true, true],
  ['camp', 'store', [-10, -15], 1.05, 2, 'grass', 0.8, false, true],
  ['j1', 'j2', [0, 0], 1.02, 2, 'sealed', 0, true, true],
  ['store', 'j2', [0, 5], 1.05, 0, 'gravel', 0.2, true, true],
  ['aid', 'j2', [0, 0], 1.05, 0, 'sealed', 0, true, true],
  ['j2', 'blue', [0, 10], 1.05, 1, 'gravel', 0.3, true, true],
  ['j2', 'craic', [0, 10], 1.05, 1, 'gravel', 0.3, true, true],
  ['j2', 'j3', [-12, 0], 1.03, 3, 'sealed', 0, true, true],
  ['craic', 'lib', [15, 0], 1.08, 2, 'dirt', 0.7, false, true],
  ['blue', 'j6', [-8, 0], 1.05, 2, 'gravel', 0.3, true, true],
  ['j6', 'tin', [0, 8], 1.05, 0, 'gravel', 0.2, true, true],
  ['j3', 'lib', [0, 8], 1.05, 0, 'gravel', 0.2, true, true],
  ['j3', 'green', [0, 0], 1.05, 1, 'grass', 0.9, false, true],
  ['j3', 'j6', [0, 18], 1.08, -1, 'gravel', 0.3, true, true],
  ['j6', 'green', [0, -5], 1.05, 1, 'grass', 0.8, false, true],
  ['lib', 'j5', [0, -5], 1.05, 1, 'gravel', 0.2, true, true],
  ['j5', 'cirq', [0, 5], 1.05, -1, 'gravel', 0.3, true, true],
  ['j5', 'pine', [0, -5], 1.05, 2, 'gravel', 0.3, true, true],
  ['j3', 'j4', [12, 0], 1.03, 5, 'sealed', 0, true, true],
  ['j4', 'jini', [0, 5], 1.05, 0, 'gravel', 0.2, true, true],
  ['green', 'j7', [-12, 0], 1.08, 4, 'grass', 0.8, false, true],
  ['j6', 'star', [-25, 0], 1.08, 2, 'gravel', 0.3, true, true],
  ['star', 'j7', [0, -12], 1.08, 3, 'gravel', 0.3, true, true],
  ['j4', 'j7', [0, -10], 1.05, 2, 'gravel', 0.3, true, true],
  ['j7', 'amphi', [-12, 0], 1.08, 6, 'gravel', 0.4, true, true],
  ['j4', 'amphi', [0, -15], 1.0, 11, 'dirt', 0.7, false, false],
  ['j4', 'hill', [15, 0], 1.0, 16, 'dirt', 0.8, false, false],
  ['j4', 'j8', [0, -8], 1.08, 4, 'gravel', 0.3, true, true],
  ['pine', 'j8', [15, -20], 1.08, 3, 'gravel', 0.3, true, true],
  ['j8', 'hill', [10, -35], 1.25, 7, 'gravel', 0.4, true, true],
  ['j8', 'lake', [40, 0], 1.6, -3, 'dirt', 0.8, false, true],
  ['hill', 'lake', [0, -20], 1.2, -9, 'grass', 0.9, false, false],
];

const at = Object.fromEntries([...venues.map((v) => [v[0], [v[3], v[4]]]), ...junctions.map((j) => [j[0], [j[1], j[2]]])]);
const curve = (a, b, [dx, dy]) => {
  const c = [(a[0] + b[0]) / 2 + dx * 2, (a[1] + b[1]) / 2 + dy * 2];
  return Array.from({ length: 9 }, (_, i) => {
    const t = i / 8;
    return [0, 1].map((k) => (1 - t) ** 2 * a[k] + 2 * t * (1 - t) * c[k] + t * t * b[k]);
  });
};
const length = (pts) => pts.slice(1).reduce((s, p, i) => s + Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1]), 0);
const blob = (cx, cy, rx, ry, seed) =>
  Array.from({ length: 25 }, (_, i) => {
    const a = ((i % 24) / 24) * Math.PI * 2;
    const w = 1 + 0.09 * Math.sin(a * 3 + seed) + 0.06 * Math.cos(a * 5 + seed * 2);
    return ll([cx + Math.cos(a) * rx * w, cy + Math.sin(a) * ry * w]);
  });

const feature = (geometry, properties) => ({ type: 'Feature', geometry, properties });
const map = {
  type: 'FeatureCollection',
  version: 1,
  surveyed: false,
  note: 'SAMPLE: venue names are real, but positions, paths, distances, slopes, lighting and steps are placeholders.',
  features: [
    feature({ type: 'Polygon', coordinates: [blob(320, 470, 325, 400, 1)] }, { layer: 'area', id: 'ground', kind: 'ground' }),
    feature({ type: 'Polygon', coordinates: [blob(590, 35, 95, 45, 2)] }, { layer: 'area', id: 'water', kind: 'water' }),
    ...[[60, 645, 40, 32], [255, 215, 34, 26], [560, 640, 50, 42], [255, 505, 26, 18], [45, 235, 34, 42], [395, 400, 24, 16], [560, 265, 30, 26], [160, 55, 70, 28]].map(
      ([x, y, rx, ry], i) => feature({ type: 'Polygon', coordinates: [blob(x, y, rx, ry, i)] }, { layer: 'area', id: `trees${i}`, kind: 'trees' }),
    ),
    ...paths.map(([from, to, bend, wind, slopePct, surface, mud, lit, stepFree]) => {
      const pts = curve(at[from], at[to], bend);
      return feature(
        { type: 'LineString', coordinates: pts.map(ll) },
        { layer: 'path', id: `${from}-${to}`, from, to, distanceM: Math.round(length(pts) * wind), slopePct, surface, mud, lit, stepFree },
      );
    }),
    ...junctions.map(([id, x, y]) => feature({ type: 'Point', coordinates: ll([x, y]) }, { layer: 'junction', id })),
    ...venues.map(([id, name, kind, x, y]) => feature({ type: 'Point', coordinates: ll([x, y]) }, { layer: 'venue', id, name, kind })),
  ],
};

// venue, category, start, minutes, titles that rotate through the six days
const slots = [
  ['lake', 'lake', '05:15', 30, ['Sunrise lake meditation']],
  ['hill', 'yoga', '06:30', 60, ['Sunrise qi gong', 'Hilltop slow flow']],
  ['green', 'yoga', '07:30', 60, ['Morning yoga for everyone', 'Breath and stretch']],
  ['lake', 'lake', '09:00', 60, ['Lake drumming circle', 'Morning swim session']],
  ['tin', 'kids', '09:00', 60, ['Kids circus play', 'Puppet making', 'Bush stories']],
  ['lib', 'talks', '10:30', 60, ['Talk: caring for creeks', 'Talk: songs as history', 'Talk: the night sky']],
  ['craic', 'music', '11:00', 90, ['Open tune session', 'Bluegrass jam']],
  ['cirq', 'circus', '11:30', 45, ['Acrobalance workshop', 'Juggling for beginners', 'Hula hoop workshop']],
  ['tin', 'kids', '12:00', 45, ['Family singalong', 'Clowning for kids']],
  ['jini', 'talks', '13:00', 60, ['Conversation: Country and culture', 'Weaving circle and yarn']],
  ['blue', 'music', '13:30', 60, ['Afternoon blues set', 'Slide guitar hour']],
  ['lake', 'lake', '14:30', 90, ['Afternoon lake swim']],
  ['lib', 'talks', '14:45', 60, ['Panel: how festivals change towns', 'Talk: fixing things']],
  ['pine', 'music', '15:00', 60, ['Songwriters in the round', 'Harmony trio set']],
  ['green', 'yoga', '16:30', 60, ['Restorative yoga', 'Heart opening yoga']],
  ['cirq', 'circus', '16:45', 60, ['Family circus show', 'Aerial showcase']],
  ['star', 'music', '18:00', 60, ['Folk showcase', 'New voices showcase']],
  ['hill', 'music', '18:15', 45, ['Sunset concert']],
  ['amphi', 'music', '19:15', 75, ['Main stage: early set', 'Main stage: big band night', 'Main stage: choir and friends']],
  ['cirq', 'circus', '20:30', 75, ['Late circus cabaret', 'Fire and rope cabaret']],
  ['amphi', 'music', '21:00', 75, ['Main stage: headline set']],
  ['blue', 'music', '22:15', 75, ['Late blues', 'Dance band late set']],
  ['craic', 'music', '23:30', 90, ['Midnight session']],
];
const days = ['2026-12-27', '2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', '2027-01-01'];
const events = days.flatMap((day, d) =>
  slots.map(([venueId, kind, hhmm, minutes, titles], i) => {
    const start = Date.parse(`${day}T${hhmm}:00+10:00`);
    const iso = (ms) => `${new Date(ms + 36e5 * 10).toISOString().slice(0, 19)}+10:00`;
    return { id: `${d}${i.toString(36)}`, title: titles[d % titles.length], venueId, kind, start: iso(start), end: iso(start + minutes * 6e4) };
  }),
);
const programme = {
  version: 1,
  sample: true,
  note: 'SAMPLE: these sessions and times are made up. They are not the real Woodford programme.',
  festival: { name: 'Woodford Folk Festival', days },
  events,
};
const lines = (o, key) => JSON.stringify({ ...o, [key]: [] }, null, 2).replace(`"${key}": []`, `"${key}": [\n    ${o[key].map((x) => JSON.stringify(x)).join(',\n    ')}\n  ]`) + '\n';
writeFileSync(new URL('../src/data/map.json', import.meta.url), lines(map, 'features'));
writeFileSync(new URL('../src/data/programme.json', import.meta.url), lines(programme, 'events'));
console.log(`${venues.length} venues, ${paths.length} paths, ${events.length} events`);
