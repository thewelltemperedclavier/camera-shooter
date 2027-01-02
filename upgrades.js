// Coins, and the upgrades they buy. Both stay on this phone from round to round. Easy to change.
// has: what the upgrade is worth before the first step and after each of them. says: what the next step brings, for its card. prices: if they
// are not the usual ones. for: whether it is part of the player or of what they carry, which is where it is found on the screen (shop.js).
import { ARMS } from './arms.js';
const pct = x => Math.round(x * 100) + '%';
export const PRICES = [400, 800, 1200];
// The pictures of them are in this order in art/gear-2.webp, so new ones go at the end.
export const LIST = [
  { id: 'armor', for: 'you', name: 'Body armor', has: [100, 120, 140, 160], says: v => `${v} health` },
  { id: 'stim', for: 'you', name: 'Stim shot', has: [{ after: 4, rate: 18 }, { after: 3, rate: 24 }, { after: 2, rate: 32 }, { after: 1, rate: 42 }], says: v => `Heals after ${v.after} second${v.after === 1 ? '' : 's'}` },      // after: seconds without a hit. rate: health a second from then on
  { id: 'chance', for: 'you', name: 'Second chance', has: [0, 40, 70, 100], says: v => `Get up once with ${v} health` },      // and once more after each sunrise
  { id: 'light', for: 'gear', name: 'Flashlight', has: [1, 1.15, 1.3, 1.45], says: v => `${pct(v - 1)} wider and brighter` },
  { id: 'rounds', for: 'gear', name: 'Heavy rounds', has: [1, 1.15, 1.3, 1.5], says: v => `${pct(v - 1)} more damage with every gun` },
  { id: 'mags', for: 'gear', name: 'Big magazines', has: [1, 1.25, 1.5, 2], says: v => v === 2 ? 'Twice the rounds in every gun' : `${pct(v - 1)} more rounds in every gun` },
  { id: 'hands', for: 'gear', name: 'Fast hands', has: [1, .85, .7, .5], says: v => v === .5 ? 'Reload in half the time' : `Reload ${pct(1 - v)} faster` },
  { id: 'strike', for: 'gear', name: 'Airstrike', has: [8, 7, 6, 5], says: v => `Ready after ${v} kills` },
  { id: 'focus', for: 'you', name: 'Slow motion', has: [0, 2, 3, 4], says: v => `Time slows for ${v} seconds at a ×5 streak` },
  { id: 'shock', for: 'you', name: 'Shock vest', has: [0, 25, 18, 12], says: v => `Throws attackers back every ${v} seconds` },      // seconds until it is charged again
  { id: 'suit', for: 'you', name: 'Blast suit', has: [1, .75, .55, .35], says: v => `${pct(1 - v)} less harm from blasts, fire and acid` },
  { id: 'wingman', for: 'gear', name: 'Wingman', has: [0, 1, 2, 3], says: v => ['', 'A small drone fights beside you', 'Your drone shoots faster', 'Your drone hits much harder'][v], prices: [800, 1200, 1600] },      // what each step is worth is in wingman.js
  { id: 'bounty', for: 'gear', name: 'Bounty', has: [1, 1.1, 1.2, 1.35], says: v => `${pct(v - 1)} more coins` },
  { id: 'scavenge', for: 'gear', name: 'Scavenger', has: [0, 1, 2, 3], says: v => `Zombies leave ${['', 'one more gift', 'two more gifts', 'three more gifts'][v]} each round` },
];
// What can be bought for each gun, once. What it does is in arms.js.
export const SPECIALS = ARMS.map((a, i) => ({ id: 'gun-' + a.id, for: 'guns', gun: i, name: a.special.name, has: [false, true], prices: [1000], says: () => a.special.says }));
// What a round earns: a coin for every 25 points, and once for each level something for clearing it and for each medal.
export const PER = 25, FIRST = 300, MEDAL = [100, 150, 250];

const read = (k, other) => { try { return JSON.parse(localStorage.getItem(k)) ?? other; } catch { return other; } }, keep = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode: it lasts until the game is closed */ } };
const list = k => { const v = read(k, null); return v && typeof v === 'object' ? v : {}; };
let coins = Math.max(0, Math.round(+read('breach-coins', 0)) || 0), own = list('breach-upgrades'), prizes = list('breach-prizes');
export const purse = { get coins() { return coins; } };
export const steps = u => u.has.length - 1, step = u => Math.max(0, Math.min(steps(u), own[u.id] | 0)), price = u => step(u) < steps(u) ? (u.prices ?? PRICES)[step(u)] : undefined;      // no price once all steps are bought
const named = Object.fromEntries([...LIST, ...SPECIALS].map(u => [u.id, u]));
export const value = id => named[id].has[step(named[id])];
export const special = i => value(SPECIALS[i].id);      // does the player have what can be bought for this gun?
export const affords = list => list.filter(u => price(u) <= coins).length, canBuy = () => affords([...LIST, ...SPECIALS]) > 0;
export function buy(u) { const p = price(u); if (!(p <= coins)) return false; coins -= p; own[u.id] = step(u) + 1; keep('breach-coins', coins); keep('breach-upgrades', own); return true; }
// The coins for a score. medal: how many medals it reached, 0 to 3. first: what clearing the level the first time is called. Gives back
// how many, and what they are for besides the points.
export function earn(level, score, won, medal, first = 'clearing it the first time') {
  const extra = [], had = prizes[level] ??= { won: false, medal: 0 }; let sum = Math.round(score / PER * value('bounty'));
  if (won && !had.won) { had.won = true; sum += FIRST; extra.push(`${FIRST} for ${first}`); }
  if (medal > had.medal) { let m = 0; for (let i = had.medal; i < medal; i++) m += MEDAL[i]; had.medal = medal; sum += m; extra.push(`${m} for the ${['bronze', 'silver', 'gold'][medal - 1]} medal`); }
  coins += sum; keep('breach-coins', coins); keep('breach-prizes', prizes); return { sum, extra };
}
// Coins that were lying about. Gives back how many they are for this player.
export function found(n) { n = Math.round(n * value('bounty')); coins += n; keep('breach-coins', coins); return n; }
// Best scores from before there were coins count too, once. rounds: level, score, won, medal of each.
export function catchUp(rounds) { if (read('breach-coins', null) !== null) return; for (const r of rounds) if (r[1] || r[2]) earn(...r); keep('breach-coins', coins); }
