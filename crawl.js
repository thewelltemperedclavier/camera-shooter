// How a crawler gets about. It runs over what the camera sees: up walls, over table tops, round the edges of cupboards and shelves.
// The room is known only as it is seen from the phone (shape.js), so its way is a line across the picture. Where that line leaves
// something near for something further away, it climbs along the side that can't be seen, the way the side of a real cupboard would
// let it. Its body follows the ground under all of it, and every foot finds its own hold. Distances are in stretched metres.
import * as THREE from './vendor/three.module.js';
import { reach, facing } from './shape.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x)), smooth = x => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
export const SIZE = 1.18, RISE = .2 * SIZE;                  // how large it is, and how high its body is above the ground
export const HIPS = []; for (const s of [1, -1]) for (const z of [.175, 0, -.175]) HIPS.push({ at: V(s * (z ? .165 : .188), 0, z), rest: V(s * .47, -.2, z * 2.25), group: (s > 0 ? 0 : 1) ^ (z ? 0 : 1) });
const CELL = 2 * Math.PI / 512, CLIMB = 2.5, DEEP = 2.6, WIDE = .36 * SIZE;      // CLIMB: how deep a side it climbs along; deeper, and it jumps. WIDE: how far round the body the ground counts
const a = V(), b = V(), c = V(), d = V(), e = V(), n = V(), s1 = V(), s2 = V(), m = new THREE.Matrix4(), q = new THREE.Quaternion();
export let openings = []; export const setOpenings = list => { openings = list; };      // holes in the walls (breach.js), which are not solid

const turn = (from, way, angle, out) => out.copy(from).multiplyScalar(Math.cos(angle)).addScaledVector(way, Math.sin(angle));
// Is there something solid here? True on and a little way behind everything that can be seen.
const p0 = V(), p1 = V();
export function solid(p) {
  const l = p.length(), far = reach(p0.copy(p).divideScalar(l || 1)); if (l < far || l > far + DEEP) return false;
  for (const o of openings) { if (o.open < .3) continue; p1.copy(p).sub(o.pos); const z = p1.dot(o.n); if (z > .05 || z < -2.4) continue; const x = p1.dot(o.side), y = p1.dot(o.high), r = Math.hypot(x, y); if (r < o.edge(Math.atan2(y, x)) || z < -.36 && r < o.R * 2.6) return false; } return true;      // the wall round a hole is as thick as its edge
}
// The ground in a direction, as something about WIDE large feels it: not every gap between books. Fills in where it is and which way it
// faces. `up`: which way the body is up now.
const RING = Array.from({ length: 8 }, (_, i) => [Math.cos(i * Math.PI / 4), Math.sin(i * Math.PI / 4)]), hold = RING.map(() => V()), heft = new Float32Array(8), g0 = V(), g1 = V(), g2 = V(), g3 = V();
export function ground(dir, up, pos, face) {
  const far = reach(dir); facing(dir, face); g0.copy(dir).multiplyScalar(far); g1.set(0, 1, 0); if (Math.abs(up.y) > .8) g1.set(1, 0, 0); g2.crossVectors(up, g1).normalize(); g1.crossVectors(g2, up); const N = g3.copy(face); let w = 1;
  for (let i = 0; i < 8; i++) { const p = hold[i].copy(g0).addScaledVector(g1, RING[i][0] * WIDE).addScaledVector(g2, RING[i][1] * WIDE), l = p.length(); p.divideScalar(l); const r = reach(p); facing(p, s1); const step = Math.abs(r - l) * Math.max(.25, -s1.dot(p)), k = heft[i] = Math.max(0, 1 - step / .4); p.multiplyScalar(r); if (k) N.addScaledVector(s1, k); }
  N.normalize(); let at = g0.dot(N); for (let i = 0; i < 8; i++) if (heft[i]) { at += hold[i].dot(N) * heft[i]; w += heft[i]; } at /= w; const on = dir.dot(N); face.copy(N); return pos.copy(dir).multiplyScalar(on < -.14 ? clamp(at / on, far - .3, far + .3) : far);
}

export class Walker {
  constructor() {
    this.pos = V(); this.up = V(0, 1, 0); this.head = V(0, 0, 1); this.dir = V(0, 0, -1); this.goal = V(0, 0, -1); this.at = V(); this.turned = new THREE.Quaternion(); this.v = V(); this.mode = 'still'; this.far = 1;
    this.rail = Array.from({ length: 6 }, () => ({ a: V(), b: V(), up: V(), head: V(), q: new THREE.Quaternion(), long: 0 })); this.pieces = 0; this.along = 0; this.over = { left: 0, n: V(), at: 0 };
    this.feet = HIPS.map(() => ({ at: V(), from: V(), to: V(), t: 1, held: true })); this.wave = 0;
  }
  // Stands it on the room in a direction, looking along `head`
  stand(dir, head) { this.dir.copy(dir); this.over.left = 0; ground(dir, this.up, this.pos, a); this.up.copy(a); this.far = this.pos.length(); this.head.copy(head); this.mode = 'still'; }
  go(goal) { this.goal.copy(goal); this.wave = Math.random() * 6; if (this.mode !== 'rail') this.mode = 'run'; }
  halt() { if (this.mode === 'run') this.mode = 'still'; }
  // One step. Returns 'there' once it has arrived, 'jump' when there is a gap that is too wide to climb (then `leapTo` is where to), or ''.
  step(dt, speed) {
    b.copy(this.pos); let said = '';
    if (this.mode === 'rail') this.climb(dt, speed); else if (this.mode === 'run') said = this.run(dt, speed); else this.settle(dt);
    this.v.copy(this.pos).sub(b).divideScalar(Math.max(dt, .001)); return said;
  }
  settle(dt, rate = 9) { ground(this.dir, this.up, a, n); this.lean(n, dt, rate); this.far += (a.length() - this.far) * (1 - Math.exp(-dt * 13)); this.pos.copy(this.dir).multiplyScalar(this.far); }
  lean(to, dt, rate) { this.up.lerp(to, 1 - Math.exp(-dt * rate)); if (this.up.lengthSq() < .01) this.up.copy(to); this.up.normalize(); }
  run(dt, speed) {
    const { dir, goal, over } = this; a.copy(goal).addScaledVector(dir, -goal.dot(dir)); const off = Math.atan2(a.length(), goal.dot(dir)); if (off < .02) { this.mode = 'still'; return 'there'; } a.normalize();
    if (off > .16) { this.wave += dt * 4; a.addScaledVector(c.crossVectors(dir, a), Math.sin(this.wave) * .38).normalize(); }      // never quite straight
    if (over.left > 0) { n.copy(over.n); d.copy(dir).multiplyScalar(over.at / Math.min(-.1, dir.dot(n))); } else ground(dir, this.up, d, n); const far = d.length();
    // how far along the ground it gets for each part it turns, seen from the phone
    const on = Math.min(-.2, dir.dot(n)); s2.copy(a).addScaledVector(dir, -a.dot(n) / on); const per = s2.length() * far; let step = Math.min(off, speed * dt / per);
    if (over.left > 0) over.left -= step; else if (Math.abs(far - this.far) > .5) { if (Math.abs(far - this.far) > CLIMB) { this.far = far; return ''; } n.copy(this.up); this.plan({ at: 0, way: a, r1: this.far, r2: far }, n); this.climb(dt, speed); return ''; } else {
      const found = this.edge(dir, a, Math.min(.5, .34 * SIZE / per + CELL), n, far); if (found) { if (found.back) { over.left = found.back; over.n.copy(n); over.at = d.dot(n); } else if (Math.abs(found.r2 - found.r1) > CLIMB) { this.mode = 'still'; turn(dir, a, found.at + .55 / found.r2, this.leapTo ??= V()); this.leapTo.multiplyScalar(reach(this.leapTo)); return 'jump'; } else { this.plan(found, n); this.climb(dt, speed); return ''; } } }
    turn(dir, a, step, c); dir.copy(c).normalize(); if (over.left > 0) { this.lean(over.n, dt, 9); this.far += (over.at / Math.min(-.1, dir.dot(over.n)) - this.far) * (1 - Math.exp(-dt * 13)); this.pos.copy(dir).multiplyScalar(this.far); } else { this.settle(dt, 10); }
    s2.addScaledVector(this.up, -s2.dot(this.up)); if (s2.lengthSq() > 1e-6) this.head.lerp(s2.normalize(), 1 - Math.exp(-dt * 9)); return '';
  }
  // The next place on the way where the room jumps nearer or further away. `back`: it is only something thin, and the ground goes on there.
  edge(dir, way, long, face, far) {
    let was = reach(dir), r = 0, k = CELL; for (; k < long; k += CELL) { r = reach(turn(dir, way, k, p1)); if (Math.abs(r - was) > Math.max(.32, was * CELL * 6)) break; was = r; } if (k >= long) return null;
    const flat = far * dir.dot(face), most = k + Math.max(.03, .62 / far); let same = 0; for (let j = k + CELL; j < most; j += CELL) { const l = reach(turn(dir, way, j, p1)), g = p1.dot(face), want = flat / Math.min(-.08, g); if (Math.abs(l - want) * Math.max(.2, -g) < .2) { if (++same > 2) return { back: j }; } else same = 0; }
    r = reach(turn(dir, way, k + CELL, p1)); return { at: k - CELL / 2, way, r1: was, r2: r, back: 0 };
  }
  // The way round an edge: up to it, along the side that can't be seen, and on over the next surface.
  plan({ at, way, r1, r2 }, face) {
    const E = turn(this.dir, way, at, V()).normalize(), mid = Math.sqrt(r1 * r2), here = face.clone(); let k = 0;
    c.crossVectors(E, way).normalize(); d.set(0, 0, 0); for (let i = 0; i < 16; i++) { const w = i * Math.PI / 8; e.copy(way).multiplyScalar(Math.cos(w)).addScaledVector(c, Math.sin(w)); d.addScaledVector(e, reach(turn(E, e, CELL * 2.6, p1).normalize()) > mid ? 1 : -1); }
    const W = d.clone().addScaledVector(E, -d.dot(E)); if (W.lengthSq() < 4) W.copy(way).multiplyScalar(r2 > r1 ? 1 : -1); W.normalize();      // the side faces from the near thing to the far one
    const onward = turn(this.dir, way, at + .4 / r2 + CELL, V()).normalize(), R = this.rail, last = V(), there = V(); ground(onward, W, last, there);
    const add = (from, to, up) => { const x = R[k]; x.a.copy(from); x.b.copy(to); x.long = from.distanceTo(to); if (x.long < .02) return; x.head.copy(to).sub(from).divideScalar(x.long); x.up.copy(up).addScaledVector(x.head, -up.dot(x.head)); if (x.up.lengthSq() < .02) x.up.copy(up); x.up.normalize(); frame(x.up, x.head, x.q); k++; };
    const C1 = E.clone().multiplyScalar(r1), C2 = E.clone().multiplyScalar(r2); add(this.pos, C1, here); if (Math.abs(r2 - r1) > .25) add(C1, C2, W); add(C2, last, there);
    this.pieces = k; this.along = 0; this.end = onward; this.mode = k ? 'rail' : 'run';
  }
  // Any way given as places and which way is up between them: used to come out of a hole in a wall.
  follow(places, ups, end) { this.pieces = 0; for (let i = 0; i + 1 < places.length; i++) { const x = this.rail[this.pieces]; x.a.copy(places[i]); x.b.copy(places[i + 1]); x.long = x.a.distanceTo(x.b); if (x.long < .02) continue; x.head.copy(x.b).sub(x.a).divideScalar(x.long); x.up.copy(ups[i]).addScaledVector(x.head, -ups[i].dot(x.head)).normalize(); frame(x.up, x.head, x.q); this.pieces++; } this.along = 0; this.end = end.clone().normalize(); this.mode = 'rail'; this.pos.copy(places[0]); this.up.copy(this.rail[0].up); this.head.copy(this.rail[0].head); this.turned.copy(this.rail[0].q); }
  climb(dt, speed) {
    const R = this.rail; let s = this.along, i = 0; while (i + 1 < this.pieces && s > R[i].long) s -= R[i++].long; const x = R[i];
    // near a corner it turns with it: round the outside of an edge, or across the inside of a corner
    const z = .3; let j = -1, u = 0; if (i + 1 < this.pieces && x.long - s < Math.min(z, x.long * .5)) { j = i; u = .5 - (x.long - s) / Math.min(z, x.long * .5) / 2; } else if (i > 0 && s < Math.min(z, x.long * .5)) { j = i - 1; u = .5 + s / Math.min(z, x.long * .5) / 2; }
    this.pos.copy(x.a).addScaledVector(x.head, Math.min(s, x.long)); let slow = 1;
    if (j < 0) { q.copy(x.q); } else { const A = R[j], B = R[j + 1], inner = A.head.dot(B.up) < 0; q.slerpQuaternions(A.q, B.q, smooth(u)); slow = inner ? .85 : .6; if (inner) { const w = Math.min(z, A.long * .5), y = Math.min(z, B.long * .5); a.copy(A.b).addScaledVector(A.head, -w); c.copy(B.a).addScaledVector(B.head, y); this.pos.copy(a).multiplyScalar((1 - u) * (1 - u)).addScaledVector(A.b, 2 * u * (1 - u)).addScaledVector(c, u * u); } }
    n.set(0, 1, 0).applyQuaternion(q); this.lean(n, dt, 20); a.set(0, 0, 1).applyQuaternion(q); this.head.lerp(a, 1 - Math.exp(-dt * 16)).normalize(); this.along += speed * slow * dt; let all = 0; for (let k = 0; k < this.pieces; k++) all += R[k].long;
    if (this.along >= all) { this.dir.copy(this.end); this.far = this.pos.length(); this.over.left = 0; this.mode = 'run'; }
  }
  // Where the body is and how it is turned. low: 0 to 1, how far it is pressed to the ground.
  body(dt, low = 0, bob = 0) { frame(this.up, this.head, q); this.turned.slerp(q, 1 - Math.exp(-dt * 15)); this.at.copy(this.pos).addScaledVector(this.up, RISE * (1 - low * .5) + bob); return m.compose(this.at, this.turned, e.setScalar(SIZE)); }
  // The feet, in threes: while three stand, the others may move. `world`: the body as drawn. busy: it is moving.
  walk(dt, world, busy) {
    HIPS.forEach((h, i) => {
      const f = this.feet[i]; if (f.t < 1) { f.t = Math.min(1, f.t + dt / .1); f.at.lerpVectors(f.from, f.to, smooth(f.t)).addScaledVector(this.up, Math.sin(f.t * Math.PI) * .12); return; }
      a.copy(h.rest).applyMatrix4(world); const gone = f.at.distanceTo(a); if (gone < (busy ? .2 : .12) * SIZE && f.held) return; if (!this.feet.every((o, j) => o.t >= 1 || HIPS[j].group === h.group) && gone < .75 * SIZE) return;
      b.copy(h.at).applyMatrix4(world); f.held = this.reachFor(b, a, f.to, busy ? this.v : null); if (!f.held && gone < .14 * SIZE) return; if (f.to.distanceTo(f.at) < .05) return; f.from.copy(f.at); f.t = 0; });
  }
  // Where a foot can stand: it feels from high and outside down and then in under the body until it meets something.
  reachFor(hip, rest, out, v) {
    const up = this.up; c.copy(rest).sub(hip); c.addScaledVector(up, -c.dot(up)); const long = c.length(); c.divideScalar(long || 1); s1.copy(hip); if (v) s1.addScaledVector(v, .09);
    for (const r of [.4 * SIZE, .62 * SIZE]) { let last = 9; for (let k = 0; k < 13; k++) { const w = 1 - k * .26; s2.copy(s1).addScaledVector(c, Math.cos(w) * r).addScaledVector(up, Math.sin(w) * r); if (!solid(s2)) { last = w; continue; } if (last > 8) break; let lo = last, hi = w; for (let t = 0; t < 5; t++) { const x = (lo + hi) / 2; s2.copy(s1).addScaledVector(c, Math.cos(x) * r).addScaledVector(up, Math.sin(x) * r); if (solid(s2)) hi = x; else lo = x; } out.copy(s1).addScaledVector(c, Math.cos(hi) * r).addScaledVector(up, Math.sin(hi) * r); return true; } }
    out.copy(rest); if (v) out.addScaledVector(v, .09); return false;      // nothing in reach: it hangs in the air
  }
}
const f0 = V(), f1 = V(), fm = new THREE.Matrix4();
export function frame(up, head, out) { f0.copy(head).addScaledVector(up, -head.dot(up)); if (f0.lengthSq() < 1e-4) { f0.set(0, 1, 0).addScaledVector(up, -up.y); if (f0.lengthSq() < 1e-4) f0.set(0, 0, 1); } f0.normalize(); f1.crossVectors(up, f0); fm.makeBasis(f1, up, f0); return out.setFromRotationMatrix(fm); }
