import type { Seal } from '../types';
import { toBytes, toText, utf8 } from './text';

// Bookings sent to one person in a crew. The crew's own key is known to everyone in it, so each
// phone also has a pair of its own: the public half goes out with its live record, the private
// half never leaves the phone. A booking is locked with the sender's private half and the
// receiver's public half, and only those two phones can work out the key that opens it.

const CURVE = { name: 'ECDH', namedCurve: 'P-256' };
const PUB = /^[A-Za-z0-9_-]{87}$/;

/** What goes out with a live record: the phone's public half, and locked bookings with no names on them. */
export interface Mail {
  pub: string;
  boxes: string[];
}
export const MAX_BOXES = 19;
export const isPub = (v: unknown): v is string => typeof v === 'string' && PUB.test(v);

export async function newSeal(): Promise<Seal> {
  const { publicKey, privateKey } = await crypto.subtle.generateKey(CURVE, true, ['deriveBits']);
  return {
    pub: toText(new Uint8Array(await crypto.subtle.exportKey('raw', publicKey))),
    secret: toText(new Uint8Array(await crypto.subtle.exportKey('pkcs8', privateKey))),
  };
}

const digest = async (...parts: Uint8Array[]) => {
  const all = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  parts.reduce((at, p) => (all.set(p, at), at + p.length), 0);
  return new Uint8Array(await crypto.subtle.digest('SHA-256', all));
};

async function between(mine: Seal, theirPub: string, from: string, to: string) {
  const secret = await crypto.subtle.importKey('pkcs8', toBytes(mine.secret), CURVE, false, ['deriveBits']);
  const pub = await crypto.subtle.importKey('raw', toBytes(theirPub), CURVE, false, []);
  const shared = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: pub }, secret, 256));
  const raw = await digest(utf8(`festival-flow booking ${from}>${to} `), shared);
  return { raw, key: await crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt']) };
}

/** The same text always gives the same box, so a phone can tell when the server already has it. */
export async function sealFor(mine: Seal, theirPub: string, from: string, to: string, text: string) {
  const { raw, key } = await between(mine, theirPub, from, to);
  const iv = (await digest(utf8('iv '), raw, utf8(text))).slice(0, 12);
  const body = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, utf8(text)));
  return `${toText(iv)}.${toText(body)}`;
}

/** The text of whichever box is for you, or null. Boxes don't say who they are for. */
export async function openMine(mine: Seal, mail: Mail, from: string, to: string) {
  const { key } = await between(mine, mail.pub, from, to);
  for (const box of mail.boxes) {
    const [iv = '', body = ''] = box.split('.');
    try {
      return new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: toBytes(iv) }, key, toBytes(body)));
    } catch {
      // Someone else's.
    }
  }
  return null;
}
