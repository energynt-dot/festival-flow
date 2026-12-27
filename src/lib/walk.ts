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
  /** Left out where the sign doesn't name it. */
  plant?: string;
  /** Not the star of a sign: whose sign it is on. */
  on?: string;
  photo: Photo;
  second?: Photo;
}

export const CREATURES: Creature[] = [
  { id: 'tiger', name: 'Blue Tiger', latin: 'Tirumala hamata', what: 'butterfly', colours: ['blue', 'dark'], cm: 7.5, size: 'About 7 to 8 cm across, wings open',
    look: 'Black wings covered in sky-blue spots and streaks.',
    fact: 'It flies slowly: a few short flaps, then a glide.',
    photo: { file: 'tiger', by: 'Martin Rady', id: 625272789, licence: 'CC BY' } },
  { id: 'birdwing', name: 'Richmond Birdwing', latin: 'Ornithoptera richmondia', what: 'butterfly', colours: ['green', 'yellow', 'dark'], cm: 11,
    look: 'Huge. Males flash bright green. Females are black with cream patches.',
    fact: 'One of Australia’s biggest butterflies, and its rainforest home is shrinking.',
    plant: 'Richmond Birdwing Vine',
    photo: { file: 'birdwing', by: 'Martin Rady', id: 455821565, licence: 'CC BY', shows: 'Male' },
    second: { file: 'birdwing-young', by: 'Sockrosma', id: 610908655, licence: 'CC BY', shows: 'Its spiky caterpillar' } },
  { id: 'joseph', name: 'Joseph’s Coat Moth', latin: 'Agarista agricola', what: 'moth', colours: ['red', 'yellow', 'blue', 'dark'], cm: 7, size: 'Females about 7 cm across, males about 5 cm',
    look: 'Black with splashes of red, orange, blue and cream.',
    fact: 'A moth that flies in the daytime, so people take it for a butterfly.',
    plant: 'Slender Grapevine',
    photo: { file: 'joseph', by: 'Claire Brandenburger', id: 623015068, licence: 'CC BY' },
    second: { file: 'joseph-young', by: 'Scott W. Gavins', id: 604691178, licence: 'CC BY', shows: 'Its stripy caterpillar' } },
  { id: 'slug', name: 'Red Triangle Slug', latin: 'Triboniophorus graeffei', what: 'slug', colours: ['pale', 'red'], cm: 14, size: 'Up to 14 cm long',
    look: 'A red triangle on its back. Check smooth tree trunks.',
    fact: 'It breathes through a hole inside the triangle, and eats the algae on bark.',
    plant: 'Smooth-barked gum trees',
    photo: { file: 'slug', by: 'Ryan van Huyssteen', id: 604592888, licence: 'CC BY' } },
  { id: 'chequered', name: 'Chequered Swallowtail', latin: 'Papilio demoleus', what: 'butterfly', colours: ['dark', 'red'], cm: 10,
    look: 'Black and cream checks, with a red spot at the bottom of each back wing.',
    fact: 'It’s called a swallowtail, but it has no tails.',
    photo: { file: 'chequered', by: 'Elizabeth Meier', id: 623704275, licence: 'CC BY' } },
  { id: 'fuscous', name: 'Fuscous Swallowtail', latin: 'Papilio fuscus', what: 'butterfly', colours: ['dark'], cm: 8,
    look: 'Dark wings, a white band, and a short tail on each back wing.',
    fact: 'Easy to mix up with the Orchard Swallowtail. Look for the tails.',
    plant: 'Pink Limeberry',
    photo: { file: 'fuscous', by: 'Larney Grenfell', id: 91354300, licence: 'CC BY-NC' } },
  { id: 'yellow', name: 'Large Grass-Yellow', latin: 'Eurema hecabe', what: 'butterfly', colours: ['yellow'], cm: 4,
    look: 'Small and lemon yellow. Black wing edges show when it opens up.',
    fact: 'The brown marks underneath are fainter in the wet season.',
    plant: 'Breynia',
    photo: { file: 'yellow', by: 'Rolf Lawrenz', id: 610633975, licence: 'CC BY' } },
  { id: 'cornelian', name: 'Bright Cornelian', latin: 'Deudorix diovis', what: 'butterfly', colours: ['pale', 'red'], cm: 3,
    look: 'Closed, it’s grey-brown with white lines and an eye spot. Open, males are bright orange and black.',
    fact: 'Its caterpillars live inside big seeds and eat them from within.',
    plant: 'Tuckeroo',
    photo: { file: 'cornelian', by: 'Kerri-Lee Harris', id: 770382037, licence: 'CC BY' } },
  { id: 'moonbeam', name: 'Purple Moonbeam', latin: 'Philiris innotata', what: 'butterfly', colours: ['blue', 'pale'], cm: 2.3,
    look: 'Tiny and silvery when closed. Wait for the flash of purple.',
    fact: 'Males are purple on top. Females are shiny blue.',
    plant: 'Creek Sandpaper Fig',
    photo: { file: 'moonbeam', by: 'Pete Woodall', id: 498510375, licence: 'CC BY-NC' } },

  { id: 'crow', name: 'Common Crow', latin: 'Euploea corinna', what: 'butterfly', colours: ['dark'], cm: 9, on: 'Blue Tiger and Purple Moonbeam signs',
    look: 'Chocolate brown with white spots around the edges and on its head.',
    fact: 'It tastes awful to birds, thanks to the plants it ate as a caterpillar.',
    photo: { file: 'crow', by: 'Martin Rady', id: 608764986, licence: 'CC BY' } },
  { id: 'orchard', name: 'Orchard Swallowtail', latin: 'Papilio aegeus', what: 'butterfly', colours: ['dark'], cm: 12, on: 'Fuscous Swallowtail sign',
    look: 'Big and black with white patches and a red spot. No tails.',
    fact: 'Females look quite different, with pale front wings and orange marks.',
    photo: { file: 'orchard', by: 'Corin', id: 612280412, licence: 'CC BY', shows: 'Male' },
    second: { file: 'orchard-female', by: 'Paul Whitington', id: 604425353, licence: 'CC BY', shows: 'Female' } },
  { id: 'jewel', name: 'Jewel Bug', latin: 'Lampromicra senator', what: 'bug', colours: ['green', 'red'], cm: 1.2, size: 'About 1 cm long',
    on: 'Large Grass-Yellow sign', plant: 'Breynia',
    look: 'Shiny metallic green with an orange mark on its back.',
    fact: 'Its back is one big shield that covers its wings.',
    photo: { file: 'jewel', by: 'Martin Hannan-Jones', id: 613729766, licence: 'CC BY' } },
  { id: 'cruria', name: 'Donovan’s Day Moth', latin: 'Cruria donowani', what: 'moth', colours: ['dark'], cm: 5, on: 'Joseph’s Coat Moth sign', plant: 'Slender Grapevine',
    look: 'Black with cream spots, and a ragged cream bar on each back wing.',
    fact: 'Another moth that flies in the daytime.',
    photo: { file: 'cruria', by: 'Richard Shirky', id: 351891948, licence: 'CC BY' } },
];

export const sizeOf = (c: Creature) => c.size ?? `About ${c.cm < 3 ? 2 : Math.round(c.cm)} cm across, wings open`;
export const withColour = (colour: Colour | null) => CREATURES.filter((c) => !colour || c.colours.includes(colour));
export const toggleSpotted = (spotted: string[], id: string) => (spotted.includes(id) ? spotted.filter((s) => s !== id) : [...spotted, id]);
