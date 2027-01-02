// Loose things: bricks, boards, ice, the parts of machines. Each is a box that falls, tumbles, runs into the real room, slides and comes
// to rest. The room is only known from where the player stands, as how far it is in every direction. So a thing touches the surface that is
// seen behind it, and what gets well behind a surface is out of sight there and goes on falling. Distances are the game's, see shape.js.
import * as THREE from './vendor/three.module.js';
import { shape, surface } from './shape.js';
import { ground } from './floor.js';
import { madeOf } from './matter.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), rand = (a, b) => a + Math.random() * (b - a);

// ---- Rules, easy to change
export const FALLS = 7.8;                                   // how much faster things get in a second as they fall, in real metres a second
const MADE = {                                              // what a surface is made of: how much of the speed it gives back, and how well it holds on
  soft: [.03, 1], cloth: [.06, .9], leaves: [.05, .9], alive: [.05, .9], floor: [.26, .7], boards: [.38, .5], wood: [.36, .5], stone: [.42, .55], metal: [.44, .42], glass: [.4, .3], screen: [.34, .35], wall: [.3, .6], ceiling: [.3, .6], plain: [.3, .6] };
export const bounces = made => MADE[made] ?? MADE.plain;
const NEAR = 1.5, REST = .1, SLEEPY = .2;                   // how close to the player things come; slower than this (real metres a second) for this long, and they lie still

// A real metre in the game's.
export const unit = () => ground.ready ? ground.unit : shape.on ? shape.scale : 2.6;

// ---- what a loose thing has: where it is, how it is turned, how it moves and spins; h: half its size along each of its sides.
// made: what of, for the sound of a shot. loose: it can be pushed about. awake: it moves. age, lost: for how long it has been loose, and out of sight. spring, grip: how well it bounces
// and holds on next to other things. hit: it has been shot since this was last looked at.
export const body = (more = {}) => ({ made: 'metal', p: V(), q: new THREE.Quaternion(), v: V(), w: V(), h: V(.1, .1, .1), i: V(150, 150, 150), r: .17, loose: false, awake: false, hit: false, age: 0, still: 0, lost: 0, knocks: 0, spring: 1, grip: 1, ...more });
export function sized(o, x, y, z) { o.h.set(x, y, z); o.i.set(3 / (y * y + z * z), 3 / (x * x + z * z), 3 / (x * x + y * y)); o.r = Math.hypot(x, y, z); return o; }
// Lets go of it. Speeds are best given times `pace(g)`: what looks right while things fall g of the game's metres faster every second looks the same then, only quicker.
export const pace = g => Math.sqrt(FALLS * unit() / g);
export function free(o) { o.loose = o.awake = true; o.age = o.still = o.lost = o.knocks = 0; return o; }
const lists = []; export const among = list => { lists.push(list); return list; };      // every list of them that there is
let hole = () => false; export const holes = f => { hole = f; };      // tells whether there is an opening in the room this way (breach.js)

// ---- one of them against one flat surface that faces `n`, with its middle `off` in front of it. Each corner that touches is stopped by a push
// of its own, which also turns the whole thing. Returns how hard it ran into it.
const X = V(), Y = V(), Z = V(), r = V(), u = V(), t = V(), k = V(), l = V();
let flat = false;      // whether the last one lay on one of its sides
const spun = (o, a, out) => { const x = X.dot(a) / (o.h.x * o.h.x) * o.i.x, y = Y.dot(a) / (o.h.y * o.h.y) * o.i.y, z = Z.dot(a) / (o.h.z * o.h.z) * o.i.z; return out.set(X.x * x + Y.x * y + Z.x * z, X.y * x + Y.y * y + Z.y * z, X.z * x + Y.z * y + Z.z * z); };      // what a push that turns does to its spin
function press(o, n, off, gives, holds, slow) {
  X.set(o.h.x, 0, 0).applyQuaternion(o.q); Y.set(0, o.h.y, 0).applyQuaternion(o.q); Z.set(0, 0, o.h.z).applyQuaternion(o.q); const nx = X.dot(n), ny = Y.dot(n), nz = Z.dot(n), low = Math.abs(nx) + Math.abs(ny) + Math.abs(nz); flat = Math.max(Math.abs(nx) / o.h.x, Math.abs(ny) / o.h.y, Math.abs(nz) / o.h.z) > .985; if (off >= low) return 0; let hard = 0;
  for (let pass = 0; pass < 3; pass++) for (let c = 0; c < 8; c++) {
    const a = c & 1 ? 1 : -1, b = c & 2 ? 1 : -1, g = c & 4 ? 1 : -1; if (off + a * nx + b * ny + g * nz > .002) continue;
    r.set(a * X.x + b * Y.x + g * Z.x, a * X.y + b * Y.y + g * Z.y, a * X.z + b * Y.z + g * Z.z); u.crossVectors(o.w, r).add(o.v); const into = u.dot(n); if (into >= 0) continue; if (-into > hard) hard = -into;
    spun(o, t.crossVectors(r, n), k); const push = -(1 + (into < -slow ? gives : 0)) * into / (1 + t.dot(k)); o.v.addScaledVector(n, push); o.w.addScaledVector(k, push);
    u.crossVectors(o.w, r).add(o.v); u.addScaledVector(n, -u.dot(n)); const slide = u.length(); if (slide < 1e-4) continue; u.divideScalar(-slide); spun(o, t.crossVectors(r, u), l); const drag = Math.min(slide / (1 + t.dot(l)), holds * push); o.v.addScaledVector(u, drag); o.w.addScaledVector(l, drag);
  }
  o.p.addScaledVector(n, (low - off) * .9); return hard;
}

// ---- one of them for a moment. Returns how hard it has run into something, or 0; what that was is in `touched`.
export const touched = { n: V(), made: 'plain' };
const d = V(), n = V(), f = V(), m = V(), spin = new THREE.Quaternion();
export function roll(o, dt) { let hard = 0; for (let left = Math.min(dt, .1); left > 1e-5 && o.awake; left -= .0171) hard = Math.max(hard, move(o, Math.min(left, .0171))); return hard; }
function move(o, dt) {
  const U = unit(), air = Math.exp(-dt * (o.drag ?? .12)); o.age += dt; o.v.y -= FALLS * U * dt; o.v.multiplyScalar(air); o.w.multiplyScalar(air); o.p.addScaledVector(o.v, dt); const turning = o.w.length(); if (turning > .001) o.q.premultiply(spin.setFromAxisAngle(t.copy(o.w).divideScalar(turning), turning * dt)).normalize();
  const far = o.p.length(); if (!shape.on || far < .05) { o.lost = o.p.y < -2.2 * U ? 9 : 0; return 0; } d.copy(o.p).divideScalar(far); if (far < NEAR) { const into = o.v.dot(d); if (into < 0) o.v.addScaledVector(d, -into * 1.5); o.p.addScaledVector(d, (NEAR - far) * .25); }
  const R = o.r, deep = Math.max(R * 2.2, .11 * U) + o.v.length() * dt * 1.4; let off = planeAt(d, o.p, n); if (off > (n.y < .6 ? R * 3 : R)) { o.still = o.lost = 0; return 0; }
  // The surface right where it touches, instead of the one seen behind its middle: past the edge of a table there is no table any more.
  if (off > -deep) { f.copy(o.p).addScaledVector(n, -off); const at = f.length(); f.divideScalar(at || 1); const there = surface(f, m); if (there > at * .9) { n.copy(m); off = m.dot(o.p) - there * m.dot(f); } }
  if (off < -deep) { o.lost += dt; o.still = 0; return 0; } o.lost = 0; if (off < R && hole(d)) { o.still = 0; return 0; }
  const made = madeOf(d), [gives, grips] = MADE[made] ?? MADE.plain, holds = grips * o.grip, slow = .32 * U; let hard = 0, up = -1;
  if (off < R) { hard = press(o, n, off, gives * o.spring, holds, slow); touched.n.copy(n); touched.made = made; if (off < R * .999) up = n.y; }
  if (n.y < .6) { f.copy(o.p); f.y -= R * .9; f.normalize(); const low = planeAt(f, o.p, m); if (m.y > .6 && low < R && low > -deep) { const h = press(o, m, low, gives * o.spring, holds, slow); up = m.y; if (h > hard) { hard = h; touched.n.copy(m); } } }      // a wall, and the floor below it
  const soft = made === 'soft' || made === 'cloth'; if (up > -1) { o.w.multiplyScalar(Math.exp(-dt * (soft ? 9 : 2.5))); if (soft) o.v.multiplyScalar(Math.exp(-dt * 7)); }
  if (up > .45 && o.v.lengthSq() < (REST * U) ** 2 * 4 && o.w.lengthSq() * R * R < (REST * U) ** 2 * 4 || up > .3 && o.age > 7) { if ((o.still += dt) > (flat || soft ? SLEEPY : SLEEPY * 4)) { o.awake = false; o.v.set(0, 0, 0); o.w.set(0, 0, 0); } } else o.still = 0;
  return hard > slow ? hard : 0;
}
const planeAt = (way, p, out) => { const l = surface(way, out); return out.dot(p) - l * out.dot(way); };      // how far in front of the surface seen this way a place is

// ---- pushes. A blast throws loose things away, harder the closer they are; `speed` in real metres a second.
export function shove(at, wide, speed) {
  const U = unit(); for (const list of lists) for (const o of list) { if (!o.loose) continue; u.copy(o.p).sub(at); const l = u.length(); if (l > wide) continue; const k = (1 - l / wide) * speed * U * rand(.6, 1.1); u.divideScalar(l || 1); u.y = Math.abs(u.y) * .6 + .45; o.v.addScaledVector(u, k); o.w.add(t.set(rand(-1, 1), rand(-1, 1), rand(-1, 1)).multiplyScalar(k / (o.r + .2 * U) * 1.2)); o.awake = true; o.still = 0; o.age = Math.min(o.age, 3); }
}
// The pull of a black hole (hole.js), `force` in the game's metres: loose things are drawn towards it and round it, and what gets as close as `mouth` is gone.
// Returns how many that were. What belongs to somebody is moved by them.
export function drag(at, wide, force, mouth, axis, dt) {
  let gone = 0; for (const list of lists) for (const o of list) {
    if (!o.loose || o.owner) continue; u.copy(at).sub(o.p); const l = u.length(); if (l > wide) continue; if (l < mouth + o.r * .25) { o.awake = false; o.lost = 9; gone++; continue; }
    const k = force * (.45 + 1.1 * (1 - l / wide)); u.divideScalar(l); o.v.addScaledVector(u, k * dt).addScaledVector(t.crossVectors(axis, u), k * .55 * dt).multiplyScalar(Math.exp(-dt * 1.9)); o.v.y += FALLS * unit() * .85 * dt; o.w.addScaledVector(axis, 22 * dt).add(t.set(rand(-1, 1), rand(-1, 1), rand(-1, 1)).multiplyScalar(26 * dt)); o.awake = true; o.still = 0; o.age = Math.min(o.age, 3); }
  return gone;
}
// A shot that goes `way` from the player and ends `far` away. The first loose thing in its way jumps, and so do those close to where it ends.
// Returns what it hit, with the place in `at`, or null.
const hitAt = V(); export function poke(way, far, speed, at) {
  const U = unit(); let best = null, near = far + .05 * U; hitAt.copy(way).multiplyScalar(far);
  for (const list of lists) for (const o of list) { if (!o.loose) continue; const l = way.dot(o.p); if (l <= 0) continue; const off = o.p.lengthSq() - l * l, R = Math.max(o.r * .75, .006 * l); if (off < R * R && l < near) { near = l; best = o; } else if (o.p.distanceToSquared(hitAt) < (.13 * U) ** 2) jump(o, way, speed * .3); }
  if (!best) return null; best.hit = true; jump(best, way, speed); at.copy(way).multiplyScalar(Math.max(.3, near - best.r * .5)); return best;
}
function jump(o, way, speed) { const U = unit(); o.v.addScaledVector(way, speed * U * rand(.6, 1)); o.v.y += speed * U * rand(.35, .9); o.w.add(t.set(rand(-1, 1), rand(-1, 1), rand(-1, 1)).multiplyScalar(speed * U / (o.r + .06 * U))); o.awake = true; o.still = 0; o.age = Math.min(o.age, 3); }
