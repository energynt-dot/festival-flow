/** Everyone's avatar, with the words a funky name can end in when they wear it. */
const CAST: Record<string, string[]> = {
  '🦘': ['Wallaby', 'Bouncer'], '🐨': ['Koala', 'Snoozer'], '🦜': ['Lorikeet', 'Squawker'], '🐊': ['Croc', 'Snapper'],
  '🦎': ['Gecko', 'Goanna'], '🐸': ['Frog', 'Croaker'], '🦉': ['Owl', 'Hooter'], '🐢': ['Turtle', 'Plodder'],
  '🦋': ['Flutterby', 'Moth'], '🐝': ['Bumble', 'Buzzer'], '🐙': ['Octopus', 'Wriggler'], '🦩': ['Flamingo', 'Strutter'],
  '🦄': ['Unicorn', 'Prancer'], '🐉': ['Dragon', 'Puffer'], '🍄': ['Mushroom', 'Toadstool'], '🌻': ['Sunflower', 'Bloom'],
  '🌈': ['Rainbow', 'Dazzler'], '🔥': ['Spark', 'Ember'], '🎻': ['Fiddler', 'Jigger'], '🥁': ['Drummer', 'Thumper'],
  '🎪': ['Tumbler', 'Juggler'], '🤠': ['Yodeller', 'Banjo'], '👽': ['Alien', 'Moonbeam'], '👑': ['Monarch', 'Majesty'],
};
const FUNKY = ['Muddy', 'Cosmic', 'Wobbly', 'Groovy', 'Barefoot', 'Glitter', 'Disco', 'Sneaky', 'Jolly', 'Dusty', 'Wonky', 'Velvet', 'Turbo', 'Sleepy', 'Funky', 'Twirly', 'Electric', 'Sunburnt', 'Mystic', 'Soggy'];

export const AVATARS = Object.keys(CAST);
/** Leaves room for a space and an avatar inside the 24 characters that crew codes allow a name. */
export const NAME_MAX = 20;

export interface Profile {
  name: string;
  avatar: string | null;
}

// An avatar is stored as the last character of the name, not in a field of its own. Crew codes,
// live updates and phones still running an older version all carry it without knowing about it.
export const joinName = ({ name, avatar }: Profile) => [name.trim().slice(0, NAME_MAX).trim(), avatar].filter(Boolean).join(' ');

export function splitName(stored: string): Profile {
  const avatar = AVATARS.find((a) => stored.endsWith(` ${a}`));
  return avatar ? { name: stored.slice(0, -avatar.length).trim(), avatar } : { name: stored, avatar: null };
}

/** What goes in someone's circle: their avatar, or the first letter of their name. */
export function face(stored: string) {
  const { name, avatar } = splitName(stored);
  return avatar ?? [...name][0] ?? '?';
}

const any = <T,>(list: T[], random: () => number) => list[Math.floor(random() * list.length)]!;
export const randomAvatar = (random = Math.random) => any(AVATARS, random);
export const funkyName = (avatar: string, random = Math.random) => `${any(FUNKY, random)} ${any(CAST[avatar] ?? ['Wanderer'], random)}`;
/** Everyone starts out as someone made up, so nobody has to give a real name. */
export function freshProfile(): Profile {
  const avatar = randomAvatar();
  return { name: funkyName(avatar), avatar };
}
