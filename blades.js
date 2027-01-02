// The blade gun's shots: saw blades. They go through everyone in their way, bounce off walls and furniture, and turn to whoever is near when
// they do. What is soft stops them at once. In the end they stay stuck in what they hit last. Places are the game's metres round the phone.
import * as THREE from './vendor/three.module.js';
import { stage, painted, calm } from './scene.js';
import { foes, others, thrown, impact } from './world.js';
import { unit } from './bodies.js';
import { shape, bounce, reach } from './shape.js';
import { madeOf } from './matter.js';
import { through as opening } from './breach.js';
import { spark, sparks, flare, rand } from './effects.js';
import { shade } from './film.js';

// ---- Rules, easy to change. Distances in real metres, times in seconds
export const RULES = {
  speed: 13, size: .165,                        // how fast they fly, and how large they are
  bounces: 4, keeps: .9, cuts: .95,             // how often they bounce, how much of their speed they keep then, and when they go through somebody
  turns: .8, sees: 7,                           // after a bounce: how far they turn to find somebody, in radians, and how far away that may be
  falls: 1.3,                                   // how much faster they get downwards in a second, once they have bounced
  lasts: 3, stays: 6, goes: .35 };              // how long one flies at most, how long it is stuck there, and how long it takes to be gone
const SOFT = ['soft', 'cloth', 'leaves'], MOST = 11, TILT = .68;      // TILT: how far they lean back, so that the player sees more than their edge
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0), a = V(), b = V(), d = V(), n = V(), s = V(), q = new THREE.Quaternion(), M = new THREE.Matrix4(), clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));

let mesh = null, scale = 1;
// geometry: a blade that lies flat round its own middle, as large as `r`. maps: its paint.
export function load(geometry, maps, r) { mesh = new THREE.InstancedMesh(geometry, painted(maps), MOST); mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); mesh.count = 0; mesh.visible = mesh.frustumCulled = false; scale = 1 / r; stage.add(mesh); }

const all = Array.from({ length: MOST }, () => ({ on: '', p: V(), v: V(), axis: V(), q: new THREE.Quaternion(), turn: 0, t: 0, left: 0, bounced: 0, stopAt: 0, arm: null, met: new Set(), dot: 0, told: false, twin: false }));
// How it lies in the air: flat along its way, leaning back towards the player.
function lies(o, bank = rand(-.3, .3)) { a.copy(o.v).normalize(); b.crossVectors(a, UP); if (b.lengthSq() < .02) b.set(1, 0, 0); b.normalize(); s.crossVectors(b, a); d.copy(o.p).normalize(); const away = a.dot(d); o.axis.copy(s).multiplyScalar(Math.cos(TILT)).addScaledVector(a, -Math.sin(TILT) * (away < 0 ? -1 : 1)).addScaledVector(b, bank).normalize(); }
// from: the muzzle; way, far: where the crosshair was; arm: see arms.js; stopAt: how far away a person in its way is, or 0
export function send(from, way, far, arm, stopAt = 0) {
  const o = all.find(x => !x.on) ?? all.reduce((x, y) => (x.on === 'stuck') !== (y.on === 'stuck') ? x.on === 'stuck' ? x : y : x.t > y.t ? x : y); o.p.copy(from); o.v.copy(way).multiplyScalar(Math.max(1.5, far)).sub(from).setLength(RULES.speed * unit()); lies(o); o.met.clear(); return Object.assign(o, { on: 'flies', t: 0, turn: rand(0, 6), left: RULES.bounces, bounced: 0, stopAt, arm, dot: 0, told: false, twin: false });
}
// The blade gun's special: where a blade bounces first it breaks in two, and the other half goes its own way. n: how the wall faces
function split(o, n, next) {
  o.twin = true; const t = all.find(x => !x.on) ?? all.find(x => x.on === 'stuck'); if (!t) return; t.p.copy(o.p); t.v.copy(o.v).applyAxisAngle(n, rand(.5, .9) * (Math.random() < .5 ? -1 : 1)); Object.assign(t, { on: 'flies', t: o.t, turn: rand(0, 6), left: o.left, bounced: o.bounced, stopAt: 0, arm: o.arm, dot: 0, told: true, twin: true }); t.met.clear(); seek(t, next); lies(t);
  flare({ pos: o.p, size: .6 * unit(), kind: 1, life: .12, turn: rand(0, 3), color: [3.4, 5, 1.4] });
}
const clear = () => { for (const o of all) o.on = ''; if (mesh) { mesh.count = 0; mesh.visible = false; } };
// After a bounce: to whoever is nearest to where it goes anyway. not: somebody another blade is after already
function seek(o, not = null) {
  const U = unit(); let best = null, off = RULES.turns; for (const f of foes) { if (!f.alive || f.doomed || f.outside || f === not || f.mesh?.visible === false) continue; a.copy(f.pos).sub(o.p); const l = a.length(); if (l > RULES.sees * U || l < .25 * U) continue; const w = a.angleTo(o.v) * (.7 + .3 * l / U / RULES.sees); if (w < off) { off = w; best = f; } }
  if (best) o.v.copy(a.copy(best.pos).sub(o.p)).setLength(Math.max(o.v.length(), RULES.speed * .7 * unit())); return best;
}
// It stays where it is, a third of it sunk in. n: the way the surface faces.
function sticks(o, made, events) { const R = RULES.size * unit(); b.copy(o.v).normalize(); o.axis.crossVectors(n, b); if (o.axis.lengthSq() < .01) o.axis.crossVectors(n, Math.abs(n.y) > .8 ? a.set(1, 0, 0) : UP); o.axis.addScaledVector(r1(), .25).addScaledVector(n, -n.dot(o.axis)).normalize(); o.p.addScaledVector(n, R * .38); o.on = 'stuck'; o.t = 0; events.stuck(o.p, made); }
const r1 = () => s.set(rand(-1, 1), rand(-1, 1), rand(-1, 1));

function fly(o, dt, events) {
  const U = unit(), R = RULES.size * U; o.t += dt; o.turn += dt * 46; if (o.t > RULES.lasts) { o.on = ''; return; }
  for (let left = Math.min(dt, .1); left > 1e-5 && o.on === 'flies';) {
    const speed = o.v.length(), h = Math.min(left, .1 * U / speed); left -= h; if (o.bounced) o.v.y -= RULES.falls * U * h; o.p.addScaledVector(o.v, h); let l = o.p.length(); d.copy(o.p).divideScalar(l || 1);
    if (o.stopAt && !o.bounced && l > o.stopAt) { events.person(o); o.on = ''; return; }
    for (const f of foes) {
      if (!f.alive || f.doomed || o.met.has(f) || !f.touches(o.p, R * .85)) continue; o.met.add(f); const how = events.sliced(f, o, d, l);
      if (how === 1) { a.copy(o.p).sub(f.pos).normalize(); const into = o.v.dot(a); if (into < 0) o.v.addScaledVector(a, -2 * into); o.bounced++; lies(o); } else o.v.multiplyScalar(RULES.cuts);      // off a shield, through everything else
    }
    if (!shape.on) { if (l > 9) o.on = ''; continue; } if (l < .6) continue; if (opening(d)) { if (l > 34) o.on = ''; continue; } if (l < reach(d) - R * .5 || events.mine(d)) continue;
    if (!bounce(o.p, R * .5, n)) continue; l = o.p.length(); const made = madeOf(d), into = o.v.dot(n); if (made === 'alive') { o.on = ''; return; } if (into >= 0) continue;
    if (SOFT.includes(made) || o.left <= 0 || made === 'wood' && into < -.86 * speed && o.bounced) { impact(false, l + R * .5, d, .8); if (made === 'leaves') { o.on = ''; return; } sticks(o, made, events); return; }
    o.left--; o.bounced++; impact(false, l + R * .5, d, .72, .35); o.v.addScaledVector(n, -2 * into).multiplyScalar(RULES.keeps); const next = seek(o); o.met.clear(); lies(o); if (o.arm.splits && !o.twin) split(o, n, next); events.rang(o.p, made, -into / speed); a.copy(n).multiplyScalar(2.2);
    sparks(o.p, calm ? 6 : 16, 5.5, { life: rand(.2, .45), fall: 6, color: [9, 5.4, 1.8], push: a.clone() }); flare({ pos: o.p, size: .34 * U, kind: 1, life: .08, turn: rand(0, 3), color: [6, 4, 1.8] });
  }
  if (o.on !== 'flies') return; shade(o.p, R * .9); o.dot += dt; if (o.dot < .012) return; o.dot = 0; b.crossVectors(o.axis, o.v).normalize();      // light runs off its teeth
  for (const k of [1, -1]) spark({ pos: a.copy(o.p).addScaledVector(b, k * R * .96), v: s.copy(o.v).multiplyScalar(.12).addScaledVector(b, k * .6 * U), life: rand(.1, .2), fall: 0, drag: .5, long: .09, wide: .0032 * U, color: k > 0 ? [1.9, 2.5, 1.0] : [1.2, 1.5, .8] });
}
function step(dt, t, events) {
  if (!mesh) return; let i = 0; const U = unit(); for (const o of all) {
    if (!o.on) continue; if (o.on === 'flies') fly(o, dt, events); else if ((o.t += dt) > RULES.stays + RULES.goes) o.on = ''; if (!o.on) continue; const k = o.on === 'stuck' ? clamp((RULES.stays + RULES.goes - o.t) / RULES.goes) : 1, ring = o.on === 'stuck' && o.t < .5 ? Math.sin(o.t * 95) * .1 * Math.exp(-o.t * 9) : 0;      // it still trembles when it has hit
    o.q.setFromUnitVectors(UP, o.axis).multiply(q.setFromAxisAngle(UP, o.turn)); if (ring) o.q.premultiply(q.setFromAxisAngle(a.copy(o.p).normalize(), ring)); mesh.setMatrixAt(i++, M.compose(o.p, o.q, s.setScalar(RULES.size * U * scale * k)));
  }
  mesh.count = i; mesh.visible = i > 0; if (i) mesh.instanceMatrix.needsUpdate = true;
}
others.push(step);
thrown.push({ clear, rehearse(on) { if (!mesh) return; mesh.setMatrixAt(0, M.makeTranslation(0, 0, -6)); mesh.instanceMatrix.needsUpdate = true; mesh.count = +on; mesh.visible = on; }, some: f => all.some(o => o.on && f(o.p, .2 * unit())) });
export const peek = () => all;      // for tests
