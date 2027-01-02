// The splitter: an armoured ball that rolls over the real floor at the player, opens like a jaw and leaps. Shot apart, it becomes three small
// ones that do the same; frozen and shattered, it doesn't. Its model comes from art-source/splitter. Places on the floor are in real metres,
// see floor.js.
import * as THREE from './vendor/three.module.js';
import { stage, painted, pictureOf, model, calm, HOT } from './scene.js';
import { Foe, others, yawTo, explode, smack } from './world.js';
import * as cold from './cold.js';
import { ground, way, thing, wall, floorAt } from './floor.js';
import { body, sized, free, roll, among } from './bodies.js';
import { shade, glow, wave } from './film.js';
import { fold, inField } from './view.js';
import { flare, puff, spark, sparks, rand } from './effects.js';

export const RULES = {      // where there are two: a big one, a small one
  speed: [2.3, 3.0],           // how fast it rolls, in metres a second
  near: [3.2, 2.8],            // how close it comes before it opens
  winds: [1.05, .8],           // how long it stands open before it leaps
  flight: .6,                  // how long the leap takes
  armour: .62, core: 2,        // how much of a shot gets through the shells, and how much more one into the open core does
  flinch: 55,                  // how much damage to its core throws a big one back
  parts: 3, small: .58,        // how many small ones it becomes, and how big they are
  most: 2,                     // how many can be open or leaping at the same time
  hangs: .24,                  // how far under the player's eyes it hangs while it is open
  hops: .8,                    // how high something can be for it to hop on to. It bounces off anything higher
};
const BALL = .29, OPEN = .76, HINGE = [.207, -.105];      // the model: how big it is, how far its jaws open, and where they turn
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), X = V(1, 0, 0), Y = V(0, 1, 0), Z = V(0, 0, 1), ONE = V(1, 1, 1), M4 = THREE.Matrix4;
const p = V(), q = V(), r = V(), s = V(), W = [0, 0], q0 = new THREE.Quaternion(), q1 = new THREE.Quaternion(), m = new M4(), tint = new THREE.Color();
const clamp = (x, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, x)), wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), soft = (dt, k) => 1 - Math.exp(-dt * k), smooth = x => { x = clamp(x); return x * x * (3 - 2 * x); };
const jaws = [];      // for each of the three shells: where it is when closed, and the same with the jaws open by any angle
function jaw(k, a, out) { out.makeRotationX(-(1 + 2 * k) * Math.PI / 3); if (k === 1) return out; const up = k ? -1 : 1, y = HINGE[0] * up, z = HINGE[1]; return out.premultiply(m.makeTranslation(0, -y, -z)).premultiply(m.makeRotationX(-a * up)).premultiply(m.makeTranslation(0, y, z)); }

const MOST = 12, BITS = 9; let mesh = null, geo = null, tell = {}, bitAt = 0;
const SHELL = V(0, 0, .1745), SMALL = { small: true };      // the middle of a shell, next to what it turns on
const bits = among(Array.from({ length: BITS }, () => body({ left: 0, size: 1 })));      // shells of small ones that broke
export async function load() {
  const [g, base, orm, normal] = await Promise.all([model('splitter.bin'), pictureOf('splitter', 'splitter_base', { color: true }), pictureOf('splitter', 'splitter_orm'), pictureOf('splitter', 'splitter_normal')]); geo = g.parts; const maps = { base, orm, normal };
  const many = (geometry, material, n) => { const i = new THREE.InstancedMesh(geometry, material, n); i.instanceMatrix.setUsage(THREE.DynamicDrawUsage); i.frustumCulled = false; i.count = 0; i.visible = false; stage.add(i); return i; }, frost = (i, n) => { i.geometry.setAttribute('cold', i.cold = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4)); i.cold.setUsage(THREE.DynamicDrawUsage); return i; };
  const look = painted(maps, cold.frostedMany), n = MOST * 3 + BITS; mesh = { shells: frost(many(geo.lobe, look, n), n), cores: frost(many(geo.core, look, MOST), MOST), hot: many(geo.coreglow, new THREE.ShaderMaterial(HOT), MOST) }; mesh.hot.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(MOST * 3), 3); mesh.hot.instanceColor.setUsage(THREE.DynamicDrawUsage);
}

export class Splitter extends Foe {
  kind = 'splitter'; name = 'Splitter'; act = 'off'; grain = 9; skin = .06; tone = [.12, .11, .1]; mesh = Object.assign(new THREE.Object3D(), { visible: false, matrixAutoUpdate: false }); spin = new THREE.Quaternion(); heat = V();
  get far() { return Math.hypot(this.x, this.z); }
  get rolling() { return this.y > this.under + .05 || this.act === 'opens' || this.act === 'leap' ? 0 : Math.min(1, Math.hypot(this.vx, this.vz) / 2.4); }      // for its sound
  get held() { return !this.outside && this.y <= this.under + .01; }      // frozen, it stays where it is, unless it is in the air
  // o: { x, y, z: where, vx, vy, vz: how fast, small, hp, door: the hole it comes through }
  start(o) {
    cold.warm(this); const small = !!o.small; Object.assign(this, { alive: true, doomed: 0, broken: false, small, size_: small ? RULES.small : 1, hp: o.hp, full: o.hp, x: o.x, y: o.y, z: o.z, vx: o.vx ?? 0, vy: o.vy ?? 0, vz: o.vz ?? 0, turn: o.turn ?? Math.atan2(-o.x, -o.z), rolled: rand(0, 6.28), lean: 0, open: 0, act: o.act ?? 'roll', t: 0, age: 0, until: o.until ?? 0, sore: 0, hot: false, took: 0, under: 0, floor: undefined, outside: !!o.door, door: o.door ?? null, seed: rand(0, 6.28), wide: rand(1.1, 1.7), side: Math.random() < .5 ? 1 : -1, dust: 0, since: 0, stuck: false, was: { x: o.x, z: o.z }, arch: .16, name: small ? 'Splitter piece' : 'Splitter' });
    this.R = BALL * this.size_; this.r = this.R * ground.unit * 1.04; this.size = this.r * 1.1; this.mesh.visible = true; this.draw(0); return this;
  }
  gone() { super.gone(); this.act = 'off'; this.hot = false; }

  // ---- being shot at
  meets(ray) {
    const d = ray.direction, l = d.dot(this.pos); if (l <= 0) return 0; const easy = this.r + l * .008, off = ray.distanceToPoint(this.pos); if (off > easy) return 0; this.part = 'shell';
    if (this.open > .5) { p.set(0, 0, .16).applyMatrix4(this.mesh.matrixWorld); if (ray.distanceToPoint(p) < .135 * this.size_ * ground.unit + l * .01) this.part = 'core'; } return Math.max(.3, l - Math.sqrt(easy * easy - off * off));
  }
  struck(at, dir, quiet) {
    const U = ground.unit, hit = this.part === 'core', n = quiet ? 3 : hit ? 14 : 8; if (!quiet) flare({ pos: at, size: (hit ? .26 : .14) * U, kind: 1, life: .08, turn: rand(0, 3), color: hit ? [5, 2, .5] : [3.4, 2.6, 1.6] });
    for (let i = 0; i < n; i++) spark({ pos: at, v: V(rand(-1, 1), rand(-.3, 1.2), rand(-1, 1)).multiplyScalar(U * rand(.4, 1.2)).addScaledVector(dir ?? p.copy(at).normalize(), -.6 * U), life: rand(.15, .45), fall: 4 * U / 2.6, drag: .8, long: .016, wide: rand(.002, .005) * U, color: hit ? [7, 2.6, .5] : [5.2, 3.2, 1.2] });
  }
  jolt(share) { this.spun = rand(-9, 9) * share; }
  hurt(damage, at, where) {
    if (!this.alive || this.age < .16) return false; const core = where === 'core', took = damage * (core ? RULES.core : where === 'blast' ? 1 : RULES.armour); this.hp -= took; this.sore = 1; if (this.hp <= 0) { this.die(where === 'blast' ? 1.2 : 1); return true; }
    const k = Math.min(1.4, damage / 50) / (this.small ? .6 : 1), l = this.far || 1; if (this.act === 'roll' || this.act === 'bounce') { this.vx += this.x / l * k; this.vz += this.z / l * k; }
    if (core && this.act === 'opens' && (this.took += took) > RULES.flinch * (this.small ? .4 : 1)) { this.back(1.7, 1.6); this.until = rand(1.6, 2.4); tell.thrown?.(this.pos, this); } return false;
  }
  // A big one bursts into small ones, a small one into its shells.
  die(big) {
    if (!this.alive) return; const at = this.pos.clone(), U = ground.unit, l = this.far || 1, { x, y, z, small, full } = this; for (let k = 0; k < 3 && small && !(calm && k); k++) { const b = bits[bitAt++ % BITS]; this.shell(k, m2).decompose(b.p, b.q, s); b.p.copy(SHELL).applyMatrix4(m2); b.v.copy(b.p).sub(at).normalize().multiplyScalar(U * rand(1, 2)); b.v.y += U * rand(.7, 1.5); b.w.set(rand(-14, 14), rand(-7, 7), rand(-7, 7)); b.size = s.x; b.left = b.life = rand(2.6, 3.8); free(sized(b, .2 * s.x, .2 * s.x, .1 * s.x)); }
    this.gone(); explode(at, (small ? .13 : .2) * U * big); if (small || this.doomed) return; tell.split?.(at); wave(at, .9); let made = 0; const from = rand(-.4, .4);
    for (const o of all) if (!o.alive && made < RULES.parts) { const a = Math.atan2(x, z) + from + (made - 1) * 1.45, v = rand(1.3, 2.1); o.start({ small: true, hp: full * .3, x: x + Math.sin(a) * .12, y: Math.max(y, .05) + .1, z: z + Math.cos(a) * .12, vx: Math.sin(a) * v, vy: rand(2.3, 3.1), vz: Math.cos(a) * v, turn: a, act: 'bounce', until: 1.1 + made * .7 }); made++; }
  }

  // In the pull of a black hole (hole.js) it lifts off and is drawn in.
  drawn(at, k, axis, dt) { if (this.outside) return; const U = ground.unit, x = at.x / U - this.x, z = at.z / U - this.z, y = (at.y - this.floor) / U - this.y - this.R, l = Math.hypot(x, y, z) || 1, h = 1 - Math.exp(-dt * 10), go = 4.2 * k * Math.min(1, l / .35); if (this.act !== 'bounce') { this.act = 'bounce'; this.hot = false; } this.t = 0; this.vx += (x / l * go - z / l * go * .5 - this.vx) * h; this.vz += (z / l * go + x / l * go * .5 - this.vz) * h; this.vy += (y / l * go + 9.4 * dt / h - this.vy) * h; this.y = Math.max(this.y, this.under + .012); }

  // ---- what it does
  step(dt, t, events) { tell = events; this.t += dt; this.age += dt; this.sore = Math.max(0, this.sore - dt * 6); this.until -= dt; if (this.spun) { this.rolled += this.spun * dt; this.spun *= Math.exp(-dt * 3); } this[this.act](dt); if (this.alive) this.draw(dt); }
  get facing() { return Math.atan2(-this.x, -this.z); }
  // Rolls out of the hole. Nothing holds it there until it is through.
  come(dt) { const { pos, n } = this.door, U = ground.unit; this.x += this.vx * dt; this.z += this.vz * dt; this.turns(dt); if ((this.x * U - pos.x) * n.x + (this.z * U - pos.z) * n.z > (this.R + .1) * U) { this.outside = false; this.act = 'roll'; this.t = 0; this.until = rand(.8, 1.8); } }
  roll(dt) {
    const far = this.far, i = +this.small, a = Math.atan2(this.x, -this.z); this.hot = false; this.open *= Math.exp(-dt * 12); way(this.x, this.z, W); let [x, z] = W, speed = RULES.speed[i];
    if (this.until > 0 && far < 4) {      // not yet: it goes round the player instead
      const out = clamp((3.6 - far) * 1.1, -.6, 1), h = 1 / (far || 1); if (!inField(a + this.side * .4, .3) || thing(this.x + this.z * h * -this.side * .5, this.z - this.x * h * -this.side * .5) > .3) this.side *= -1; x = -this.z * h * this.side + this.x * h * out; z = this.x * h * this.side + this.z * h * out; speed *= .72;
    } else { const bend = Math.sin(this.age * this.wide * 1.9 + this.seed) * .85 * clamp((far - 1.7) / 1.3), c = Math.cos(bend), n = Math.sin(bend);[x, z] = [x * c - z * n, x * n + z * c]; }
    const l = Math.hypot(x, z) || 1; let tx = x / l * speed, tz = z / l * speed; for (const o of all) if (o !== this && o.alive && !o.outside) { const dx = this.x - o.x, dz = this.z - o.z, d = Math.hypot(dx, dz) || .01, room = this.R + o.R + .22; if (d < room) { tx += dx / d * (room - d) * 9; tz += dz / d * (room - d) * 9; } }
    const k = soft(dt, this.y > this.under + .05 ? .4 : 3.4); this.vx += (tx - this.vx) * k; this.vz += (tz - this.vz) * k; this.goes(dt);
    if ((this.since += dt) > 1.3) { this.stuck = Math.hypot(this.x - this.was.x, this.z - this.was.z) < .4 && far < 6.5; this.since = 0; this.was = { x: this.x, z: this.z }; }
    if (this.until <= 0 && (far < RULES.near[i] || this.stuck) && this.y <= this.under + .02) { if (all.filter(o => o.alive && (o.act === 'opens' || o.act === 'leap')).length >= RULES.most) { this.until = rand(.3, .8); return; } this.act = 'opens'; this.stuck = false; this.t = this.took = 0; this.hot = true; tell.jaw?.(this.pos, this); }
  }
  // It lifts off, opens, and hangs in front of the player on its own fire.
  opens(dt) {
    this.vx *= Math.exp(-dt * 6); this.vz *= Math.exp(-dt * 6); this.x += this.vx * dt; this.z += this.vz * dt; this.vy = 0; this.y += (Math.max(this.under + .15, ground.eye - RULES.hangs - this.R + .03 * Math.sin(this.age * 5)) - this.y) * soft(dt, 5.5 * smooth(this.t / .25)); this.settles(dt, 9);
    this.open += (smooth((this.t - .1) / .3) - this.open) * soft(dt, 20); const U = ground.unit; if ((this.burn_ = (this.burn_ ?? 0) - dt) < 0) { this.burn_ = calm ? .16 : .06; puff(p.set(this.pos.x, this.pos.y - this.R * U * .7, this.pos.z), rand(.12, .2) * U * this.size_, { v: V(rand(-.25, .25), -1.5, rand(-.25, .25)).multiplyScalar(U), life: rand(.25, .45), alpha: .22, ember: 2.2, tint: [.4, .3, .22], from: .3 }); }
    if (this.t > RULES.winds[+this.small]) { this.act = 'leap'; this.t = 0; this.from = { x: this.x, y: this.y, z: this.z }; this.arch = this.over(); tell.spring?.(this.pos, this); }
  }
  leap(dt) {
    const k = Math.min(1, this.t / RULES.flight), l = Math.hypot(this.from.x, this.from.z) || 1, to = .42; this.settles(dt, 20); this.open = 1; this.x = this.from.x * (1 - k * (1 - to / l)); this.z = this.from.z * (1 - k * (1 - to / l)); this.y = this.from.y + (ground.eye - .06 - this.R - this.from.y) * (k * (2 - k) * .6 + k * .4) + Math.sin(k * Math.PI) * this.arch;
    if (k < 1) return; tell.struck?.(Math.atan2(-this.x, -this.z), this.small ? 'nip' : 'ram'); smack(p.copy(this.pos).setLength(.95 * ground.unit), this.small ? .7 : 1.1); this.back(this.small ? 2.7 : 2.2, 1.4); this.until = rand(1.8, 3.2);
  }
  // How far it has to swing up to get over what stands between it and the player.
  over() { const { x, y, z } = this, to = ground.eye - .06 - this.R; let up = .16; for (let k = .1; k < .75; k += .08) { const h = thing(x * (1 - k), z * (1 - k)); if (h > .3) up = Math.max(up, (h + .12 - (y + (to - y) * (k * (2 - k) * .6 + k * .4))) / Math.sin(k * Math.PI)); } return Math.min(up, 1); }
  back(speed, up) { const l = this.far || 1; this.act = 'bounce'; this.t = 0; this.hot = false; this.vx = this.x / l * speed; this.vz = this.z / l * speed; this.vy = up; this.y = Math.max(this.y, this.under + .02); }
  bounce(dt) { this.open *= Math.exp(-dt * 9); this.goes(dt); if (this.t > .5 && this.y <= this.under + .02) { this.vx *= Math.exp(-dt * 1.2); this.vz *= Math.exp(-dt * 1.2); if (this.t > .9) { this.act = 'roll'; this.t = 0; } } }
  // Moves on over the floor and what lies on it, and falls where there is nothing under it.
  goes(dt, turns = true) {
    this.x += this.vx * dt; this.z += this.vz * dt; const far = this.far, a = Math.atan2(this.x, -this.z), most = wall(a) - this.R - .12; if (far > most && most > 1.2) { const h = most / far, out = (this.vx * this.x + this.vz * this.z) / far; this.x *= h; this.z *= h; if (out > 0) { this.vx -= this.x / most * out * 1.5; this.vz -= this.z / most * out * 1.5; if (out > 1) this.thunk(out); } }
    if (!inField(a, .16)) { const to = fold(a, .2), f = this.far; this.x = Math.sin(to) * f; this.z = -Math.cos(to) * f; const side = this.vx * Math.cos(a) + this.vz * Math.sin(a); this.vx -= Math.cos(a) * side * 1.4; this.vz -= Math.sin(a) * side * 1.4; }
    const under = this.under = this.meetsThings(); if (this.y > under + .001 || this.vy > 0) { this.vy -= 9.4 * dt; this.y += this.vy * dt; if (this.y <= under) { const hard = -this.vy; this.y = under; if (hard > 1) { this.vy = hard * .4; this.thunk(hard); } else this.vy = 0; } } else { this.vy = 0; if (under - this.y > .1) { this.vy = Math.sqrt(2 * 9.4 * (under - this.y + .1)); tell.hop?.(this.pos, this); } else this.y = under; }
    if (turns) this.turns(dt);
  }
  // How high what it rolls on is, with an eye on what comes next. Tall things push it away.
  meetsThings() {
    const { x, z } = this, v = Math.hypot(this.vx, this.vz), R = this.R; let nx = 0, nz = 0, low = 0; for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, s = Math.sin(a), c = Math.cos(a), h = thing(x + s * R * 1.15, z + c * R * 1.15); if (h > RULES.hops && h > this.y + .1) { nx -= s; nz -= c; } }
    const l = Math.hypot(nx, nz); if (l > .1) { nx /= l; nz /= l; const into = this.vx * nx + this.vz * nz; if (into < 0) { this.vx -= nx * into * 1.5; this.vz -= nz * into * 1.5; if (into < -1.1) this.thunk(-into); } this.x += nx * .012; this.z += nz * .012; }
    for (const k of v > .2 ? [0, R / v] : [0]) { const h = thing(x + this.vx * k, z + this.vz * k); if (h > .12 && h <= RULES.hops) low = Math.max(low, h); } return low;
  }
  thunk(hard) { tell.thunk?.(this.pos, hard, this); if (hard < 1.4) return; const U = ground.unit; for (let i = 0; i < 3; i++) puff(p.set(this.pos.x, this.pos.y - this.R * U * .8, this.pos.z), rand(.16, .3) * U * this.size_, { v: V(rand(-1, 1), .2, rand(-1, 1)).multiplyScalar(U * .3), life: rand(.5, .9), alpha: .26, tint: [.4, .38, .35], from: .4 }); }
  // It rolls round its hubs, so it always turns to where it goes.
  turns(dt) { const v = Math.hypot(this.vx, this.vz), s = Math.sin(this.turn), c = Math.cos(this.turn); if (v > .25) { let d = wrap(Math.atan2(this.vx, this.vz) - this.turn); if (Math.abs(d) > 1.9) d = wrap(d + Math.PI); const by = d * soft(dt, 6.5); this.turn += by; this.lean += (clamp(-by / Math.max(dt, .004) * v * .05, -.4, .4) - this.lean) * soft(dt, 7); } this.rolled += (this.vx * s + this.vz * c) * dt / this.R; }
  // Upright, with its front to the player.
  settles(dt, k) { this.turn += wrap(this.facing - this.turn) * soft(dt, k); const up = Math.round(this.rolled / 6.2832) * 6.2832; this.rolled += (up - this.rolled) * soft(dt, k); this.lean *= Math.exp(-dt * k); }

  // ---- how it looks
  frozen(down, dt) { this.y += down / ground.unit; if (this.y < this.under) this.y = this.under; this.hot = false; this.draw(0); }
  draw(dt) {
    const U = ground.unit, real = this.outside ? null : floorAt(this.x, this.z), y = real ?? this.floor ?? ground.y, S = this.size_, ice = this.iced > 0; this.floor = this.floor === undefined || Math.abs(this.floor - y) > U ? y : this.floor + (y - this.floor) * soft(dt, 7);
    q0.setFromAxisAngle(Y, this.turn).multiply(q1.setFromAxisAngle(Z, this.lean)).multiply(q1.setFromAxisAngle(X, this.rolled)); this.pos.set(this.x * U, this.floor + (this.y + this.R) * U, this.z * U); this.mesh.matrix.compose(this.pos, q0, s.setScalar(S * U)); this.mesh.matrixWorld.copy(this.mesh.matrix); if (!this.outside) shade(p.set(this.pos.x, this.floor + (this.under + .02) * U, this.pos.z), this.R * U * .95);
    if (ice) { this.heat.set(.02, .07, .11); return; } const wind = this.act === 'opens' ? smooth(this.t / RULES.winds[+this.small]) : this.act === 'leap' ? 1 : 0, beat = .86 + .14 * Math.sin(this.age * (7 + wind * 24) + this.seed), buzz = this.numb > 0 ? Math.random() : 1, k = (.55 + wind * 1.7 + this.sore * .8) * beat * buzz; this.heat.set(6.5 * k, (1.25 + wind * 1.5) * k, (.12 + wind * .3) * k);
    const l = this.pos.length(), light = (.09 + .5 * wind) * (this.small ? .6 : 1) * buzz, h = (.6 + wind * .35 + this.sore * .5) * beat * buzz; glow(this.pos, light, 1, .3, .06); flare({ pos: this.pos, size: this.R * U * 4.4, once: true, hold: true, color: [.14 * h, .03 * h, .003 * h] });
    if (this.open > .3) { p.set(0, 0, .2).applyMatrix4(this.mesh.matrixWorld); flare({ pos: p, size: (.3 + wind * .3) * S * U, once: true, hold: true, color: [.3 * k, .062 * k, .007 * k] }); if (wind > .5) flare({ pos: p, size: (.3 + wind * .5) * S * U, kind: 1, once: true, hold: true, turn: this.age * .7, color: [.5 * wind, .13 * wind, .02 * wind] }); }
    const v = Math.hypot(this.vx, this.vz); if ((this.dust -= dt * v) < 0 && this.act === 'roll' && !this.outside && this.y <= this.under + .01) { this.dust = rand(.35, .7); puff(p.set(this.pos.x, this.pos.y - this.R * U * .85, this.pos.z), rand(.1, .2) * U * S, { v: V(-this.vx * .1, .12, -this.vz * .1).multiplyScalar(U), life: rand(.4, .8), alpha: .16, tint: [.4, .38, .35], from: .4 }); }
    if (this.act === 'leap') { this.trail = (this.trail ?? 0) - dt; if (this.trail < 0) { this.trail = .03; puff(this.pos, .2 * U * S, { life: .5, alpha: .3, ember: 1.4, tint: [.3, .28, .26], from: .4 }); } } if (l < 1) this.pos.setLength(1);
  }
  shell(k, out) { return jaw(k, OPEN * this.open, out).premultiply(this.mesh.matrixWorld); }
  point(out) { return out.set(rand(-1, 1), rand(-1, 1), rand(-1, 1)).setLength(BALL * .97).applyMatrix4(this.mesh.matrixWorld); }
}
const m2 = new M4(); export const all = Array.from({ length: MOST }, () => new Splitter());
// Everything that is there now, into the pictures of all of them.
function gather(dt) {
  if (!mesh) return; const { shells, cores, hot } = mesh; let i = 0, n = 0; const put = (at, c) => { shells.setMatrixAt(n, at); shells.cold.setXYZW(n, c.x, c.y, c.z, c.w); n++; };
  for (const o of all) if (o.alive) { const c = o.chill.value; cores.setMatrixAt(i, o.mesh.matrixWorld); cores.cold.setXYZW(i, c.x, c.y, c.z, c.w); hot.setMatrixAt(i, o.mesh.matrixWorld); hot.instanceColor.setXYZ(i, o.heat.x, o.heat.y, o.heat.z); i++; for (let k = 0; k < 3; k++) put(o.shell(k, m2), c); }
  const U = ground.unit; for (const b of bits) if (b.left > 0) { b.left -= dt; if (b.lost > .5) b.left = 0; if (b.left <= 0) { b.loose = b.awake = false; continue; } if (b.awake) { const hard = roll(b, dt) / U; if (hard > .8 && b.knocks++ < 3) tell.thunk?.(b.p, hard, SMALL); } const k = b.size * Math.min(1, b.left / .35); put(m2.compose(r.copy(SHELL).multiplyScalar(-k).applyQuaternion(b.q).add(b.p), b.q, s.setScalar(k)), WARM); }
  shells.count = n; cores.count = hot.count = i; shells.visible = n > 0; cores.visible = hot.visible = i > 0; if (n) shells.instanceMatrix.needsUpdate = shells.cold.needsUpdate = true; if (i) cores.instanceMatrix.needsUpdate = cores.cold.needsUpdate = hot.instanceMatrix.needsUpdate = hot.instanceColor.needsUpdate = true;
}
const WARM = { x: 0, y: 0, z: 9, w: 0 }; others.push(gather);

// Sends one in through a hole in the wall. door: { pos, n, R } in the game's metres, as in breach.js.
export function send(door, hp, small = false) {
  const o = all.find(f => !f.alive); if (!o) return null; const U = ground.unit, l = Math.hypot(door.n.x, door.n.z) || 1, nx = door.n.x / l, nz = door.n.z / l, y = Math.max(.02, (door.pos.y - ground.y) / U - .8 * .62); return o.start({ hp, small, door: { pos: door.pos, n: { x: nx, z: nz } }, act: 'come', x: door.pos.x / U - nx * 1.3, z: door.pos.z / U - nz * 1.3, y, vx: nx * 2.6, vz: nz * 2.6, turn: Math.atan2(nx, nz) });
}
export function spawn(o) { const f = all.find(x => !x.alive); return f ? f.start(o) : null; }      // for tests, and where there is no hole
export const clear = () => { for (const b of bits) { b.left = 0; b.loose = b.awake = false; } };
export function rehearse(on) { if (!mesh) return; if (!on) { for (const o of all) o.gone(); clear(); gather(0); return; } const o = all[0]; cold.warm(o); Object.assign(o, { alive: true, open: .5, x: 0, y: 0, z: -2, size_: 1 }); o.mesh.matrix.compose(p.set(0, -.4, -5), q0.identity(), s.setScalar(2)); o.mesh.matrixWorld.copy(o.mesh.matrix); gather(0); o.alive = false; }
