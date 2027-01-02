// The wingman: a small drone on the player's side, for whoever has bought it (upgrades.js). It flies along with them, up on the left where
// nothing of the display is in its way, and shoots at whoever is near and can be seen from there. Nobody shoots at it. It is one of the drones,
// painted differently (FRIEND in wrecks.js). Places are the game's metres round the phone, like those in world.js.
import * as THREE from './vendor/three.module.js';
import { calm } from './scene.js';
import { look } from './view.js';
import { foes, others, thrown, friends, force, aid, free_ as free } from './world.js';
import { toward, reach } from './shape.js';
import { unit } from './bodies.js';
import { tracer, flare, spark, rand } from './effects.js';

// ---- Rules, easy to change. Distances in real metres, angles in radians, times in seconds
export const STEPS = [null, { every: 2.2, shots: 3, hurts: 15 }, { every: 1.35, shots: 3, hurts: 17 }, { every: 1.35, shots: 4, hurts: 32 }];      // what each step of the upgrade is worth: time between two bursts, shots in one, damage of each
const PLACE = { left: .21, up: .155, away: 1.95, least: .95 };      // where it flies, next to where the player looks, and how close it comes when there is something in its way
const WIDE = .25, GAP = .085, SEES = 1.05, LEADS = .3;             // how wide it is, time between two shots of a burst, how far to the side of the player's view it looks for somebody, and how long before a burst it makes up its mind

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (v, a, b) => Math.min(b, Math.max(a, v)), lit = (...c) => ({ c: { value: new THREE.Color(...c) } });
const mesh = new THREE.Object3D(), aimer = new THREE.Object3D(), tilt = new THREE.Quaternion(), turned = new THREE.Euler(), fwd = V(), to = V(), a = V(), b = V(), lean = V(), held = new THREE.Quaternion(); Object.assign(mesh, { visible: false, matrixAutoUpdate: false, matrixWorldAutoUpdate: false, turn: 0, eye: lit(0, 2.6, 3), glow: lit(0, 1, 1.4) });
const wing = { mesh, chill: { value: new THREE.Vector4(0, 0, 6.5, 0) }, iced: 0, pos: V(), v: V(), step: 0, target: null, wait: 0, left: 0, gap: 0, side: 1, kick: 0, here: 0, fresh: false }; friends.push(wing); let tell = {};      // see `events` in game.js

// step: how far the upgrade has been bought. It comes over the player's shoulder; if it is here already, it only gets better.
export function come(step) { if (wing.step = step) { if (!mesh.visible) { mesh.visible = wing.fresh = true; wing.target = null; wing.wait = 1.6; wing.left = 0; wing.here = 0; } } else leave(); }
export function leave() { if (mesh.visible) tell.unlit?.(wing.pos); mesh.visible = false; wing.target = null; }

// Whom it goes for: somebody near, rather in front of the player than beside them, that nothing real hides from it.
const may = f => f.alive && !f.doomed && !f.outside && f.mesh?.visible && !(f.cloak > .5), off = f => a.copy(f.pos).normalize().angleTo(fwd);
function pick(U) { let best = null, low = 1e9; for (const f of foes) { if (!may(f)) continue; const o = off(f); if (o > SEES) continue; const v = f.pos.length() / U + o * 1.8 - (f.hot ? .9 : 0); if (v < low && free(wing.pos, f.pos)) { low = v; best = f; } } return best; }
function shoot(f, U, events) {
  const { hurts } = STEPS[wing.step]; wing.side *= -1; a.set(.17 * wing.side, -.11, .46).applyMatrix4(mesh.matrixWorld); b.copy(f.pos).sub(a); const l = b.length(); b.x += rand(-.05, .05) * U; b.y += rand(-.05, .05) * U; b.normalize(); const hit = aid(a, b, hurts), end = hit ? hit.at : b.multiplyScalar(l).add(a);
  tracer(a, end, 60, { color: [.5, 4.4, 5.6], wide: .0052 * U, long: .32 * U }); flare({ pos: a, size: .16 * U, kind: 1, life: .07, turn: rand(0, 3), color: [.7, 3.4, 4.4] }); if (hit) { flare({ pos: end, size: .13 * U, kind: 1, life: .08, turn: rand(0, 3), color: [.5, 2.6, 3.4] }); for (let i = 0; i < (calm ? 2 : 5); i++) spark({ pos: end, v: V(rand(-1, 1), rand(-.3, 1), rand(-1, 1)).multiplyScalar(U * .9), life: rand(.15, .35), fall: 2 * U, long: .014, wide: .0026 * U, color: [.9, 4, 5] }); }
  wing.kick = 1; events.helps(wing.pos); if (hit) events.helped(hit.foe, hit.at, hit.dead, hit.part);
}
function move(dt, t, events) {
  if (!mesh.visible) return; const U = unit(), real = Math.min(.05, dt / force.tempo), { pos, v } = wing; fwd.set(0, 0, -1).applyQuaternion(look); const h = Math.atan2(fwd.x, -fwd.z), up = Math.asin(clamp(fwd.y, -1, 1));      // real: it keeps up with the player's view, also while time goes slowly
  const place = (turn, rise, far) => { toward(turn, clamp(rise, -.9, .9), to); const l = Math.max(PLACE.least * U, Math.min(far * U, reach(to) - WIDE * 1.3 * U)); return to.multiplyScalar(l); };
  if (wing.fresh) { wing.fresh = false; pos.copy(place(h - 2.5, .5, 1.3)); v.set(0, 0, 0); held.setFromUnitVectors(a.set(0, 0, 1), fwd); wing.target = null; events.joins(pos); tell = events; }
  // it hangs on a spring to its place, and may lag behind a little
  wing.here += real; place(h - PLACE.left + Math.sin(t * .9) * .012, up * .92 + PLACE.up + Math.sin(t * 1.7) * .01, PLACE.away + Math.sin(t * .6) * .08); const stiff = wing.here < 1.2 ? 26 : 95; for (let n = Math.ceil(real / .012), s = real / n; n > 0; n--) { v.addScaledVector(a.copy(to).sub(pos), stiff * s).multiplyScalar(Math.exp(-s * Math.sqrt(stiff) * 1.75)); pos.addScaledVector(v, s); } const l = pos.length(); if (l < .6 * U) pos.setLength(.6 * U);      // never through the player's head
  // somebody to shoot at
  const o = STEPS[wing.step]; if (wing.target && !may(wing.target)) { wing.target = null; wing.left = 0; } wing.wait -= dt; if (wing.wait < LEADS && !wing.target) { wing.target = pick(U); if (!wing.target) wing.wait = LEADS; }
  aimer.position.copy(pos); aimer.lookAt(wing.target ? b.copy(wing.target.pos) : b.copy(pos).addScaledVector(fwd, 4 * U)); held.slerp(aimer.quaternion, 1 - Math.exp(-dt * (wing.target ? 13 : 5)));
  a.set(1, 0, 0).applyQuaternion(held); b.set(0, 0, 1).applyQuaternion(held); lean.lerp(to.set(clamp(v.dot(b) / U * .22, -.45, .45), 0, clamp(-v.dot(a) / U * .26, -.5, .5)), 1 - Math.exp(-real * 9)); wing.kick *= Math.exp(-dt * 16);
  mesh.position.copy(pos); mesh.quaternion.copy(held).multiply(tilt.setFromEuler(turned.set(.10 + lean.x - wing.kick * .10, 0, lean.z + Math.sin(t * 2.1) * .03))); mesh.scale.setScalar(WIDE * U / 1.9); mesh.updateMatrix(); mesh.matrixWorld.copy(mesh.matrix); mesh.turn = t * 41;
  const ready = wing.target ? clamp(1 - wing.wait / LEADS, 0, 1) : 0, beat = .8 + .2 * Math.sin(t * 3.1); mesh.eye.c.value.setRGB(.05, 2.4, 2.9).multiplyScalar(beat + ready * 2.2); mesh.glow.c.value.setRGB(.03, .9, 1.35).multiplyScalar(beat + ready);
  a.set(0, -.035, .6).applyMatrix4(mesh.matrixWorld); flare({ pos: a, size: (.055 + .05 * ready) * U, once: true, hold: true, color: [.03, .38, .48] });
  if (!wing.target) return; if (wing.wait <= 0 && !wing.left && b.angleTo(a.copy(wing.target.pos).sub(pos)) < .3) { if (!free(pos, wing.target.pos)) { wing.target = null; wing.wait = LEADS; return; } wing.left = o.shots; wing.gap = 0; } if (!wing.left) return;
  for (wing.gap -= dt; wing.left && wing.gap <= 0; wing.gap += GAP) { shoot(wing.target, U, events); if (!--wing.left || !may(wing.target)) { wing.left = 0; wing.target = null; wing.wait = o.every * rand(.85, 1.15); break; } }
}
others.push(move); thrown.push({ clear: leave, rehearse() {}, some: () => false });
