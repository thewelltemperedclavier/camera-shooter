// Everything that lives in the room around the player: drones, their shots, explosions.
// Positions are in metres round the phone. Turning the phone turns the view.
import * as THREE from './vendor/three.module.js';
import { canvas, renderer, reflections, room, tex, Puffs } from './scene.js';

const scene = new THREE.Scene(); scene.environment = reflections;
const cam = new THREE.PerspectiveCamera(60, 1, .1, 80);
const key = new THREE.DirectionalLight(0xfff1dc, 2.4); key.position.set(-3, 8, 4); scene.add(key);
const boomLight = new THREE.PointLight(0xff9a3c, 0, 30, 1.4); scene.add(boomLight);
const puffs = new Puffs(scene, 110);
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

// ---- where the phone is pointing
const wanted = new THREE.Quaternion(), look = new THREE.Quaternion(), last = new THREE.Quaternion();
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

// ---- the drone
const hull = new THREE.MeshStandardMaterial({ color: 0x3a3e44, metalness: .75, roughness: .38 });
const dark = new THREE.MeshStandardMaterial({ color: 0x141518, metalness: .5, roughness: .5 });
const stripe = new THREE.MeshStandardMaterial({ color: 0xc23a1c, metalness: .2, roughness: .5 });
const blade = new THREE.MeshBasicMaterial({ color: 0xcfd3d8, transparent: true, opacity: .16, side: THREE.DoubleSide, depthWrite: false });
function buildDrone() {
  const g = new THREE.Group(), add = (geo, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); g.add(m); return m; };
  // faces +z, towards the player
  const body = add(new THREE.SphereGeometry(.3, 28, 18), hull); body.scale.set(1.15, .62, 1.25);
  const belt = add(new THREE.TorusGeometry(.335, .035, 10, 36), dark); belt.rotation.x = Math.PI / 2; belt.scale.set(1.04, 1.12, 1);
  add(new THREE.SphereGeometry(.17, 20, 14), dark, 0, -.06, .26);
  const mark = add(new THREE.BoxGeometry(.1, .02, .5), stripe, 0, .183, -.02); mark.rotation.x = 0;
  g.rotors = [];
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const arm = add(new THREE.CapsuleGeometry(.035, .42, 4, 10), dark, sx * .38, .06, sz * .28); arm.rotation.set(0, 0, sx * -1.45); arm.rotation.y = sz * sx * -.5;
    add(new THREE.CylinderGeometry(.055, .065, .13, 14), hull, sx * .62, .1, sz * .42);
    const guard = add(new THREE.TorusGeometry(.245, .018, 8, 32), dark, sx * .62, .16, sz * .42); guard.rotation.x = Math.PI / 2;
    const d = add(new THREE.CircleGeometry(.23, 24), blade, sx * .62, .17, sz * .42); d.rotation.x = -Math.PI / 2;
    const b = add(new THREE.BoxGeometry(.44, .008, .035), dark, sx * .62, .175, sz * .42); g.rotors.push(b);
  }
  for (const s of [-1, 1]) { const p = add(new THREE.CylinderGeometry(.032, .04, .36, 12), dark, s * .17, -.17, .2); p.rotation.x = Math.PI / 2; }
  g.eyeMat = new THREE.MeshBasicMaterial({ color: 0xff3a1f, toneMapped: false }); add(new THREE.SphereGeometry(.075, 16, 12), g.eyeMat, 0, -.05, .4);
  g.halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex.glow, color: 0xff3a1f, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, toneMapped: false })); g.halo.position.set(0, -.05, .47); g.add(g.halo);
  g.visible = false; scene.add(g); return g;
}
const MAX = 6, DRONE_R = .62;
const drones = Array.from({ length: MAX }, () => ({ mesh: buildDrone(), alive: false }));
const boltGeo = new THREE.CapsuleGeometry(.05, .5, 4, 8).rotateX(Math.PI / 2), boltMat = new THREE.MeshBasicMaterial({ color: 0xffb199, toneMapped: false });
const bolts = Array.from({ length: 12 }, () => { const m = new THREE.Mesh(boltGeo, boltMat); const h = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex.glow, color: 0xff3512, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, toneMapped: false })); h.scale.setScalar(.8); m.add(h); m.visible = false; scene.add(m); return m; });
const debris = Array.from({ length: 30 }, (_, i) => { const m = new THREE.Mesh(i % 3 ? new THREE.TetrahedronGeometry(.07 + i % 5 * .018) : new THREE.BoxGeometry(.18, .02, .06), i % 4 ? dark : hull); m.visible = false; m.v = V(); scene.add(m); return m; });
let debrisAt = 0;

const heading = () => { const f = V(0, 0, -1).applyQuaternion(look); return { yaw: Math.atan2(-f.x, -f.z), pitch: Math.asin(f.y) }; };
const place = (d, out) => out.set(-Math.sin(d.yaw) * Math.cos(d.pitch), Math.sin(d.pitch), -Math.cos(d.yaw) * Math.cos(d.pitch)).multiplyScalar(d.dist);
const rand = (a, b) => a + Math.random() * (b - a);

export function reset() {
  for (const d of drones) { d.alive = false; d.mesh.visible = false; }
  for (const b of bolts) b.visible = false; for (const p of debris) p.visible = false; puffs.clear();
}
export const count = () => drones.filter(d => d.alive).length;
// spread: how far round the player a drone may turn up, in radians either side of where they are looking
export function spawn(spread, fireEvery, hp) {
  const d = drones.find(q => !q.alive); if (!d) return;
  const h = heading(), side = Math.random() < .5 ? -1 : 1;
  if (!hasMotion) spread = .16;                       // without motion the view can't turn, so keep them in front
  Object.assign(d, { alive: true, hp, full: hp, yaw: h.yaw + side * rand(spread * .3, spread), pitch: hasMotion ? rand(.02, .34) : rand(-.02, .2), goalDist: rand(5, 8), dist: 26, phase: rand(0, 6), sway: rand(.05, .13), speed: rand(.7, 1.3), fireEvery, fireIn: rand(1.8, 3), charge: 0, hurt: 0 });
  d.home = d.yaw; d.mesh.visible = true; return d;
}

function explode(pos, big = 1) {
  boomLight.position.copy(pos); boomLight.intensity = 60 * big;
  const r = s => V(rand(-s, s), rand(-s, s), rand(-s, s));
  puffs.add({ map: tex.glow, pos, vel: V(), size: 3.4 * big, grow: -4, life: .22, color: 0xfff0c8, add: true });
  for (let i = 0; i < 9; i++) puffs.add({ map: tex.smoke, pos: r(.2).add(pos), vel: r(2.4), size: .7, grow: 2.4, life: rand(.3, .55), color: i % 2 ? 0xff8a2a : 0xffc24d, add: true, alpha: 1, drag: 3 });
  for (let i = 0; i < 7; i++) puffs.add({ map: tex.smoke, pos: r(.3).add(pos), vel: r(1.1).add(V(0, .8, 0)), size: .9, grow: 1.4, life: rand(.9, 1.6), color: 0x35322f, alpha: .6, drag: 1.5 });
  for (let i = 0; i < 12; i++) puffs.add({ map: tex.glow, pos, vel: r(6), size: .13, life: rand(.4, .8), color: 0xffb24a, add: true, fall: 7 });
  for (let i = 0; i < 9; i++) { const m = debris[debrisAt++ % debris.length]; m.position.copy(pos); m.v.copy(r(3.5)).add(V(0, 1.6, 0)); m.left = 1.4; m.visible = true; }
}
const aimRay = new THREE.Ray(), p = V(), q = V();
function setRay() { aimRay.origin.set(0, 0, 0); aimRay.direction.set(0, 0, -1).applyQuaternion(look); }

// What the crosshair is on out here: a drone or an incoming shot. slack makes it a little forgiving.
export function strike() {
  setRay(); let best = null, near = 1e9;
  for (const d of drones) if (d.alive) { place(d, p); if (aimRay.direction.dot(p) > 0 && aimRay.distanceToPoint(p) < DRONE_R && d.dist < near) { near = d.dist; best = { drone: d }; } }
  for (const b of bolts) if (b.visible && aimRay.direction.dot(b.position) > 0 && b.position.length() < near && aimRay.distanceToPoint(b.position) < .38) { near = b.position.length(); best = { bolt: b }; }
  return best;
}
// Returns true when the shot destroys what it hit.
export function hit(target, damage) {
  if (target.bolt) { target.bolt.visible = false; for (let i = 0; i < 6; i++) puffs.add({ map: tex.glow, pos: target.bolt.position, vel: V(rand(-2, 2), rand(-2, 2), rand(-2, 2)), size: .3, life: .3, color: 0xff5a2a, add: true }); return true; }
  const d = target.drone; d.hp -= damage; d.hurt = 1; place(d, p);
  for (let i = 0; i < 5; i++) puffs.add({ map: tex.glow, pos: p, vel: V(rand(-3, 3), rand(-1, 3), rand(-3, 3)), size: .16, life: .35, color: 0xffd27a, add: true, fall: 7 });
  if (d.hp > 0) return false;
  d.alive = false; d.mesh.visible = false; explode(p); return true;
}
export function airstrike() { let n = 0; for (const d of drones) if (d.alive) { place(d, p); explode(p, 1.3); d.alive = false; d.mesh.visible = false; n++; } for (const b of bolts) b.visible = false; return n; }
// Dust where a shot lands in the room, or a red puff on a person.
export function impact(onPerson) {
  setRay(); aimRay.at(5, p);
  if (onPerson) for (let i = 0; i < 5; i++) puffs.add({ map: tex.smoke, pos: p, vel: V(rand(-.8, .8), rand(-.2, .9), rand(-.4, .4)), size: .2, grow: .9, life: .35, color: 0xa3150c, alpha: .75, drag: 2 });
  else {
    for (let i = 0; i < 3; i++) puffs.add({ map: tex.smoke, pos: p, vel: V(rand(-.4, .4), rand(.1, .6), 0), size: .16, grow: 1, life: .5, color: 0xb5aa9a, alpha: .4, drag: 2 });
    for (let i = 0; i < 4; i++) puffs.add({ map: tex.glow, pos: p, vel: V(rand(-2, 2), rand(0, 2.4), rand(-1, 1)), size: .07, life: .25, color: 0xffc56b, add: true, fall: 8 });
  }
}

const back = new THREE.Quaternion(), dq = new THREE.Quaternion();
// events: { charge(), fire(), struck(yaw) }
export function step(dt, t, events) {
  if (hasMotion) look.slerp(wanted, 1 - Math.exp(-dt * 28));
  dq.copy(back.copy(last).invert()).multiply(look); last.copy(look);
  turn.x = 2 * dq.y / Math.max(dt, .004); turn.y = -2 * dq.x / Math.max(dt, .004);
  for (const d of drones) if (d.alive) {
    d.dist += (d.goalDist - d.dist) * (1 - Math.exp(-dt * 1.7)); d.yaw = d.home + Math.sin(t * d.speed + d.phase) * d.sway;
    const m = d.mesh; place(d, m.position); m.position.y += Math.sin(t * 2.3 + d.phase) * .09; m.lookAt(0, -.1, 0);
    m.rotateZ(Math.cos(t * d.speed + d.phase) * -.22 + d.hurt * Math.sin(t * 60) * .2); d.hurt = Math.max(0, d.hurt - dt * 5);
    m.rotors.forEach((r, i) => { r.rotation.y = t * (38 + i * 3); });
    if (d.dist < d.goalDist + 2) d.fireIn -= dt;
    if (d.fireIn < 1 && !d.charge) { d.charge = 1; events.charge(); }      // the eye flares for a second: time to shoot it first
    const c = d.charge ? 1 - Math.max(0, d.fireIn) : 0; m.halo.scale.setScalar(.5 + c * 1.5 + (c ? Math.random() * .25 : 0)); m.eyeMat.color.setRGB(1, .2 + c * .7, .12 + c * .6);
    if (d.fireIn <= 0) {
      d.fireIn = d.fireEvery * rand(.8, 1.2) + 1; d.charge = 0;
      const b = bolts.find(q => !q.visible); if (b) { b.position.copy(m.position); b.yaw = d.yaw; b.lookAt(0, 0, 0); b.visible = true; events.fire(); }
    }
  }
  for (const b of bolts) if (b.visible) { const l = b.position.length() - dt * 6.5; if (l < .7) { b.visible = false; events.struck(b.yaw); } else b.position.setLength(l); }
  for (const m of debris) if (m.visible) { m.v.y -= 9 * dt; m.position.addScaledVector(m.v, dt); m.rotation.x += dt * 9; m.rotation.y += dt * 7; m.left -= dt; if (m.left < 0) m.visible = false; }
  boomLight.intensity *= Math.exp(-dt * 11); puffs.step(dt);
}
// Drones outside the view, as angles on the screen: 0 is up, clockwise.
const inv = new THREE.Quaternion();
export function threats() {
  inv.copy(look).invert(); const out = [];
  for (const d of drones) if (d.alive) {
    place(d, p); q.copy(p).applyQuaternion(inv); const f = Math.tan(cam.fov / 2 * Math.PI / 180);
    if (q.z < 0 && Math.abs(q.y / -q.z) < f && Math.abs(q.x / -q.z) < f * cam.aspect) continue;
    out.push({ id: drones.indexOf(d), angle: Math.atan2(q.x, q.z > 0 ? q.y * .3 : q.y), hot: !!d.charge });
  }
  return out;
}
export const bearing = yaw => { let a = heading().yaw - yaw; return Math.atan2(Math.sin(a), Math.cos(a)); };
// Match the view to the camera picture: an iPhone's main camera sees about 66 degrees along its long side.
export function draw(video, zoom) {
  const W = canvas.clientWidth, H = canvas.clientHeight, vw = video.videoWidth || 720, vh = video.videoHeight || 1280, k = Math.max(W / vw, H / vh) * zoom, focal = Math.max(vw, vh) * k / 2 / Math.tan(33 * Math.PI / 180);
  cam.fov = 2 * Math.atan(H / 2 / focal) * 180 / Math.PI; cam.aspect = W / H; cam.updateProjectionMatrix(); cam.quaternion.copy(look);
  scene.environmentIntensity = room.level * 1.1; key.intensity = room.level * 2.4; key.color.set(0xfff1dc).multiply(room.tint);
  renderer.render(scene, cam);
}
