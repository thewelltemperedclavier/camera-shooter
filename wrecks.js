// The drones, drawn all together: each of their parts in one go, however many there are. And what is left when machines are destroyed.
// A drone that is shot down loses an arm, spins to the floor and breaks there. Its parts lie about for a while, and jump when they are
// shot or when something goes off next to them.
import * as THREE from './vendor/three.module.js';
import { stage, lens, painted, calm, HOT } from './scene.js';
import { body, sized, free, roll, among, pace, unit, touched, FALLS } from './bodies.js';
import { view } from './film.js';
import * as cold from './cold.js';
import { puff, flare, sparks, rand } from './effects.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), a = V(), b = V(), c = V(), s = V(), M = new THREE.Matrix4(), R = new THREE.Matrix4(), W = new THREE.Matrix4();

// ---- Rules, easy to change
const LIES = [8, 13];            // seconds its parts lie about
const SINKS = .8, FAILS = .95;   // how much of its weight the other three fans carry at first, and how fast they give up
const DRAWN = 22, FLYING = 8;    // how many of each part are drawn at most, and how many drones in the air

// ---- drawing. Bits say which parts: 1 the hull, then 2, 4, 8 and 16 for its arms
export const PARTS = ['body', 'arm0', 'arm1', 'arm2', 'arm3'], WHOLE = 31; let size = 1, ducts = [], all = [], kit = null; const boxes = [], frames = {};
export function load(g, maps, at, disc, blur, big) {
  size = big; const look = painted(maps, { ...cold.frostedMany, heat: 'many' }), often = x => { x.setUsage(THREE.DynamicDrawUsage); return x; };
  const many = (geo, mat, n) => { const m = new THREE.InstancedMesh(geo, mat, n); m.most = n; m.n = 0; m.count = 0; m.visible = m.frustumCulled = false; often(m.instanceMatrix); stage.add(m); all.push(m); return m; };
  const worn = (geo, n) => { const m = many(geo, look, n); geo.setAttribute('cold', m.cold = often(new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4))); geo.setAttribute('heat', m.heat = often(new THREE.InstancedBufferAttribute(new Float32Array(n), 1))); return m; };      // each copy with its own frost and its own burns
  const lit = geo => { const m = many(geo, new THREE.ShaderMaterial(HOT), FLYING); m.instanceColor = often(new THREE.InstancedBufferAttribute(new Float32Array(FLYING * 3), 3)); return m; };
  kit = { parts: PARTS.map(n => worn(g[n], DRAWN)), rotor: worn(g.rotor, DRAWN * 4), disc: many(disc, blur, FLYING * 8), eye: lit(g.eye), glow: lit(g.glow) }; kit.disc.renderOrder = 2;
  PARTS.forEach((n, i) => { g[n].computeBoundingBox(); boxes[i] = g[n].boundingBox; }); ducts = boxes.slice(1).map(x => { x.getCenter(a); return at.reduce((u, v) => Math.hypot(a.x - u[0], a.z - u[2]) < Math.hypot(a.x - v[0], a.z - v[2]) ? u : v); });      // each arm with the fan that turns in it
}
const sees = (p, r) => { c.copy(p).applyMatrix4(lens.matrixWorldInverse); const z = r - c.z; return z > 0 && Math.abs(c.x) < z * (view.x * 1.1 + .2) + r * 1.5 && Math.abs(c.y) < z * (view.y * 1.1 + .2) + r * 1.5; };      // with room to spare, as the phone may turn before it is drawn
function put(m, at, heat = -1, chill = null) { const i = m.n; if (i >= m.most) return; m.n++; m.setMatrixAt(i, at); if (!m.heat) return; m.heat.array[i] = heat; chill ? m.cold.setXYZW(i, chill.x, chill.y, chill.z, chill.w) : m.cold.setXYZW(i, 0, 0, 6, 0); }
const shine = (m, at, k) => { if (m.n < m.most) { m.instanceColor.setXYZ(m.n, k.r, k.g, k.b); put(m, at); } };
// The fans of some arms. turn: how far round each is; blur: whether they spin so fast that only a disc is seen.
function fans(mask, at, turn, blur, heat, chill) { for (let i = 0; i < 4; i++) if (mask >> i + 1 & 1) { const [x, y, z] = ducts[i]; put(kit.rotor, R.makeRotationY(turn * (i % 3 ? 1 : -1) * (1 + i * .07)).setPosition(x, y, z).premultiply(at), heat, chill); if (blur) put(kit.disc, R.makeTranslation(x, y + .012, z).premultiply(at)); } }
// A drone in the air. Each picture starts with begin() and ends with end(). heat: FRIEND for one on the player's side, which is painted differently (scene.js).
export const FRIEND = -2;
export function show(d, heat = -1) { const m = d.mesh; if (!m.visible || !sees(m.position, size)) return; const at = m.matrixWorld, f = d.chill.value; for (const p of kit.parts) put(p, at, heat, f); fans(WHOLE, at, m.turn, !(d.iced > 0), heat, f); shine(kit.eye, at, m.eye.c.value); shine(kit.glow, at, m.glow.c.value); }
// The same for the fans of other machines (machines.js). at: a matrix with the middle of one and how it lies; R: how large it is.
const whirls = Array.from({ length: 12 }, () => new THREE.Matrix4()); let whirlN = 0;
export function whirl(at, R) { if (whirlN < whirls.length) whirls[whirlN++].copy(at).scale(s.setScalar(R / .245)); }
export function begin() { for (const m of all) m.n = 0; }
export function end() { for (const m of all) { m.count = m.n; m.visible = m.n > 0; if (!m.n) continue; m.instanceMatrix.needsUpdate = true; if (m.heat) m.heat.needsUpdate = m.cold.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; } }

// ---- parts that have come loose: each is one thing, made of one part or of several that still hold together
export const parts = among(Array.from({ length: 18 }, () => body({ made: 'metal', mask: 0, heat: 0, left: 0, smoke: 0, falls: false, hit: false, lift: 0, turn: 0, tips: V(), spins: 1 })));
const frame = mask => frames[mask] ??= (() => { const x = new THREE.Box3(); boxes.forEach((q, i) => { if (mask >> i & 1) x.union(q); }); return { home: x.getCenter(V()), half: x.getSize(V()).multiplyScalar(.5) }; })();
const drop = o => { o.mask = 0; o.loose = o.awake = o.falls = false; };
function part(mask, at) {
  let o = null; for (const x of parts) if (!x.mask) { o = x; break; } if (!o) for (const x of parts) if (!x.falls && (!o || x.left < o.left)) o = x; if (!o) return null;
  const { home, half } = frame(mask); at.decompose(o.p, o.q, s); o.p.copy(home).applyMatrix4(at); sized(free(o), half.x * size * .9, Math.max(.05, half.y * size), half.z * size * .9); o.v.set(0, 0, 0); o.w.set(0, 0, 0); return Object.assign(o, { mask, heat: 1, left: rand(...LIES), smoke: 0, smokes: rand(1.2, 2.6), falls: false, hit: false });
}
const spun = (o, k) => o.w.set(rand(-k, k), rand(-k, k), rand(-k, k));
// All of it flies apart at once. way: where the shot or the blast went, or null. v: how it was moving.
export function apart(at, mask, way = null, v = null, big = 1) {
  const k = pace(6.5); b.setFromMatrixPosition(at); for (let i = 0; i < 5; i++) { if (!(mask >> i & 1)) continue; const o = part(1 << i, at); if (!o) return; a.copy(o.p).sub(b); if (a.lengthSq() < .01) a.set(rand(-.2, .2), rand(-.1, .2), rand(-.2, .2)); o.v.copy(a.normalize()).multiplyScalar((i ? rand(1.6, 3.4) : .6) * big).add(a.set(rand(-.5, .5), rand(.5, 1.8), rand(-.5, .5))); if (way) o.v.addScaledVector(way, rand(.5, 1.6)); o.v.multiplyScalar(k); if (v) o.v.addScaledVector(v, .5); spun(o, i ? 15 : 5); }
}
// It has been shot down. at: where it is and how it is turned. blow: where it was hit and which way that went. Returns what falls.
export function shotDown(at, blow, v) {
  const U = unit(); W.copy(at).invert(); a.copy(blow.at).applyMatrix4(W); let arm = 0, near = 9; for (let i = 0; i < 4; i++) { const l = Math.hypot(a.x - ducts[i][0], a.z - ducts[i][2]) + rand(0, .3); if (l < near) { near = l; arm = i; } }      // the arm nearest to that comes off
  const o = part(WHOLE & ~(2 << arm), at), off = part(2 << arm, at); if (off) { off.v.copy(off.p).sub(o.p).normalize().multiplyScalar(U * rand(.5, 1)).addScaledVector(blow.dir, U * rand(.8, 1.7)); off.v.y += U * rand(.8, 1.7); spun(off, 20); }
  o.v.copy(v).addScaledVector(blow.dir, U * .5); o.v.y += U * .35; const [x, , z] = ducts[arm]; o.tips.set(z, 0, -x).normalize(); return Object.assign(o, { falls: true, lift: 1, turn: rand(0, 6), spins: Math.random() < .5 ? 1 : -1, torn: ducts[arm] });
}
function smoulder(o, dt, k, wide = 1) {
  o.smoke -= dt; if (o.smoke > 0 || k <= 0) return; o.smoke = calm ? .12 : Math.min(.05 + .07 * (1 - k), .28 / (o.v.length() + .01)); puff(o.p, rand(.32, .5) * wide, { v: V(rand(-.1, .1), .3, rand(-.1, .1)), life: rand(.6, 1.1), alpha: .2 + .4 * k, ember: Math.max(0, k * 2 - 1) * 1.5, tint: [.13, .12, .115], from: .5 }); if (k > .55) flare({ pos: o.p, size: .42 * k * wide, life: .09, color: [1.6 * k, .42 * k, .06 * k] });
}
// The fall: three fans still pull, so it tips over to where the fourth is missing, and turns faster and faster.
function falling(o, dt) {
  const U = unit(); o.lift = Math.max(0, o.lift - dt * FAILS); a.set(0, 1, 0).applyQuaternion(o.q); o.v.addScaledVector(a, FALLS * U * SINKS * o.lift * dt); o.w.addScaledVector(a, o.spins * 15 * o.lift * dt).addScaledVector(b.copy(o.tips).applyQuaternion(o.q), 7.5 * o.lift * dt); o.turn += dt * (9 + 26 * o.lift);
  a.set(...o.torn).sub(frame(o.mask).home).multiplyScalar(size * .55).applyQuaternion(o.q).add(o.p); o.smoke -= dt; flare({ pos: a, size: rand(.5, .8), once: true, hold: true, color: [3.4, 1.15, .2] }); if (o.smoke < 0) { const quick = o.v.length(); o.smoke = Math.min(calm ? .07 : .034, .3 / (quick + .01)); puff(a, rand(.46, .66), { v: V(rand(-.15, .15), rand(.25, .55), rand(-.15, .15)).addScaledVector(o.v, .12), life: rand(.55, .95), alpha: .5, ember: 1.5, tint: [.1, .095, .09], from: .5 }); if (Math.random() < .3) sparks(a, 3, 2.6, { life: rand(.2, .5), fall: 7, color: [8, 3.6, 1] }); }
}
const home = o => { const { home: h } = frame(o.mask), k = size * Math.min(1, o.left / .5); return M.compose(o.p, o.q, s.setScalar(k)).multiply(R.makeTranslation(-h.x, -h.y, -h.z)); };
// tell: { crash(place, how hard), clank(place, how hard) }
export function step(dt, tell) {
  const k = pace(6.5); for (const o of spares) spare(o, dt, k, tell); for (const o of parts) {
    if (!o.mask) continue; o.left -= dt; if (o.falls) falling(o, dt); const hard = o.awake ? roll(o, dt) : 0, away = o.lost > .3;      // away: it has dropped behind something real
    if (o.falls && (hard > 0 || o.hit || away || o.age > 2.6)) { const at = home(o).clone(), mask = o.mask, v = o.v.clone().multiplyScalar(.45); drop(o); tell.crash(o.p, hard); if (away) continue; if (hard > 0) v.addScaledVector(touched.n, rand(.5, 1.1) * k); apart(at, mask, null, v, .85); continue; }
    if (away || o.left < 0) { drop(o); continue; }
    if (!o.falls) { if (hard > 1.5 * k && o.knocks++ < 3) { tell.clank(o.p, hard / k); sparks(o.p, 5, 2.4, { life: .3, color: [7, 3.4, 1], push: touched.n.clone() }); } o.heat = Math.max(0, o.heat - dt * .2); if (o.smokes > 0) { o.smokes -= dt; smoulder(o, dt, Math.min(1, o.smokes / 1.6)); } }
  }
}
export function draw() { for (let i = 0; i < whirlN; i++) put(kit.disc, whirls[i]); whirlN = 0; for (const o of parts) { if (!o.mask || !sees(o.p, o.r)) continue; const at = home(o), heat = o.falls ? .25 : o.heat; for (let i = 0; i < 5; i++) if (o.mask >> i & 1) put(kit.parts[i], at, heat); fans(o.mask, at, o.turn, o.falls && o.lift > .2, heat); } }
export function clear() { for (const o of parts) drop(o); for (const o of spares) rid(o); begin(); end(); }
// Everything there is to see of them, once, for the first picture.
export function rehearse() { begin(); M.makeTranslation(0, 0, -6); for (const p of kit.parts) put(p, M, .5); fans(WHOLE, M, 0, true, .5); shine(kit.eye, M, { r: 1, g: .1, b: .1 }); shine(kit.glow, M, { r: 1, g: .2, b: .1 }); end(); }
export function rehearseSpares() { M.makeTranslation(0, 0, -6); for (const o of spares) { o.mesh.visible = true; o.mesh.matrixWorld.copy(o.mesh.matrix.copy(M)); o.heat.value = 1; } }      // those come later, with the machines they belong to

// ---- parts of the other machines, each with its own shape. look: makes their material from { heat }.
const spares = among([]), rid = o => { o.mesh.visible = false; o.loose = o.awake = false; }; let next = 0;
export function addSpares(n, look, geometry) { for (let i = 0; i < n; i++) { const heat = { value: 0 }, mesh = new THREE.Mesh(geometry, look({ heat })); mesh.visible = mesh.matrixAutoUpdate = mesh.matrixWorldAutoUpdate = false; stage.add(mesh); spares.push(body({ made: 'metal', mesh, heat, home: V(), big: V(1, 1, 1), left: 0, life: 1, smoke: 0 })); } }
// Throws a part of something away from it, glowing and smoking. m: where that part was. life: for how long it glows.
export function fling(geometry, m, v, spin, life) {
  const o = spares[next++ % spares.length], k = pace(6.5); if (!geometry.boundingBox) geometry.computeBoundingBox(); geometry.boundingBox.getCenter(o.home); geometry.boundingBox.getSize(a).multiplyScalar(.5); m.decompose(o.p, o.q, o.big); o.p.copy(o.home).applyMatrix4(m); sized(free(o), Math.max(.03, a.x * o.big.x * .9), Math.max(.03, a.y * o.big.y * .9), Math.max(.03, a.z * o.big.z * .9));
  o.v.copy(v).multiplyScalar(k); o.w.copy(spin).multiplyScalar(k * .8); o.mesh.geometry = geometry; o.mesh.visible = true; o.life = life; o.left = life * 2; o.smoke = 0; return o;
}
function spare(o, dt, k, tell) {
  if (!o.loose) return; o.left -= dt; const hard = o.awake ? roll(o, dt) : 0; if (o.lost > .4 || o.left < 0) { rid(o); return; } if (hard > 1.5 * k && o.knocks++ < 3) { tell.clank(o.p, hard / k); sparks(o.p, 5, 2.4, { life: .3, color: [7, 3.4, 1], push: touched.n.clone() }); }
  const glows = o.left / o.life - 1; o.heat.value = Math.max(0, glows * 1.5 - .35); smoulder(o, dt, glows); s.copy(o.big).multiplyScalar(Math.min(1, o.left / .5)); o.mesh.matrixWorld.copy(o.mesh.matrix.compose(o.p, o.q, s).multiply(R.makeTranslation(-o.home.x, -o.home.y, -o.home.z)));
}
