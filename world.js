// Everything that lives in the room around the player: drones, their shots, explosions.
// Positions are in metres round the phone. Turning the phone turns the view.
import * as THREE from './vendor/three.module.js';
import { stage, lens, painted, pictureOf, model, light, calm } from './scene.js';
import { frosty, fireball, puff, flare, spark, sparks, tracer, beam, arc, flame, clearEffects, stepEffects, rand } from './effects.js';
import * as cold from './cold.js';
import { lamp, glow, shade, wave, onScreen, view, spot as wallColor } from './film.js';
import { look } from './view.js';
import { shape, bounce, facing, clear, reach } from './shape.js';
import { madeOf } from './matter.js';
import { mark, burst, blacken, rime, stepMarks, clearMarks, marksBehind } from './marks.js';
import { through as opening } from './breach.js';
import { shove, poke, unit, bounces } from './bodies.js';
import * as wrecks from './wrecks.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

// Everyone who is out to get the player, of any kind. Each kind has its own class; this is what they share. others: called at every step
// for kinds that go on moving when they are dead.
export const foes = [], others = [];
// What some guns have out in the room, from files of their own (hole.js, blades.js): { clear(), rehearse(on), some(f) } with f(place, size) for each of them.
export const thrown = [];
// Drones on the player's side, drawn with the others: what wrecks.js needs to know of one (wingman.js).
export const friends = [];
const here = new THREE.Matrix4(), from_ = V(), into = V(), k3 = V(), touch = new THREE.Ray();
export class Foe {
  // grain, tone: how fine frost is on it, and the colour of its pieces. body: what of its mesh frost grows on.
  constructor() { Object.assign(this, { alive: false, doomed: 0, hp: 0, full: 1, pos: V(), r: .62, kind: 'drone', name: 'Drone', hot: false, size: .8, chill: { value: new THREE.Vector4(0, 0, 6.5, 0) }, grain: 6.5, tone: [.13, .125, .12], body: null, cold: 0, iced: 0, numb: 0, lag: 0 }); foes.push(this); }
  get dist() { return this.pos.length(); }
  // How far along the ray it is struck, or 0. With `half` it is as wide, high and long as that, turned the way it flies; otherwise a ball.
  meets(ray) {
    if (!this.half || !this.mesh) return ray.direction.dot(this.pos) > 0 && ray.distanceToPoint(this.pos) < this.r ? this.pos.length() : 0;
    here.copy(this.mesh.matrixWorld).invert(); from_.copy(ray.origin).applyMatrix4(here); into.copy(ray.direction).transformDirection(here).multiplyScalar(1 / this.mesh.scale.x); k3.copy(this.half).addScalar(this.pos.length() * .01); from_.divide(k3); into.divide(k3);      // a little easier when it is far away
    const a = into.dot(into), b = from_.dot(into), c = from_.dot(from_) - 1, q = b * b - a * c; return q < 0 || b > 0 ? 0 : Math.max(.3, (-b - Math.sqrt(q)) / a);
  }
  // Is it touched by something as large as `wide` at this place? What of it that is, is then in `part`.
  touches(at, wide) { if (at.distanceTo(this.pos) > this.r + wide) return false; this.part = null; touch.direction.copy(at).normalize(); this.meets(touch); return true; }
  // Takes damage. Returns true when that destroys it.
  hurt(damage) { this.hp -= damage; this.sore = 1; if (this.hp > 0) return false; this.die(1); return true; }
  // It stops working: the machine it took its orders from is no more.
  quit() { this.die(1); }
  gone() { this.alive = false; if (this.mesh) this.mesh.visible = false; cold.warm(this); }
  // A random place on its body.
  point(out) { const q = this.body ? this.body[Math.floor(Math.random() * this.body.length)] : this.mesh?.children[0]; if (!q?.geometry) return out.copy(this.pos); const a = q.geometry.attributes.position; return out.fromBufferAttribute(a, Math.floor(Math.random() * a.count)).applyMatrix4(q.matrixWorld); }
  // Frozen solid: it drops out of the air and breaks where it lands, unless it stands on something (`held`).
  still(dt, t, events) { const was = this.pos.y; if (!this.held && cold.drop(this, dt, this.r * .45)) { crumble(this); events.broke(this); return; } this.frozen(this.pos.y - was, dt); }
  frozen(down, dt) { const m = this.mesh; m.position.y += down; if (down) { m.rotateX(dt * 1.6); m.rotateZ(dt * .9); } m.updateMatrixWorld(true); }
}
// Ends something that is frozen solid. What breaks makes others close to it colder.
function crumble(f, dir = null) { cold.shatter(f, dir); f.crumbles?.(); const at = f.pos.clone(), { near, spreads } = force.chains ? CHAINS : cold.RULES; f.gone(); f.broken = true; if (force.chains) burstOfCold(at, near * f.size); for (const o of foes) if (o !== f && o.alive && !o.doomed && !(o.iced > 0) && o.pos.distanceTo(at) < near * (f.size + o.size)) cold.chill(o, spreads); }
// What the freeze gun's special does: a wave of cold runs out from what shatters.
const CHAINS = { near: 2.5, spreads: 1.5 }, burstOfCold = (at, wide) => { flare({ pos: at, size: wide * .2, grow: 9, kind: 2, life: .45, ease: 1.6, color: [.5, 1.1, 1.6] }); for (let i = 0; i < (calm ? 4 : 9); i++) { const w = i * .698 + rand(-.3, .3); puff(at, wide * rand(.3, .5), { v: V(Math.cos(w), rand(-.1, .3), Math.sin(w)).multiplyScalar(wide * 1.7), drag: 2.6, life: rand(.6, 1), alpha: .42, lift: -.4, tint: frosty(.95), from: .35 }); } };
// Damage from a shot or a blast. Returns true when that is the end of it. force: while `kills` is on, any hit does, and large ones take a lot more.
// chains: the player has the freeze gun's special. tempo: how fast time goes in the room, less than 1 while it is slowed down (game.js).
export const force = { kills: false, chains: false, tempo: 1 }, LARGE = 3;
// While it is dealt with, `blow` says where it was hit and which way that went. how: 'through' for what goes through armor, 'saw' for a saw blade.
export const harm = (f, damage, at, part, dir = null, how = '') => { if (f.iced > 0) { crumble(f, dir); return true; } if (force.kills) damage = f.strong || f.kind === 'heavy' ? damage * LARGE : Math.max(damage, f.full * 3); f.blow = { at: at.clone(), dir: dir ? dir.clone() : f.pos.clone().normalize(), part, how }; const dead = f.hurt(damage * (1 + f.cold * cold.RULES.brittle), at, part); f.blow = null; return dead; };
// What the pull of a black hole does to something in the air: in towards it, and round it at `rest` real metres. k: how strong, quick: how soon it gives in.
export function swirl(pos, v, at, k, axis, dt, rest, quick) { const U = unit(); q.copy(at).sub(pos); const l = q.length() || 1, in_ = Math.max(-1, Math.min(1, (l / U - rest) * 1.6)) * 3.6 * U * k; s.crossVectors(axis, q).divideScalar(l).multiplyScalar(2.9 * U * Math.min(1, k * 1.4) * Math.min(1, 1.1 * U / l)).addScaledVector(q, in_ / l); v.lerp(s, 1 - Math.exp(-dt * quick * (.35 + k))); }
// The shock of something that goes off: whoever is near and still there is thrown back, and so is all that lies about. speed: in real metres a second.
export function jolt(at, wide, speed) { shove(at, wide, speed); for (const f of foes) { if (!f.alive || f.doomed || !f.push || f.iced > 0) continue; q.copy(f.pos).sub(at); const l = q.length(), far = wide + f.r; if (l < far && l > .05) f.push(q.divideScalar(l), (1 - l / far) * speed * unit()); } }

// ---- the drone: painted hull, four fans, a sensor eye and lit emitters. wrecks.js draws it, and has what is left of it.
const MAX = 6, SIZE = 1.18, back4 = new THREE.Quaternion(), arm_ = V();
class Scout extends Foe { half = V(.95, .4, .78); skin = 0; die(big) { kill(this, big); } quit() { this.hp = 0; this.blow = { at: this.pos.clone().add(r3(.6)), dir: V(0, -1, 0), part: '' }; kill(this, .99); this.blow = null; } frozen(down, dt) { super.frozen(down, dt); const m = this.mesh; m.eye.c.value.setRGB(.05, .16, .24); m.glow.c.value.setRGB(.02, .07, .11); shade(m.position, .62); }
  // A push where it was hit tips it over, and it has to find its balance again.
  tip = V(); tipV = V(); tilt(way, k, at = null) { if (at) arm_.copy(at).sub(this.pos); else arm_.set(0, .4, 0); this.tipV.addScaledVector(arm_.cross(way).applyQuaternion(back4.copy(this.mesh.quaternion).invert()), k); }
  push(way, k) { this.mind?.v.addScaledVector(way, k); this.thrown = .5; this.tilt(way, k * 1.4); }
  // In the pull of a black hole (hole.js) it is dragged round it and can't aim. Not while it is still behind a wall, or hides.
  drawn(at, k, axis, dt) { const m = this.mind; if (!m?.free) return; swirl(this.pos, m.v, at, k, axis, dt, .42, 9); m.left = Math.max(m.left, .5); this.thrown = .5; this.charge = 0; this.fireIn = Math.max(this.fireIn, 1.3); this.tipV.add(s.set(rand(-1, 1), rand(-1, 1), rand(-1, 1)).multiplyScalar(k * 95 * dt)); }
  hurt(damage, at, part) { const b = this.blow, k = Math.min(2.5, damage / 25); if (b && part !== 'blast') { this.mind?.v.addScaledVector(b.dir, 1.1 * k); this.tilt(b.dir, 15 * k, b.at); } return super.hurt(damage); }
}
export const drones = Array.from({ length: MAX }, () => new Scout());
const discMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uTime: { value: 0 } }, vertexShader: 'varying vec2 v; void main() { v = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.); }',
  fragmentShader: 'varying vec2 v; uniform float uTime; void main() { float r = length(v), a = atan(v.y, v.x); if (r > 1.) discard; float b = pow(.5 + .5 * cos(a * 5. + uTime * 47. + r * 1.3), 5.) * .5 + .32; gl_FragColor = vec4(vec3(.02, .022, .025) + .05 * smoothstep(.8, 1., r), b * smoothstep(.12, .3, r) * .62); }' });
export async function load() {
  const [m, base, orm, normal] = await Promise.all([model('drone-2.bin'), pictureOf('drone', 'drone_base', { color: true }), pictureOf('drone', 'drone_orm'), pictureOf('drone', 'drone_normal')]), g = m.parts; wrecks.load(g, { base, orm, normal }, m.info.ducts, new THREE.CircleGeometry(.245, 40).rotateX(-Math.PI / 2), discMat, SIZE);
  // Each has a place and a turn of its own to be drawn with, and the colours of its eye and its lights.
  for (const d of drones) { const q = d.mesh = new THREE.Object3D(), lit = (...c) => ({ c: { value: new THREE.Color(...c) } }); q.scale.setScalar(SIZE); q.visible = false; q.turn = 0; q.eye = lit(1, .1, .02); q.glow = lit(1, .2, .03); d.body = wrecks.PARTS.map(n => ({ geometry: g[n], matrixWorld: q.matrixWorld })); }
}
const boltGeo = new THREE.CapsuleGeometry(.028, .5, 6, 12).rotateX(Math.PI / 2), boltMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(16, 5.5, 2.2) });
// Shots at the player on their way. Others can put theirs in here as well (spitter.js): with step(dt, events) and pop(), and `wide`, how close a shot has to come.
export const bolts = Array.from({ length: 12 }, () => { const m = new THREE.Mesh(boltGeo, boltMat); m.visible = false; stage.add(m); return m; });
const boomLight = new THREE.PointLight(0xff8a3a, 0, 40, 1.5), boltLight = new THREE.PointLight(0xff4a20, 0, 14, 1.8); stage.add(boomLight, boltLight); let boom = 0; const booms = [];

const ahead = V(); export const yaw = () => { ahead.set(0, 0, -1).applyQuaternion(look); return Math.atan2(-ahead.x, -ahead.z); };
export const yawTo = p => Math.atan2(-p.x, -p.z);

export function reset() {
  for (const f of foes) { f.alive = f.hot = false; f.doomed = 0; f.gone(); } for (const b of bolts) b.visible = false; wrecks.clear(); for (const n of nades) n.visible = false; booms.length = rays.length = flashes.length = 0; missiles.length = 0; boom = 0; clearEffects(); clearMarks(); cold.clear(); for (const o of thrown) o.clear();
}
export const count = kind => foes.reduce((n, f) => n + (f.alive && !f.doomed && (!kind || f.kind === kind) ? 1 : 0), 0);
// Takes a drone out of store. Where it comes from, how it flies and when it shoots is up to foes.js.
export function spawn(fireEvery, hp) {
  const d = drones.find(q => !q.alive); if (!d) return null; cold.warm(d);
  Object.assign(d, { alive: true, doomed: 0, hp, full: hp, phase: rand(0, 6), speed: rand(.7, 1.3), fireEvery, fireIn: 3, charge: 0, sore: 0, leak: 0, thrown: 0, falls: false }); d.tip.set(0, 0, 0); d.tipV.set(0, 0, 0); d.mesh.visible = true; return d;
}

// A shot at the player. eye: where it leaves the machine, for the flash.
// what: 'bolt'; 'burst', small and many; 'slug', from a bulwark; or 'core', large and slow.
export function bolt(pos, eye, speed = 8.5, what = 'bolt') {
  const b = bolts.find(q => !q.visible && !q.step); if (!b) return null; const k = b.big = what === 'core' ? 2.4 : what === 'slug' ? 1.7 : what === 'burst' ? .55 : 1; b.what = what; b.position.copy(pos); b.speed = speed; b.lookAt(0, 0, 0); b.scale.setScalar(k); b.visible = true; b.dot = 0; b.near = false; flare({ pos: eye, size: 1.5 * Math.min(1.3, k), life: .13, color: [9, 2.6, .7] }); flare({ pos: eye, size: 2.4 * Math.min(1.3, k), kind: 1, life: .1, color: [6, 1.8, .5] }); return b;
}

// ---- explosions
export const r3 = s => V(rand(-s, s), rand(-s, s), rand(-s, s));
export function explode(pos, big = 1, light = 1, many = 46) {
  booms.push({ pos: pos.clone(), t: 0, big, light }); if (booms.length > 3) booms.shift(); wave(pos, big);
  fireball(pos, 1.75 * big, { v: V(0, .25, 0) }); flare({ pos, size: 3 * big, life: .13, color: [2.6, 1.7, .85] }); flare({ pos, size: 4.6 * big, kind: 1, life: .2, color: [1.6, .8, .3] }); flare({ pos, size: .5 * big, grow: 6, kind: 2, life: .3, color: [.4, .2, .08], ease: 2 });
  sparks(pos, calm ? 14 : many, 8.5 * big, { fall: 6.5, drag: 1.5, long: .035, wide: .009, color: [9, 3.6, .8], push: V(0, 1.2, 0) }); sparks(pos, 10, 3.2, { fall: 4, drag: .8, life: 1.3, wide: .013, long: .02, color: [6, 1.8, .3], push: V(0, 1.5, 0) });
}
// Something goes off right in front of the player: sparks and smoke, without a fireball in the face.
export function smack(pos, big = 1) { flare({ pos, size: .8 * big, life: .15, color: [5, 1.9, .5] }); flare({ pos, size: 1.5 * big, kind: 1, life: .12, color: [3, 1.2, .35] }); sparks(pos, calm ? 8 : 26, 6, { life: rand(.3, .6), fall: 5, color: [8, 3.4, .8], wide: .006 }); for (let i = 0; i < 4; i++) puff(pos, rand(.4, .7) * big, { v: r3(.7), life: rand(.5, .9), alpha: .5, ember: 1.2, tint: [.2, .185, .17], from: .4 }); }
const aimRay = new THREE.Ray(), p = V(), q = V(), s = V();
function setRay(dir) { aimRay.origin.set(0, 0, 0); if (dir) aimRay.direction.copy(dir); else aimRay.direction.set(0, 0, -1).applyQuaternion(look); }
// Light from something at `pos` on the room: on the walls as they are, where their shape is known; otherwise just on the picture round it.
export function shineAt(pos, wide, strength, r, g, b, far = 1) { if (shape.on) { glow(pos, strength * far, r, g, b); return; } onScreen(pos, s); if (s.z > 0) lamp(s.x, s.y, wide, strength, r, g, b); }

// Real furniture can stand in front of them. Whatever can be seen of one can be shot: it is enough when some of it shows
// right where the crosshair is, or a little beside that.
const open_ = (d, dist) => clear(d, dist) || opening(d), BESIDE = .04, beside = new THREE.Ray(), acrossIt = V(), overIt = V(); let where = null;      // where: the way to the part that shows, when it isn't right under the crosshair
function shows(f, dist) {
  const d = aimRay.direction; where = null; if (!shape.on || open_(d, dist)) return true; const part = f.part; acrossIt.set(-d.z, 0, d.x).normalize(); overIt.crossVectors(acrossIt, d); let seen = false;
  for (let i = 0; i < 16 && !seen; i++) { const a = i * Math.PI / 4 + (i < 8 ? 0 : .39), r = i < 8 ? BESIDE * .5 : BESIDE; beside.direction.copy(d).addScaledVector(acrossIt, Math.cos(a) * r).addScaledVector(overIt, Math.sin(a) * r).normalize(); const at = f.meets(beside); seen = at > 0 && open_(beside.direction, at); }
  f.part = part; if (seen) where = beside.direction.clone(); return seen;
}
// What a shot meets first out here, straight ahead or in direction `dir`: one of them or an incoming shot. A little forgiving.
export function strike(dir = null) {
  setRay(dir); let best = null, close = 1e9;
  for (const f of foes) if (f.alive && !f.doomed) { const at = f.meets(aimRay); if (at && at < close && shows(f, at)) { close = at; best = { foe: f, dist: at, part: f.part, dir: where }; } }
  for (const b of bolts) { if (!b.visible || aimRay.direction.dot(b.position) <= 0 || aimRay.distanceToPoint(b.position) > (b.wide ?? .38)) continue; const l = b.position.length(); if (l < close && (!shape.on || open_(aimRay.direction, l))) { close = l; best = { bolt: b, dist: l }; } }
  return best;
}
// Everything a shot meets that nothing stops, nearest first.
export function inLine(dir = null) {
  setRay(dir); const list = []; for (const f of foes) if (f.alive && !f.doomed) { const at = f.meets(aimRay); if (at) list.push({ foe: f, dist: at, part: f.part, how: 'through' }); }
  for (const b of bolts) if (b.visible && aimRay.direction.dot(b.position) > 0 && aimRay.distanceToPoint(b.position) < (b.wide ?? .38)) list.push({ bolt: b, dist: b.position.length() }); return list.sort((x, y) => x.dist - y.dist);
}
// The rail gun's shot: a beam that lights the room along its way, and burns where it ends or goes into something.
const rays = [];
export function rail(from, dist, dir = null, marks = [], big = 1) {
  setRay(dir); aimRay.at(dist, p); beam(from, p); rays.push({ t: 0, a: aimRay.at(dist * .55, V()), b: p.clone() }); if (rays.length > 2) rays.shift();
  for (const m of marks) { aimRay.at(m, q); flare({ pos: q, size: 1.1 * big, kind: 1, life: .13, turn: rand(0, 1), color: [.8, 2.4, 2.8] }); flare({ pos: q, size: .16 * big, grow: 6, kind: 2, life: .3, color: [.5, 2, 2.3] }); flare({ pos: q, size: .5 * big, life: .7, ease: 2, color: [1.6, 1.5, 1.2] }); sparks(q, calm ? 8 : 22, 6, { life: rand(.3, .7), fall: 5, color: [2.4, 6, 7], push: aimRay.direction.clone().multiplyScalar(-1.6) }); }
}
// The rail gun's special. From the place where it meets the wall it goes on to somebody else, if there is one near the way a mirror would send it,
// and through everyone in line again. Returns what it meets, as inLine() does, and draws it. at: where, dir: how it got there
const BANK = { turns: .8, far: 15 };
export function bank(at, dir) {
  const U = unit(), off = V().copy(dir).addScaledVector(facing(dir, n0), -2 * dir.dot(n0)).normalize(), from = at.clone().addScaledVector(n0, .05 * U); let best = null, low = BANK.turns;
  for (const f of foes) { if (!f.alive || f.doomed || f.outside || f.mesh?.visible === false) continue; q.copy(f.pos).sub(from); const l = q.length(); if (l < .3 * U || l > BANK.far * U || q.dot(n0) < 0) continue; const w = q.angleTo(off) * (.75 + .25 * l / (BANK.far * U)); if (w < low && free_(from, f.pos)) { low = w; best = f; } }
  if (!best) { sparks(from, calm ? 6 : 18, 7, { life: rand(.25, .5), fall: 4, color: [2.4, 6, 7], push: off.clone().multiplyScalar(3.4) }); return []; }      // it scatters
  off.copy(best.pos).sub(from).normalize(); const end = from.clone(); let far = 0; for (; far < BANK.far * U; far += .12 * U) { q.copy(from).addScaledVector(off, far + .12 * U); const l = q.length(); if (far > .3 * U && l > 1 && l > reach(s.copy(q).divideScalar(l)) + .02 * U && !opening(s)) break; end.copy(q); }
  const list = []; for (const f of foes) { if (!f.alive || f.doomed || f.outside) continue; q.copy(f.pos).sub(from); const t = q.dot(off); if (t < .2 * U || t > far + f.r || q.addScaledVector(off, -t).length() > f.r * .8 + .06 * U) continue; list.push({ foe: f, part: f.main, t, dist: f.pos.length(), dir: f.pos.clone().normalize(), way: off, how: 'through' }); }
  beam(from, end); rays.push({ t: 0, a: from.clone().lerp(end, .5), b: end.clone() }); if (rays.length > 3) rays.shift(); flare({ pos: from, size: .9 * U, kind: 1, life: .14, turn: rand(0, 1), color: [1.2, 3.2, 3.6] }); for (const at of [...list.map(o => o.foe.pos), end]) { flare({ pos: at, size: .5 * U, kind: 1, life: .13, turn: rand(0, 1), color: [.8, 2.4, 2.8] }); sparks(at, calm ? 5 : 12, 5, { life: rand(.25, .6), fall: 5, color: [2.4, 6, 7], push: off.clone().multiplyScalar(1.4) }); }
  return list.sort((x, y) => x.t - y.t);
}
// Is there nothing real between two places in the room?
export const free_ = (a, b) => { const n = Math.min(14, Math.ceil(a.distanceTo(b) / (.3 * unit()))); for (let i = 1; i < n; i++) { s.copy(a).lerp(b, i / n); const l = s.length(); if (l > .8 && !open_(s.divideScalar(l), l - .1 * unit())) return false; } return true; };
// ---- the arc gun. It finds whoever is nearest to the crosshair by itself, up to `wide` (radians) off it, as long as some of them can be
// seen, and goes on from there to others close by. forks: from any of those it has reached, and not only from the last one. Returns them in that
// order, as strike() does, each with the number of the one it came `from`.
const see = (f, l) => { for (const [x, y] of [[0, 0], [0, .5], [.5, 0], [-.5, 0], [0, -.5]]) { s.copy(f.pos).addScaledVector(acrossIt, x * f.r); s.y += y * f.r; if (!shape.on || open_(s.normalize(), l - f.r * .5)) return true; } return false; };
export function reachOut(first, wide, hops, leap, forks = false) {
  setRay(); let a = first, off = wide; acrossIt.set(-aimRay.direction.z, 0, aimRay.direction.x).normalize();
  if (!a) { for (const f of foes) if (f.alive && !f.doomed && f.mesh?.visible) { const l = f.pos.length(), way = Math.max(0, q.copy(f.pos).divideScalar(l).angleTo(aimRay.direction) - f.r * .5 / l); if (way < off && see(f, l)) { off = way; a = { foe: f, dist: l, part: f.main, dir: f.pos.clone().normalize() }; } } for (const b of bolts) if (b.visible) { const l = b.position.length(), way = q.copy(b.position).divideScalar(l).angleTo(aimRay.direction); if (way < off * .7) { off = way; a = { bolt: b, dist: l, dir: b.position.clone().normalize() }; } } }
  if (!a) return []; a.how = 'through'; const list = [a], at = V(); a.at = aimRay.direction.clone(); (a.dir ? a.at.copy(a.dir) : a.at).multiplyScalar(a.dist); at.copy(a.at); if (a.foe) at.lerp(a.foe.pos, .5);
  while (list.length <= hops) { let next = null, near = leap * further(), from = 0; for (const f of foes) { if (!f.alive || f.doomed || !f.mesh?.visible || list.some(o => o.foe === f)) continue; for (let i = forks ? 0 : list.length - 1; i < list.length; i++) { const d = f.pos.distanceTo(i ? list[i].at : at) - f.r * .5; if (d < near) { near = d; next = f; from = i; } } } if (!next) break; const p = next.pos; list.push({ foe: next, dist: p.length(), part: next.main, how: 'through', dir: p.clone().normalize(), at: p.clone(), from }); } return list;
}
// Draws the lightning: from the gun to the first of them, or to `far` straight ahead, and on from one to the next.
const flashes = [];
export function lightning(from, list, far = 0) {
  let a = from, i = 0; if (!list.length) { setRay(); aimRay.at(far, p); list = [{ at: p.clone() }]; }
  for (const { at, foe, from: o } of list) { if (i) a = list[o].at; const l = a.distanceTo(at), w = i ? Math.min(.95, .12 + l * .2) : Math.min(.8, .1 + l * .055); for (let n = 0; n < (i ? 1 : 2); n++) arc(a, at, { t: -i * .035, life: i ? .2 : .17, wide: [i ? w : .05, w], power: i || n ? .75 : 1.15 }); const k = foe ? Math.min(.8, foe.r * .8) : .5; flare({ pos: at, size: 1.2 * k, kind: 1, life: .13, turn: rand(0, 3), color: [1, .95, 2.7] }); flare({ pos: at, size: 1.3 * k, life: .16, color: [.24, .22, .95] }); sparks(at, calm ? 5 : i ? 8 : 14, 4.5, { life: rand(.2, .5), fall: 6, color: [3.6, 3.8, 9], wide: .007 }); flashes.push({ pos: at, t: -i * .035, k: i ? .3 : .45 }); i++; }
  while (flashes.length > 5) flashes.shift();
}
// Where it goes into something real: a burnt spot, and light that runs over it.
export function singe(far) { setRay(); aimRay.at(far, p); const d = aimRay.direction, at = p.clone(); landed = madeOf(d); if (landed === 'alive' || !shape.on) return at; facing(d, n0); blacken(at, n0, .24 + far * .022); acrossIt.crossVectors(n0, Math.abs(n0.y) > .8 ? V(1, 0, 0) : V(0, 1, 0)).normalize(); overIt.crossVectors(n0, acrossIt); for (let i = 0; i < 3; i++) { const a = rand(0, 6.28), r = rand(.5, 1.1) * (.4 + far * .04); q.copy(at).addScaledVector(acrossIt, Math.cos(a) * r).addScaledVector(overIt, Math.sin(a) * r).addScaledVector(n0, .05); arc(at, q, { life: rand(.12, .22), wide: [.06, r * .3], power: .6 }); } puff(at, .3 + far * .02, { v: V(0, .35, 0), life: .9, alpha: .4, tint: [.42, .4, .4] }); return at; }
// ---- the freeze gun: a splinter of ice with a trail of cold air. Returns where it ends.
export function iceShot(from, far, dir = null) {
  setRay(dir); aimRay.at(far, p); const at = p.clone(), l = from.distanceTo(at), n = Math.min(5, 2 + l * .4); tracer(from, at, 70, { color: [1.5, 3.4, 5.2], wide: .022, long: .9 }); tracer(from, at, 62, { color: [.5, 1.1, 1.8], wide: .05, long: 1.8 });
  for (let i = 1; i < n; i++) { s.copy(from).lerp(at, i / n * .8); puff(s, rand(.12, .2) + l * .012, { v: V(rand(-.1, .1), -.12, rand(-.1, .1)), life: rand(.4, .8), alpha: .2, lift: -.25, tint: frosty(.9), from: .4 }); } return at;
}
// What it does to something real there: ice grows on it.
export function freezeOver(at) { const l = at.length(); s.copy(at).divideScalar(l); landed = madeOf(s); splinter(at, s.clone().negate(), Math.sqrt(l / 4.2)); if (landed === 'alive' || landed === 'leaves' || !shape.on) return; facing(s, n0); rime(at, n0, .42 + l * .038); }
export function splinter(at, way, k = 1) { for (let i = 0; i < (calm ? 4 : 9); i++) spark({ pos: at, v: r3(1.6 * k).addScaledVector(way, rand(.8, 2.6) * k), life: rand(.2, .55), fall: 7, drag: 1.2, long: .014, wide: rand(.005, .011) * k, color: i % 2 ? [1.3, 1.9, 2.4] : [2.6, 3.4, 4.2] }); puff(at, .36 * k, { v: way.clone().multiplyScalar(.4 * k), life: .7, alpha: .5, lift: -.3, tint: frosty(.95), from: .4 }); flare({ pos: at, size: .5 * k, kind: 1, life: .09, turn: rand(0, 3), color: [1.4, 2.6, 3.6] }); }
export const chill = cold.chill, shock = cold.shock;
// A shot by somebody on the player's side (wingman.js): it goes to the first of them on its way, and does to it what one of the player's would.
// Returns who that is, how far the shot went, and whether that was the end of it; null when it meets nobody.
const by = new THREE.Ray();
export function aid(from, dir, damage) {
  by.origin.copy(from); by.direction.copy(dir); let f = null, part = null, near = 1e9; for (const o of foes) if (o.alive && !o.doomed && !o.outside) { const at = o.meets(by); if (at && at < near) { near = at; f = o; part = o.part; } } if (!f) return null;
  const at = from.clone().addScaledVector(dir, near); if (f.struck) f.struck(at, dir, true, part); else sparks(at, 6, 4, { life: rand(.2, .4), color: [4, 7, 8], push: dir.clone().multiplyScalar(-1.2) }); return { foe: f, at, part, dead: harm(f, damage, at, part, dir) };
}
// The shock vest lets go (upgrades.js): lightning from the player to everyone within `wide` real metres. They are thrown back and can't do anything for
// a moment. Returns those who don't survive it.
export function discharge({ wide, speed, hurts, stuns }) {
  const U = unit(), at = V(0, -.42 * U, 0), dead = [], hit = foes.filter(f => f.alive && !f.doomed && !f.outside && f.pos.length() - f.r < wide * U).sort((x, y) => x.pos.length() - y.pos.length()); setRay(); wave(aimRay.at(1.4 * U, V()), 1.7); flare({ pos: aimRay.at(1.2 * U, V()).add(V(0, -.55 * U, 0)), size: 1.6 * U, life: .2, color: [.16, .2, .62] });
  for (const [i, f] of hit.slice(0, 6).entries()) { const to = f.point(V()), from = at.clone().addScaledVector(to, .12), k = Math.min(1, f.pos.length() / (2.6 * U)); for (let n = 0; n < 2; n++) arc(from, to, { t: -i * .02, life: .26, wide: [.05 * k, .3 * U], power: (n ? .7 : 1.2) * (.3 + .7 * k) }); flare({ pos: to, size: .5 * U * k * k, kind: 1, life: .15, turn: rand(0, 3), color: [1, 1.1, 3] }); sparks(to, calm ? 6 : 16, 5, { life: rand(.25, .6), fall: 6, color: [3.6, 3.8, 9], wide: .008, push: to.clone().normalize().multiplyScalar(2) }); flashes.push({ pos: to, t: -i * .02, k: .5 * k }); }
  while (flashes.length > 5) flashes.shift(); jolt(at, wide * U, speed); for (const f of hit) { cold.shock(f, stuns); if (harm(f, hurts, f.pos.clone(), 'blast', f.pos.clone().normalize())) dead.push(f); } return dead;
}
// Draws the round leaving the gun. Everything it does to its target has already happened by the rules; this is the look of it.
export function shotFrom(from, dist, dir, more) { setRay(dir); aimRay.at(dist, p); tracer(from, p, 95, more); }
// Returns true when the shot destroys what it hit.
export function hit(target, damage, dir = null, quiet = false) {
  if (target.bolt) { popBolt(target.bolt); return true; }
  const f = target.foe; setRay(target.dir ?? dir); aimRay.at(Math.max(.4, target.dist - (f.skin ?? .45)), p); p.add(r3(.12));
  const way = target.way ?? aimRay.direction; if (f.struck) f.struck(p, way, quiet, target.part); else if (!quiet) { flare({ pos: p, size: rand(.7, 1.0), kind: 1, life: .09, turn: rand(0, 3), color: [9, 6, 3] }); sparks(p, 11, 5, { life: rand(.25, .5), color: [9, 4.6, 1.4], push: p.clone().normalize().multiplyScalar(-1.6) }); puff(p, .32, { life: .5, alpha: .5, tint: [.3, .29, .28] }); }
  return harm(f, damage, p, target.part, way, target.how);
}
function popBolt(b) { if (b.pop) { b.pop(); return; } b.visible = false; flare({ pos: b.position, size: 1.1, life: .2, color: [9, 2.6, .8] }); flare({ pos: b.position, size: .2, grow: 5, kind: 2, life: .25, color: [3, .9, .3] }); sparks(b.position, 16, 4.5, { color: [8, 2, .5] }); }
// Everything a blast at `pos` reaches. Returns those it destroyed.
export function blast(pos, wide, damage) {
  const dead = []; dead.touched = 0; for (const b of bolts) if (b.visible && b.position.distanceTo(pos) < wide) { popBolt(b); dead.touched++; } for (const f of foes) { if (!f.alive || f.doomed) continue; const d = f.pos.distanceTo(pos) - f.r * .7; if (d >= wide) continue; dead.touched++; if (harm(f, damage * Math.min(1, 1.25 - Math.max(0, d) / wide), pos, 'blast', q.copy(f.pos).sub(pos).normalize())) dead.push(f); } jolt(pos, wide * 1.35, 5.5); return dead;
}
// ---- grenades: they fly to where the crosshair was, bounce off the real room where its shape is known, and go off beside
// whatever they reach, or when their time is up
const DROP = 5, further = () => shape.on ? 1.4 : 1, shellMat = painted({}, { color: new THREE.Color(.13, .15, .06), roughness: .5, metalness: .1 }), noseMat = painted({}, { color: new THREE.Color(.8, .52, .06), roughness: .32, metalness: .9 }), nades = Array.from({ length: 9 }, () => {
  const g = new THREE.Group(), a = new THREE.Mesh(new THREE.CylinderGeometry(.058, .058, .12, 18).rotateX(Math.PI / 2), shellMat), b = new THREE.Mesh(new THREE.SphereGeometry(.056, 18, 10, 0, 6.2832, 0, Math.PI / 2).rotateX(Math.PI / 2).translate(0, 0, .06), noseMat); g.add(a, b); Object.assign(g, { visible: false, v: V(), spin: V() }); stage.add(g); return g; });
// far: how far away the thing under the crosshair is. stopAt: how far away a person in its way is, or 0.
export function lob(from, far, arm, stopAt = 0) {
  const n = nades.find(o => !o.visible) ?? nades[0]; setRay(); aimRay.at(far, p); const time = p.distanceTo(from) / (arm.speed * further()); n.position.copy(from); n.v.copy(p).sub(from).divideScalar(time); n.v.y += DROP * time / 2; n.lookAt(q.copy(from).add(n.v)); n.spin.set(rand(-2, 2), rand(-1, 1), rand(4, 9)); Object.assign(n, { visible: true, t: 0, arm, stopAt, trail: 0, blink: 0, bit: false, told: { on: false } }); n.scale.setScalar(1); return n;
}
// The launcher's special: each grenade breaks into smaller ones, which fly apart and go off a moment later. wide, hurts: next to those of a whole one.
const BITS = { size: .62, wide: .66, hurts: .5, fuse: [.42, .72], flies: .17 };      // flies: seconds before they go off beside somebody
function goOff(n, events) {
  const { bit, arm } = n; n.visible = false; const at = n.position.clone(); if (at.length() < 1.8) at.setLength(1.8); explode(at, (bit ? .66 : 1.12) * further(), bit ? .6 : 1, bit ? 16 : 46); if (!bit) scorch(at); events.grenade(n.position, blast(n.position, arm.wide * further(), arm.body), arm, bit, n.told);
  if (bit || !arm.breaks) return; const wide = arm.wide * further(), near = foes.filter(f => f.alive && !f.doomed && !f.outside && f.pos.distanceTo(n.position) < wide * 2.4).sort((x, y) => x.pos.distanceTo(n.position) - y.pos.distanceTo(n.position));
  for (let i = 0, w = rand(0, 6.28); i < arm.breaks; i++, w += 6.283 / arm.breaks) {      // one to each of those who are near, the others anywhere
    const o = nades.find(x => !x.visible); if (!o) return; const fuse = rand(...BITS.fuse), f = near[i]; if (f) o.v.copy(f.pos).sub(n.position).divideScalar(fuse); else o.v.set(Math.cos(w), 0, Math.sin(w)).multiplyScalar(wide * rand(.7, 1.15) / fuse); o.v.y += DROP * fuse * .5; if (o.v.dot(at) < 0) o.v.multiplyScalar(.7);
    o.position.copy(n.position).addScaledVector(o.v, .03); o.spin.set(rand(-9, 9), rand(-9, 9), rand(-9, 9)); o.scale.setScalar(BITS.size); Object.assign(o, { visible: true, t: 0, stopAt: 0, trail: 0, blink: 0, bit: true, told: n.told, arm: { ...arm, wide: arm.wide * BITS.wide, body: arm.body * BITS.hurts, fuse } });
  }
}
function fly(n, dt, events) {
  n.t += dt; for (let left = dt; left > 0; left -= .012) {
    const h = Math.min(left, .012), at = n.position; n.v.y -= DROP * h; at.addScaledVector(n.v, h); const l = at.length(); if (n.stopAt && l > n.stopAt) { goOff(n, events); return; }
    if (!n.bit || n.t > BITS.flies) for (const f of foes) if (f.alive && !f.doomed) { const d = at.distanceTo(f.pos) - f.r; if (d < .22 || (d < n.arm.wide * .5 * further() && q.copy(f.pos).sub(at).dot(n.v) < 0)) { goOff(n, events); return; } }      // touching it, or just past it
    if (!shape.on) { if (l > 9) { goOff(n, events); return; } continue; }
    if (opening(q.copy(at).divideScalar(l || 1))) { if (l > 36) { goOff(n, events); return; } continue; }
    if (bounce(at, .07, n0)) { const into = n.v.dot(n0); if (into < 0) { const made = madeOf(q.copy(at).normalize()), [gives, holds] = bounces(made); n.v.addScaledVector(n0, -into); n.v.multiplyScalar(1 - .5 * holds).addScaledVector(n0, -into * (gives + .12)); n.spin.set(rand(-16, 16), rand(-16, 16), rand(-9, 9)).multiplyScalar(made === 'soft' ? .2 : 1); if (into < -.9) { if (made === 'soft' || made === 'cloth') events.muffled?.(at); else events.clank(at, -into); sparks(at, 4, 2.2, { life: .25, color: [7, 3.4, 1], push: n0.clone() }); } } }
  }
  if (n.t > n.arm.fuse) { goOff(n, events); return; }
  n.rotateX(n.spin.x * dt); n.rotateY(n.spin.y * dt); n.rotateZ(n.spin.z * dt); n.blink += dt * (3 + n.t * 9); if (n.blink % 1 < .5) flare({ pos: n.position, size: .34, once: true, hold: true, color: [3.4, 1.1, .12] }); n.trail -= dt;
  if (n.trail < 0) { n.trail = .022; puff(n.position, .17, { v: V(0, .15, 0), life: rand(.5, .8), alpha: .36, ember: n.t < .12 ? 1.4 : 0, tint: [.5, .49, .47], from: .45 }); }
}
// A drone that is done for. Mostly it loses an arm and falls, and goes off where it crashes; after a blast, or much more than it can take, it
// goes off at once. Once in a while that happens anyway.
const SUDDEN = .3, MUCH = 45; let say_ = {};
function kill(d, big = 1) {
  const b = d.blow, at = d.mesh.matrixWorld; d.mesh.updateMatrixWorld(); d.falls = !!b && b.part !== 'blast' && big <= 1 && d.hp > -MUCH && !force.kills && (big < 1 || Math.random() > SUDDEN); d.alive = d.mesh.visible = false;
  if (!d.falls) { explode(d.pos, big); wrecks.apart(at, wrecks.WHOLE, b?.dir, d.mind?.v, big); jolt(d.pos, 1.1 * unit(), 2.5 * big); return; }
  const o = wrecks.shotDown(at, b, d.mind?.v ?? V()); fireball(b.at, .95, { v: V(0, .2, 0) }); flare({ pos: b.at, size: 1.9, life: .12, color: [5, 2.6, .9] }); flare({ pos: b.at, size: 3.2, kind: 1, life: .16, color: [3, 1.3, .4] }); sparks(b.at, calm ? 10 : 26, 6.5, { fall: 7, drag: 1.4, life: rand(.4, .7), color: [9, 4.2, 1.1], push: b.dir.clone().multiplyScalar(1.5) }); say_.falling?.(o.p);
}
// Where one comes down: it goes off there, blackens what it hits, and throws about what is near.
const crashed = { clank: (at, hard) => say_.clank?.(at, hard), crash(at, hard) { const l = at.length(); if (l < 1.8) at.setLength(1.8); explode(at, .8); if (hard > 0) scorch(at); jolt(at, 1.1 * unit(), 2.5); say_.crash?.(at, hard); } };
// The airstrike: a missile comes down on every one of them. `landed` runs as each one hits, with the one it came for and whether a large one is done for.
const missiles = [];
export function airstrike(landed) {
  let n = 0; for (const d of foes) if (d.alive && !d.doomed) { if (!d.strong) d.doomed = 1; p.copy(d.pos); const a = p.clone().add(V(rand(-5, 5), 15, rand(-3, 3))).addScaledVector(p.clone().normalize(), 6); missiles.push({ d, t: -n * .13, life: .42, a, b: p.clone(), landed }); n++; }
  for (const b of bolts) if (b.visible) { b.visible = false; flare({ pos: b.position, size: .9, life: .2, color: [6, 2, .6] }); } if (!n) landed?.(); return n;
}
// Where a shot lands when it hits no one. The mark it leaves, and what flies off, go by what is there. On a person: light runs over them.
// small: how large next to a rifle's; heat: 1 when it glows for a while after. Returns the place; what it was is in `landed`.
const n0 = V(); export let landed = 'plain';
export function impact(onPerson, dist = 4.2, dir = null, small = 1, heat = 0) {
  setRay(dir); aimRay.at(dist, p); if (onPerson) { flare({ pos: p, size: .16 * dist, life: .12, kind: 1, turn: rand(0, 3), color: [7, 2.4, .5] }); flare({ pos: p, size: .018 * dist, grow: 4, kind: 2, life: .22, color: [4, 1.1, .15] }); sparks(p, 9, 3, { life: rand(.2, .45), fall: 3, color: [7, 2, .3], push: p.clone().normalize().multiplyScalar(-1.2) }); return p; }
  const d = aimRay.direction, k = shape.on ? Math.sqrt(dist / 4.2) : 1, loose = shape.on ? poke(d, dist, 1.5 + 1.1 * small, q) : null; if (loose) { landed = loose.made; p.copy(q); n0.copy(d).negate(); if (landed === 'metal') { sparks(p, calm ? 5 : 12, 4.5, { life: rand(.2, .45), fall: 6, color: [9, 4.6, 1.4], push: n0.clone().multiplyScalar(1.4) }); flare({ pos: p, size: .5, kind: 1, life: .08, turn: rand(0, 3), color: [6, 3.4, 1.4] }); } else if (landed === 'ice') splinter(p, n0.clone()); else if (landed === 'flesh') loose.owner.struck(p, d, small < 1); else burst(landed, p, n0, k, small * .7); return p; }
  landed = madeOf(d); if (landed === 'alive') { flare({ pos: p, size: .5 * k, life: .25, color: [1.2, .9, .5] }); return p; }      // a cat or a dog: nothing happens to it
  // Stuffing swells out towards the player.
  if (shape.on) { facing(d, n0); if (landed === 'soft') n0.addScaledVector(d, -.9).normalize(); } else guess(landed, d); burst(landed, p, n0, k, small); if (landed !== 'leaves') mark(landed, p, n0, small, heat, madeOf.lying);
  return p;
}

// Until the room is measured, which way a surface faces is guessed from what it is and whether it is above or below.
function guess(made, d) {
  if (made === 'ceiling') n0.set(0, -1, 0); else if (made === 'floor' || made === 'boards' || (made === 'wood' || made === 'stone') && d.y < -.48) n0.set(0, 1, 0); else if (made === 'soft') n0.set(-d.x, Math.max(-d.y, .1) + (d.y < -.3 ? .5 : 0), -d.z).normalize(); else if (made === 'plain') n0.copy(d).negate(); else n0.set(-d.x, 0, -d.z).normalize(); }
// An explosion close to something real breaks it, and leaves soot all round.
const blown = V();
export function scorch(at) {
  if (!shape.on) return; const d = s.copy(at).normalize(), far = reach(d); if (opening(d) || Math.abs(far - at.length()) > 2.4) return; const made = madeOf(d), lying = madeOf.lying, k = Math.sqrt(far / 4.2); facing(d, n0); blown.copy(d).multiplyScalar(far); blacken(blown, n0, 1.2 + far * .055); if (made === 'alive') return;
  if (made === 'soft') n0.addScaledVector(d, -.9).normalize(); burst(made, blown, n0, k * 1.25); if (made !== 'leaves') mark(made, blown, n0, made === 'glass' || made === 'screen' ? 1.3 : 1.9, .7, lying); }

const eye = V();
// One drone: it goes where its mind says, and shoots.
function pilot(d, dt, t, events) {
  const m = d.mesh, worn = 1 - d.hp / d.full; const h = Math.min(dt, .04); d.thrown -= dt; d.tipV.addScaledVector(d.tip, -95 * h).multiplyScalar(Math.exp(-h * 7.5)); d.tip.addScaledVector(d.tipV, h); if (d.tip.lengthSq() > 1.7) { d.tip.setLength(1.3); d.tipV.multiplyScalar(.4); } d.sore = Math.max(0, d.sore - dt * 7); const calmDown = !d.brain(d, dt, t); m.position.copy(d.pos); m.position.y += Math.sin(t * 2.3 + d.phase) * .06; m.lookAt(0, -.1, 0); m.rotateX(.14 + Math.sin(t * 1.7 + d.phase) * .05 + d.tip.x + d.lean.y); m.rotateY(d.tip.y); m.rotateZ(d.lean.x + d.tip.z + worn * Math.sin(t * 13 + d.phase) * .05); shade(m.position, .62);
  m.turn = t * 31;
  if (!calmDown && !d.doomed) d.fireIn -= dt; d.hot = !!d.charge;
  if (d.fireIn < 1 && !d.charge) { d.charge = 1; events.charge(d.pos); }      // the eye flares for a second: time to shoot it first
  const c = d.charge ? 1 - Math.max(0, d.fireIn) : 0, pulse = .75 + .25 * Math.sin(t * 5 + d.phase) + c * Math.random() * .4;
  m.eye.c.value.setRGB(5 + c * 7, .5 + c * 1.9, .08 + c * .6).multiplyScalar(pulse); m.glow.c.value.setRGB(3.6 + c * 5 + d.sore * 8, .7 + c * 1.5 + d.sore * 5, .08 + c * .4 + d.sore * 2.5).multiplyScalar(worn > .5 && Math.random() < .12 ? .1 : 1);
  m.updateMatrixWorld(); eye.set(0, -.035, .6).applyMatrix4(m.matrixWorld); flare({ pos: eye, size: .3 + c * c * .5, once: true, hold: true, color: [.7 + c * 1.5, .07 + c * .24, .01 + c * .04] }); if (c > .1) flare({ pos: eye, size: .6 + c * 1.3, kind: 1, once: true, hold: true, turn: t * .7, color: [2.2 * c, .42 * c, .08 * c] });
  if (worn > .3) { d.leak -= dt; if (d.leak < 0) { d.leak = worn > .6 ? .055 : .11; q.copy(m.position).add(r3(.12)); puff(q, rand(.3, .46), { v: V(rand(-.15, .15), rand(.3, .6), rand(-.1, .1)), life: rand(.7, 1.1), alpha: .55, ember: worn > .6 ? .8 : 0, tint: [.11, .105, .1], from: .4 }); if (worn > .6 && Math.random() < .4) sparks(q, 3, 2.4, { color: [6, 5, 4.4], life: .3 }); } }
  if (d.fireIn <= 0) {
    d.fireIn = d.fireEvery * rand(.8, 1.2) + 1; d.charge = 0; d.tipV.x -= 4.5;
    if (bolt(m.position, eye)) events.fire(d.pos);
  }
}
function incomingShots(dt, events) {
  // incoming shots: a hot core with a glow, a tail, and light that grows on the room as they close in
  let nearest = 99; boltLight.intensity = 0;
  for (const b of bolts) if (b.visible) {
    if (b.step) { b.step(dt, events); continue; } const l = b.position.length() - dt * b.speed; if (!b.near && l < .7 + b.speed * .24) { b.near = true; if (b.what !== 'burst') events.near(b.position); } if (l < .7) { b.visible = false; events.struck(yawTo(b.position), b.what); flare({ pos: b.position, size: 1.6 * Math.min(1, b.big * b.big), life: .16, color: [8, 2, .5] }); continue; } b.position.setLength(l); const f = .85 + Math.random() * .3;
    flare({ pos: b.position, size: .5 * f * b.big, once: true, hold: true, color: [5.5, 1.15, .22] }); q.copy(b.position).normalize(); s.copy(q).multiplyScalar(.75).add(b.position); flare({ pos: s, size: .3 * f * b.big, once: true, hold: true, color: [2.6, .5, .08] });
    b.dot -= dt; if (b.dot < 0) { b.dot = .03; s.copy(q).multiplyScalar(rand(.2, .7)).add(b.position); spark({ pos: s, v: r3(.5).addScaledVector(q, 1), life: rand(.2, .4), fall: 1, long: .05, wide: .008, color: [6, 1.4, .25] }); }
    if (b.what !== 'burst') shineAt(b.position, .5 + 1.2 / l, .5 * Math.min(1, 2.4 / l) * Math.min(1.6, b.big), 1, .26, .09, 1.5); if (l < nearest) { nearest = l; boltLight.position.copy(b.position); boltLight.intensity = 2.6 * f; }
  }
}
// events, with where they happen: { charge(place), fire(place), near(place), struck(yaw) }
export function step(dt, t, events) {
  say_ = events; discMat.uniforms.uTime.value = t % 100;
  cold.listen(events); for (const f of foes) if (f.alive && f.step) { const k = cold.tempo(f, dt); if (k) f.step(dt * k, t - f.lag, events); else f.still(dt, t, events); } for (const move of others) move(dt, t, events);
  for (const d of drones) if (d.alive && d.mesh) { const k = cold.tempo(d, dt); if (k) pilot(d, dt * k, t - d.lag, events); else d.still(dt, t, events); }
  incomingShots(dt, events);
  for (const n of nades) if (n.visible) fly(n, dt, events);
  for (const o of flashes) { o.t += dt; const k = 1 - o.t / .24; if (o.t > 0 && k > 0) shineAt(o.pos, .3, o.k * k * (calm ? .5 : 1), .62, .56, 1, 1.5); }
  for (let i = rays.length; i--;) { const o = rays[i], k = 1 - o.t / .22; o.t += dt; if (k <= 0) { rays.splice(i, 1); continue; } shineAt(o.a, .45, .4 * k, .3, .85, 1, 1.8); shineAt(o.b, .4, .6 * k, .45, .9, 1, 1.8); }
  for (let i = missiles.length; i--;) {
    const m = missiles[i]; m.t += dt; if (m.t < 0) continue; const k = m.t / m.life, d = m.d; if (d.alive) m.b.copy(d.pos); q.copy(m.a).lerp(m.b, Math.min(1, k * k * .35 + k * .65)); flare({ pos: q, size: 1.1, once: true, hold: true, color: [9, 5, 2] }); if (!m.was) m.was = q.clone();
    for (let j = 0; j < 3; j++) { s.copy(m.was).lerp(q, j / 3); puff(s, .5, { life: rand(.6, 1), alpha: .55, ember: 1.2, tint: [.4, .38, .36], from: .35 }); } spark({ pos: q, v: q.clone().sub(m.was).divideScalar(Math.max(dt, .004)).multiplyScalar(.3), life: .12, fall: 0, long: .09, wide: .03, color: [12, 7, 3] }); m.was.copy(q);
    if (k >= 1) { let dead = false; missiles.splice(i, 1); if (d.alive) { if (d.doomed) { if (d.iced > 0) crumble(d); else { if (d.struck) explode(m.b, 1.1); d.die(1.3); } } else { explode(m.b, 1.3); dead = d.hurt(400, m.b, 'blast'); } } m.landed?.(d, dead); }
  }
  wrecks.step(dt, crashed); wrecks.begin(); for (const d of drones) if (d.alive && d.mesh) wrecks.show(d); for (const d of friends) wrecks.show(d, wrecks.FRIEND); wrecks.draw(); wrecks.end();
  // light from the explosions, on drones, gun and the room itself
  boomLight.intensity = 0; let bright = 0;
  for (let i = booms.length; i--;) { const b = booms[i]; b.t += dt; const k = (b.t < .05 ? 1.25 : Math.exp(-(b.t - .05) * 6.2) * (.85 + Math.random() * .3)) * b.big; if (b.t > .9) { booms.splice(i, 1); continue; } if (shape.on) glow(b.pos, Math.min(2, 1.8 * k) * b.light, 1, .52, .2); else { onScreen(b.pos, s); if (s.z > 0) lamp(s.x, s.y, .6, 1.5 * k, 1, .56, .24); else lamp(s.x > .5 ? 1.2 : -.2, .5, 1, .8 * k, 1, .54, .22); } if (k > bright) { bright = k; boomLight.position.copy(b.pos); boomLight.intensity = 26 * k; } }
  boom = bright; cold.step(dt); stepEffects(dt); stepMarks(dt);
}
export const blastGlow = () => boom;
// Shows one of everything for a single picture while the game loads, so the phone has it all prepared and nothing stutters the first time.
export function rehearse(on) {
  for (const m of [...bolts, ...nades]) { m.visible = on; m.position.set(0, 0, -6); } for (const o of thrown) o.rehearse(on); if (!on) { reset(); return; } wrecks.rehearse(); explode(V(0, 0, -6)); flame(V(0, 0, -5), .3, 1, V()); mark('wall', V(0, 0, -4), V(0, 0, 1)); burst('soft', V(0, 0, -4), V(0, 0, 1)); stepMarks(.02); tracer(V(0, 0, -1), V(0, 0, -5), 95); puff(V(0, 0, -5), 1); beam(V(.3, -.3, -1), V(0, 0, -6)); boomLight.intensity = boltLight.intensity = 1; stepEffects(.02);
}
// The same for what is only seen in a room that has been measured.
export function rehearseRoom() { const at = V(0, 0, -4), n = V(0, 0, 1); mark('wall', at, n); blacken(at, n, .5); rime(at, n, .5); burst('soft', at, n); arc(V(-.3, -.3, -1), at); cold.rehearse(true); explode(V(0, 0, -6)); stepMarks(.02); stepEffects(.02); }
// Everything the radar and the arrows show, with angles from where the player looks: 0 ahead, clockwise. `edge`: for a drone outside
// the view, the way to it on the screen, 0 up, clockwise; null when it is in view. The same lists are filled again for every picture.
export const contacts = [], incoming = []; const spare = [];
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), item = () => spare.pop() ?? { angle: 0, dist: 0, hot: false, edge: null };
// sonar: seconds since the radar last looked, when it only does that now and then (battle.js); far: how far it reaches.
export const SWEEP = .9;
export function survey(t, sonar = null, far = 9) {
  spare.push(...contacts, ...incoming); contacts.length = incoming.length = 0; const h = yaw();
  if (sonar !== null) {
    for (const d of foes) {
      if (!d.alive || d.doomed) { d.echo = null; continue; } const l = d.pos.length(), unseen = d.cloak > .5; if (sonar < (d.heard ?? 9)) d.pinged = false; d.heard = sonar; if (!d.pinged && sonar / SWEEP * far > Math.min(l, far * .98)) { d.pinged = true; if (!unseen) d.echo = { yaw: yawTo(d.pos), dist: l, at: t }; }
      const e = d.echo, k = e ? 1 - (t - e.at) / 2.8 : 0; if (k > 0 || d.hot) { const o = item(); o.angle = wrap(h - (d.hot ? yawTo(d.pos) : e.yaw)); o.dist = d.hot ? l : e.dist; o.hot = d.hot; o.big = !!d.strong; o.alpha = d.hot ? 1 : k; q.copy(d.pos).applyMatrix4(lens.matrixWorldInverse); o.edge = !d.hot || q.z < 0 && Math.abs(q.y / -q.z) < view.y && Math.abs(q.x / -q.z) < view.x ? null : Math.atan2(q.x, q.z > 0 ? q.y * .3 : q.y); contacts.push(o); } }
    for (const b of bolts) if (b.visible) { const o = item(); o.angle = wrap(h - yawTo(b.position)); o.dist = b.position.length(); incoming.push(o); } return;
  }
  for (const d of foes) if (d.alive && !d.doomed && !(d.cloak > .5)) { const o = item(); o.alpha = 1; o.angle = wrap(h - yawTo(d.pos)); o.dist = d.pos.length(); o.hot = d.hot; o.big = d.kind === 'heavy' || d.strong; q.copy(d.pos).applyMatrix4(lens.matrixWorldInverse); o.edge = q.z < 0 && Math.abs(q.y / -q.z) < view.y && Math.abs(q.x / -q.z) < view.x ? null : Math.atan2(q.x, q.z > 0 ? q.y * .3 : q.y); contacts.push(o); }
  for (const b of bolts) if (b.visible) { const o = item(); o.angle = wrap(h - yawTo(b.position)); o.dist = b.position.length(); incoming.push(o); }
}
export const bearing = a => wrap(yaw() - a);
// Is anything further away than `dist` near this part of the screen? Then the person there has to be cut out to hide it.
const inBox = (pos, r, x0, y0, x1, y1, dist) => { if (pos.length() < dist) return false; onScreen(pos, s); if (s.z < 0) return false; const m = r / s.z / view.y / 2; return s.x > x0 - m / lens.aspect && s.x < x1 + m / lens.aspect && s.y > y0 - m && s.y < y1 + m; };
export function behind(x0, y0, x1, y1, dist) {
  for (const d of foes) if (d.alive && inBox(d.pos, d.size, x0, y0, x1, y1, dist)) return true; for (const b of booms) if (inBox(b.pos, 1.7, x0, y0, x1, y1, dist)) return true;
  for (const b of bolts) if (b.visible && inBox(b.position, .4, x0, y0, x1, y1, dist)) return true; for (const o of wrecks.parts) if (o.mask && (o.awake || o.age < 4) && inBox(o.p, .5, x0, y0, x1, y1, dist)) return true; if (thrown.some(o => o.some((p, r) => inBox(p, r, x0, y0, x1, y1, dist)))) return true; return marksBehind(x0, y0, x1, y1, dist);
}
