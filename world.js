// Everything that lives in the room around the player: drones, their shots, explosions.
// Positions are in metres round the phone. Turning the phone turns the view.
import * as THREE from './vendor/three.module.js';
import { stage, lens, painted, picture, model, light, calm } from './scene.js';
import { fireball, puff, flare, spark, sparks, tracer, hole, clearEffects, stepEffects, rand } from './effects.js';
import { lamp, wave, onScreen } from './film.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

// ---- where the phone is pointing
const wanted = new THREE.Quaternion(), last = new THREE.Quaternion(); export const look = new THREE.Quaternion();
const euler = new THREE.Euler(), flat = new THREE.Quaternion(-Math.SQRT1_2, 0, 0, Math.SQRT1_2), roll = new THREE.Quaternion(), Z = V(0, 0, 1);
export let hasMotion = false;
function onMotion(e) {
  if (e.alpha == null || e.beta == null) return;
  const d = Math.PI / 180, turn = (screen.orientation?.angle ?? window.orientation ?? 0) * d;
  wanted.setFromEuler(euler.set(e.beta * d, e.alpha * d, -e.gamma * d, 'YXZ')).multiply(flat).multiply(roll.setFromAxisAngle(Z, -turn));
  if (!hasMotion) { hasMotion = true; look.copy(wanted); last.copy(wanted); }
}
// Must be called from a tap: iPhone asks the person for motion access.
export async function askMotion() {
  try {
    const D = window.DeviceOrientationEvent; if (!D) return;
    if (D.requestPermission && await D.requestPermission() !== 'granted') return;
    removeEventListener('deviceorientation', onMotion); addEventListener('deviceorientation', onMotion);
  } catch (e) { console.warn('Motion unavailable', e); }
}
export const turn = { x: 0, y: 0 };

// ---- the drone: painted hull, four fans, a sensor eye and lit emitters. Its pieces fly apart when it is destroyed.
const MAX = 6, DRONE_R = .62, SIZE = 1.18, PARTS = ['body', 'arm0', 'arm1', 'arm2', 'arm3'];
const drones = Array.from({ length: MAX }, () => ({ alive: false, mesh: null }));
const discMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uTime: { value: 0 } }, vertexShader: 'varying vec2 v; void main() { v = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
  fragmentShader: 'varying vec2 v; uniform float uTime; void main() { float r = length(v), a = atan(v.y, v.x); if (r > 1.) discard; float b = pow(.5 + .5 * cos(a * 5. + uTime * 47. + r * 1.3), 5.) * .5 + .32; gl_FragColor = vec4(vec3(.02, .022, .025) + .05 * smoothstep(.8, 1., r), b * smoothstep(.12, .3, r) * .62); }' });
const glowShader = u => new THREE.ShaderMaterial({ uniforms: u, vertexShader: 'varying vec3 vN, vP; void main() { vec4 p = modelViewMatrix * vec4(position, 1.); vP = p.xyz; vN = normalMatrix * normal; gl_Position = projectionMatrix * p; }', fragmentShader: 'varying vec3 vN, vP; uniform vec3 c; void main() { float f = max(0., dot(normalize(vN), normalize(-vP))); gl_FragColor = vec4(c * (.35 + .9 * f * f), 1.); }' });
const pieces = []; let pieceAt = 0, ducts = [];
export async function load() {
  const [m, base, orm, normal] = await Promise.all([model('drone.bin'), picture('drone_base', { color: true }), picture('drone_orm'), picture('drone_normal')]), g = m.parts; ducts = m.info.ducts;
  const disc = new THREE.CircleGeometry(.245, 40).rotateX(-Math.PI / 2), hullMat = painted({ base, orm, normal }, {});
  for (const d of drones) {
    const q = d.mesh = new THREE.Group(); q.scale.setScalar(SIZE); q.visible = false; stage.add(q); q.eye = { c: { value: new THREE.Color(1, .1, .02) } }; q.glow = { c: { value: new THREE.Color(1, .2, .03) } };
    for (const n of PARTS) q.add(new THREE.Mesh(g[n], hullMat)); q.add(new THREE.Mesh(g.eye, glowShader(q.eye)), new THREE.Mesh(g.glow, glowShader(q.glow)));
    q.rotors = ducts.map((p, i) => { const r = new THREE.Mesh(g.rotor, hullMat), k = new THREE.Mesh(disc, discMat); r.position.set(...p); k.position.set(p[0], p[1] + .012, p[2]); k.renderOrder = 2; q.add(r, k); return r; });
  }
  // one set of loose pieces per drone that can be falling at once
  for (let i = 0; i < 4; i++) for (const n of PARTS) { g[n].computeBoundingBox(); const c = g[n].boundingBox.getCenter(V()), heat = { value: 0 }, w = new THREE.Group(), q = new THREE.Mesh(g[n], painted({ base, orm, normal }, { heat })); q.position.copy(c).negate(); w.add(q); w.visible = false; w.scale.setScalar(SIZE); Object.assign(w, { heat, home: c, v: V(), spin: V(), part: n }); stage.add(w); pieces.push(w); }
}
const boltGeo = new THREE.CapsuleGeometry(.028, .5, 6, 12).rotateX(Math.PI / 2), boltMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(16, 5.5, 2.2) });
const bolts = Array.from({ length: 12 }, () => { const m = new THREE.Mesh(boltGeo, boltMat); m.visible = false; stage.add(m); return m; });
const boomLight = new THREE.PointLight(0xff8a3a, 0, 40, 1.5), boltLight = new THREE.PointLight(0xff4a20, 0, 14, 1.8); stage.add(boomLight, boltLight); let boom = 0; const booms = [];

const heading = () => { const f = V(0, 0, -1).applyQuaternion(look); return { yaw: Math.atan2(-f.x, -f.z), pitch: Math.asin(Math.max(-1, Math.min(1, f.y))) }; };
export const yaw = () => heading().yaw;
const place = (d, out) => out.set(-Math.sin(d.yaw) * Math.cos(d.pitch), Math.sin(d.pitch), -Math.cos(d.yaw) * Math.cos(d.pitch)).multiplyScalar(d.dist);

export function reset() {
  for (const d of drones) { d.alive = false; if (d.mesh) d.mesh.visible = false; } for (const b of bolts) b.visible = false; for (const p of pieces) p.visible = false; booms.length = 0; missiles.length = 0; boom = 0; clearEffects();
}
export const count = () => drones.filter(d => d.alive && !d.doomed).length;
// spread: how far round the player a drone may turn up, in radians either side of where they are looking
export function spawn(spread, fireEvery, hp) {
  const d = drones.find(q => !q.alive); if (!d) return;
  const h = heading(), side = Math.random() < .5 ? -1 : 1;
  if (!hasMotion) spread = .16;                       // without motion the view can't turn, so keep them in front
  Object.assign(d, { alive: true, doomed: 0, hp, full: hp, yaw: h.yaw + side * rand(spread * .3, spread), pitch: hasMotion ? rand(.02, .34) : rand(-.02, .2), goalDist: rand(5, 8), dist: 26, phase: rand(0, 6), sway: rand(.05, .13), speed: rand(.7, 1.3), fireEvery, fireIn: rand(1.8, 3), charge: 0, hurt: 0, leak: 0, kickX: 0, kickZ: 0 });
  d.home = d.yaw; if (d.mesh) d.mesh.visible = true; return d;
}

// ---- explosions
const r3 = s => V(rand(-s, s), rand(-s, s), rand(-s, s));
function explode(pos, big = 1, from = null) {
  booms.push({ pos: pos.clone(), t: 0, big }); if (booms.length > 3) booms.shift(); wave(pos, big);
  fireball(pos, 1.75 * big, { v: V(0, .25, 0) }); flare({ pos, size: 3 * big, life: .13, color: [2.6, 1.7, .85] }); flare({ pos, size: 4.6 * big, kind: 1, life: .2, color: [1.6, .8, .3] }); flare({ pos, size: .5 * big, grow: 6, kind: 2, life: .3, color: [.4, .2, .08], ease: 2 });
  sparks(pos, calm ? 14 : 46, 8.5 * big, { fall: 6.5, drag: 1.5, long: .035, wide: .009, color: [9, 3.6, .8], push: V(0, 1.2, 0) }); sparks(pos, 10, 3.2, { fall: 4, drag: .8, life: 1.3, wide: .013, long: .02, color: [6, 1.8, .3], push: V(0, 1.5, 0) });
  if (!from) return; from.mesh.updateMatrixWorld();
  for (const n of PARTS) { const w = pieces[pieceAt++ % pieces.length]; if (w.part !== n) continue; w.position.copy(w.home).applyMatrix4(from.mesh.matrixWorld); w.quaternion.copy(from.mesh.quaternion); const out = w.position.clone().sub(pos); if (out.lengthSq() < .01) out.copy(r3(.2)); w.v.copy(out.normalize().multiplyScalar(n === 'body' ? .7 : rand(2.4, 4.4))).add(V(rand(-.5, .5), rand(.9, 2.2), rand(-.5, .5))); w.spin.set(rand(-9, 9), rand(-7, 7), rand(-9, 9)).multiplyScalar(n === 'body' ? .35 : 1); w.left = w.life = rand(1.5, 2.1); w.smoke = 0; w.visible = true; }
}
const aimRay = new THREE.Ray(), p = V(), q = V(), s = V();
function setRay() { aimRay.origin.set(0, 0, 0); aimRay.direction.set(0, 0, -1).applyQuaternion(look); }

// What the crosshair is on out here: a drone or an incoming shot. A little forgiving.
export function strike() {
  setRay(); let best = null, close = 1e9;
  for (const d of drones) if (d.alive && !d.doomed) { place(d, p); if (aimRay.direction.dot(p) > 0 && aimRay.distanceToPoint(p) < DRONE_R && d.dist < close) { close = d.dist; best = { drone: d, dist: d.dist }; } }
  for (const b of bolts) if (b.visible && aimRay.direction.dot(b.position) > 0 && b.position.length() < close && aimRay.distanceToPoint(b.position) < .38) { close = b.position.length(); best = { bolt: b, dist: close }; }
  return best;
}
// Draws the round leaving the gun. Everything it does to its target has already happened by the rules; this is the look of it.
export function shotFrom(from, dist) { setRay(); aimRay.at(dist, p); tracer(from, p, 95); }
// Returns true when the shot destroys what it hit.
export function hit(target, damage) {
  if (target.bolt) { const b = target.bolt; b.visible = false; flare({ pos: b.position, size: 1.1, life: .2, color: [9, 2.6, .8] }); flare({ pos: b.position, size: .2, grow: 5, kind: 2, life: .25, color: [3, .9, .3] }); sparks(b.position, 16, 4.5, { color: [8, 2, .5] }); return true; }
  const d = target.drone; d.hp -= damage; d.hurt = 1; d.kickX += rand(-.5, .5); d.kickZ += rand(-.6, .6); setRay(); aimRay.at(d.dist - .45, p); p.add(r3(.12));
  flare({ pos: p, size: rand(.7, 1.0), kind: 1, life: .09, turn: rand(0, 3), color: [9, 6, 3] }); sparks(p, 11, 5, { life: rand(.25, .5), color: [9, 4.6, 1.4], push: p.clone().normalize().multiplyScalar(-1.6) }); puff(p, .32, { life: .5, alpha: .5, tint: [.3, .29, .28] });
  if (d.hp > 0) return false;
  kill(d); return true;
}
function kill(d, big = 1) { place(d, p); d.alive = false; d.mesh.position.copy(p); d.mesh.visible = false; explode(p, big, d); }
// The airstrike: a missile comes down on every drone. `landed` runs as each one hits.
const missiles = [];
export function airstrike(landed) {
  let n = 0; for (const d of drones) if (d.alive && !d.doomed) { d.doomed = 1; place(d, p); const a = p.clone().add(V(rand(-5, 5), 15, rand(-3, 3))).addScaledVector(p.clone().normalize(), 6); missiles.push({ d, t: -n * .13, life: .42, a, b: p.clone(), landed }); n++; }
  for (const b of bolts) if (b.visible) { b.visible = false; flare({ pos: b.position, size: .9, life: .2, color: [6, 2, .6] }); } if (!n) landed?.(); return n;
}
// Where a shot lands when it hits no drone: a hole in the wall with dust, or light running over a person.
export function impact(onPerson, dist = 4.2) {
  setRay(); aimRay.at(dist, p); if (onPerson) { flare({ pos: p, size: .16 * dist, life: .12, kind: 1, turn: rand(0, 3), color: [7, 2.4, .5] }); flare({ pos: p, size: .018 * dist, grow: 4, kind: 2, life: .22, color: [4, 1.1, .15] }); sparks(p, 9, 3, { life: rand(.2, .45), fall: 3, color: [7, 2, .3], push: p.clone().normalize().multiplyScalar(-1.2) }); return; }
  s.copy(p).normalize().multiplyScalar(-1); hole(p); flare({ pos: p, size: .4, life: .07, color: [6, 4, 2] }); sparks(p, 7, 3.4, { life: rand(.2, .4), color: [8, 4.4, 1.6], push: s.clone().multiplyScalar(1.6) });
  puff(p, rand(.42, .6), { v: s.clone().multiplyScalar(.5).add(V(0, .12, 0)), life: rand(.8, 1.3), alpha: .75, tint: [.62, .58, .52] }); for (let i = 0; i < 4; i++) spark({ pos: p, v: s.clone().multiplyScalar(rand(.6, 1.8)).add(r3(1)), life: rand(.4, .7), fall: 8, drag: .4, long: .006, wide: .007, color: [.5, .46, .4] });
}

const inv = new THREE.Quaternion(), dq = new THREE.Quaternion(), eye = V(), up = V(0, 1, 0); let clock = 0;
// events: { charge(), fire(), struck(yaw) }
export function step(dt, t, events) {
  clock = t; if (hasMotion) look.slerp(wanted, 1 - Math.exp(-dt * 28));
  dq.copy(inv.copy(last).invert()).multiply(look); last.copy(look); turn.x = 2 * dq.y / Math.max(dt, .004); turn.y = -2 * dq.x / Math.max(dt, .004); discMat.uniforms.uTime.value = t % 100;
  for (const d of drones) if (d.alive && d.mesh) {
    d.dist += (d.goalDist - d.dist) * (1 - Math.exp(-dt * 1.7)); d.yaw = d.home + Math.sin(t * d.speed + d.phase) * d.sway; const m = d.mesh, worn = 1 - d.hp / d.full;
    place(d, m.position); m.position.y += Math.sin(t * 2.3 + d.phase) * .09; m.lookAt(0, -.1, 0); d.kickX *= Math.exp(-dt * 6); d.kickZ *= Math.exp(-dt * 6);
    m.rotateX(.16 + Math.sin(t * 1.7 + d.phase) * .05 + d.kickX + Math.min(.5, (d.dist - d.goalDist) * .06)); m.rotateZ(Math.cos(t * d.speed + d.phase) * -.26 * (1 + d.sway * 3) + d.kickZ + worn * Math.sin(t * 13 + d.phase) * .05); d.hurt = Math.max(0, d.hurt - dt * 7);
    m.rotors.forEach((r, i) => { r.rotation.y = (i % 3 ? 1 : -1) * t * (31 + i * 2.3); });
    if (d.dist < d.goalDist + 2 && !d.doomed) d.fireIn -= dt;
    if (d.fireIn < 1 && !d.charge) { d.charge = 1; events.charge(); }      // the eye flares for a second: time to shoot it first
    const c = d.charge ? 1 - Math.max(0, d.fireIn) : 0, pulse = .75 + .25 * Math.sin(t * 5 + d.phase) + c * Math.random() * .4;
    m.eye.c.value.setRGB(5 + c * 7, .5 + c * 1.9, .08 + c * .6).multiplyScalar(pulse); m.glow.c.value.setRGB(3.6 + c * 5 + d.hurt * 8, .7 + c * 1.5 + d.hurt * 5, .08 + c * .4 + d.hurt * 2.5).multiplyScalar(worn > .5 && Math.random() < .12 ? .1 : 1);
    m.updateMatrixWorld(); eye.set(0, -.035, .6).applyMatrix4(m.matrixWorld); flare({ pos: eye, size: .3 + c * c * .5, once: true, hold: true, color: [.7 + c * 1.5, .07 + c * .24, .01 + c * .04] }); if (c > .1) flare({ pos: eye, size: .6 + c * 1.3, kind: 1, once: true, hold: true, turn: t * .7, color: [2.2 * c, .42 * c, .08 * c] });
    if (worn > .3) { d.leak -= dt; if (d.leak < 0) { d.leak = worn > .6 ? .055 : .11; q.copy(m.position).add(r3(.12)); puff(q, rand(.3, .46), { v: V(rand(-.15, .15), rand(.3, .6), rand(-.1, .1)), life: rand(.7, 1.1), alpha: .55, ember: worn > .6 ? .8 : 0, tint: [.11, .105, .1], from: .4 }); if (worn > .6 && Math.random() < .4) sparks(q, 3, 2.4, { color: [6, 5, 4.4], life: .3 }); } }
    if (d.fireIn <= 0) {
      d.fireIn = d.fireEvery * rand(.8, 1.2) + 1; d.charge = 0; d.kickX -= .3;
      const b = bolts.find(q => !q.visible); if (b) { b.position.copy(m.position); b.yaw = d.yaw; b.lookAt(0, 0, 0); b.visible = true; b.dot = 0; events.fire(); flare({ pos: eye, size: 1.5, life: .13, color: [9, 2.6, .7] }); flare({ pos: eye, size: 2.4, kind: 1, life: .1, color: [6, 1.8, .5] }); }
    }
  }
  // incoming shots: a hot core with a glow, a tail, and light that grows on the room as they close in
  let nearest = 99; boltLight.intensity = 0;
  for (const b of bolts) if (b.visible) {
    const l = b.position.length() - dt * 6.5; if (l < .7) { b.visible = false; events.struck(b.yaw); flare({ pos: b.position, size: 1.6, life: .16, color: [8, 2, .5] }); continue; } b.position.setLength(l); const f = .85 + Math.random() * .3;
    flare({ pos: b.position, size: .5 * f, once: true, hold: true, color: [5.5, 1.15, .22] }); q.copy(b.position).normalize(); s.copy(q).multiplyScalar(.75).add(b.position); flare({ pos: s, size: .3 * f, once: true, hold: true, color: [2.6, .5, .08] });
    b.dot -= dt; if (b.dot < 0) { b.dot = .03; s.copy(q).multiplyScalar(rand(.2, .7)).add(b.position); spark({ pos: s, v: r3(.5).addScaledVector(q, 1), life: rand(.2, .4), fall: 1, long: .05, wide: .008, color: [6, 1.4, .25] }); }
    onScreen(b.position, s); if (s.z > 0) lamp(s.x, s.y, .5 + 1.2 / l, .5 * Math.min(1, 2.4 / l), 1, .26, .09); if (l < nearest) { nearest = l; boltLight.position.copy(b.position); boltLight.intensity = 2.6 * f; }
  }
  for (let i = missiles.length; i--;) {
    const m = missiles[i]; m.t += dt; if (m.t < 0) continue; const k = m.t / m.life, d = m.d; if (d.alive) place(d, m.b); q.copy(m.a).lerp(m.b, Math.min(1, k * k * .35 + k * .65)); flare({ pos: q, size: 1.1, once: true, hold: true, color: [9, 5, 2] }); if (!m.was) m.was = q.clone();
    for (let j = 0; j < 3; j++) { s.copy(m.was).lerp(q, j / 3); puff(s, .5, { life: rand(.6, 1), alpha: .55, ember: 1.2, tint: [.4, .38, .36], from: .35 }); } spark({ pos: q, v: q.clone().sub(m.was).divideScalar(Math.max(dt, .004)).multiplyScalar(.3), life: .12, fall: 0, long: .09, wide: .03, color: [12, 7, 3] }); m.was.copy(q);
    if (k >= 1) { missiles.splice(i, 1); if (d.alive) kill(d, 1.3); m.landed?.(); }
  }
  for (const w of pieces) if (w.visible) {
    w.v.y -= 6.5 * dt; w.v.multiplyScalar(Math.exp(-dt * .35)); w.position.addScaledVector(w.v, dt); w.rotateX(w.spin.x * dt); w.rotateY(w.spin.y * dt); w.rotateZ(w.spin.z * dt); w.left -= dt; const k = w.left / w.life; w.heat.value = Math.max(0, k * 1.5 - .55); w.smoke -= dt;
    if (w.smoke < 0 && k > .25) { w.smoke = .045; puff(w.position, rand(.26, .42), { v: V(0, .25, 0), life: rand(.6, 1), alpha: .6, ember: Math.max(0, k * 2 - 1) * 1.6, tint: [.13, .12, .115], from: .5 }); if (k > .55) flare({ pos: w.position, size: .42 * k, life: .09, color: [1.6 * k, .42 * k, .06 * k] }); } w.scale.setScalar(SIZE * Math.min(1, k * 5)); if (w.left < 0) w.visible = false;
  }
  // light from the explosions, on drones, gun and the room itself
  boomLight.intensity = 0; let bright = 0;
  for (let i = booms.length; i--;) { const b = booms[i]; b.t += dt; const k = (b.t < .05 ? 1.25 : Math.exp(-(b.t - .05) * 6.2) * (.85 + Math.random() * .3)) * b.big; if (b.t > .9) { booms.splice(i, 1); continue; } onScreen(b.pos, s); if (s.z > 0) lamp(s.x, s.y, .6, 1.5 * k, 1, .56, .24); else lamp(s.x > .5 ? 1.2 : -.2, .5, 1, .8 * k, 1, .54, .22); if (k > bright) { bright = k; boomLight.position.copy(b.pos); boomLight.intensity = 26 * k; } }
  boom = bright; stepEffects(dt);
}
export const blastGlow = () => boom;
// Shows one of everything for a single picture while the game loads, so the phone has it all prepared and nothing stutters the first time.
export function rehearse(on) {
  for (const m of [...drones.map(d => d.mesh), ...pieces, ...bolts]) { m.visible = on; m.position.set(0, 0, -6); } for (const w of pieces) w.heat.value = on ? 1 : 0;
  if (!on) { reset(); return; } explode(V(0, 0, -6)); hole(V(0, 0, -4)); tracer(V(0, 0, -1), V(0, 0, -5), 95); puff(V(0, 0, -5), 1); boomLight.intensity = boltLight.intensity = 1; stepEffects(.02);
}
// Drones for the radar: angle from where the player looks (0 ahead, clockwise), distance, and whether one is about to fire.
export function contacts() { const h = heading().yaw; return drones.filter(d => d.alive && !d.doomed).map(d => { const a = h - d.yaw; return { angle: Math.atan2(Math.sin(a), Math.cos(a)), dist: d.dist, hot: !!d.charge }; }); }
export const incoming = () => bolts.filter(b => b.visible).map(b => { const a = heading().yaw - b.yaw; return { angle: Math.atan2(Math.sin(a), Math.cos(a)), dist: b.position.length() }; });
// Drones outside the view, as angles on the screen: 0 is up, clockwise.
export function threats() {
  const out = []; for (const d of drones) if (d.alive && !d.doomed) { place(d, p); q.copy(p).applyMatrix4(lens.matrixWorldInverse); const f = Math.tan(lens.fov / 2 * Math.PI / 180); if (q.z < 0 && Math.abs(q.y / -q.z) < f && Math.abs(q.x / -q.z) < f * lens.aspect) continue; out.push({ id: drones.indexOf(d), angle: Math.atan2(q.x, q.z > 0 ? q.y * .3 : q.y), hot: !!d.charge }); }
  return out;
}
export const bearing = yaw => { const a = heading().yaw - yaw; return Math.atan2(Math.sin(a), Math.cos(a)); };
// Is anything further away than `dist` near this part of the screen? Then the person there has to be cut out to hide it.
export function behind(x0, y0, x1, y1, dist) {
  const inBox = (pos, r) => { if (pos.length() < dist) return false; onScreen(pos, s); if (s.z < 0) return false; const m = r / s.z / Math.tan(lens.fov * Math.PI / 360) / 2; return s.x > x0 - m / lens.aspect && s.x < x1 + m / lens.aspect && s.y > y0 - m && s.y < y1 + m; };
  for (const d of drones) if (d.alive) { place(d, p); if (inBox(p, .8)) return true; } for (const b of booms) if (inBox(b.pos, 1.7)) return true; for (const b of bolts) if (b.visible && inBox(b.position, .4)) return true; for (const w of pieces) if (w.visible && inBox(w.position, .5)) return true; return false;
}
