// Writes src/data/map.json. Run with: npm run data
//
// Venues and paths are traced by eye from the festival's printed 2026/27 precinct map, using its
// 100 m scale bar. Points are pixels on that map at 1414 wide. The printed map does not show
// slope, surface, lighting or steps, so those stay null (unknown) until someone walks the site.
import { readFileSync, writeFileSync } from 'node:fs';
import { shops, unlisted } from './food.mjs';
import { campCreek, campGround, campLanes, campNames, campNodes, campWater, campgrounds, toPrecinct } from './camping.mjs';

const PX_PER_M = 2.86;
const ANCHOR = { lon: 152.78, lat: -26.92 }; // a rough point near Woodford, not surveyed
const M_LAT = 111_320;
const M_LON = M_LAT * Math.cos((ANCHOR.lat * Math.PI) / 180);
const ll = ([x, y]) => [+(ANCHOR.lon + x / PX_PER_M / M_LON).toFixed(6), +(ANCHOR.lat - y / PX_PER_M / M_LAT).toFixed(6)];

const ALLEY = [600, 950];
// Where each venue is. Those left out (Hilltop, Sound Temple, Loop de Loop, Around the Festival) are not on the map.
const spots = {
  amphi: [310, 722], parlour: [850, 360], bobs: [1003, 330], luna: [945, 700], arbour: [1115, 645], mill: [627, 792],
  chai: [1040, 925], bazaar: [1185, 1040], coopers: [742, 903], green: [900, 1105], pond: [1020, 982], pine: [885, 1235],
  blue: [1210, 1335], cirq: [965, 1480], cirqbar: [905, 1378], chelsea: [1190, 1508], craic: [1145, 1875], star: [1210, 1700],
  lib: [510, 718], letter: [607, 716], hoard: [775, 1090], effigy: [880, 452], zine: [975, 1700], sand: [880, 520],
  jini: [903, 480], enga: [918, 550], wine: [560, 818], volley: [1060, 1232], mandala: [1178, 950], lantern: [972, 1660],
  goodwill: [865, 802], labyr: [700, 595], chill: [552, 455], store: [1072, 1850], lake: [1045, 1955], booknook: [1085, 1622],
  lala: [1086, 1602], makers: [1148, 1612], nature: [1203, 1600], clay: [1150, 1782], super: [1112, 1762], nest: [868, 572],
  atelier: ALLEY, burrow: ALLEY, nook: ALLEY, adorn: ALLEY, loft: ALLEY, story: ALLEY, tailor: ALLEY, earth: ALLEY, recep: ALLEY,
};
const landmarks = [
  ['info', 'INFOlogy', [1160, 860]], ['aid', 'First Aid, near Arbour', [1115, 762]], ['aid2', 'First Aid, near General Store', [945, 1828]],
  ['gates', 'Shuttle Stop Gate', [1250, 1182]], ['gateb', 'Butterfly Walk Gate', [1182, 1832]], ['gatef', 'Fun Run Gate', [1000, 1922]],
];
// The kids' area as a whole, for people who want to say they are there but not at which tent. The spot is the middle of its lanes.
// It joins the paths at a point older versions of the app know, because pins dropped near it carry that point to other phones.
const tinlids = [1130, 1690];
const BIG = new Set(['amphi', 'parlour', 'bobs', 'luna', 'arbour', 'chai', 'bazaar', 'coopers', 'green', 'pine', 'blue', 'cirq', 'chelsea', 'craic', 'star', 'store', 'lake']);

const junctions = {
  sun0: [728, 352], sun1: [812, 425], sun2: [833, 500], sun3: [835, 690], high: [960, 408], bobj: [1008, 385],
  ilo1: [1012, 458], ilo2: [1048, 635], ilo3: [1042, 705], ilo4: [1092, 838], ilo5: [1162, 940], ilo6: [1108, 1062], ilo7: [985, 1190],
  lois: [1097, 398], walk: [1370, 830], lab1: [740, 507], and1: [893, 706], dan1: [892, 770], dan2: [885, 860],
  onp1: [780, 742], sho1: [600, 745], sho2: [505, 752], way1: [265, 762], way2: [372, 795], pen1: [592, 862], alley: ALLEY,
  bla1: [600, 795], coo1: [780, 872], duck: [965, 885], fas1: [848, 1050], fas2: [840, 1098], get1: [955, 1046], inf1: [958, 1100],
  pin1: [940, 1198], pin2: [948, 1238], gal1: [945, 1352], gal2: [1028, 1458], gal3: [1055, 1530], lam1: [1050, 1310], lam2: [1090, 1468],
  ina1: [1187, 1158], any1: [1168, 1262], wel1: [1035, 1645], chr1: [990, 1690], sou1: [1082, 1782], sou2: [1082, 1812], dom1: [1112, 1856],
  but1: [1160, 1818], tin1: [1128, 1752], tin2: [1088, 1625], tin3: [1174, 1585], tin4: [1170, 1702], fun1: [968, 1802],
};

// Lanes on the map: from, to, and any bends between.
const lanes = [
  ['sun0', 'sun1'], ['sun1', 'sun2'], ['sun2', 'sun3'], ['sun1', 'high', [890, 432]], ['high', 'bobj'], ['high', 'ilo1'],
  ['ilo1', 'lois', [1078, 422]], ['lois', 'walk', [1140, 500], [1250, 620], [1320, 730]], ['ilo1', 'ilo2', [1050, 550]], ['ilo2', 'ilo3'], ['ilo3', 'ilo4', [1065, 770]],
  ['ilo4', 'ilo5', [1135, 890]], ['ilo5', 'ilo6', [1150, 985]], ['ilo6', 'ilo7', [1062, 1140], [1020, 1165]],
  ['sun0', 'lab1', [655, 400], [680, 480]], ['lab1', 'sun2'], ['sun3', 'and1'], ['sun3', 'onp1', [800, 735]], ['and1', 'dan1'], ['dan1', 'dan2'],
  ['dan2', 'ilo3', [965, 790], [1035, 738]], ['onp1', 'sho1', [700, 755]], ['onp1', 'coo1'], ['sho1', 'sho2'], ['sho2', 'way2', [425, 755]], ['sho1', 'bla1'], ['bla1', 'pen1'],
  ['way1', 'way2'], ['way2', 'pen1', [480, 835]], ['pen1', 'coo1'], ['pen1', 'alley'], ['coo1', 'dan2', [840, 875]], ['dan2', 'duck'], ['duck', 'ilo4', [1035, 868]],
  ['coo1', 'fas1', [822, 950]], ['fas1', 'fas2'], ['fas2', 'pin1', [815, 1160], [842, 1195]], ['fas1', 'get1'], ['get1', 'inf1'], ['inf1', 'pin1', [950, 1150]], ['pin1', 'ilo7'], ['pin1', 'pin2'],
  ['pin2', 'gal1', [930, 1290]], ['gal1', 'gal2', [990, 1410]], ['gal2', 'gal3', [1048, 1495]], ['pin2', 'lam1', [985, 1240]], ['ilo7', 'lam1', [985, 1235]],
  ['lam1', 'lam2', [1085, 1395]], ['lam2', 'gal3', [1062, 1500]], ['lam1', 'any1', [1140, 1276]], ['any1', 'ina1'], ['ilo6', 'ina1'], ['ina1', 'gates'],
  ['gal3', 'wel1', [1052, 1585]], ['wel1', 'chr1'], ['wel1', 'sou1', [1058, 1725]], ['sou1', 'sou2'], ['sou2', 'dom1'], ['sou1', 'but1'], ['but1', 'gateb'],
  ['dom1', 'gatef', [1100, 1890], [1055, 1898]], ['gatef', 'fun1', [970, 1870]], ['sou1', 'tin1'], ['tin1', 'tin2'], ['tin2', 'tin3', [1100, 1585], [1165, 1572]], ['tin3', 'tin4'], ['tin4', 'tin1'],
];
// The last few steps from a lane to each venue.
const doors = {
  amphi: ['way1'], parlour: ['sun1'], bobs: ['bobj'], luna: ['dan1', 'ilo3'], arbour: ['ilo2'], mill: ['bla1'], chai: ['duck'], bazaar: ['ilo6'], coopers: ['coo1'],
  green: ['fas2', 'inf1'], pond: ['duck', 'get1'], pine: ['pin2'], blue: ['any1'], cirq: ['gal2'], cirqbar: ['gal1'], chelsea: ['lam2'], craic: ['dom1'], star: ['tin4'],
  lib: ['sho2'], letter: ['sho1'], hoard: ['fas2'], effigy: ['sun2'], zine: ['chr1'], sand: ['sun2'], jini: ['sun2'], enga: ['sun2'], wine: ['bla1'], volley: ['ilo7'],
  mandala: ['ilo5'], lantern: ['chr1'], goodwill: ['dan1'], labyr: ['lab1'], store: ['sou2'], lake: ['gatef'], booknook: ['tin2'], lala: ['tin2'], makers: ['tin3'],
  nature: ['tin3'], clay: ['tin1'], super: ['tin1'], nest: ['sun2'], info: ['ilo4'], aid: ['ilo3'], aid2: ['fun1'],
};

const { venues: listed } = JSON.parse(readFileSync(new URL('./venues.json', import.meta.url), 'utf8'));
const camp = Object.fromEntries(Object.entries(campNodes).map(([id, p]) => [id, toPrecinct(p)]));
const allLanes = [...lanes, ...campLanes.map(([from, to, ...bends]) => [from, to, ...bends.map(toPrecinct)])];
const at = { ...junctions, ...camp, ...spots, tinlids, ...Object.fromEntries(landmarks.map(([id, , p]) => [id, p])) };
const node = (id) => (spots[id] === ALLEY ? 'alley' : doors[id] ? id : null);
const venues = [
  ...listed.map((v) => ({
    id: v.id, name: v.name, kind: v.kind, node: node(v.id), big: BIG.has(v.id), ...(spots[v.id] === ALLEY && { mapLabel: 'Artisan Alley' }),
  })),
  { id: 'tinlids', name: 'Tinlids (kids area)', kind: 'kids', node: 'tin4', big: true, mapLabel: 'Tinlids' },
  ...landmarks.map(([id, name]) => ({ id, name, kind: 'service', node: id, big: false })),
];

/** Rounds corners so lanes look walked rather than ruled. */
const smooth = (pts) => {
  for (let n = 0; n < 2 && pts.length > 2; n++)
    pts = [pts[0], ...pts.slice(1).flatMap((b, i) => [0.25, 0.75].map((t) => [pts[i][0] + (b[0] - pts[i][0]) * t, pts[i][1] + (b[1] - pts[i][1]) * t])), pts.at(-1)];
  return pts;
};
const metres = (pts) => pts.slice(1).reduce((s, p, i) => s + Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1]), 0) / PX_PER_M;
const blob = (cx, cy, rx, ry, seed) => Array.from({ length: 25 }, (_, i) => {
  const a = ((i % 24) / 24) * Math.PI * 2;
  const w = 1 + 0.09 * Math.sin(a * 3 + seed) + 0.06 * Math.cos(a * 5 + seed * 2);
  return ll([cx + Math.cos(a) * rx * w, cy + Math.sin(a) * ry * w]);
});
const feature = (type, coordinates, properties) => ({ type: 'Feature', geometry: { type, coordinates }, properties });
const area = (id, kind, ring, extra) => feature('Polygon', [ring], { layer: 'area', id, kind, ...extra });
const path = (id, from, to, pts, kind, extra) => feature('LineString', pts.map(ll), {
  layer: 'path', id, from, to, kind, distanceM: Math.max(1, Math.round(metres(pts))), slopePct: null, surface: null, mud: null, lit: null, stepFree: null, ...extra,
});

const ground = [[180, 640], [330, 610], [520, 400], [700, 300], [1040, 280], [1190, 330], [1330, 640], [1385, 900], [1340, 1400], [1330, 1750], [1290, 1985], [900, 1985], [860, 1780], [890, 1560], [740, 1250], [620, 1080], [420, 1010], [200, 900]];
const outline = (pts) => smooth([...pts, pts[0]].map(toPrecinct)).map(ll);
const slug = (name) => name.toLowerCase().replaceAll(' ', '-');
const map = {
  type: 'FeatureCollection',
  version: 11,
  surveyed: false,
  note: 'Traced by eye from the printed 2026/27 precinct and camping maps. Coordinates sit near Woodford but are not matched to the real site. null means the printed map does not say.',
  features: [
    area('camp-ground', 'ground', outline(campGround), { camp: true }),
    ...campgrounds.map(([name, ...pts]) => feature('Polygon', [outline(pts)], { layer: 'area', id: slug(name), kind: 'camp', name, camp: true })),
    ...campWater.map(([id, ...pts]) => area(id, 'water', outline(pts), { camp: true })),
    area('ground', 'ground', smooth([...ground, ground[0]]).map(ll)),
    area('lake-gkula', 'water', blob(1120, 1955, 72, 32, 1)),
    area('pond', 'water', blob(935, 975, 42, 45, 2)),
    area('sedge', 'water', blob(462, 798, 38, 20, 3)),
    area('creek', 'water', [[1120, 1335], [1160, 1330], [1165, 1385], [1230, 1420], [1270, 1490], [1262, 1530], [1225, 1480], [1190, 1450], [1165, 1420], [1130, 1385], [1120, 1335]].map(ll)),
    ...[[720, 450, 42, 34], [640, 610, 62, 50], [440, 900, 48, 34], [690, 960, 40, 52], [1240, 760, 38, 90], [1000, 1100, 28, 26], [1270, 1000, 22, 80], [1020, 1370, 14, 34], [880, 1640, 26, 60], [1150, 1430, 24, 22], [1290, 1610, 26, 52], [530, 640, 40, 26]].map(
      ([x, y, rx, ry], i) => area(`trees${i}`, 'trees', blob(x, y, rx, ry, i)),
    ),
    feature('LineString', smooth(campCreek.map(toPrecinct)).map(ll), { layer: 'creek', id: 'butterfly-creek', name: 'Creek' }),
    ...allLanes.map(([from, to, ...bends]) => path(`${from}-${to}`, from, to, smooth([at[from], ...bends, at[to]]), 'lane', (from in camp || to in camp) && { camp: true, name: campNames[`${from}-${to}`] })),
    ...Object.entries(doors).flatMap(([id, ends]) => ends.map((end) => path(`${end}-${id}`, end, id, [at[end], at[id]], 'door'))),
    ...Object.entries({ ...junctions, ...camp }).map(([id, p]) => feature('Point', ll(p), { layer: 'junction', id })),
    ...venues.map((v) => ({ type: 'Feature', geometry: at[v.id] ? { type: 'Point', coordinates: ll(at[v.id]) } : null, properties: { layer: 'venue', ...v } })),
    ...[...shops, ...unlisted].map(([no, name, p, where]) => ({ type: 'Feature', geometry: p && { type: 'Point', coordinates: ll(p) }, properties: { layer: 'shop', id: `shop-${no}`, no, name, ...(where && { where }), ...(no > 100 && { unlisted: true }) } })),
  ],
};
writeFileSync(
  new URL('../src/data/map.json', import.meta.url),
  JSON.stringify({ ...map, features: [] }, null, 2).replace('"features": []', `"features": [\n    ${map.features.map((f) => JSON.stringify(f)).join(',\n    ')}\n  ]`) + '\n',
);
console.log(`${venues.length} venues, ${allLanes.length} lanes, ${campgrounds.length} campgrounds, ${shops.length + unlisted.length} food shops`);
