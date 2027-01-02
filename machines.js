// What the bulwark (bulwark.js) and the bomber with its bombs (bomber.js) have in common: their model, whose parts are moved by bones, the two
// pictures they are painted with, how they fly, and what becomes of them when they are shot down. The model comes from art-source/machines.
import * as THREE from './vendor/three.module.js';
import { stage, painted, pictureOf, model, calm } from './scene.js';
import { Foe, foes, others, force, explode, scorch, jolt } from './world.js';
import { stay } from './foes.js';
import { body, sized, free, roll, among, unit, pace, touched, FALLS } from './bodies.js';
import { whirl } from './wrecks.js';
import * as cold from './cold.js';
import { shade } from './film.js';
import { flare, puff, sparks, rand } from './effects.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0), Z = V(0, 0, 1);
const a = V(), b = V(), c = V(), s = V(), q = new THREE.Quaternion(), r = new THREE.Quaternion(), m = new THREE.Matrix4(), M = new THREE.Matrix4(), e1 = new THREE.Quaternion();
const clamp = (x, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, x)), soft = (dt, k) => 1 - Math.exp(-dt * k);

// ---- Rules, easy to change
const SUDDEN = .25, MUCH = 60;      // how often one goes off at once when it is shot down, and how much more than it can take does that anyway
const LIES = [5, 8];                // seconds its parts lie about

// ---- how they look. One picture has their colour, and in its fourth channel from a half to 1 how metallic it is; the other has the bumps and how rough it is.
// uLamps: the colours of what shines on them; each point says which of these it has, 0 for none. uHot: burnt, with glowing edges, or below 0.
const BONES = 8, LAMPS = 6;
const LOOK = { id: 9, matter: 'metalnessFactor = clamp(diffuseColor.a * 2. - 1., 0., 1.); ' + cold.FROST.matter, vertex: `uniform vec3 uLamps[${LAMPS}]; varying vec4 vLamp;\n`, late: 'vLamp = bones.w > .5 ? vec4(uLamps[int(bones.w + .5)], 1.) : vec4(0.); ',
  pars: 'varying vec3 vWall; varying vec4 vLamp; uniform float uHot;\n' + cold.FROST.pars,
  code: cold.FROST.code + `
  if (uHot > -.5) { float g = cn(vWall * 19.) * .6 + cn(vWall * 43.) * .4, k = smoothstep(.66, .24, g + (1. - uHot) * .8); diffuseColor.rgb *= .14 + .5 * g; totalEmissiveRadiance += vec3(5.5, 1., .09) * k * k; }`,
  end: cold.FROST.end + '\n  if (vLamp.a > .5) { float f = max(0., dot(geometryNormal, geometryViewDir)); outgoingLight = vLamp.rgb * (.35 + .9 * f * f); }' };
const still = () => { const o = new Float32Array(BONES * 12); for (let i = 0; i < BONES; i++) o[i * 12] = o[i * 12 + 5] = o[i * 12 + 10] = 1; return o; };
export let kit = null;
export function coat(chill) {
  const u = { uBones: { value: still() }, uLamps: { value: Array.from({ length: LAMPS }, () => V(.02, .02, .02)) }, uHot: { value: -1 }, uCold: chill }, { uBones, ...rest } = u;
  return { u, material: painted({ base: kit.base, normal: kit.normal }, { skin: { uBones }, look: { ...LOOK, uniforms: rest } }) };
}
let loading = null; export const load = () => loading ??= Promise.all([model('machines-2.bin'), pictureOf('machines', 'mach_c', { color: true }), pictureOf('machines', 'mach_n')]).then(([g, base, normal]) => {
  kit = { base, normal, parts: g.parts, mark: g.info.mark, hinge: {}, bone: {}, piece: {} };
  for (const { name, bones, hinge } of g.info.meshes) { kit.bone[name] = Object.fromEntries(bones.map((n, i) => [n, i])); kit.hinge[name] = hinge.map(h => V(...h)); kit.piece[name] = Object.fromEntries(bones.map((n, i) => [n, slice(g.parts[name], i)])); }
  for (const o of bits) { const { u, material } = coat({ value: new THREE.Vector4(0, 0, 6, 0) }); o.u = u; o.mesh = new THREE.Mesh(g.parts.bomb, material); o.mesh.visible = o.mesh.matrixAutoUpdate = o.mesh.matrixWorldAutoUpdate = o.mesh.frustumCulled = false; stage.add(o.mesh); }
});
// What moves with one bone, as a shape of its own.
function slice(g, bone) {
  const at = g.attributes.bones, from = g.index.array, list = []; for (let i = 0; i < from.length; i += 3) if (at.getX(from[i]) === bone) list.push(from[i], from[i + 1], from[i + 2]);
  const o = new THREE.BufferGeometry(); for (const k in g.attributes) o.setAttribute(k, g.attributes[k]); o.setIndex(new THREE.BufferAttribute(Uint16Array.from(list), 1)); const box = new THREE.Box3(); for (const i of list) box.expandByPoint(a.fromBufferAttribute(g.attributes.position, i)); o.userData = { home: box.getCenter(V()), half: box.getSize(V()).multiplyScalar(.5) }; return o;
}
// Turns one bone round its hinge. u: uBones, k: which bone, turn: a quaternion, size: how large that part is.
export function bend(u, k, turn, hinge, size = 1) {
  const t = m.makeRotationFromQuaternion(turn).elements, o = u.value, i = k * 12, { x, y, z } = hinge; for (let n = 0; n < 3; n++) { const p = t[n] * size, v = t[n + 4] * size, w = t[n + 8] * size; o[i + n * 4] = p; o[i + n * 4 + 1] = v; o[i + n * 4 + 2] = w; o[i + n * 4 + 3] = hinge.getComponent(n) - p * x - v * y - w * z; }
}
const boneOf = (u, k) => { const o = u.value, i = k * 12; return M.set(o[i], o[i + 1], o[i + 2], o[i + 3], o[i + 4], o[i + 5], o[i + 6], o[i + 7], o[i + 8], o[i + 9], o[i + 10], o[i + 11], 0, 0, 0, 1); };

// ---- parts that have come off
const bits = among(Array.from({ length: 12 }, () => body({ made: 'metal', home: V(), big: 1, left: 0, life: 1, smoke: 0 }))); let next = 0;
const rid = o => { o.left = 0; o.loose = o.awake = false; if (o.mesh) o.mesh.visible = false; };
// geometry: from kit.piece. at: where it was, as a matrix. v: how fast, spin: how quickly it turns, in radians a second at most.
function fling(geometry, at, v, spin) {
  const o = bits[next++ % bits.length], { home, half } = geometry.userData; at.decompose(o.p, o.q, s); if (s.x < .05 * unit()) return; o.big = s.x; o.home.copy(home); o.p.copy(home).applyMatrix4(at); sized(free(o), ...half.clone().multiplyScalar(s.x * .88).max(a.setScalar(.012 * unit())).toArray()); o.v.copy(v); o.w.set(rand(-spin, spin), rand(-spin, spin), rand(-spin, spin)); o.mesh.geometry = geometry; o.mesh.visible = true; o.left = o.life = rand(...LIES); o.smoke = 0;
}
function drift(o, dt, events) {
  const U = unit(), hard = o.awake ? roll(o, dt) : 0; o.left -= dt; if (o.lost > .4 || o.left <= 0) { rid(o); return; } if (hard > 1.1 * U && o.knocks++ < 3) { events.clank?.(o.p, hard / U); sparks(o.p, 5, 2.4, { life: .3, color: [7, 3.4, 1], push: touched.n.clone() }); }
  const t = o.life - o.left, k = clamp(1 - t / 2.6); o.u.uHot.value = k * .95; if (k > 0 && (o.smoke -= dt) < 0) { o.smoke = calm ? .14 : Math.min(.06 + .08 * (1 - k), .3 / (o.v.length() + .01)); puff(o.p, rand(.09, .15) * U, { v: V(rand(-.03, .03), .09, rand(-.03, .03)).multiplyScalar(U), life: rand(.5, 1), alpha: .15 + .4 * k, ember: Math.max(0, k * 2 - 1) * 1.4, tint: [.13, .12, .115], from: .5 }); }
  o.mesh.matrixWorld.copy(o.mesh.matrix.compose(o.p, o.q, s.setScalar(o.big * Math.min(1, o.left / .5))).multiply(M.makeTranslation(-o.home.x, -o.home.y, -o.home.z)));
}

// ---- one of them
export class Machine extends Foe {
  v = V(); goal = V(); lean = { x: 0, y: 0 }; tip = V(); tipV = V(); wreck = body({ spring: .6 }); turned = 0; inverse = new THREE.Matrix4(); local = new THREE.Ray(); falls = false; main = 'body'; blades = 0; rolls = 0;
  // which: its name in the model. scale: its size next to that, whose units are real metres
  constructor(which, scale) { super(); this.which = which; this.scale = scale; }
  build() { const { u, material } = coat(this.chill); this.u = u; this.mesh = new THREE.Mesh(kit.parts[this.which], material); this.mesh.visible = false; stage.add(this.mesh); }
  get hinge() { return kit.hinge[this.which]; }
  // door: where it comes from, see foes.js
  begin(door, hp) {
    cold.warm(this); const U = unit(); Object.assign(this, { door, alive: true, doomed: 0, broken: false, hp, full: hp, sore: 0, t: 0, hot: false, thrown: 0, falls: false, leak: 0, phase: rand(0, 6), blades: 0, rolls: 0 }); this.size = .34 * U * this.scale; this.skin = .03 * U; this.lean.x = this.lean.y = 0; this.tip.set(0, 0, 0); this.tipV.set(0, 0, 0); this.u.uHot.value = -1;
    this.pos.copy(door.from); this.v.copy(door.n).multiplyScalar(.55 * U); this.mesh.visible = true; return this;
  }
  lamp(i, x, y, z) { this.u.uLamps.value[i].set(x, y, z); }
  point(out) { const p = this.mesh.geometry.attributes.position; return out.fromBufferAttribute(p, Math.floor(Math.random() * p.count)).applyMatrix4(this.mesh.matrixWorld); }

  // ---- flying. Towards `goal` like something with weight, out of the way of the others, with all of it in front of walls and furniture.
  // r, tall: how much room it needs, see foes.js; near: how close it may come; free: false while it is still in a hole
  flies(dt, pull, holds, most, r, tall, near, free = true) {
    const U = unit(), v = this.v; a.copy(this.goal).sub(this.pos).multiplyScalar(pull).addScaledVector(v, -holds); if (free) for (const o of foes) { if (o === this || !o.alive || !(o.brain || o instanceof Machine)) continue; b.copy(this.pos).sub(o.pos); const l = b.length() || 1, room = r + o.r * .9; if (l < room) a.addScaledVector(b, (room - l) * 12 / l); }
    v.addScaledVector(a, dt); this.thrown -= dt; const top = this.thrown > 0 ? 4 * U : most * U; if (v.lengthSq() > top * top) v.setLength(top); this.pos.addScaledVector(v, dt); if (free) stay(this.pos, v, r, tall, dt, near * U);
  }
  // Upright and facing the player, or `to`; leaning the way it flies, and knocked about by what hits it.
  stands(dt, t, to = null, bank = 1) {
    const U = unit(), x = this.mesh, h = Math.min(dt, .04), l = this.pos.length() || 1; this.tipV.addScaledVector(this.tip, -80 * h).multiplyScalar(Math.exp(-h * 6.5)); this.tip.addScaledVector(this.tipV, h); if (this.tip.lengthSq() > 1.4) { this.tip.setLength(1.18); this.tipV.multiplyScalar(.4); }
    c.copy(this.pos).divideScalar(l); b.crossVectors(c, UP).normalize(); this.lean.x += (clamp(this.v.dot(b) / U * .42 * bank, -.7, .7) - this.lean.x) * soft(dt, 5); this.lean.y += (clamp(this.v.dot(c) / U * .22, -.4, .4) - this.lean.y) * soft(dt, 5);
    x.position.copy(this.pos); x.position.y += Math.sin(t * 2.1 + this.phase) * .016 * U; x.scale.setScalar(U * this.scale); if (to) { a.copy(x.position).add(to); x.lookAt(a); } else x.lookAt(0, 0, 0); x.rotateX(this.lean.y + this.tip.x); x.rotateY(this.tip.y); x.rotateZ(this.lean.x + this.tip.z + this.rolls); this.settle(); shade(x.position, this.r * .8);
  }
  settle() { this.mesh.updateMatrixWorld(true); this.inverse.copy(this.mesh.matrixWorld).invert(); }
  // The fans: [x, y, z, how large, how far it is tilted] for each, and the bone of the first. speed: how fast they go; fast ones are only seen as a disc.
  fans(list, first, dt, speed = 1) {
    this.blades += dt * 34 * speed; const blur = speed > .5; list.forEach(([x, y, z, R, tilt], i) => { r.setFromAxisAngle(Z, tilt); q.copy(r).multiply(e1.setFromAxisAngle(UP, (i ? -1 : 1) * this.blades)).multiply(r.invert()); bend(this.u.uBones, first + i, q, this.hinge[first + i], blur ? .004 : 1); if (blur) { r.invert(); whirl(M.compose(a.set(x, y + .004, z), r, s.setScalar(1)).premultiply(this.mesh.matrixWorld), R); } });
  }
  push(way, k) { this.v.addScaledVector(way, k); this.thrown = .5; this.tilt(way, k * 1.1); }
  tilt(way, k, at = null) { if (at) b.copy(at).sub(this.pos).divideScalar(this.size); else b.set(0, .5, 0); this.tipV.addScaledVector(b.cross(way).applyQuaternion(e1.copy(this.mesh.quaternion).invert()), k); }
  // What a shot that got through to it does.
  takes(damage) {
    const B = this.blow, k = Math.min(2, damage / 30); if (B && B.part !== 'blast') { this.v.addScaledVector(B.dir, .2 * unit() * k); this.tilt(B.dir, 5 * k, B.at); } this.hp -= damage; this.sore = 1; if (this.hp > 0) return false; this.die(B?.part === 'blast' ? 1.1 : 1); return true;
  }
  // Smoke and sparks out of it when it is badly hit.
  leaks(dt) { const worn = 1 - this.hp / this.full, U = unit(); if (worn < .35 || (this.leak -= dt) > 0) return; this.leak = worn > .65 ? .06 : .12; this.point(a); puff(a, rand(.1, .16) * U, { v: V(rand(-.05, .05), rand(.1, .2), rand(-.05, .05)).multiplyScalar(U), life: rand(.7, 1.1), alpha: .5, ember: worn > .65 ? .8 : 0, tint: [.11, .105, .1], from: .4 }); if (worn > .65 && Math.random() < .4) sparks(a, 3, 2.4, { color: [6, 5, 4.4], life: .3 }); }
  gone() { super.gone(); this.falls = false; this.hot = false; }
  frozen(down, dt) { const x = this.mesh; x.position.y += down; if (down) { x.rotateX(dt * 1.5); x.rotateZ(dt * .8); } this.settle(); this.dark(); shade(x.position, this.r * .8); }
  dark() { for (const l of this.u.uLamps.value) l.set(.03, .035, .04); }

  // ---- shot down. Mostly a fan tears off and it spins to the floor, and breaks there; after a blast it breaks at once.
  die(big) {
    const B = this.blow, falls = !!B && B.part !== 'blast' && big <= 1 && this.hp > -MUCH && !force.kills && !this.doomed && Math.random() > SUDDEN; this.gone(); if (!falls) { this.breaks(big, B?.dir); return; }
    const U = unit(), o = this.wreck, g = this.mesh.geometry, h = g.boundingBox ?? (g.computeBoundingBox(), g.boundingBox); this.falls = this.mesh.visible = true; this.mesh.matrixWorld.decompose(o.p, o.q, s); h.getSize(a).multiplyScalar(.5 * s.x); sized(free(o), a.x * .7, a.y * .7, a.z * .8); o.v.copy(this.v).addScaledVector(B.dir, U * .6); o.v.y += U * .5; this.whirls = (Math.random() < .5 ? -1 : 1) * rand(6.5, 9.5); o.w.set(rand(-1, 1), this.whirls * .5, rand(-1, 1)); this.reel = 0; this.trail = 0; this.lift = 1;
    flare({ pos: B.at, size: .55 * U, life: .12, color: [5, 2.6, .9] }); flare({ pos: B.at, size: .9 * U, kind: 1, life: .16, color: [3, 1.3, .4] }); sparks(B.at, calm ? 10 : 26, 6.5, { fall: 7, drag: 1.4, life: rand(.4, .7), color: [9, 4.2, 1.1] });
  }
  fall(dt, events) {
    const U = unit(), o = this.wreck; this.reel += dt; this.lift = Math.max(0, this.lift - dt * .9); a.set(0, 1, 0).applyQuaternion(o.q); o.v.addScaledVector(a, FALLS * U * .75 * this.lift * dt); o.w.addScaledVector(a, (this.whirls * Math.min(1, this.lift * 1.6) - o.w.dot(a)) * soft(dt, 7)).addScaledVector(b.set(0, 0, this.which === 'bomber' ? 1 : -1).applyQuaternion(o.q), 6 * this.lift * dt); const met = o.awake ? roll(o, dt) : 0, hard = met > (this.reel < .5 ? 2.4 : touched.n.y < .5 ? 1.5 : .3) * U ? met : 0, x = this.mesh; x.position.copy(o.p); x.quaternion.copy(o.q); this.pos.copy(o.p); this.settle(); this.tumbles(dt);
    flare({ pos: o.p, size: rand(.14, .24) * U, once: true, hold: true, color: [3.4, 1.15, .2] }); if ((this.trail -= dt) < 0) { this.trail = calm ? .07 : .034; puff(o.p, rand(.14, .2) * U, { v: V(rand(-.05, .05), rand(.08, .16), rand(-.05, .05)).multiplyScalar(U), life: rand(.55, .95), alpha: .5, ember: 1.5, tint: [.1, .095, .09], from: .5 }); if (Math.random() < .3) sparks(o.p, 3, 2.6, { life: rand(.2, .5), fall: 7, color: [8, 3.6, 1] }); }
    if (!(hard > 0) && o.lost < .3 && this.reel < 2.6 && o.awake) return; if (this.pos.length() < 1.8) this.pos.setLength(1.8); this.breaks(.9, null, hard > 0); events.crash?.(this.pos, hard);
  }
  // It goes up, and what is left of it flies about.
  breaks(big, way = null, lands = false) {
    const U = unit(), at = this.pos.clone(), k = pace(6.5); this.falls = this.mesh.visible = false; this.wreck.loose = this.wreck.awake = false; explode(at, big); if (lands) scorch(at); jolt(at, 1.1 * U, 2.5 * big); this.mesh.updateMatrixWorld(true);
    for (const [name, bone] of Object.entries(kit.bone[this.which])) { const g = kit.piece[this.which][name]; if (!g.index.count || this.lacks?.(name)) continue; a.copy(g.userData.home).applyMatrix4(boneOf(this.u.uBones, bone).premultiply(this.mesh.matrixWorld)); b.copy(a).sub(at); if (b.lengthSq() < .002 * U) b.set(rand(-.3, .3), rand(0, .3), rand(-.3, .3)); b.normalize().multiplyScalar(rand(1.6, 3.2) * big).add(a.set(rand(-.5, .5), rand(.6, 1.9), rand(-.5, .5))); if (way) b.addScaledVector(way, rand(.5, 1.6)); b.multiplyScalar(k).addScaledVector(this.v, .4); fling(g, M, b, bone ? 15 : 6); }
  }
}
others.push((dt, t, events) => { for (const f of foes) if (f instanceof Machine && f.falls && !f.alive) f.fall(dt, events); for (const o of bits) if (o.left > 0) drift(o, dt, events); });
export const clear = () => { for (const o of bits) rid(o); };
// All of it once, out of sight, before the level starts.
export function rehearse(on) { if (!kit) return; if (!on) { clear(); return; } const o = bits[0]; o.mesh.geometry = kit.parts.bomb; o.mesh.visible = true; o.mesh.matrixWorld.copy(o.mesh.matrix.makeTranslation(0, 0, -6)); }
export const peek = () => bits;      // for tests
