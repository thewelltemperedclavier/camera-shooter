// The bomber: a flying wing that sweeps to and fro high across the view with a bomb in its claws. Now and then it comes at the player and throws
// that. The bomb hops over the real floor and what stands on it, springs up in front of the player and goes off. It can be shot all the way, and
// in the claws too, and it takes along whoever is near. The model comes from art-source/machines; much of what the bomber does is in machines.js.
import * as THREE from './vendor/three.module.js';
import { stage, calm } from './scene.js';
import { Machine, kit, bend, coat } from './machines.js';
import { bolts, explode, scorch, shineAt, swirl, yawTo } from './world.js';
import { freeSpot, inFront, isIn, angle, view } from './foes.js';
import { toward } from './shape.js';
import { ground, thing, floorAt } from './floor.js';
import { unit } from './bodies.js';
import { fold } from './view.js';
import { blacken } from './marks.js';
import { shade } from './film.js';
import { flare, puff, spark, sparks, rand } from './effects.js';

// ---- Rules, easy to change. Real metres, seconds, and radians for angles
const SLOTS = 2;                                  // how many there can be at once
export const RULES = {
  away: [3.1, 4.1], rise: [.13, .22], sweeps: [.3, .62],      // how far off it flies, how high the player sees it, and how far it goes to each side
  rests: [3.2, 4.4], runs: 1.35, near: 2.5,       // from one bomb to the next, how long it comes closer before it throws one, and how close that is
  loads: 2.1, most: 3,                            // how long until there is a new bomb in its claws, and how many can be out at once
  ball: 1.3, lands: [1.9, 2.7],                   // a bomb: how large next to the model, and how far from the player it comes down first
  steps: .6, hops: 2, high: .3, falls: 7.2,       // how much closer each hop brings it, how many there are, how far under the player's eyes the top of one is, and how fast it falls
  wide: 1.5, damage: 180, harms: [1.15, 2.2],     // how far the blast reaches, what it does to the others, and from how near to how far it hurts the player
};
const SIZE = .92, BALL = .076, BAND = [1, .17, .025];
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (x, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, x)), soft = (dt, k) => 1 - Math.exp(-dt * k), smooth = x => { x = clamp(x); return x * x * (3 - 2 * x); }, between = l => rand(l[0], l[1]);
const a = V(), b = V(), c = V(), d = V(), n = V(), UP = V(0, 1, 0), Z = V(0, 0, 1), q = new THREE.Quaternion(), still = new THREE.Quaternion(); let tell = {}, chain = false;

// ---- a bomb. It counts as one of the shots at the player in world.js: that is where it is hit, popped by a blast, and shown on the radar.
// Where it is, is in real metres: y is how high its lowest point is over the floor.
const high = (x, z) => { const h = thing(x, z); return h > .12 && h < ground.eye - .15 ? h : 0; };      // what it would land on there
function bomb() {
  const { u, material } = coat({ value: new THREE.Vector4(0, 0, 6, 0) }), m = new THREE.Mesh(kit.parts.bomb, material), R = BALL * RULES.ball; m.visible = m.frustumCulled = false; stage.add(m);
  return Object.assign(m, { what: 'bomb', big: 1, wide: .5, due: -1, t: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, hop: 0, last: false, size: 1, floor: 0, axis: V(1, 0, 0), turns: 0, beat: 0, smoke: 0,
    // at: where its middle is, in the game's metres. turn: how it lies. size: how large it is now. due: goes off after that many seconds
    begins(at, turn, size, due = -1) { const U = unit(); this.x = at.x / U; this.z = at.z / U; this.floor = floorAt(this.x, this.z) ?? ground.y; this.y = (at.y - this.floor) / U - R; Object.assign(this, { due, t: 0, hop: 0, last: false, size, beat: 0, smoke: 0, vx: 0, vy: 0, vz: 0, wide: .5, visible: true }); this.quaternion.copy(turn); this.spins(); this.shows(0); },
    spins() { this.axis.set(-this.z, 0, this.x).normalize(); this.axis.applyAxisAngle(UP, rand(-.9, .9)); this.turns = rand(5, 9); },
    // Jumps so that it comes down `to` metres from the player, `turn` to the right. top: how high over the floor it gets, more if there is something in between.
    jumps(to, turn, top) {
      const G = RULES.falls, x = Math.sin(turn) * to, z = -Math.cos(turn) * to, low = high(x, z); top = Math.max(top, this.y + .03, low + .12); for (const k of [.25, .5, .75]) top = Math.max(top, high(this.x + (x - this.x) * k, this.z + (z - this.z) * k) + .2);
      this.vy = Math.sqrt(2 * G * (top - this.y)); const T = this.vy / G + Math.sqrt(2 * (top - low) / G); this.vx = (x - this.x) / T; this.vz = (z - this.z) / T;
    },
    step(dt, events) {
      tell = events; if (this.due >= 0 && (this.due -= dt) < 0) { this.bursts(true); return; } this.t += dt; if (this.due < 0) for (let left = dt; left > 1e-5; left -= .02) {
        const h = Math.min(left, .02); this.vy -= RULES.falls * h; this.x += this.vx * h; this.y += this.vy * h; this.z += this.vz * h; const low = high(this.x, this.z); if (this.last && this.vy < .5) { this.bursts(false); return; } if (this.y <= low && this.vy < 0) { this.y = low; this.lands(); break; } }
      this.size += (RULES.ball - this.size) * soft(dt, 5); this.quaternion.premultiply(q.setFromAxisAngle(this.axis, this.turns * dt)); this.shows(dt);
    },
    // On the floor, or on what stands there: a small charge throws it up again, closer to the player. The last one throws it up into their view.
    lands() {
      const U = unit(), l = Math.hypot(this.x, this.z), way = Math.atan2(this.x, -this.z); this.hop++; this.shows(0); a.copy(this.position); a.y -= R * U; tell.skips?.(a, this.hop); n.set(0, 1, 0); blacken(d.copy(a), n, rand(.13, .2) * U);
      flare({ pos: a, size: .5 * U, life: .1, color: [5, 2.2, .6] }); flare({ pos: a, size: .1 * U, grow: 5, kind: 2, life: .24, ease: 2, color: [2.4, .8, .2] }); sparks(a, calm ? 5 : 14, 3.4, { life: rand(.2, .45), fall: 5, color: [9, 3.8, .9], push: n.clone().multiplyScalar(1.4) });
      for (let i = 0; i < (calm ? 3 : 7); i++) { const w = i * .9 + rand(0, .5); puff(a, rand(.10, .17) * U, { v: V(Math.cos(w) * rand(.5, 1), rand(.05, .25), Math.sin(w) * rand(.5, 1)).multiplyScalar(U * .8), life: rand(.45, .85), alpha: .34, ember: i < 2 ? .9 : 0, tint: [.42, .40, .37], from: .4 }); }
      this.last = this.hop > RULES.hops || l < RULES.harms[0] + .25; this.spins(); if (this.last) this.jumps(Math.max(RULES.harms[0] - .1, l - .12), way, Math.max(this.y + .3, ground.eye - .2)); else this.jumps(Math.max(RULES.harms[0], l - RULES.steps * rand(.85, 1.1)), fold(way + rand(-.12, .12), .1), Math.max(this.y + .3, ground.eye - RULES.high));
    },
    // dt: 0 for just now
    shows(dt) {
      const U = unit(), real = floorAt(this.x, this.z), k = clamp(this.t / 3.3), to = real ?? this.floor; this.floor = Math.abs(to - this.floor) > U ? to : this.floor + (to - this.floor) * (dt ? soft(dt, 9) : 1); this.position.set(this.x * U, this.floor + (this.y + R) * U, this.z * U); this.scale.setScalar(this.size * U); if (this.due < 0) this.wide = Math.max(.3, R * U * 1.5 + this.position.length() * .012);
      const was = this.beat; this.beat += dt * (2.4 + 9 * k * k); if (dt && Math.floor(this.beat) !== Math.floor(was)) tell.tick?.(this.position, k); const on = Math.max(0, 1 - (this.beat % 1) * (1.9 - .7 * k)), L = .25 + 9 * on; u.uLamps.value[5].set(BAND[0] * L, BAND[1] * L, BAND[2] * L); this.updateMatrixWorld(true);
      shineAt(this.position, .35 + 1 / this.position.length(), .06 + .34 * on, ...BAND, 1.5); flare({ pos: this.position, size: (.2 + .34 * on) * U, once: true, hold: true, color: [.5 + 1.7 * on, .09 + .3 * on, .012 + .04 * on] }); if (this.y > .03) shade(a.set(this.position.x, this.floor + (high(this.x, this.z) + .04) * U, this.position.z), R * U * (.8 + .5 * clamp(1 - this.y)));
      if (dt && (this.smoke -= dt) < 0) { this.smoke = calm ? .07 : .03; puff(this.position, rand(.06, .1) * U, { v: V(0, .1 * U, 0), life: rand(.35, .6), alpha: .24, ember: on * .8, tint: [.3, .28, .26], from: .5 }); }
    },
    pop() { if (this.due >= 0) return; this.due = chain ? rand(.05, .13) : 0; this.wide = 0; },
    // shot: by the player, or by something else that went off
    bursts(shot) {
      const U = unit(), at = d.copy(this.position).clone(), far = at.length() / U; this.visible = false; this.due = -1; if (far < .95) at.setLength(.95 * U); explode(at, .30 * U); scorch(at); for (let i = 0; i < (calm ? 4 : 9); i++) puff(at, rand(.2, .4) * U, { v: V(rand(-1, 1), rand(-.2, 1), rand(-1, 1)).multiplyScalar(U * .5), life: rand(.6, 1.2), alpha: .5, ember: 1.5, tint: [.16, .15, .14], from: .35 }); chain = true; tell.bombed?.(at, far, shot); chain = false;
    } });
}
const bombs = []; const ready = () => bombs.find(o => !o.visible);

export class Bomber extends Machine {
  kind = 'bomber'; name = 'Bomber'; act = 'enter'; grain = 5; tone = [.30, .29, .27]; load = 1; open = 0; next = 0; side = 1; home = 0; nose = V(0, 0, 1); own = false; going = 0; left = 0;
  constructor() { super('bomber', SIZE); }
  build() { super.build(); this.claws = V(...kit.mark.bomb); this.eyes = V(...kit.mark.eyes); }
  get loaded() { return this.load > .6; }
  start(door, hp) {
    this.begin(door, hp); this.r = .5 * SIZE * unit(); Object.assign(this, { act: 'enter', load: 1, open: 0, next: between(RULES.rests) * .55, side: Math.random() < .5 ? 1 : -1, home: -yawTo(door.pos), own: false, going: 0, left: 0 }); this.nose.copy(door.n); inFront(door, this.r * 1.9, this.r, .5, this.goal); this.pose(0); return this;
  }

  // ---- being shot at: the bomb first, if it has one, then the hull in the middle, then the wings
  meets(ray) {
    const l = this.local.copy(ray).applyMatrix4(this.inverse), o = l.origin, v = l.direction, S = this.scale * unit(), far = this.pos.length() * .006 / S; this.part = null; if (ray.direction.dot(this.pos) <= 0) return 0;
    const ball = (p, R) => { c.copy(p).sub(o); const n = c.dot(v), k = c.lengthSq() - n * n; R += far; return n < 0 || k > R * R ? 0 : n - Math.sqrt(R * R - k); }; if (this.loaded) { const at = ball(this.claws, .088); if (at) { this.part = 'bomb'; return at * S; } }
    // a flat body: as wide, high and long as this
    a.copy(o); a.y += .01; a.z += .03; b.copy(v); const w = .585 + far, h = .105 + far, z = .30 + far; a.x /= w; a.y /= h; a.z /= z; b.x /= w; b.y /= h; b.z /= z; const A = b.dot(b), B = a.dot(b), C = a.dot(a) - 1, D = B * B - A * C; if (D < 0 || B > 0) return 0; this.part = 'body'; return Math.max(.3, (-B - Math.sqrt(D)) / A * S);
  }
  hurt(damage, at, part) { if (!this.alive) return false; if (part === 'bomb' && this.loaded) { this.own = true; this.hp = 0; this.die(1.15); return true; } return this.takes(damage); }
  lacks(name) { return name === 'bomb'; }      // that goes off instead of flying about
  breaks(big, way = null, lands = false) { if (this.loaded) { a.copy(this.claws).applyMatrix4(this.mesh.matrixWorld); const o = ready(); this.load = 0; if (o) { o.begins(a, still, SIZE, .03); o.wide = 0; } } super.breaks(big, way, lands); }
  drawn(p, k, axis, dt) { if (this.act === 'enter') return; swirl(this.pos, this.v, p, k, axis, dt, .6, 8); this.thrown = .5; this.tipV.add(a.set(rand(-1, 1), rand(-1, 1), rand(-1, 1)).multiplyScalar(k * 60 * dt)); if (this.act === 'run') this.act = 'sweep'; this.hot = false; this.next = Math.max(this.next, 1.2); }

  // ---- what it does
  step(dt, t, events) {
    tell = events; const U = unit(), R = RULES, out = this.act !== 'enter', l = this.pos.length() / U, turn = -yawTo(this.pos); this.t += dt; this.going += dt; this.sore = Math.max(0, this.sore - dt * 6); this.left -= dt;
    if (!out) { this.rolls = 1.15 * this.side; if (isIn(this.door, this.pos, this.r * .7) || this.t > 4.5) { this.act = 'sweep'; this.home = fold(view() * .6 + turn * .4, .5); this.turnsBack(); } }
    else if (this.act === 'sweep') {
      this.home = fold(this.home + clamp(Math.atan2(Math.sin(view() - this.home), Math.cos(view() - this.home)), -.35 * dt, .35 * dt), .35); if (this.goal.distanceTo(this.pos) < .5 * U || this.left < 0) this.turnsBack(); if (this.load >= 1) this.next -= dt;
      if (this.next < 0 && angle(turn, view()) < .8 && bombs.filter(o => o.visible).length < R.most) { this.act = 'run'; this.going = 0; this.hot = true; tell.bears?.(this.pos); }
    } else if (this.act === 'run') {
      toward(fold(turn + clamp(Math.atan2(Math.sin(view() - turn), Math.cos(view() - turn)), -.2, .2), .3), .24, this.goal).multiplyScalar(R.near * U); if (this.load > .9 && (this.going > R.runs || this.going > R.runs * .6 && l < R.near + .3)) this.throws(turn, l); else if (this.load < .1 && this.going > R.runs + .35) { this.act = 'sweep'; this.hot = false; this.next = between(R.rests); this.turnsBack(); }
    }
    this.flies(dt, this.act === 'run' ? 3.4 : 3.1, this.act === 'run' ? 2.3 : 2.1, this.act === 'run' ? 2.5 : 1.9, this.r, .5, R.near - .3, out);
    // Its nose goes mostly where it flies, but it never takes its eyes off the player for long.
    const k = this.act === 'run' ? 1 : .6; c.copy(this.pos).normalize().multiplyScalar(-k); b.copy(this.v).divideScalar(U); b.y *= .3; const s = b.length(); if (s > .05) c.addScaledVector(b, Math.min(1, s / 1.3) * (1 - .7 * k) / s * 1.6); this.nose.lerp(c.normalize(), soft(dt, 3.5)).normalize();
    if (out) this.rolls *= Math.exp(-dt * 3.2);      // it comes through the hole on its side
    this.stands(dt, t, this.nose, 1.5); this.pose(dt); this.shines(dt, t); this.leaks(dt);
  }
  // The other way again.
  turnsBack() { const U = unit(), R = RULES; this.side = -this.side; this.left = 3; freeSpot(this.home + this.side * between(R.sweeps), .1, R.away[0] * U, R.away[1] * U, this.goal, R.rise, this.r, .5); }
  // It lets go of the bomb and pulls up.
  throws(turn, l) {
    const U = unit(), o = ready(); this.load = 0; this.open = 1; this.going = RULES.runs; if (!o) return; a.copy(this.claws).applyMatrix4(this.mesh.matrixWorld); this.mesh.matrixWorld.decompose(c, q, b); o.begins(a, q, SIZE); const to = clamp(l - .55, ...RULES.lands); o.jumps(to, fold(turn + rand(-.1, .1), .12), o.y + .1); tell.lets?.(a);
    flare({ pos: a, size: .3 * U, life: .12, color: [3, 1.1, .25] }); for (let i = 0; i < 4; i++) puff(a, rand(.07, .12) * U, { v: V(rand(-.3, .3), rand(-.1, .2), rand(-.3, .3)).multiplyScalar(U), life: rand(.3, .6), alpha: .3, tint: [.45, .43, .4], from: .4 }); this.v.y += .5 * U; this.tipV.x += 2.4;
  }
  pose(dt) {
    if (this.load < 1 && this.going > RULES.runs) { this.load = Math.min(1, this.load + dt / RULES.loads); } const grown = smooth((this.load - .55) / .4), B = this.u.uBones, h = this.hinge; this.open += ((this.load < .6 ? this.load < .25 ? 1 : .55 : 0) - this.open) * soft(dt, 9);
    bend(B, 3, q.setFromAxisAngle(Z, this.open * .75), h[3]); bend(B, 4, q.setFromAxisAngle(Z, -this.open * .75), h[4]); bend(B, 5, still, h[5], Math.max(.004, grown)); this.fans(kit.mark.ducts, 1, dt, 1);
  }
  shines(dt, t) {
    const U = unit(), run = this.act === 'run' && this.load > .5 ? clamp(this.going / RULES.runs) : 0, beat = .8 + .2 * Math.sin(t * (4 + run * 26) + this.phase), h = (.85 + run * 2 + this.sore * 1.2) * beat; this.lamp(3, 1.5 * h, .19 * h, .025 * h); this.lamp(4, 5 * h, (.5 + run * 1.4) * h, (.06 + run * .25) * h); const on = this.loaded ? Math.max(0, 1 - ((t * (1.1 + run * 4) + this.phase) % 1) * 2) : 0, L = .2 + 7 * on; this.lamp(5, BAND[0] * L, BAND[1] * L, BAND[2] * L);
    a.copy(this.eyes).applyMatrix4(this.mesh.matrixWorld); flare({ pos: a, size: (.16 + run * .2) * U, once: true, hold: true, color: [.6 + run * 1.2, .07 + run * .22, .01 + run * .04] }); if (this.loaded) { b.copy(this.claws).applyMatrix4(this.mesh.matrixWorld); flare({ pos: b, size: (.14 + .2 * on) * U, once: true, hold: true, color: [.25 + 1.2 * on, .045 + .2 * on, .007 + .03 * on] }); if (on > .1) shineAt(b, .4, .16 * on, ...BAND); }
  }
  tumbles(dt) { this.open += (.8 - this.open) * soft(dt, 4); bend(this.u.uBones, 3, q.setFromAxisAngle(Z, this.open * .75), this.hinge[3]); bend(this.u.uBones, 4, q.setFromAxisAngle(Z, -this.open * .75), this.hinge[4]); this.fans(kit.mark.ducts, 1, dt, .55 * this.lift + .02); const k = Math.random() < .5 ? 1.2 : .05; this.lamp(3, 1.5 * k, .2 * k, .02 * k); this.lamp(4, 4 * k, .4 * k, .05 * k); }
}
export const all = Array.from({ length: SLOTS }, () => new Bomber());
export const build = () => { for (const o of all) o.build(); for (let i = 0; i < RULES.most + 2; i++) bombs.push(bomb()); bolts.push(...bombs); };
// Sends one in through a hole in the wall, see foes.js.
export function send(door, hp) { const o = all.find(f => !f.alive && !f.falls); return o ? o.start(door, hp) : null; }
export function rehearse(on) { for (const o of all) { if (!o.mesh) return; o.mesh.visible = on; if (on) { o.mesh.position.set(0, 0, -6); o.mesh.updateMatrixWorld(true); } else o.gone(); } }
export const peek = () => bombs;      // for tests
