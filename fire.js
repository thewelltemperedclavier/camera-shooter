// Fire: what the shotgun's fire shells do to whoever they hit (arms.js). It goes on burning by itself, wears them down, lights up the room, and
// goes over to whoever is close by. Places are the game's metres round the phone, like those in world.js.
import * as THREE from './vendor/three.module.js';
import { calm } from './scene.js';
import { foes, others, thrown, harm } from './world.js';
import { unit } from './bodies.js';
import { flame, puff, spark, flare, rand } from './effects.js';
import { glow } from './film.js';

// ---- Rules, easy to change. Distances in real metres, times in seconds
export const RULES = {
  hurts: 10, share: .12, strong: .3,      // damage a second: so much for everyone, and this much of their health on top. Large ones take less of that
  tick: .3,                               // how often that is dealt
  jumps: [.5, .9], near: .75, left: .7,   // how long until it goes over to somebody else, how close they have to be, and how much of its time is left then
  most: 6, lights: 3, after: 1.1 };       // how many burn at once, how many of them light up the room, and how long one goes on burning that is down
const V = () => new THREE.Vector3(), a = V(), b = V(), lit = [];
const find = f => lit.find(o => o.f === f);
// Some place on it, more often near its middle than at its hands or its head, where most of the points of its shape are.
const one = V(), on = (f, out) => { f.point(out); f.point(one); return one.distanceToSquared(f.pos) < out.distanceToSquared(f.pos) ? out.copy(one) : out; };

// Sets somebody on fire, or keeps them burning. Returns true when that is new. What is frozen doesn't burn, and fire drives out the cold.
export function light(f, secs) {
  if (!f.alive || f.doomed || f.iced > 0) return false; f.cold = Math.max(0, f.cold - .5); const o = find(f); if (o && !o.out) { o.left = Math.max(o.left, secs); return false; }
  if (lit.length >= RULES.most) return false; lit.push({ f, left: secs, out: false, tick: RULES.tick, jump: rand(...RULES.jumps), dot: 0, smoke: rand(0, .3), last: f.pos.clone(), v: V(), beat: rand(0, 9) });
  const U = unit(); flare({ pos: f.pos, size: .8 * U, life: .18, color: [3.2, 1.3, .3] }); for (let i = 0; i < (calm ? 3 : 7); i++) { f.point(a); flame(a, rand(.10, .17) * U, rand(.35, .6) * U, b.set(0, rand(.5, 1) * U, 0), rand(.3, .5)); } return true;
}
// To whoever is nearest and doesn't burn yet.
function spreads(o, events) {
  const { f } = o, next = Math.max(o.left, 1.8) * RULES.left, U = unit(); let best = null, close = RULES.near * U; for (const q of foes) { if (q === f || !q.alive || q.doomed || q.outside || find(q)) continue; const d = q.pos.distanceTo(f.pos) - q.r * .5; if (d < close) { close = d; best = q; } } if (best && next > 1.1 && light(best, next)) events.ignites?.(best.pos, true);
}
function burn(o, dt, events) {
  const { f } = o, U = unit(), size = Math.min(1, (f.r ?? .6) / (.5 * U)); if (!o.out && !f.alive) { spreads(o, events); o.out = true; o.left = RULES.after; } else if (o.out && f.alive || f.iced > 0) return false; o.left -= dt; if (o.left <= 0 || !f.mesh?.visible) return false;
  const k = Math.min(1, o.left / .6); b.copy(f.pos).sub(o.last).divideScalar(Math.max(dt, .001)); if (b.lengthSq() < 90) o.v.lerp(b, 1 - Math.exp(-dt * 8)); o.last.copy(f.pos); o.beat += dt;
  for (o.dot -= dt; o.dot < 0; o.dot += calm ? .1 : .042) { on(f, a); if (Math.random() < .7) a.addScaledVector(one.copy(a).normalize(), -rand(.06, .2) * U * size); const big = rand(0, 1) ** 1.7, s = (.55 + .45 * size) * (.45 + .55 * k) * U; flame(a, (.055 + .075 * big) * s, (.17 + .34 * big) * s, b.copy(o.v).add(a2(U)), rand(.32, .58)); if (Math.random() < .2) spark({ pos: a, v: b.multiplyScalar(1.6).add(r(.25 * U)), life: rand(.4, .9), fall: -.5 * U, drag: 1, long: .018, wide: rand(.0025, .005) * U, color: [5, 1.5, .2] }); }
  if (!calm && (o.smoke -= dt) < 0) { o.smoke = .3; f.point(a); a.y += .25 * U; puff(a, rand(.16, .26) * U, { v: b.copy(o.v).multiplyScalar(.5).setY(.5 * U), life: rand(.7, 1.1), alpha: .3 * k, tint: [.06, .055, .05], from: .4 }); }
  if (o.out) return true;
  if ((o.jump -= dt) < 0) { o.jump = rand(...RULES.jumps); spreads(o, events); }
  if ((o.tick -= dt) < 0) { o.tick += RULES.tick; if (!f.outside && harm(f, (RULES.hurts + f.full * RULES.share * (f.strong ? RULES.strong : 1)) * RULES.tick, f.point(a), f.kind === 'zombie' ? 'torso' : f.main ?? 'blast', (o.v.x || o.v.z ? b.copy(o.v).setY(0) : b.set(rand(-1, 1), 0, rand(-1, 1))).normalize(), 'through')) events.burnt(f); } return true;
}
// What the fire shells look like: a burst of sparks out of the muzzle, and small flames where a pellet meets the wall.
const d = V();
export function breath(from, dir) { const U = unit(); for (let i = 0; i < (calm ? 5 : 13); i++) { d.copy(dir).multiplyScalar(rand(5, 13) * U).add(r(1.1 * U)); spark({ pos: from, v: d, life: rand(.2, .5), fall: 1.2 * U, drag: 3, long: .03, wide: rand(.003, .007) * U, color: [8, 2.4, .35] }); } }
export function spot(dir, dist) { const U = unit(); d.copy(dir).multiplyScalar(dist - .03 * U); for (let i = 0; i < 2; i++) flame(a.copy(d).add(r(.05 * U)), rand(.05, .09) * U, rand(.16, .3) * U, b.set(0, rand(.05, .2) * U, 0), rand(.5, 1)); }
const up = V(), a2 = U => up.set(rand(-.1, .1) * U, rand(.1, .42) * U, rand(-.1, .1) * U), any = V(), r = s => any.set(rand(-s, s), rand(-s, s), rand(-s, s));
function step(dt, t, events) {
  for (let i = lit.length; i--;) if (!burn(lit[i], dt, events)) lit.splice(i, 1);
  lit.sort((x, y) => x.f.pos.lengthSq() - y.f.pos.lengthSq()); for (const [i, o] of lit.entries()) if (i < RULES.lights) glow(a.copy(o.f.pos), Math.min(1, o.left / .5) * (calm ? .3 : .26 + .05 * Math.sin(o.beat * 17) + .05 * Math.sin(o.beat * 29 + 2)), 1, .42, .1);
}
others.push(step); thrown.push({ clear() { lit.length = 0; }, rehearse() {}, some: () => false });
// Who burns, the nearest first. For the crackling (sound.js).
export const burning = lit;
