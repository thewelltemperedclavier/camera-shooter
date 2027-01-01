// Coins, and the upgrades they buy. Both stay on this phone from round to round. Easy to change.
// has: what the upgrade is worth before the first step and after each of the three. says: what the next step brings, for its card.
const pct = x => Math.round(x * 100) + '%';
export const LIST = [
  { id: 'armor', name: 'Body armor', has: [100, 120, 140, 160], says: v => `${v} health` },
  { id: 'stim', name: 'Stim shot', has: [{ after: 4, rate: 18 }, { after: 3, rate: 24 }, { after: 2, rate: 32 }, { after: 1, rate: 42 }], says: v => `Heals after ${v.after} second${v.after === 1 ? '' : 's'}` },      // after: seconds without a hit. rate: health a second from then on
  { id: 'chance', name: 'Second chance', has: [0, 40, 70, 100], says: v => `Get up once with ${v} health` },      // and once more after each sunrise
  { id: 'light', name: 'Flashlight', has: [1, 1.15, 1.3, 1.45], says: v => `${pct(v - 1)} wider and brighter` },
  { id: 'rounds', name: 'Heavy rounds', has: [1, 1.15, 1.3, 1.5], says: v => `${pct(v - 1)} more damage with every gun` },
  { id: 'mags', name: 'Big magazines', has: [1, 1.25, 1.5, 2], says: v => v === 2 ? 'Twice the rounds in every gun' : `${pct(v - 1)} more rounds in every gun` },
  { id: 'hands', name: 'Fast hands', has: [1, .85, .7, .5], says: v => v === .5 ? 'Reload in half the time' : `Reload ${pct(1 - v)} faster` },
  { id: 'strike', name: 'Airstrike', has: [8, 7, 6, 5], says: v => `Ready after ${v} kills` },
];
export const PRICES = [400, 800, 1200], STEPS = PRICES.length;
// What a round earns: a coin for every 25 points, and once for each level something for clearing it and for each medal.
export const PER = 25, FIRST = 300, MEDAL = [100, 150, 250];

const read = (k, other) => { try { return JSON.parse(localStorage.getItem(k)) ?? other; } catch { return other; } }, keep = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode: it lasts until the game is closed */ } };
const list = k => { const v = read(k, null); return v && typeof v === 'object' ? v : {}; };
let coins = Math.max(0, Math.round(+read('breach-coins', 0)) || 0), own = list('breach-upgrades'), prizes = list('breach-prizes');
export const purse = { get coins() { return coins; } };
export const step = u => Math.max(0, Math.min(STEPS, own[u.id] | 0)), price = u => PRICES[step(u)];      // no price once all steps are bought
export const value = id => { const u = LIST.find(x => x.id === id); return u.has[step(u)]; };
export const canBuy = () => LIST.some(u => price(u) <= coins);
export function buy(u) { const p = price(u); if (!(p <= coins)) return false; coins -= p; own[u.id] = step(u) + 1; keep('breach-coins', coins); keep('breach-upgrades', own); return true; }
// The coins for a score. medal: how many medals it reached, 0 to 3. first: what clearing the level the first time is called. Gives back
// how many, and what they are for besides the points.
export function earn(level, score, won, medal, first = 'clearing it the first time') {
  const extra = [], had = prizes[level] ??= { won: false, medal: 0 }; let sum = Math.round(score / PER);
  if (won && !had.won) { had.won = true; sum += FIRST; extra.push(`${FIRST} for ${first}`); }
  if (medal > had.medal) { let m = 0; for (let i = had.medal; i < medal; i++) m += MEDAL[i]; had.medal = medal; sum += m; extra.push(`${m} for the ${['bronze', 'silver', 'gold'][medal - 1]} medal`); }
  coins += sum; keep('breach-coins', coins); keep('breach-prizes', prizes); return { sum, extra };
}
// Coins that were lying about.
export function found(n) { coins += n; keep('breach-coins', coins); }
// Best scores from before there were coins count too, once. rounds: level, score, won, medal of each.
export function catchUp(rounds) { if (read('breach-coins', null) !== null) return; for (const r of rounds) if (r[1] || r[2]) earn(...r); keep('breach-coins', coins); }
