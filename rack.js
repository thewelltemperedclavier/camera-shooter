// The player carries six of the guns. Which ones, in which order, and which one is in hand when a round starts is kept on this phone. The
// others are in the rack: on the start screen, a tap on one of those swaps it with the one in hand.
import { ARMS } from './arms.js';

export const CARRY = 6;
const FIRST = ['rifle', 'shotgun', 'minigun', 'gravgun', 'bladegun', 'arcgun'], NEW = ['minigun', 'gravgun', 'bladegun'];      // FIRST: what somebody carries who has never chosen. NEW: these say so until they have been looked at
const GUNS = 'breach-guns', HAND = 'camera-shooter-gun', SEEN = 'breach-guns-seen';      // under which names it is kept
const read = k => { try { return localStorage.getItem(k) ?? ''; } catch { return ''; } }, write = (k, v) => { try { localStorage.setItem(k, v); } catch { /* private mode */ } };
const places = ids => [...new Set(ids.map(id => ARMS.findIndex(a => a.id === id)))].filter(i => i >= 0);

// carried: the guns on the player, by their places in ARMS. rest: those in the rack. hand: the one a round starts with
export const rack = { carried: places(read(GUNS).split(',')), rest: [], hand: Math.min(ARMS.length - 1, +read(HAND) || 0) };
if (rack.carried.length !== CARRY) rack.carried = places(FIRST); if (!rack.carried.includes(rack.hand)) rack.carried[CARRY - 1] = rack.hand;
rack.rest = ARMS.map((a, i) => i).filter(i => !rack.carried.includes(i));

// Takes a gun in hand. If it was in the rack, the one in hand until now goes there, and this one gets its place. Returns whether that was so.
export function take(i) {
  const at = rack.rest.indexOf(i); if (at >= 0) { rack.rest[at] = rack.hand; rack.carried[rack.carried.indexOf(rack.hand)] = i; write(GUNS, rack.carried.map(k => ARMS[k].id).join(',')); } rack.hand = i; write(HAND, i); return at >= 0;
}
const seen = new Set(read(SEEN).split(',')); export const isNew = i => NEW.includes(ARMS[i].id) && !seen.has(ARMS[i].id), news = () => ARMS.filter((a, i) => isNew(i)).length;
export const look = i => { if (!isNew(i)) return; seen.add(ARMS[i].id); write(SEEN, [...seen].filter(Boolean).join(',')); };
