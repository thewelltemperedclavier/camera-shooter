// The rifle, the hands that hold it, and everything they do: sway, aim, recoil, reload.
import * as THREE from './vendor/three.module.js';
import { near, gunLens, lens, stage, painted, bendingShadow, picture, model, room, calm, gunView, NEAR_GLSL, ROOM_GLSL, light, renderer } from './scene.js';
import { UNIT, gunSmoke, gunFlare, rand } from './effects.js';
import { lamp } from './film.js';
import * as set from './wall.js';

const V3 = THREE.Vector3, Q4 = THREE.Quaternion;
near.scale.setScalar(UNIT); gunLens.near = .008; gunLens.far = 6;
const hold = new THREE.Group(), rifle = new THREE.Group(); near.add(hold); hold.add(rifle);

// ---- light on the gun: a steady key from over the left shoulder with shadows, and the flash at the muzzle
const key = new THREE.DirectionalLight(0xfff3e2, 2); key.position.set(-4.2, 6.5, 2.6); key.target.position.set(.2, -1, -4.6); near.add(key, key.target); key.castShadow = true; key.shadow.mapSize.set(1536, 1536);
key.shadow.normalBias = .0025;
const flashLight = new THREE.PointLight(0xffa04a, 0, 2.2, 1.6), rim = new THREE.DirectionalLight(0xff7a2a, 0); near.add(rim, rim.target); rim.position.set(5, 1.5, -9); rim.target.position.set(0, 0, -7);

const shadeGun = { value: new THREE.Vector2(1, 1) }, shadeLeft = { value: new THREE.Vector2(1, 0) }, shadeRight = { value: new THREE.Vector2(0, 1) }, bend = { value: 0 };
const parts = {}, left = new THREE.Group(), magHold = new THREE.Group(); rifle.add(left, magHold);
let info = null, ready = false; const hip = { pos: new V3(.52, -1.36, -4.75), rot: new Q4() }, grip = { hold: { pos: new V3(), rot: new Q4() }, mag: { pos: new V3(), rot: new Q4() } }, one = new V3();
const unpack = (list, to) => new THREE.Matrix4().set(...list).decompose(to.pos, to.rot, one);

// ---- the ammo screen on the side of the gun
const lcd = document.createElement('canvas'); lcd.width = 256; lcd.height = 156; const ink = lcd.getContext('2d'), lcdTex = new THREE.CanvasTexture(lcd); lcdTex.colorSpace = THREE.SRGBColorSpace; lcdTex.anisotropy = 4;
let shownAmmo = null;
export function showAmmo(n, max, busy = 0) {
  const k = `${n}|${busy ? Math.round(busy * 16) : -1}`; if (k === shownAmmo) return; shownAmmo = k; const low = n <= max * .27, c = low ? '#ff4b2b' : '#ffc27a';
  ink.fillStyle = '#080503'; ink.fillRect(0, 0, 256, 156); ink.fillStyle = low ? '#2a0a05' : '#1d1207'; for (let y = 0; y < 156; y += 4) ink.fillRect(0, y, 256, 1);
  ink.fillStyle = c; ink.textBaseline = 'alphabetic'; ink.font = '700 122px "Barlow Condensed", "Arial Narrow", sans-serif'; ink.textAlign = 'right';
  if (busy) { ink.font = '600 34px "Barlow Condensed", "Arial Narrow", sans-serif'; ink.textAlign = 'left'; ink.fillText('RELOADING', 18, 62); for (let i = 0; i < 16; i++) { ink.globalAlpha = i / 16 < busy ? 1 : .18; ink.fillRect(18 + i * 14, 84, 10, 44); } ink.globalAlpha = 1; }
  else { ink.fillText(String(n), 152, 112); ink.font = '600 40px "Barlow Condensed", "Arial Narrow", sans-serif'; ink.textAlign = 'left'; ink.globalAlpha = .7; ink.fillText('/' + max, 164, 112); ink.globalAlpha = 1; for (let i = 0; i < 30; i++) { ink.globalAlpha = i / 30 < n / max ? 1 : .15; ink.fillRect(16 + i * 7.6, 128, 5, 14); } ink.globalAlpha = 1; ink.font = '600 22px "Barlow Condensed", "Arial Narrow", sans-serif'; ink.fillText(low ? 'LOW' : '5.56', 166, 70); }
  lcdTex.needsUpdate = true;
}
const nearShader = (uniforms, vertex, fragment, more) => new THREE.ShaderMaterial({ uniforms: { ...gunView, ...uniforms }, vertexShader: NEAR_GLSL + vertex, fragmentShader: fragment, ...more });
const screen = new THREE.Mesh(new THREE.PlaneGeometry(.5, .3), nearShader({ t: { value: lcdTex }, k: { value: 1.5 } }, 'varying vec2 vUv; void main() { vUv = uv; vec4 p = modelViewMatrix * vec4(position, 1.); p.xyz *= .985; gl_Position = throughGunLens(p); }', 'varying vec2 vUv; uniform sampler2D t; uniform float k; void main() { vec3 c = texture2D(t, vUv).rgb; vec2 e = abs(vUv - .5) * 2.; gl_FragColor = vec4(c * k * (1. - .35 * pow(max(e.x, e.y), 4.)) + vec3(.004), 1.); }'));
screen.position.set(-.44, .33, .98).add(new V3(0, 0, .0325).applyEuler(new THREE.Euler(-.3, 0, 0)).multiplyScalar(.74)); screen.rotation.x = -.3; screen.scale.setScalar(.74); screen.frustumCulled = false; rifle.add(screen);

// ---- the sight: real glass, with an aiming ring that sits out at the target like a real holographic sight
const glassU = { ...light, uRing: { value: 1 } };
const glassMat = nearShader(glassU, 'varying vec2 vUv; varying vec3 vRay, vN, vP; void main() { vUv = uv; vec4 p = modelViewMatrix * vec4(position, 1.); vP = p.xyz; vN = normalize(normalMatrix * normal); vec3 eye = (inverse(modelViewMatrix) * vec4(0., 0., 0., 1.)).xyz; vRay = position - eye; gl_Position = throughGunLens(p); }', ROOM_GLSL + `varying vec2 vUv; varying vec3 vRay, vN, vP; uniform float uRing;
void main() {
  vec2 a = vRay.xy / -vRay.z; float r = length(a), px = fwidth(r) * .9 + .00025, w = .00062 + px * .5; vec3 v = normalize(-vP), n = normalize(vN); if (dot(n, v) < 0.) n = -n;
  float ring = 1. - smoothstep(w, w + px, abs(r - .0235)), dot_ = 1. - smoothstep(.0011, .0011 + px, r); vec2 q = abs(a); float tick = (1. - smoothstep(w, w + px, min(q.x, q.y))) * step(.0235, max(q.x, q.y)) * (1. - step(.0285, max(q.x, q.y))) * (a.y > .0235 ? 0. : 1.);
  float halo = exp(-abs(r - .0235) * 260.) * .07 + exp(-r * 420.) * .12, k = max(max(ring, dot_), tick); float f = .035 + .9 * pow(1. - abs(dot(n, v)), 5.); vec2 e = abs(vUv - .5) * 2.; float rim = smoothstep(.86, 1., max(e.x, e.y));
  vec3 c = roomShine(v, n, .06) * f * vec3(.75, 1., 1.05) + vec3(9., 1.1, .25) * (k + halo) * uRing + vec3(.02, .05, .055) * rim; gl_FragColor = vec4(c, .05 + rim * .25); }`, { transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor });

export async function load() {
  const pic = async n => { const [base, orm, normal] = await Promise.all([picture(n + '_base', { color: true }), picture(n + '_orm'), picture(n + '_normal')]); return { base, orm, normal }; };
  const [m, a, b, h] = await Promise.all([model('gun.bin'), pic('rifle_a'), pic('rifle_b'), pic('hands'), set.load()]); info = m.info; const g = m.parts;
  const A = painted(a, { nearby: true, shade: shadeGun }), B = painted(b, { nearby: true, shade: shadeGun }), L = painted(h, { nearby: true, shade: shadeLeft, bend, cloth: .9 }), R = painted(h, { nearby: true, shade: shadeRight, cloth: .9 });
  const add = (name, geo, mat, to = rifle) => { const q = parts[name] = new THREE.Mesh(geo, mat); q.frustumCulled = false; q.castShadow = q.receiveShadow = true; to.add(q); return q; };
  add('near', g.near, A); add('far', g.far, B); add('bolt', g.bolt, A); add('handle', g.handle, A); add('trigger', g.trigger, A); add('mag', g.mag, B, magHold); add('right', g.right, R); add('left', g.left, L, left).customDepthMaterial = bendingShadow(bend);
  const glass = add('glass', g.glass, glassMat); glass.castShadow = glass.receiveShadow = false; glass.renderOrder = 30;
  unpack(info.hold, hip); unpack(info.left, grip.hold); unpack(info.leftMag, grip.mag); muzzle.position.set(...info.muzzle); ready = true; showAmmo(30, 30);
}
const muzzle = new THREE.Object3D(); rifle.add(muzzle); muzzle.add(flashLight); flashLight.position.set(-.5, .9, 1.4);

// ---- brass
const brass = painted({}, { nearby: true, color: new THREE.Color(.62, .36, .1), roughness: .26, metalness: 1 }), shellGeo = new THREE.LatheGeometry([[0, 0], [.05, 0], [.053, .008], [.053, .018], [.046, .024], [.046, .034], [.051, .044], [.049, .27], [.034, .315], [.033, .37], [.028, .37], [.028, .33], [0, .32]].map(([x, y]) => new THREE.Vector2(x, y - .18)), 16);
const shells = Array.from({ length: 12 }, () => { const m = new THREE.Mesh(shellGeo, brass); m.visible = false; m.frustumCulled = false; m.v = new V3(); m.spin = new V3(); near.add(m); return m; }); let shellAt = 0;

// ---- springs, so the gun settles like something with weight
const spring = (k, c) => ({ x: 0, v: 0, step(dt, to = 0) { const n = Math.max(1, Math.ceil(dt / .008)), h = dt / n; for (let i = 0; i < n; i++) { this.v += ((to - this.x) * k - this.v * c) * h; this.x += this.v * h; } return this.x; } });
const back = spring(420, 25), rise = spring(300, 21), rollS = spring(260, 17), sideS = spring(260, 19), lagX = spring(120, 15), lagY = spring(120, 15), jolt = spring(330, 17);
let playing = false, W = 1, H = 1, aimK = 0, flashFor = 0, hot = 0, boltBack = 0, lastR = 0, shotSide = 1;
export function resize(w, h) { W = w; H = h; }
export function setPlaying(on) { playing = on; setKey(!on); for (const s of shells) s.visible = false; for (const s of [back, rise, rollS, sideS, lagX, lagY, jolt]) s.x = s.v = 0; aimK = flashFor = hot = lastR = 0; }
let every = 1, since = 0; export const setShadows = n => { every = n; key.castShadow = n > 0; renderer.shadowMap.needsUpdate = true; };      // drawn again every n pictures, 0 for none

const tmp = new V3(), tmp2 = new V3(), q1 = new Q4(), q2 = new Q4(), eul = new THREE.Euler();
// Where the muzzle is out in the room, about a metre from the player, so tracers leave the barrel.
export function muzzleAt(out) { muzzle.getWorldPosition(out).applyMatrix4(lens.matrixWorldInverse).applyMatrix4(gunLens.projectionMatrix); out.z = .5; out.unproject(lens); return out.sub(lens.position).normalize().multiplyScalar(1.1); }
export function shoot() {
  const k = 1 - aimK * .5; back.v += 7.2 * (1 - aimK * .35); rise.v += 1.05 * k; shotSide = Math.random() < .62 ? shotSide : -shotSide; rollS.v += shotSide * rand(.3, 1.0) * k; sideS.v += shotSide * rand(.1, .45) * k; flashFor = .045; boltBack = 1; hot = Math.min(1, hot + .1); if (!ready) return;
  rifle.updateWorldMatrix(true, true); near.worldToLocal(muzzle.getWorldPosition(tmp)); const s = UNIT * (1 - aimK * .5);
  gunFlare({ pos: tmp, size: rand(1.5, 2.3) * s, turn: rand(0, 6.28), kind: 3 + (Math.random() * 4 | 0), life: .05, hold: true, color: [3.6, 3.3, 3] }); gunFlare({ pos: tmp, size: rand(2.6, 3.4) * s, life: .06, color: [1.1, .42, .1] });
  if (!calm || Math.random() < .3) gunSmoke(tmp, rand(1.1, 1.8) * s, { v: new V3(rand(-.6, .6), rand(.3, .9), rand(-4, -1.5)), life: rand(.45, .8), alpha: .34, bright: 1.1, tint: [.5, .49, .47] });
  const c = shells[shellAt++ % shells.length]; near.worldToLocal(rifle.localToWorld(c.position.set(...info.port))); c.quaternion.copy(hold.quaternion).multiply(rifle.quaternion); c.rotateX(-1.57); c.visible = true; c.v.set(rand(5.5, 8.5), rand(3.5, 5.5), rand(.6, 2.4)).applyQuaternion(hold.quaternion); c.spin.set(rand(-18, 18), rand(-6, 6), rand(14, 30));
}

const smooth = x => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); }, ramp = (x, a, b) => smooth((x - a) / (b - a)), easeIn = x => { x = Math.min(1, Math.max(0, x)); return x * x; };
const from = new V3(), to = new V3(), CLICKS = [[.215, -1.5], [.60, 3.4], [.725, 1.6]];
// reload: 0, or progress from 0 to 1. turn: how fast the view is turning {x, y}. aiming: 0 to 1. dry: the magazine is empty.
export function draw(t, dt, { reload = 0, turn = { x: 0, y: 0 }, aiming = 0, dry = false } = {}) {
  hold.visible = ready; if (!ready) return; const aspect = W / H; near.quaternion.copy(lens.quaternion);
  parts.left.visible = parts.right.visible = left.visible = playing; glassU.uRing.value = 1; if (every && (++since >= every || reload)) { since = 0; renderer.shadowMap.needsUpdate = true; }
  if (!playing) { menuPose(t, aspect); return; }
  gunLens.aspect = aspect; aimK += (aiming - aimK) * (1 - Math.exp(-dt * 13)); if (aiming && aimK > .995) aimK = 1; const k = smooth(aimK), live = calm ? 0 : 1; gunLens.fov = 50 - 9 * k; gunLens.updateProjectionMatrix();
  key.color.setRGB(1, .955, .89).multiply(room.tint); key.intensity = room.level * 2.1 * room.dim; rim.intensity = 0; light.uGain.value = room.dim;

  // from the hip: lower right. Aiming: the sight sits on the middle of the screen.
  const wide = Math.max(0, Math.min(1.5, aspect / .46 - 1)); from.copy(hip.pos); from.x += wide * .62; from.y -= wide * .1; from.z += .75; to.set(0, -.848, -2.5); hold.position.lerpVectors(from, to, k); q1.identity(); hold.quaternion.copy(hip.rot).slerp(q1, k); hold.position.y -= Math.sin(k * Math.PI) * .12;
  const lim = v => Math.max(-.16, Math.min(.16, v)), lx = lagX.step(dt, lim(turn.x * .05)), ly = lagY.step(dt, lim(turn.y * .05)), b = back.step(dt), up = rise.step(dt), rl = rollS.step(dt), sd = sideS.step(dt), still = 1 - k * .86;
  flashFor -= dt; hot = Math.max(0, hot - dt * .35); boltBack = Math.max(0, boltBack - dt * 17); const lit = flashFor > 0; flashLight.intensity = lit ? rand(.5, .85) : 0;
  if (lit && !calm) lamp(.5 + (hold.position.x * .12) * (1 - k), .45, .3, rand(.28, .42), 1, .6, .28);      // kept small: big flashes this fast can harm people sensitive to them

  // ---- reload
  const r = reload, turnUp = r ? ramp(r, 0, .17) * (1 - ramp(r, .84, 1)) : 0; if (r && !lastR) jolt.v += .6; for (const [at, f] of CLICKS) if (lastR < at && r >= at) { jolt.v += f; } lastR = r; const j = jolt.step(dt);
  rifle.position.set(Math.sin(t * 1.1) * .013 * still * live + lx * (1 - k * .6), Math.sin(t * 1.9 + .6) * .012 * still * live + ly * (1 - k * .6) - up * .05 + j * .08, b * .62);
  rifle.rotation.set(up * (1 - k * .55) + j * .035 + Math.sin(t * 1.5) * .0022 * live * still, -lx * .5 * (1 - k * .8) + sd * .22, rl * .12 + Math.sin(t * .9) * .003 * live * still);
  if (turnUp) { rifle.position.x += turnUp * -.02; rifle.position.y += turnUp * .92; rifle.position.z += turnUp * -.75; eul.set(turnUp * .32, turnUp * .30, turnUp * -.50, 'YXZ'); rifle.quaternion.premultiply(q2.setFromEuler(eul)); }
  const toMag = r ? ramp(r, .035, .17) * (1 - ramp(r, .72, .87)) : 0, out = r > .2 && r < .61 ? (r < .4 ? easeIn((r - .2) / .15) : 1 - smooth((r - .43) / .17)) : 0;      // out: 0 in the gun, 1 out of sight below
  magHold.position.set(out * -.9, out * -4.6, out * .62); magHold.rotation.set(out * -.35, 0, out * -.3); parts.mag.visible = !(r > .37 && r < .43);
  bend.value = toMag; shadeLeft.value.set(1 - toMag, toMag); shadeGun.value.x = 1 - ramp(toMag, 0, .5);
  left.position.lerpVectors(grip.hold.pos, grip.mag.pos, toMag); left.quaternion.copy(grip.hold.rot).slerp(grip.mag.rot, toMag); left.position.y -= Math.sin(toMag * Math.PI) * .5; left.position.x -= Math.sin(toMag * Math.PI) * .32;
  if (out) { tmp.copy(left.position).applyEuler(magHold.rotation).add(magHold.position); left.position.copy(tmp); left.quaternion.premultiply(magHold.quaternion); }
  parts.bolt.position.z = Math.max(boltBack * .5, (dry && (!r || r < .725)) || (r > .16 && r < .725) ? .5 : 0); parts.trigger.rotation.x = 0; parts.handle.position.z = 0; showAmmo.busy = r;

  for (const s of shells) if (s.visible) { s.v.y -= 26 * dt; s.position.addScaledVector(s.v, dt); s.rotateX(s.spin.x * dt); s.rotateY(s.spin.y * dt); s.rotateZ(s.spin.z * dt); if (s.position.y < -8 || s.position.x > 12) s.visible = false; }
  if (!calm && hot > .45 && Math.random() < dt * 16) { near.worldToLocal(muzzle.getWorldPosition(tmp)); gunSmoke(tmp, .7 * UNIT, { v: new V3(rand(-.1, .1), .9, 0), life: rand(.8, 1.3), alpha: .2 * hot, drag: .4, tint: [.55, .54, .52] }); }
}

// On the start screen the rifle hangs in front of a painted wall in window light, swaying a little.
function menuPose(t, aspect) {
  const s = calm ? 0 : 1, far = 25; gunLens.fov = 30; gunLens.aspect = aspect; gunLens.updateProjectionMatrix(); key.color.setRGB(1, .965, .9); key.intensity = 4.4; rim.intensity = 0; light.uGain.value = .62;
  const h = 2 * far * Math.tan(Math.PI / 12), w = h * aspect; set.setWall(-far, w, h, w / W);
  hold.position.set(.215 * w * .62, .3, -15.5); key.position.x = hold.position.x - 9; key.target.position.x = hold.position.x + 1; hold.rotation.set(0, 0, .36, 'XYZ'); rifle.position.set(1.15, .1, 0); rifle.rotation.set(.10 + Math.sin(t * .45) * .045 * s, -1.30 + Math.sin(t * .33) * .12 * s, Math.sin(t * .27) * .02 * s, 'YXZ'); magHold.position.set(0, 0, 0); magHold.rotation.set(0, 0, 0); parts.mag.visible = true; shadeGun.value.set(0, 0); flashLight.intensity = 0; parts.bolt.position.z = 0; near.quaternion.identity();
}
// The key light and its shadow, set for the hand-held gun or for the wall.
function setKey(menu) {
  if (menu) { key.position.set(-9, 11, z0 + 16); key.target.position.set(0, 0, -22); Object.assign(key.shadow.camera, { left: -.72, right: .72, top: .72, bottom: -.72, near: .1, far: 3.4 }); key.shadow.radius = 5; key.shadow.bias = -.0012; }
  else { key.position.set(-4.2, 6.5, 2.6); key.target.position.set(.2, -1, -4.6); Object.assign(key.shadow.camera, { left: -.42, right: .42, top: .46, bottom: -.36, near: .05, far: 1.5 }); key.shadow.radius = 2.2; key.shadow.bias = -.0009; }
  key.shadow.camera.updateProjectionMatrix(); if (set.wall) set.wall.visible = menu;
}
const z0 = -20;
