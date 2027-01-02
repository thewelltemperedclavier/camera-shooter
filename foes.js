// The machines. They live in the real room: scouts hide behind its furniture and lean out to shoot, darts swarm and dive,
// crawlers run over its walls and jump, and a gunship breaks in at the end. Distances are in stretched metres, see shape.js.
import * as THREE from './vendor/three.module.js';
import { stage, painted, pictureOf, model, light, calm } from './scene.js';
import { Foe, foes, others, explode, scorch, jolt, smack, bolt, spawn, yaw, yawTo, r3, shineAt, swirl } from './world.js';
import { addSpares, rehearseSpares, fling } from './wrecks.js';
import { FALLS, unit, body, sized, free, roll, touched } from './bodies.js';
import { shape, reach, facing, cover, toward, isKnown, space, perch } from './shape.js';
import { Walker, HIPS, SIZE, RISE, frame } from './crawl.js';
import * as cold from './cold.js';
import { shade, wave } from './film.js';
import { look, fold, inField } from './view.js';
import { flare, puff, spark, sparks, rand } from './effects.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0), M4 = THREE.Matrix4, Q4 = THREE.Quaternion;
const a = V(), b = V(), c = V(), d = V(), e = V(), m = new M4(), q = new Q4(), dir = V();
const smooth = x => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); }, clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));
export let ready = false; let G = null, maps = null;

const lit = u => new THREE.ShaderMaterial({ uniforms: { c: u }, vertexShader: 'varying vec3 vN, vP; void main() { vec4 p = modelViewMatrix * vec4(position, 1.); vP = p.xyz; vN = normalMatrix * normal; gl_Position = projectionMatrix * p; }', fragmentShader: 'varying vec3 vN, vP; uniform vec3 c; void main() { float f = max(0., dot(normalize(vN), normalize(-vP))); gl_FragColor = vec4(c * (.35 + .9 * f * f), 1.); }' });
export async function load() {
  const [g, base, orm, normal] = await Promise.all([model('foes-2.bin'), pictureOf('foes', 'foes_base', { color: true }), pictureOf('foes', 'foes_orm'), pictureOf('foes', 'foes_normal')]); G = g.parts; maps = { base, orm, normal };
  for (const x of darts) x.build(); for (const x of crawlers) x.build(); for (const x of rockets) x.build(); heavy.build();
  for (const [name, geo] of [['femurs', G.femur], ['tibias', G.tibia]]) { const n = crawlers.length * 6, i = legs[name] = new THREE.InstancedMesh(geo, painted(maps, cold.frostedMany), n); geo.setAttribute('cold', i.cold = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4)); i.cold.setUsage(THREE.DynamicDrawUsage); i.frustumCulled = false; i.count = 0; i.instanceMatrix.setUsage(THREE.DynamicDrawUsage); stage.add(i); }
  addSpares(10, o => painted(maps, o), G.crawler); ready = true;
}
const DARK = [.02, .07, .11], skin = f => painted(maps, cold.frosted(f.chill)), part = (name, material) => new THREE.Mesh(G[name], material), hide = x => { x.visible = false; stage.add(x); return x; };

// ---- finding a way through the room
const BODY = 1.03, FLAT = .42, NEAR = 4.4, FAR = 10;      // a scout: half as wide as it is with its arms, how high as part of that, how close they come and how far off they stay
// Somewhere free in the room round a direction: not closer than `lo`, not further than `hi`, with room for all of something with
// radius r, `tall` times as high as it is wide.
export function freeSpot(turn, spread, lo, hi, out, up = [-.07, .2], r = BODY + .08, tall = FLAT + .1) {
  let best = -9; for (let i = 0; i < 14; i++) { toward(fold(turn + rand(-spread, spread), (r + .3) / lo), rand(up[0], up[1]), dir); const far = space(dir, r, tall); if (far > best) { best = far; out.copy(dir).multiplyScalar(clamp(rand(lo, hi), 1.5, Math.max(1.5, far))); } if (far > lo) break; } return out;
}
// Just inside the room in front of a hole, where a machine is once all of it has come through.
export const inFront = (door, how, r, tall, out) => { out.copy(door.pos).addScaledVector(door.n, how); const l = out.length(); dir.copy(out).divideScalar(l); return out.setLength(clamp(space(dir, r, tall), 1.8, l)); };
export const isIn = (door, pos, how) => a.copy(pos).sub(door.pos).dot(door.n) > how;
// The phone is held out in front of the player, so it moves to the side as they turn, and what is near shifts against the wall behind it.
// The room's own picture does that by itself; the machines in it have to be moved. ARM: how far the phone is from the middle of the turn, in real metres.
const ARM = .27, ahead = V(0, 0, -1), sway = V();
function turned() { a.set(0, 0, -1).applyQuaternion(look); sway.copy(ahead).sub(a).multiplyScalar(ARM * shape.scale); if (sway.lengthSq() > 1) sway.set(0, 0, 0); ahead.copy(a); }
// Keeps a flying machine in front of walls and furniture with its whole body. It sees them coming, so it never dips into one.
const s0 = V(), s1 = V();
export function stay(pos, v, r, tall, dt, near, quick = 11) {
  let l = pos.length(); s0.copy(pos).divideScalar(l); const wall = reach(s0); if (l < wall) { pos.addScaledVector(sway, 1 - l / wall); l = pos.length(); s0.copy(pos).divideScalar(l); } let far = space(s0, r, tall); for (const s of [.18, .42]) { s1.copy(pos).addScaledVector(v, s); far = Math.min(far, space(s1.normalize(), r, tall) + 2.8 * s); }
  far = Math.max(near, far); if (l <= far) return true; const out = v.dot(s0); if (out > 0) v.addScaledVector(s0, -out); pos.setLength(l + (far - l) * (1 - Math.exp(-dt * quick))); return l < far + .25;
}
export const view = () => -yaw();      // where the player looks, turned to the right, as shape.js counts
export const angle = (x, y) => Math.abs(Math.atan2(Math.sin(x - y), Math.cos(x - y)));

// ---- scouts, from world.js, with a mind of their own here
// door: the hole they come through, { from, pos, n }. i: how many go before this one.
export function scout(door, i, fireEvery, hp) {
  const s = spawn(fireEvery, hp); if (!s) return null; s.pos.copy(door.from).addScaledVector(door.n, -i * 2.2); s.mind = { mode: 'enter', door, left: 4 + i * .5, v: door.n.clone().multiplyScalar(1.5), goal: inFront(door, BODY + 1.1, BODY + .08, FLAT, V()), hide: V(), peek: V(), free: false }; s.lean = { x: 0, y: 0 }; s.brain = think; s.fireIn = rand(2.2, 3.4); return s;
}
function think(s, dt, t) {
  const k = s.mind, inside = k.mode !== 'enter'; k.left -= dt;
  if (!inside && (isIn(k.door, s.pos, BODY + .12) || k.left < 0)) { freeSpot(-yawTo(k.door.pos), .5, NEAR + 1, FAR, k.goal); k.mode = 'roam'; k.left = rand(1.5, 2.6); k.free = true; }
  else if (inside && k.left < 0) {      // slip: to beside something, then behind it, then out again to shoot
    if (k.mode === 'slip') { k.goal.copy(k.hide); k.mode = 'hide'; k.left = rand(1.7, 2.6); k.free = false; }
    else if (k.mode === 'hide') { k.goal.copy(k.peek); k.mode = 'peek'; k.left = rand(2.3, 3.2); s.fireIn = Math.max(1.05, Math.min(s.fireIn, rand(1.2, 1.5))); }
    else if (Math.random() < .68 && shelter(k, -yawTo(s.pos))) { k.goal.copy(k.peek); k.mode = 'slip'; k.left = clamp(k.peek.distanceTo(s.pos) / 3.6, .7, 2.4); }
    else { freeSpot(Math.random() < .5 ? -yawTo(s.pos) : view(), .7, NEAR, FAR, k.goal); k.mode = 'roam'; k.left = rand(2.4, 4.2); }
  }
  const pull = inside ? 3.4 : 6; a.copy(k.goal).sub(s.pos).multiplyScalar(pull); a.addScaledVector(k.v, inside ? -2.9 : -3.6); if (inside) { a.x += Math.sin(t * s.speed * 1.7 + s.phase) * .8; a.y += Math.sin(t * s.speed * 2.3 + s.phase * 2) * .35; }
  for (const o of foes) if (o !== s && o.alive && o.brain && o.pos.distanceToSquared(s.pos) < 5.8) { b.copy(s.pos).sub(o.pos); const l = b.length() || 1; if (inside && o.mind.mode !== 'enter') a.addScaledVector(b, (2.4 - l) * 9 / l); }      // they give each other room
  k.v.addScaledVector(a, dt); const most = s.thrown > 0 ? 15 : 7; if (k.v.lengthSq() > most * most) k.v.setLength(most); s.pos.addScaledVector(k.v, dt);
  const l = s.pos.length(); dir.copy(s.pos).divideScalar(l); if (k.free) stay(s.pos, k.v, BODY + .05, FLAT, dt, 2.2); else if (k.mode === 'peek' && l < space(dir, BODY, FLAT)) k.free = true;
  b.crossVectors(dir, UP).normalize(); s.lean.x += (clamp(k.v.dot(b) * .16, -.6, .6) - s.lean.x) * (1 - Math.exp(-dt * 6)); s.lean.y += (clamp(k.v.dot(dir) * .07, -.35, .35) - s.lean.y) * (1 - Math.exp(-dt * 6));
  return k.free;      // it only shoots from where it can be seen
}
// Looks for something to hide behind near a direction: k.hide is behind it, k.peek beside or above it, in full view.
function shelter(k, here) {
  let tries = 0; for (const x of cover(performance.now())) {
    if (angle(x.turn, here) > 1.1 || angle(x.turn, view()) > 1.5 || !inField(x.turn, .42)) continue; if (++tries > 8) break; const far = Math.min(x.far - BODY - .3, x.near + 2), out = (x.dy ? .72 : 1.3) / far, back = (x.dy ? .62 : 1.2) / far;
    toward(x.turn + x.dx * out, x.rise + x.dy * out + (x.dx ? .03 : 0), dir); const free = space(dir, BODY + .05, FLAT); if (free < x.near + .35) continue; k.peek.copy(dir).multiplyScalar(Math.min(far, free)); toward(x.turn - x.dx * back, x.rise - x.dy * back + (x.dx ? .03 : 0), k.hide).multiplyScalar(far); return true;
  } return false;
}

// ---- darts: small, quick, one hit each. They circle for a moment, then dive one after the other.
class Dart extends Foe {
  constructor() { super(); Object.assign(this, { kind: 'dart', name: 'Dart', r: .62, size: .5, skin: .15, v: V(), glow: { value: new THREE.Color() } }); }
  build() { this.mesh = hide(new THREE.Group()); this.mesh.add(part('dart', skin(this)), part('dartlit', lit(this.glow))); this.mesh.scale.setScalar(1.5); }
  frozen(down, dt) { super.frozen(down, dt); this.glow.value.setRGB(...DARK); shade(this.pos, .3); }
  start(door, i, n, home) { const from = door.from; Object.assign(this, { door, inside: false, alive: true, doomed: 0, hp: 25, full: 25, sore: 0, t: 0, dive: 2.8 + i * .75 + rand(0, .3), diving: false, hot: false, at: i / n * 6.283, turn: rand(1.8, 2.6) * (Math.random() < .5 ? -1 : 1), home }); this.pos.copy(from).add(r3(.25)); this.v.copy(door.n).multiplyScalar(3.5); this.mesh.visible = true; }
  gone() { super.gone(); this.falls = false; }
  push(way, k) { this.v.addScaledVector(way, k); this.inside ||= this.v.dot(way) > 0 && this.t > 1; }
  drawn(at, k, axis, dt) { if (!this.inside) return; this.diving = this.hot = false; this.dive = Math.max(this.dive, this.t + .7); swirl(this.pos, this.v, at, k, axis, dt, .3, 22); }
  // Hit by a shot it may lose its way instead of going off: it reels down and crashes.
  die(big) { const b = this.blow, reels = !!b && b.part !== 'blast' && big <= 1 && Math.random() < .55; this.gone(); if (!reels) { explode(this.pos, .5 * big); return; } this.falls = this.mesh.visible = true; this.reel = 0; this.v.multiplyScalar(.75).addScaledVector(b.dir, unit() * .9); this.v.y += unit() * .3; flare({ pos: b.at, size: 1, life: .1, color: [5, 2.6, .9] }); sparks(b.at, calm ? 6 : 16, 5.5, { fall: 7, life: rand(.3, .6), color: [9, 4.2, 1.1] }); }
  fall(dt, events) {
    const v = this.v, x = this.mesh, U = unit(); this.reel += dt; this.trail -= dt; a.copy(v).normalize(); b.crossVectors(a, UP).normalize(); c.crossVectors(b, a); const w = this.reel * 15, k = U * 11 * Math.max(0, 1 - this.reel); v.addScaledVector(b, Math.cos(w) * k * dt).addScaledVector(c, Math.sin(w) * k * dt); v.y -= FALLS * U * .8 * dt; this.pos.addScaledVector(v, dt); x.position.copy(this.pos); x.lookAt(c.copy(this.pos).add(v)); x.rotateZ(this.reel * 17); this.glow.value.setRGB(9, 2.6, .4).multiplyScalar(rand(.3, 1));
    b.copy(this.pos).addScaledVector(a, -.3); flare({ pos: b, size: rand(.35, .6), once: true, hold: true, color: [3.2, 1.1, .2] }); if (this.trail < 0) { this.trail = .024; puff(b, rand(.2, .3), { v: V(0, .25, 0), life: rand(.5, .9), alpha: .55, ember: 1.5, tint: [.13, .12, .115], from: .45 }); }
    const l = this.pos.length(), hits = shape.on ? l > reach(d.copy(this.pos).divideScalar(l)) - .3 : this.pos.y < -2.2; if (!hits && this.reel < 1.5 && l > 1.4) return; if (l < 1.8) this.pos.setLength(1.8); this.gone(); explode(this.pos, .55); if (hits) scorch(this.pos); jolt(this.pos, .9 * U, 2); events.crash?.(this.pos, 0, true);
  }
  step(dt, t, events) {
    this.t += dt; const v = this.v; if (!this.diving) { const w = this.at + this.t * this.turn; a.copy(this.home).normalize(); b.crossVectors(a, UP).normalize(); c.crossVectors(b, a); a.copy(this.home).addScaledVector(b, Math.cos(w) * 1.15).addScaledVector(c, Math.sin(w) * .6); if (!this.inside) { a.copy(this.door.pos).addScaledVector(this.door.n, 1.5); this.inside = b.copy(this.pos).sub(this.door.pos).dot(this.door.n) > .55; } a.sub(this.pos).multiplyScalar(4.2); a.addScaledVector(v, -2.2); v.addScaledVector(a, dt); if (v.lengthSq() > 42) v.setLength(6.5); if (this.t > this.dive - .55 && !this.hot) { this.hot = true; events.whine(this.pos); } if (this.t > this.dive && this.inside) this.diving = true; }
    else { const l = this.pos.length(), w = this.t * 7; a.copy(this.pos).multiplyScalar(-1 / l); b.crossVectors(a, UP).normalize(); c.crossVectors(b, a); a.multiplyScalar(8.8).addScaledVector(b, Math.cos(w) * 1.5).addScaledVector(c, Math.sin(w) * 1.5); v.lerp(a, 1 - Math.exp(-dt * 5)); if (l < .85) { this.gone(); events.struck(yawTo(this.pos), 'dart'); smack(this.pos.setLength(1.5)); return; } }
    this.pos.addScaledVector(v, dt); if (!this.diving && this.inside) stay(this.pos, this.v, .45, .8, dt, 2, 14);
    const x = this.mesh; x.position.copy(this.pos); a.copy(this.pos).add(v); x.lookAt(a); x.rotateZ(this.t * (this.diving ? 9 : 3)); const k = this.hot ? .6 + .4 * Math.sin(this.t * 46) : .5; this.glow.value.setRGB(6 + k * 8, 1.1 + k * 1.6, .1 + k * .3); shade(this.pos, .3);
    a.copy(v).normalize(); b.copy(this.pos).addScaledVector(a, -.34); flare({ pos: b, size: this.diving ? .5 : .3, once: true, hold: true, color: [3.2, .8, .12] }); this.trail = (this.trail ?? 0) - dt; if (this.trail < 0) { this.trail = this.diving ? .03 : .06; puff(b, this.diving ? .26 : .17, { v: V(0, .1, 0), life: .55, alpha: .34, ember: this.diving ? 1.4 : .3, tint: [.3, .28, .26], from: .4 }); }
    if (this.hot) { c.copy(this.pos).addScaledVector(a, .4); flare({ pos: c, size: .5 + k * .5, kind: 1, once: true, hold: true, turn: t, color: [2.6, .5, .08] }); }
  }
}
export const darts = Array.from({ length: 8 }, () => new Dart()); others.push((dt, t, events) => { for (const x of darts) if (x.falls) x.fall(dt, events); });
export function swarm(door, n) { const home = freeSpot(-yawTo(door.pos), .35, NEAR + .8, 8, V(), [0, .17], 1.6, .6); let i = 0; for (const x of darts) if (!x.alive && !x.falls && i < n) x.start(door, i++, n, home); return i; }

// ---- crawlers: six legs that really stand on the walls and furniture (crawl.js). They climb out of the holes, run from one thing to the
// next in bursts, crouch, and jump at the player.
const legs = {}, FEMUR = .30 * SIZE, TIBIA = .43 * SIZE;
class Crawler extends Foe {
  constructor() { super(); Object.assign(this, { kind: 'crawler', name: 'Crawler', r: .62, size: .8, skin: .25, walker: new Walker(), from: V(), to: V(), arc: V(), goal: V(), glow: { value: new THREE.Color() } }); }
  build() { this.mesh = hide(new THREE.Group()); this.mesh.add(part('crawler', skin(this)), part('crawlerlit', lit(this.glow))); this.mesh.matrixAutoUpdate = false; }
  // On something level it stays where it is. It falls off a wall.
  get held() { return this.mode !== 'leap' && this.mode !== 'pounce' && this.walker.up.y > .6; }
  frozen(down) { const w = this.walker, x = this.mesh; if (down) { w.at.y += down; for (const f of w.feet) f.at.y += down; } x.matrix.setPosition(w.at); x.updateMatrixWorld(true); this.glow.value.setRGB(...DARK); if (this.held) shade(w.at, .5, 0); this.limbs(); }
  limbs() { HIPS.forEach((h, i) => leg(a.copy(h.at).applyMatrix4(this.mesh.matrixWorld), this.walker.feet[i].at, c.copy(this.walker.up), this.chill.value)); }
  // door: where it comes from. late: how long it waits before that
  start(door, hp, late = 0) { Object.assign(this, { alive: true, doomed: 0, hp, full: hp, sore: 0, t: 0, runs: 0, hot: false, place: '', door, mode: 'wait', left: late }); this.pos.copy(door.from); }
  // Through a hole it climbs round the broken edge of the wall and on to the wall; if there is none, it drops into the room.
  enter() {
    const o = this.door, w = this.walker; this.mesh.visible = true; let best = -9, at = 0; for (const f of w.feet) { f.at.copy(this.pos); f.t = 1; f.held = false; }
    if (o.edge) for (let i = 0; i < 14; i++) { const x = rand(0, 6.283), r = o.edge(x); a.copy(o.pos).addScaledVector(o.side, Math.cos(x) * (r + .7)).addScaledVector(o.high, Math.sin(x) * (r + .7)); const l = a.length(); a.divideScalar(l); if (!isKnown(a) || !inField(Math.atan2(a.x, -a.z), .1)) continue; const v = 1 - Math.abs(reach(a) - l) + facing(a, b).dot(o.n) + rand(0, .8) - (o.ways?.some(y => angle(x, y) < .7) ? 1 : 0); if (v > best) { best = v; at = x; } }
    if (best < .6) { this.pickSpot(-yawTo(o.from), .7); w.up.copy(o.n); w.head.set(0, -1, 0); w.at.copy(o.from); this.leap(this.goal, .8, b.copy(o.pos).sub(o.from).addScaledVector(o.n, 1.7).sub(c.copy(this.to).sub(o.from).multiplyScalar(.5))); return; }
    (o.ways ??= []).push(at); if (o.ways.length > 4) o.ways.shift(); const r = o.edge(at), out = V().copy(o.side).multiplyScalar(Math.cos(at)).addScaledVector(o.high, Math.sin(at)), rim = o.pos.clone().addScaledVector(out, r - .02), end = o.pos.clone().addScaledVector(out, r + .6).normalize();
    w.follow([rim.clone().addScaledVector(out, .95).addScaledVector(o.n, -.4), rim.clone().addScaledVector(o.n, -.4), rim, end.clone().multiplyScalar(reach(end))], [o.n.clone().negate(), out.clone().negate(), o.n.clone()], end); this.pickSpot(Math.atan2(end.x, -end.z), .8); w.goal.copy(this.goal); this.mode = 'run'; this.left = 5;
  }
  pickSpot(turn, spread) { this.place = perch(turn, spread, this.goal, this.place); }
  // to: a direction. arc: how far the middle of the jump bends away from the straight line
  leap(to, time, arc = null) { this.mode = 'leap'; dir.copy(to).normalize(); this.from.copy(this.walker.at); facing(dir, this.to).multiplyScalar(RISE).addScaledVector(dir, reach(dir)); this.goal.copy(dir); this.time = this.left = time; arc ? this.arc.copy(arc) : this.arc.set(0, .7, 0); }
  rest(time) { this.mode = 'rest'; this.left = time; this.walker.halt(); }
  die(big) {
    const w = this.walker, x = this.mesh.matrixWorld; this.gone(); if (this.mode === 'wait') return; explode(this.pos, .62 * big); this.mesh.updateMatrixWorld(true); a.copy(w.up).multiplyScalar(2).add(r3(1)); fling(G.crawler, x, a, r3(7), 3.2);
    for (let i = 0; i < 3; i++) { m.compose(w.feet[i * 2].at, q.setFromAxisAngle(UP, i), a.setScalar(SIZE)); fling(i % 2 ? G.femur : G.tibia, m, r3(2.4).addScaledVector(w.up, 2.2).add(V(0, 1.4, 0)), r3(12), 2.6); }
  }
  step(dt, t, events) {
    this.t += dt; this.left -= dt; const w = this.walker, x = this.mesh; let low = 0; if (this.mode === 'wait') { if (this.left > 0) return; this.enter(); events.scurry?.(this.pos); }
    const flying = this.mode === 'leap' || this.mode === 'pounce';
    if (flying) {
      const k = clamp(1 - this.left / this.time, 0, 1), pounce = this.mode === 'pounce'; b.copy(w.at); w.at.lerpVectors(this.from, this.to, pounce ? k * k * .4 + k * .6 : k); if (pounce) w.at.y += Math.sin(k * Math.PI) * .5; else w.at.addScaledVector(this.arc, Math.sin(k * Math.PI)); w.v.copy(w.at).sub(b).divideScalar(Math.max(dt, .001));
      if (pounce) { a.copy(w.at).normalize().negate(); w.up.lerp(c.set(0, .75, 0).addScaledVector(a, .4).normalize(), 1 - Math.exp(-dt * 7)).normalize(); w.head.copy(a); if (w.at.length() < .95 || k >= 1) { this.pos.copy(w.at); this.gone(); events.struck(yawTo(this.from), 'crawler'); smack(this.pos.setLength(1.6), 1.5); return; } }
      else { w.lean(facing(this.goal, a), dt, 3 + k * 12); if (w.v.lengthSq() > 1) w.head.lerp(c.copy(w.v).normalize(), 1 - Math.exp(-dt * 8)); if (k >= 1) { w.stand(this.goal, w.head); this.rest(rand(.25, .6)); events.land(this.pos); puff(this.pos, .5, { life: .7, alpha: .35, tint: [.5, .47, .43] }); } }
      frame(w.up, w.head, q); w.turned.slerp(q, 1 - Math.exp(-dt * 13)); x.matrix.compose(w.at, w.turned, one);
    } else {
      if (this.mode === 'run') { const said = w.step(dt, 3.4 + this.runs * .2); if (said === 'jump') { w.body(dt); this.leap(w.leapTo, .3 + Math.min(.5, w.leapTo.distanceTo(w.pos) * .05)); events.jump(this.pos); } else if (said === 'there' || this.left < 0 && w.mode === 'run') this.rest(rand(.35, .9)); }
      else {      // standing still: it looks at the player, and at last crouches to jump
        w.step(dt, 0); w.head.lerp(a.copy(w.pos).normalize().negate(), 1 - Math.exp(-dt * 7));
        if (this.mode === 'crouch') { low = smooth(1 - this.left / this.time); if (this.left < 0) { this.mode = 'pounce'; this.from.copy(w.at); this.to.copy(w.at).setLength(.5); this.time = this.left = clamp(w.at.length() / 9, .62, 1.3); events.jump(this.pos); } }
        else if (this.left < 0) { if (++this.runs > 3 && angle(-yawTo(this.pos), view()) < .75 || this.runs > 7) { this.mode = 'crouch'; this.time = this.left = 1; this.hot = true; events.hiss(this.pos); } else { this.pickSpot(this.runs > 1 ? view() : -yawTo(this.pos), this.runs > 1 ? .55 : .8); w.go(this.goal); this.mode = 'run'; this.left = 4.6; events.scurry?.(this.pos); } }
      }
      x.matrix.copy(w.body(dt, low, Math.sin(this.t * 17) * .012 * (this.mode === 'run' ? 1 : .2)));
    }
    x.updateMatrixWorld(true); this.pos.copy(w.at); this.sore = Math.max(0, this.sore - dt * 6); if (!flying) shade(w.at, .5, 0);
    const worn = 1 - this.hp / this.full, heat = low + (this.mode === 'pounce' ? 1 : 0), pulse = .8 + .2 * Math.sin(this.t * (6 + heat * 26)); this.glow.value.setRGB(5 + heat * 9 + this.sore * 8, .6 + heat * 2.2 + this.sore * 5, .08 + heat * .5).multiplyScalar(pulse); e.set(0, .005, .37).applyMatrix4(x.matrixWorld); flare({ pos: e, size: .3 + heat * .55, once: true, hold: true, color: [1.1 + heat * 2, .12 + heat * .35, .02] }); if (heat > .1) shineAt(e, .4, heat * .7, 1, .2, .05, 1.4);
    if (worn > .4 && Math.random() < dt * 9) { a.copy(w.at).add(r3(.12)); puff(a, .28, { life: .7, alpha: .5, tint: [.12, .11, .1], v: V(0, .4, 0) }); }
    if (flying) HIPS.forEach((h, i) => { const f = w.feet[i], pounce = this.mode === 'pounce'; a.set(h.rest.x * (pounce ? 1.1 : .9), .06, h.rest.z * 1.3 + (pounce && h.rest.z > .1 ? .22 : 0)).applyMatrix4(x.matrixWorld); f.at.lerp(a, 1 - Math.exp(-dt * 22)); f.t = 1; f.held = false; }); else w.walk(dt, x.matrixWorld, this.mode === 'run');
    this.limbs();
  }
}
// One leg from the hip to the foot, bent upwards at the knee. Adds it to what is drawn this time.
const u = V(), w = V(), knee = V(), sideways = V(), one = V(SIZE, SIZE, SIZE); let legN = 0;
function leg(hip, foot, up, chill = null) {
  if (!legs.femurs) return; for (const i of [legs.femurs, legs.tibias]) chill ? i.cold.setXYZW(legN, chill.x, chill.y, chill.z, chill.w) : i.cold.setXYZW(legN, 0, 0, 6, 0); u.copy(foot).sub(hip); let l = u.length(); u.divideScalar(l || 1); l = clamp(l, Math.abs(FEMUR - TIBIA) + .02, FEMUR + TIBIA - .005); w.copy(up).addScaledVector(u, -up.dot(u)); if (w.lengthSq() < 1e-4) w.set(0, 1, 0); w.normalize(); const k = Math.acos(clamp((FEMUR * FEMUR + l * l - TIBIA * TIBIA) / (2 * FEMUR * l), -1, 1));
  knee.copy(hip).addScaledVector(u, Math.cos(k) * FEMUR).addScaledVector(w, Math.sin(k) * FEMUR); sideways.crossVectors(w, u).normalize(); bone(legs.femurs, hip, knee); bone(legs.tibias, knee, foot); legN++;
}
const Y = V(), Z = V(); function bone(mesh, from, to) { Y.copy(to).sub(from).normalize(); Z.crossVectors(sideways, Y); m.makeBasis(sideways, Y, Z).scale(one).setPosition(from); mesh.setMatrixAt(legN, m); }
export const crawlers = Array.from({ length: 5 }, () => new Crawler());
export function crawl(door, hp = 60, late = 0) { const x = crawlers.find(f => !f.alive); if (x) x.start(door, hp, late); return x; }
// Before the machines move, and after: the legs are gathered afresh for every picture.
export function before() { legN = 0; turned(); }
export function after() { if (!legs.femurs) return; for (const i of [legs.femurs, legs.tibias]) { i.count = legN; i.visible = legN > 0; if (legN) i.instanceMatrix.needsUpdate = i.cold.needsUpdate = true; } }

// ---- rockets the gunship sends. Slow enough to shoot down.
class Rocket extends Foe {
  constructor() { super(); Object.assign(this, { kind: 'rocket', name: 'Rocket', r: .42, size: .3, skin: 0, v: V(), glow: { value: new THREE.Color(9, 2.4, .4) } }); }
  build() { this.mesh = hide(new THREE.Group()); this.mesh.add(part('dart', skin(this)), part('dartlit', lit(this.glow))); this.mesh.scale.set(.42, .42, .8); }
  start(from, out) { Object.assign(this, { alive: true, doomed: 0, hp: 1, full: 1, t: 0, hot: true }); this.pos.copy(from); this.v.copy(out); this.mesh.visible = true; }
  die(big) { this.gone(); explode(this.pos, .42 * big); }
  step(dt, t, events) {
    this.t += dt; const l = this.pos.length(), k = smooth((this.t - .25) / .7); a.copy(this.pos).multiplyScalar(-1 / l); b.crossVectors(a, UP).normalize(); a.multiplyScalar(6.4).addScaledVector(b, Math.sin(this.t * 4 + this.at) * 1.1); this.v.lerp(a, (1 - Math.exp(-dt * 4)) * k); this.pos.addScaledVector(this.v, dt); if (l < .8) { this.gone(); events.struck(yawTo(this.pos), 'rocket'); smack(this.pos.setLength(1.5), 1.2); return; }
    const x = this.mesh; x.position.copy(this.pos); x.lookAt(a.copy(this.pos).add(this.v)); a.copy(this.v).normalize(); b.copy(this.pos).addScaledVector(a, -.3); flare({ pos: b, size: .75, once: true, hold: true, color: [6, 2, .4] }); shineAt(b, .4, .5, 1, .5, .2, 1.3); this.trail = (this.trail ?? 0) - dt; if (this.trail < 0) { this.trail = .035; puff(b, .3, { life: .9, alpha: .5, ember: 1.5, tint: [.45, .43, .4], from: .35 }); }
  }
}
export const rockets = Array.from({ length: 8 }, () => new Rocket());

// ---- the gunship
const WIDE = 1.75, LOW = .35, CORE = V(0, -.01, .585), GUNS = [V(.33, -.34, .12), V(-.33, -.34, .12)], FANS = [V(.98, .14, -.06), V(-.98, .14, -.06)], HINGE = .30;
class Heavy extends Foe {
  constructor() { super(); Object.assign(this, { kind: 'heavy', name: 'Gunship', r: 1.3, size: 2, skin: .7, grain: 3.4, strong: true, v: V(), goal: V(), glow: { value: new THREE.Color() }, hotCore: { value: new THREE.Color() }, lean: { x: 0, y: 0 }, inverse: new M4(), local: new THREE.Ray() }); }
  build() {
    const x = this.mesh = hide(new THREE.Group()), S = this.scale = 1.18, own = skin(this); this.hull = sized(body({ spring: .5 }), 1.3 * S, .36 * S, .62 * S); x.scale.setScalar(S); x.add(part('heavy', own), part('heavylit', lit(this.glow)), this.core = part('core', lit(this.hotCore)));
    this.shields = [1, -1].map(s => { const p = new THREE.Group(), g = part(s > 0 ? 'shieldr' : 'shieldl', own); p.position.set(s * HINGE, 0, .7); g.position.set(-s * HINGE, 0, -.7); p.add(g); x.add(p); return p; }); this.guns = GUNS.map(at => { const g = part('gun', own); g.position.copy(at); x.add(g); return g; });
  }
  start(door, hp) { this.hull.loose = this.hull.awake = false; Object.assign(this, { door, inside: false, alive: true, doomed: 0, hp, full: hp, sore: 0, t: 0, open: 0, act: 'enter', left: 1.6, turnOf: 0, shots: 0, dying: 0, hot: false, coreHurt: 0, stun: 0, spin: 0, lost: false }); this.pos.copy(door.from); this.v.copy(door.n); inFront(door, WIDE + 1, WIDE, LOW, this.goal); this.mesh.visible = true; for (const s of this.shields) s.visible = true; }
  coreAt(out) { return out.copy(CORE).applyMatrix4(this.mesh.matrixWorld); }
  // The ray in its own space: the core when it is open, the shield before it, the body, the fans.
  meets(ray) {
    const l = this.local.copy(ray).applyMatrix4(this.inverse); this.part = ''; let best = 0; const S = this.scale, easy = this.pos.length() * .008, hit = (at, r, name, flat = 1) => { r += easy; a.copy(l.origin).sub(at); b.copy(l.direction); a.y *= flat; b.y *= flat; const n = b.length(); b.divideScalar(n); const mid = -a.dot(b), off = a.lengthSq() - mid * mid; if (mid < 0 || off > r * r) return; const far = (mid - Math.sqrt(r * r - off)) / n * S; if (!best || far < best) { best = far; this.part = name; } };
    if (this.open > .5) hit(CORE, .21, 'core'); else hit(c.set(0, 0, .62), .34, 'shield'); hit(c.set(0, .02, 0), .5, 'body'); hit(FANS[0], .46, 'body', 3.4); hit(FANS[1], .46, 'body', 3.4); return best;
  }
  hurt(damage, at, where) {
    if (this.dying) return false; const k = where === 'core' ? 2 : where === 'shield' ? .3 : where === 'blast' ? .8 : .7, take = damage * k; this.hp -= take; this.sore = where === 'shield' ? .25 : 1; if (where === 'core') { this.coreHurt += take; if (this.act === 'core' && this.coreHurt > this.full * .11) { this.act = 'stunned'; this.left = 2.6; this.coreHurt = 0; this.say?.('Core hit'); sparks(at, 40, 7, { color: [9, 4, 1] }); wave(this.pos, 1.2); } }
    if (this.hp <= 0) { this.dying = 1.9; this.hot = false; this.alive = true; this.act = 'dying'; return true; } return false;
  }
  die(big) {
    this.gone(); explode(this.pos, 1.9 * big); scorch(this.pos); jolt(this.pos, 2.4 * unit(), 6); this.mesh.updateMatrixWorld(); const M = this.mesh.matrixWorld, toss = (g, k) => fling(g, m.multiplyMatrices(M, k), r3(2.6).add(V(0, 2.6, 0)).addScaledVector(dir.copy(this.pos).normalize(), -rand(.5, 2.4)), r3(6), rand(3.4, 4.6)); toss(G.shieldl, new M4()); toss(G.shieldr, new M4()); for (const g of GUNS) toss(G.gun, new M4().makeTranslation(g)); fling(G.heavy, M, V(rand(-.6, .6), 1, 0), r3(1.4), 5);
  }
  step(dt, t, events) {
    const S = this.scale, x = this.mesh, w = 1 - this.hp / this.full; this.t += dt; this.left -= dt; this.sore = Math.max(0, this.sore - dt * 7); let aim = 1, open = 0, heat = 0;
    if (this.act === 'dying') { this.dying -= dt; if (this.dying < .8) { this.drop(dt, events); return; } this.v.y -= dt * 1.3; if (Math.random() < dt * 9) { a.set(rand(-.9, .9), rand(-.3, .3), rand(-.4, .6)).applyMatrix4(x.matrixWorld); explode(a, rand(.3, .55)); events.pop(a); } }
    else if (this.act === 'enter') { this.inside ||= isIn(this.door, this.pos, WIDE + .1) || this.left < -3; if (this.left < 0 && this.inside) this.next(events); }
    else if (this.act === 'guns') { this.spin = Math.min(1, this.spin + dt * 2); if (this.left < this.wait && this.left > -9 && this.shots > 0 && this.spin > .7) { this.wait = this.left - .17; this.shots--; const g = this.shots % 2; a.set(0, 0, .72).applyMatrix4(this.guns[g].matrixWorld); if (bolt(b.copy(a), a, 7.6, 'burst')) events.burst(a); } if (this.shots <= 0) this.next(events); }
    else if (this.act === 'rockets') { if (this.left < this.wait && this.shots > 0) { this.wait = this.left - .34; const s = this.shots-- % 2 ? 1 : -1, r = rockets.find(o => !o.alive); if (r) { a.set(s * .33, .36, .3).applyMatrix4(x.matrixWorld); r.at = rand(0, 6); r.start(a, b.set(s * rand(.8, 2), rand(2, 3.2), 0).add(c.copy(this.pos).normalize().multiplyScalar(-1.5))); events.rocket(a); flare({ pos: a, size: 1.6, life: .16, color: [7, 3, 1] }); puff(a, .8, { life: 1.1, alpha: .6, tint: [.5, .48, .45] }); } } if (this.shots <= 0 && this.left < -.8) this.next(events); }
    else if (this.act === 'core') { open = 1; heat = smooth(1 - this.left / this.time); this.hot = true; if (this.left < 0) { this.hot = false; a.copy(CORE).setZ(.9).applyMatrix4(x.matrixWorld); bolt(a, a, 6.2, 'core'); events.blast(a); wave(a, .8); this.act = 'cool'; this.left = 1.1; } }
    else if (this.act === 'cool') { open = 1; if (this.left < 0) this.next(events); } else if (this.act === 'stunned') { open = 1; aim = .2; if (Math.random() < dt * 22) { a.copy(CORE).applyMatrix4(x.matrixWorld).add(r3(.3)); sparks(a, 5, 4, { life: .3, color: [7, 6, 5] }); } if (this.left < 0) this.next(events); }
    if (this.act !== 'dying') { a.copy(this.goal).sub(this.pos).multiplyScalar(1.5).addScaledVector(this.v, -1.9); a.x += Math.sin(t * .9) * .5; a.y += Math.sin(t * 1.4) * .4; this.v.addScaledVector(a, dt); if (this.v.lengthSq() > 20) this.v.setLength(4.5); } this.pos.addScaledVector(this.v, dt);
    dir.copy(this.pos).normalize(); if (this.inside && this.act !== 'dying') stay(this.pos, this.v, WIDE, LOW, dt, 4, 5);
    b.crossVectors(dir, UP).normalize(); this.lean.x += (clamp(this.v.dot(b) * .14, -.4, .4) - this.lean.x) * (1 - Math.exp(-dt * 3)); this.open += (open - this.open) * (1 - Math.exp(-dt * 7)); this.spin = Math.max(0, this.spin - dt * .6); const shake = this.act === 'stunned' || this.act === 'dying' ? .09 : w * .02;
    x.position.copy(this.pos); x.lookAt(0, -.15, 0); x.rotateX(.05 + Math.sin(t * 1.1) * .03 + rand(-shake, shake)); x.rotateZ(this.lean.x + rand(-shake, shake) + (this.act === 'dying' ? (1.9 - this.dying) * .35 : 0)); this.shields.forEach((s, i) => { s.rotation.y = (i ? -1 : 1) * this.open * 1.9; }); this.guns.forEach((g, i) => { g.rotation.set(aim * .12, (i ? 1 : -1) * aim * .05, t * this.spin * 26); }); x.updateMatrixWorld(); this.inverse.copy(x.matrixWorld).invert(); shade(this.pos, 1.15);
    const beat = .75 + .25 * Math.sin(this.t * (4 + heat * 22)), k = .5 + heat * 1.6 + this.sore * .6; this.hotCore.value.setRGB(9 * k, 2.3 * k * (1 + heat * .6), .35 * k * (1 + heat * 2)).multiplyScalar(beat); this.glow.value.setRGB(4 + this.sore * 4, .8 + this.sore * 2, .1 + this.sore); a.copy(CORE).setZ(.75).applyMatrix4(x.matrixWorld);
    if (this.open > .2) { flare({ pos: a, size: (.55 + heat * .75) * this.open, once: true, hold: true, color: [1.8 + heat * 2.2, .45 + heat * .7, .08 + heat * .25] }); flare({ pos: a, size: (.9 + heat * 1.6) * this.open, kind: 1, once: true, hold: true, turn: t * .5, color: [1.6 * heat, .5 * heat, .12 * heat] }); shineAt(a, .8, (.35 + heat * .95) * this.open, 1, .42, .12, 1.6); if (heat > .1 && Math.random() < dt * 60 * heat) { b.copy(a).add(r3(1.1)); spark({ pos: b, v: c.copy(a).sub(b).multiplyScalar(2.6), life: .34, fall: 0, drag: 0, long: .05, wide: .012, color: [6, 2, .4] }); } }
    if (w > .35) { this.leak = (this.leak ?? 0) - dt; if (this.leak < 0) { this.leak = w > .7 ? .04 : .08; a.set(.4, .3, .1).applyMatrix4(x.matrixWorld); puff(a, rand(.45, .7), { v: V(rand(-.2, .2), rand(.6, 1), 0), life: rand(1, 1.6), alpha: .6, ember: w > .6 ? 1 : 0, tint: [.1, .095, .09], from: .4 }); } }
  }
  // It comes down, runs into whatever is there, and goes off as soon as it lies on something.
  drop(dt, events) {
    const o = this.hull, x = this.mesh; if (!o.loose) { free(o); o.p.copy(x.position); o.q.copy(x.quaternion); o.v.copy(this.v); o.w.copy(r3(.7)).addScaledVector(dir.copy(this.pos).normalize(), rand(.9, 1.5) * (Math.random() < .5 ? -1 : 1)); events.falls?.(this.pos); }
    const hard = roll(o, dt); this.pos.copy(o.p); x.position.copy(o.p); x.quaternion.copy(o.q); x.updateMatrixWorld(); shade(this.pos, 1.15); this.hotCore.value.setRGB(9, 2.3, .35).multiplyScalar(rand(0, 1)); this.glow.value.setRGB(4, .8, .1).multiplyScalar(rand(0, 1));
    for (const g of FANS) { a.copy(g).applyMatrix4(x.matrixWorld); flare({ pos: a, size: rand(.9, 1.4), once: true, hold: true, color: [3.4, 1.15, .2] }); } this.leak = (this.leak ?? 0) - dt; if (this.leak < 0) { this.leak = .03; a.copy(FANS[Math.random() * 2 | 0]).applyMatrix4(x.matrixWorld); puff(a, rand(.6, .95), { v: V(rand(-.2, .2), rand(.4, .9), rand(-.2, .2)), life: rand(1, 1.7), alpha: .65, ember: 1.6, tint: [.1, .095, .09], from: .4 }); }
    if (hard > 0 && touched.n.y > .5 || o.lost > .25 || this.dying < -1.1) { o.loose = o.awake = false; this.die(1); events.down(this.pos); } else if (hard > unit() * .5) { explode(a.copy(o.p).addScaledVector(touched.n, -1), .5); events.pop(a); }
  }
  next(events) {
    const w = 1 - this.hp / this.full; this.coreHurt = 0; this.hot = false; const plan = ['guns', 'rockets', 'core'][this.turnOf++ % 3]; freeSpot(view(), .4, 6.4, 8.8, this.goal, [0, .13], WIDE + .15, LOW); this.act = plan;
    if (plan === 'guns') { this.shots = 8 + Math.round(w * 6); this.left = 0; this.wait = -.5; } if (plan === 'rockets') { this.shots = 3 + Math.round(w * 3); this.left = 0; this.wait = -.5; } if (plan === 'core') { this.time = this.left = 2.7 - w * .7; events.charge(this.pos, this.time); }
  }
}
export const heavy = new Heavy();
export function gunship(door, hp = 1500) { heavy.start(door, hp); return heavy; }
// One of each in view while loading, so nothing has to be prepared during play.
export function rehearse(on) { if (!ready) return; for (const x of [darts[0], crawlers[0], heavy, rockets[0]]) { x.mesh.visible = on; x.mesh.position.set(0, 0, -6); x.mesh.updateMatrixWorld(); } legN = 0; if (on) { leg(V(0, 0, -5), V(.3, -.2, -5), UP); rehearseSpares(); } after(); if (!on) for (const x of [...darts, ...crawlers, heavy, ...rockets]) x.gone(); }
