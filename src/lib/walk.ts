/** The creatures on the Butterfly Walk signs, for the spotter's guide. */
export const COLOURS = [
  ['blue', 'Blue or purple', '#4a5bd4'], ['yellow', 'Yellow', '#f2cf1d'], ['green', 'Green', '#1f9d57'],
  ['red', 'Red or orange', '#e2521b'], ['dark', 'Black and white', '#161214'], ['pale', 'Grey or cream', '#cfc6b8'],
] as const;
export type Colour = (typeof COLOURS)[number][0];

export interface Photo { file: string; by: string; id: number; licence: 'CC BY' | 'CC BY-NC'; shows?: string }
export interface Creature {
  id: string;
  name: string;
  latin: string;
  what: 'butterfly' | 'moth' | 'slug' | 'bug';
  /** Colours you might notice first. */
  colours: Colour[];
  /** About how wide with wings open, or how long, in centimetres. */
  cm: number;
  size?: string;
  look: string;
  fact: string;
  /** Sightings people have reported to GBIF within 50 km of the festival, all years. Looked up 27 to 30 December 2026. */
  records: number;
  /** December and January bring at least one and a half times its usual month's sightings in the same records. */
  inSeason?: boolean;
  /** Left out where the sign doesn't name it. */
  plant?: string;
  /** Not the star of a sign: whose sign it is on. */
  on?: string;
  photo: Photo;
  second?: Photo;
}

export const CREATURES: Creature[] = [
  { id: 'tiger', records: 321, name: 'Blue Tiger', latin: 'Tirumala hamata', what: 'butterfly', colours: ['blue', 'dark'], cm: 7.5, size: 'About 7 to 8 cm across, wings open',
    look: 'Black wings covered in sky-blue spots and streaks.',
    fact: 'It flies slowly: a few short flaps, then a glide.',
    photo: { file: 'tiger', by: 'Martin Rady', id: 625272789, licence: 'CC BY' } },
  { id: 'birdwing', records: 549, inSeason: true, name: 'Richmond Birdwing', latin: 'Ornithoptera richmondia', what: 'butterfly', colours: ['green', 'yellow', 'dark'], cm: 11,
    look: 'Huge. Males flash bright green. Females are black with cream patches.',
    fact: 'One of Australia’s biggest butterflies, and its rainforest home is shrinking.',
    plant: 'Richmond Birdwing Vine',
    photo: { file: 'birdwing', by: 'Martin Rady', id: 455821565, licence: 'CC BY', shows: 'Male' },
    second: { file: 'birdwing-young', by: 'Sockrosma', id: 610908655, licence: 'CC BY', shows: 'Its spiky caterpillar' } },
  { id: 'joseph', records: 65, inSeason: true, name: 'Joseph’s Coat Moth', latin: 'Agarista agricola', what: 'moth', colours: ['red', 'yellow', 'blue', 'dark'], cm: 7, size: 'Females about 7 cm across, males about 5 cm',
    look: 'Black with splashes of red, orange, blue and cream.',
    fact: 'A moth that flies in the daytime, so people take it for a butterfly.',
    plant: 'Slender Grapevine',
    photo: { file: 'joseph', by: 'Claire Brandenburger', id: 623015068, licence: 'CC BY' },
    second: { file: 'joseph-young', by: 'Scott W. Gavins', id: 604691178, licence: 'CC BY', shows: 'Its stripy caterpillar' } },
  { id: 'slug', records: 571, name: 'Red Triangle Slug', latin: 'Triboniophorus graeffei', what: 'slug', colours: ['pale', 'red'], cm: 14, size: 'Up to 14 cm long',
    look: 'A red triangle on its back. Check smooth tree trunks.',
    fact: 'It breathes through a hole inside the triangle, and eats the algae on bark.',
    plant: 'Smooth-barked gum trees',
    photo: { file: 'slug', by: 'Ryan van Huyssteen', id: 604592888, licence: 'CC BY' } },
  { id: 'chequered', records: 194, name: 'Chequered Swallowtail', latin: 'Papilio demoleus', what: 'butterfly', colours: ['dark', 'red'], cm: 10,
    look: 'Black and cream checks, with a red spot at the bottom of each back wing.',
    fact: 'It’s called a swallowtail, but it has no tails.',
    photo: { file: 'chequered', by: 'Elizabeth Meier', id: 623704275, licence: 'CC BY' } },
  { id: 'fuscous', records: 45, name: 'Fuscous Swallowtail', latin: 'Papilio fuscus', what: 'butterfly', colours: ['dark'], cm: 8,
    look: 'Dark wings, a white band, and a short tail on each back wing.',
    fact: 'Easy to mix up with the Orchard Swallowtail. Look for the tails.',
    plant: 'Pink Limeberry',
    photo: { file: 'fuscous', by: 'Larney Grenfell', id: 91354300, licence: 'CC BY-NC' } },
  { id: 'yellow', records: 507, name: 'Large Grass-Yellow', latin: 'Eurema hecabe', what: 'butterfly', colours: ['yellow'], cm: 4,
    look: 'Small and lemon yellow. Black wing edges show when it opens up.',
    fact: 'The brown marks underneath are fainter in the wet season.',
    plant: 'Breynia or Climbing Senna',
    photo: { file: 'yellow', by: 'Rolf Lawrenz', id: 610633975, licence: 'CC BY' } },
  { id: 'cornelian', records: 116, inSeason: true, name: 'Bright Cornelian', latin: 'Deudorix diovis', what: 'butterfly', colours: ['pale', 'red'], cm: 3,
    look: 'Closed, it’s grey-brown with white lines and an eye spot. Open, males are bright orange and black.',
    fact: 'Its caterpillars live inside big seeds and eat them from within.',
    plant: 'Tuckeroo or Macadamia',
    photo: { file: 'cornelian', by: 'Kerri-Lee Harris', id: 770382037, licence: 'CC BY' } },
  { id: 'moonbeam', records: 71, name: 'Purple Moonbeam', latin: 'Philiris innotata', what: 'butterfly', colours: ['blue', 'pale'], cm: 2.3,
    look: 'Tiny and silvery when closed. Wait for the flash of purple.',
    fact: 'Males are purple on top. Females are shiny blue.',
    plant: 'Creek Sandpaper Fig',
    photo: { file: 'moonbeam', by: 'Pete Woodall', id: 498510375, licence: 'CC BY-NC' } },

  { id: 'crow', records: 1014, inSeason: true, name: 'Common Crow', latin: 'Euploea corinna', what: 'butterfly', colours: ['dark'], cm: 9, on: 'Blue Tiger and Purple Moonbeam signs',
    look: 'Chocolate brown with white spots around the edges and on its head.',
    fact: 'It tastes awful to birds, thanks to the plants it ate as a caterpillar.',
    photo: { file: 'crow', by: 'Martin Rady', id: 608764986, licence: 'CC BY' } },
  { id: 'orchard', records: 1018, inSeason: true, name: 'Orchard Swallowtail', latin: 'Papilio aegeus', what: 'butterfly', colours: ['dark'], cm: 10.5, size: 'Females about 10 to 11 cm across', on: 'Orchard, Fuscous and Dainty Swallowtail signs', plant: 'Native Ash trees or Finger Lime',
    look: 'Big and black with white patches and a red spot. No tails.',
    fact: 'Females look quite different, with pale front wings and a few red or orange marks.',
    photo: { file: 'orchard', by: 'Corin', id: 612280412, licence: 'CC BY', shows: 'Male' },
    second: { file: 'orchard-female', by: 'Paul Whitington', id: 604425353, licence: 'CC BY', shows: 'Female' } },
  { id: 'jewel', records: 138, name: 'Jewel Bug', latin: 'Lampromicra senator', what: 'bug', colours: ['green', 'red'], cm: 1.2, size: 'About 1 cm long',
    on: 'Large Grass-Yellow sign', plant: 'Breynia',
    look: 'Shiny metallic green with an orange mark on its back.',
    fact: 'Its back is one big shield that covers its wings.',
    photo: { file: 'jewel', by: 'Martin Hannan-Jones', id: 613729766, licence: 'CC BY' } },
  { id: 'cruria', records: 6, name: 'Donovan’s Day Moth', latin: 'Cruria donowani', what: 'moth', colours: ['dark'], cm: 5, on: 'Joseph’s Coat Moth sign', plant: 'Slender Grapevine',
    look: 'Black with cream spots, and a ragged cream bar on each back wing.',
    fact: 'Another moth that flies in the daytime.',
    photo: { file: 'cruria', by: 'Richard Shirky', id: 351891948, licence: 'CC BY' } },

  { id: 'argus', records: 7, name: 'Blue Argus', latin: 'Junonia orithya', what: 'butterfly', colours: ['blue', 'dark'], cm: 4,
    look: 'Black front wings and bright blue back wings, with eye spots.',
    fact: 'Closed, it’s patterned in browns, so the blue disappears.',
    plant: 'Pink Tongue',
    photo: { file: 'argus', by: 'Claire Brandenburger', id: 639506126, licence: 'CC BY' } },
  { id: 'dainty', records: 192, inSeason: true, name: 'Dainty Swallowtail', latin: 'Papilio anactus', what: 'butterfly', colours: ['dark', 'red'], cm: 7,
    look: 'Black with grey and white patches. Red and blue spots edge the back wings.',
    fact: 'Its caterpillars smell of rotting citrus when they’re upset.',
    plant: 'Finger Lime',
    photo: { file: 'dainty', by: 'David Gobbett', id: 756627561, licence: 'CC BY' } },
  { id: 'plumbago', records: 111, inSeason: true, name: 'Plumbago Blue', latin: 'Leptotes plinius', what: 'butterfly', colours: ['pale', 'dark', 'blue'], cm: 3,
    look: 'Tiny. Closed, it has brown and white zebra stripes and a thin little tail.',
    fact: 'Males are brown with a purple sheen on top. Females are patchy white.',
    plant: 'Plumbago',
    photo: { file: 'plumbago', by: 'brandon_hewitt', id: 607552345, licence: 'CC BY' } },
  { id: 'triangle', records: 188, inSeason: true, name: 'Pale Triangle', latin: 'Graphium eurypylus', what: 'butterfly', colours: ['green', 'blue', 'dark'], cm: 6,
    look: 'Black with pale green or blue patches and spots.',
    fact: 'It spends winter as a chrysalis and comes out in spring.',
    plant: 'Zig Zag Vine',
    photo: { file: 'triangle', by: 'Andrew Parker', id: 351527906, licence: 'CC BY' } },
  { id: 'duskflat', records: 58, name: 'Eastern Dusk-flat', latin: 'Chaetocneme beata', what: 'butterfly', colours: ['red'], cm: 5,
    look: 'Orange-brown with pale spots, and red eyes. It sits with its wings flat.',
    fact: 'Also called the Red-eye. By day its caterpillars hide in shelters made of leaves.',
    plant: 'Bolwarra',
    photo: { file: 'duskflat', by: 'donnamareetomkinson', id: 668839028, licence: 'CC BY-NC' } },
  { id: 'leafwing', records: 325, name: 'Leafwing', latin: 'Doleschallia bisaltide', what: 'butterfly', colours: ['red', 'dark'], cm: 7,
    look: 'Open, it’s bright orange with dark wing tips. Closed, it looks like a dead leaf.',
    fact: 'It often rests on the ground, so check the fallen leaves.',
    plant: 'Love Flower',
    photo: { file: 'leafwing', by: 'Andrew Allen', id: 737455195, licence: 'CC BY' },
    second: { file: 'leafwing-closed', by: 'Martin Rady', id: 611196859, licence: 'CC BY', shows: 'Closed, pretending to be a leaf' } },
  { id: 'caperwhite', records: 298, name: 'Caper White', latin: 'Belenois java', what: 'butterfly', colours: ['dark', 'yellow'], cm: 5.5,
    look: 'White with black edges. Underneath, it’s black and white with dabs of yellow.',
    fact: 'So many travel together in spring that they can clog car radiators.',
    plant: 'Scrub Caper',
    photo: { file: 'caperwhite', by: 'Martin Hannan-Jones', id: 606307310, licence: 'CC BY' } },
  { id: 'migrant', records: 34, name: 'Yellow Migrant', latin: 'Catopsilia gorgophone', what: 'butterfly', colours: ['yellow', 'dark'], cm: 6,
    look: 'Big and yellow when closed. Open, the front wings can be white.',
    fact: 'When its caterpillar rests, it holds its head up and looks like a twig.',
    plant: 'Climbing Senna',
    photo: { file: 'migrant', by: 'Natasha Taylor', id: 119945275, licence: 'CC BY' } },
  { id: 'ochre', records: 301, name: 'Splendid Ochre', latin: 'Trapezites symmomus', what: 'butterfly', colours: ['red', 'yellow'], cm: 5,
    look: 'Orange-brown and furry, with silvery spots underneath. Yellow patches on top.',
    fact: 'It zooms along close to the ground. By day its caterpillar hides in a shelter made of leaves.',
    plant: 'Matrushes',
    photo: { file: 'ochre', by: 'Ian Rainbow', id: 607012338, licence: 'CC BY', shows: 'Wings closed' },
    second: { file: 'ochre-open', by: 'Philwarb', id: 607412232, licence: 'CC BY', shows: 'Wings open' } },
  { id: 'beetle', records: 18, name: 'Two-tailed Leaf Beetle', latin: 'Aproida balyi', what: 'bug', colours: ['green'], cm: 0.8, size: 'About 8 mm long',
    look: 'Tiny, slim and bright green with dark edges, and two sharp points at the back.',
    fact: 'Look closely at its feelers: they’re dark with white tips.',
    plant: 'Wombat Berry Vine',
    photo: { file: 'beetle', by: 'Scott W. Gavins', id: 589581619, licence: 'CC BY' } },

  { id: 'swordtail', records: 51, inSeason: true, name: 'Four-bar Swordtail', latin: 'Protographium leosthenes', what: 'butterfly', colours: ['dark'], cm: 5, on: 'Pale Triangle sign',
    look: 'Black and white stripes, and two very long tails.',
    fact: 'The tails may trick birds into biting them instead of the butterfly.',
    plant: 'Zig Zag Vine',
    photo: { file: 'swordtail', by: 'Dylan Lewis', id: 477228658, licence: 'CC BY' },
    second: { file: 'swordtail-closed', by: 'Nigel Main', id: 172267651, licence: 'CC BY', shows: 'Wings closed' } },
  { id: 'eggfly', records: 608, name: 'Varied Eggfly', latin: 'Hypolimnas bolina', what: 'butterfly', colours: ['dark', 'blue', 'red'], cm: 8.5, on: 'Leafwing sign',
    look: 'Males are black with glowing white and purple spots. Females have orange and white patches.',
    fact: 'It’s named after the egg-shaped spots on the male’s wings.',
    plant: 'Love Flower',
    photo: { file: 'eggfly', by: 'Jane C Frost', id: 666797135, licence: 'CC BY', shows: 'Male' },
    second: { file: 'eggfly-female', by: 'Suzanne Muzic', id: 461345114, licence: 'CC BY', shows: 'Female' } },
  { id: 'pencilled', records: 138, name: 'Common Pencilled-blue', latin: 'Eirmocides absimilis', what: 'butterfly', colours: ['blue', 'pale'], cm: 3, on: 'Bright Cornelian sign with the macadamia',
    look: 'Tiny. Closed, it’s white with small pencil marks. Males are grey-blue on top.',
    fact: 'Females are brown on top, with white patches and a purple sheen.',
    plant: 'Macadamia',
    photo: { file: 'pencilled', by: 'Martin Rady', id: 450770640, licence: 'CC BY' },
    second: { file: 'pencilled-female', by: 'Ged Tranter', id: 357444426, licence: 'CC BY', shows: 'Female' } },
  { id: 'pearl', records: 50, inSeason: true, name: 'Striated Pearl-white', latin: 'Elodina parthia', what: 'butterfly', colours: ['pale', 'dark'], cm: 3.5, on: 'Caper White sign',
    look: 'Small and white with dark brown wing tips.',
    fact: 'Look for a dab of yellow underneath, near its body.',
    plant: 'Scrub Caper',
    photo: { file: 'pearl', by: 'Jan Ebr & Ivana Ebrová', id: 720815224, licence: 'CC BY' } },
  { id: 'gull', records: 73, name: 'Caper Gull', latin: 'Cepora perimale', what: 'butterfly', colours: ['dark', 'yellow'], cm: 4, on: 'Caper White sign',
    look: 'White with wide black edges. Yellow or brown underneath.',
    fact: 'It turns browner underneath in the dry season.',
    plant: 'Scrub Caper',
    photo: { file: 'gull', by: 'Philwarb', id: 509124560, licence: 'CC BY' } },
  { id: 'smallyellow', records: 131, name: 'Small Grass-yellow', latin: 'Eurema smilax', what: 'butterfly', colours: ['yellow'], cm: 3, on: 'Yellow Migrant sign',
    look: 'Tiny and yellow, with black along the wing edges when it opens up.',
    fact: 'It looks a lot like the Large Grass-Yellow, but smaller. It’s found all over Australia.',
    plant: 'Climbing Senna',
    photo: { file: 'smallyellow', by: 'David Gobbett', id: 641786585, licence: 'CC BY' } },
];

export const sizeOf = (c: Creature) => c.size ?? `About ${c.cm < 3 ? 2 : Math.round(c.cm)} cm across, wings open`;
export const withColour = (colour: Colour | null) => CREATURES.filter((c) => !colour || c.colours.includes(colour));
export const toggleSpotted = (spotted: string[], id: string) => (spotted.includes(id) ? spotted.filter((s) => s !== id) : [...spotted, id]);

/** How often people report it near here, which sets what a find is worth. These count reports, not animals. */
export const rarity = ({ records }: Creature) =>
  records >= 300 ? { label: 'Often seen near here', points: 10 } : records >= 100 ? { label: 'Sometimes seen near here', points: 20 } : { label: 'Rarely seen near here', points: 50 };

const found = (spotted: string[]) => CREATURES.filter((c) => spotted.includes(c.id));
/** Ticked off with the creatures but not one of them: seeing a firefly doubles the whole score, once. */
export const FIREFLY = 'firefly';
export const timesOf = (spotted: string[]) => (spotted.includes(FIREFLY) ? 2 : 1);
export const pointsOf = (spotted: string[], dragonflies = 0) => found(spotted).reduce((sum, c) => sum + rarity(c).points, dragonflies) * timesOf(spotted);

export const BADGES: { id: string; icon: string; name: string; how: string; won: (found: Creature[]) => boolean }[] = [
  { id: 'first', icon: '👀', name: 'Sharp Eyes', how: 'Spot your first creature', won: (f) => f.length > 0 },
  { id: 'rainbow', icon: '🌈', name: 'Rainbow Finder', how: 'Spot something for every colour', won: (f) => COLOURS.every(([id]) => f.some((c) => c.colours.includes(id))) },
  { id: 'moths', icon: '🕵️', name: 'Moth Detective', how: 'Spot both moths that look like butterflies', won: (f) => f.filter((c) => c.what === 'moth').length === 2 },
  { id: 'twins', icon: '👯', name: 'Tail Teller', how: 'Spot the Fuscous and the Orchard Swallowtail', won: (f) => ['fuscous', 'orchard'].every((id) => f.some((c) => c.id === id)) },
  { id: 'rare', icon: '💎', name: 'Rare Find', how: 'Spot something worth 50 points', won: (f) => f.some((c) => rarity(c).points === 50) },
  // These were for finding every creature when there were 13, then 27. Whoever won one keeps it as the list grows.
  { id: 'all', icon: '👑', name: 'Walk Champion', how: 'Spot any 13', won: (f) => f.length >= 13 },
  { id: 'legend', icon: '🏆', name: 'Walk Legend', how: 'Spot any 27', won: (f) => f.length >= 27 },
];
export const badgesOf = (spotted: string[]) => BADGES.filter((b) => b.won(found(spotted)));

export interface Player { id: string; name: string; colour: number; finds: string[]; dragonflies?: number }
/** The crew's scores, best first. Leaves out anyone who hasn't found the walk, so it stays a surprise. */
export function tally(players: Player[]) {
  const scores = players.map((p) => ({ ...p, points: pointsOf(p.finds, p.dragonflies), count: found(p.finds).length })).filter((p) => p.points).sort((a, b) => b.points - a.points);
  return { scores, points: scores.reduce((n, p) => n + p.points, 0), count: found(scores.flatMap((p) => p.finds)).length };
}

/** Common dragonflies near the festival that are easy to tell apart. Every one seen is a point, whatever its kind. */
export const DRAGONFLIES: { id: string; name: string; latin?: string; look: string; photo?: Photo }[] = [
  { id: 'blue', name: 'Blue Skimmer', latin: 'Orthetrum caledonicum', look: 'Powder blue. Females can be yellow.', photo: { file: 'dragon-blue', by: 'Martin Rady', id: 605266670, licence: 'CC BY' } },
  { id: 'fiery', name: 'Fiery Skimmer', latin: 'Orthetrum villosovittatum', look: 'Red tail, dark body. Females are yellow.', photo: { file: 'dragon-fiery', by: 'Mark Clarke', id: 611769946, licence: 'CC BY' } },
  { id: 'scarlet', name: 'Scarlet Percher', latin: 'Diplacodes haematodes', look: 'Small and red all over. Females are pale yellow.', photo: { file: 'dragon-scarlet', by: 'Rolf Lawrenz', id: 610634557, licence: 'CC BY' } },
  { id: 'slender', name: 'Slender Skimmer', latin: 'Orthetrum sabina', look: 'Thin, with green and black stripes.', photo: { file: 'dragon-slender', by: 'Kai Squires', id: 605247856, licence: 'CC BY' } },
  { id: 'graphic', name: 'Graphic Flutterer', latin: 'Rhyothemis graphiptera', look: 'Golden wings with dark bands.', photo: { file: 'dragon-graphic', by: 'Martin Rady', id: 605263134, licence: 'CC BY' } },
  { id: 'other', name: 'Another kind', look: 'Not sure? Count it here.' },
];
export const MAX_DRAGONFLIES = 9999;
export type Counts = Record<string, number>;
export const dragonfliesIn = (counts: Counts = {}) => Math.min(MAX_DRAGONFLIES, Object.values(counts).reduce((a, b) => a + b, 0));
export const countDragonfly = (counts: Counts, id: string, by: 1 | -1): Counts =>
  by > 0 && dragonfliesIn(counts) >= MAX_DRAGONFLIES ? counts : { ...counts, [id]: Math.max(0, (counts[id] ?? 0) + by) };
