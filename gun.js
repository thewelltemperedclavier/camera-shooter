// The guns, the hands that hold them, and everything they do: sway, aim, recoil, reload, changing from one to another.
import * as THREE from './vendor/three.module.js';
import { near, gunLens, lens, stage, painted, bendingShadow, picture, model, room, calm, gunView, NEAR_GLSL, ROOM_GLSL, light, renderer } from './scene.js';
import { UNIT, gunSmoke, gunFlare, rand } from './effects.js';
import { lamp, view } from './film.js';
import { ARMS, RIFLE, SHOTGUN, RAILGUN, LAUNCHER } from './arms.js';
import * as set from './wall.js';

const V3 = THREE.Vector3, Q4 = THREE.Quaternion;
near.scale.setScalar(UNIT); gunLens.near = .008; gunLens.far = 6;
const hold = new THREE.Group(), held = new THREE.Group(); near.add(hold); hold.add(held);      // held: the gun in the hands, moved by its springs

// ---- how each gun feels: its kick, its flash, and what is written on its screen
// back, up, roll, side: how hard it kicks. lit: seconds the flash lasts; bright, glare: how strong it is on the gun and on the room.
// clicks: when in the reload something snaps in or out, and how much that jolts. ready: the part of the reload after which it is loaded.
const FEEL = [
  { back: 7.2, up: 1.05, roll: [.3, 1], side: [.1, .45], heat: .1, lit: .045, bright: [.5, .85], glare: [.28, .42], color: [1, .63, .29], clicks: [[.215, -1.5], [.60, 3.4], [.725, 1.6]], cal: '5.56', ink: '#ffc27a', dim: '#1d1207' },
  { back: 17, up: 3.1, roll: [.9, 1.9], side: [.3, .8], heat: .3, lit: .07, bright: [1.3, 1.8], glare: [.5, .65], color: [1, .6, .26], clicks: [[.215, -1.8], [.60, 3.8], [.85, 1.3], [.93, -1.6]], cal: '12 GA', ink: '#ffb070', dim: '#1f0f06' },
  { back: 14, up: 1.9, roll: [.3, .9], side: [.1, .4], heat: 0, lit: .13, bright: [.9, 1.1], glare: [.3, .36], color: [.4, .92, 1], clicks: [[.215, -1.5], [.60, 3.2]], cal: 'CELL', ink: '#8ff2e4', dim: '#06201d' },
  { back: 13, up: 2.3, roll: [.6, 1.4], side: [.2, .6], heat: .12, lit: .05, bright: [.5, .8], glare: [.25, .35], color: [1, .68, .36], clicks: [[.215, -2], [.60, 4.6], [.76, .9]], cal: '40 MM', ink: '#ffc27a', dim: '#1b1407' },
];

// ---- light on the gun: a steady key from over the left shoulder with shadows, and the flash at the muzzle
const key = new THREE.DirectionalLight(0xfff3e2, 2); key.position.set(-4.2, 6.5, 2.6); key.target.position.set(.2, -1, -4.6); near.add(key, key.target); key.castShadow = true; key.shadow.mapSize.set(1536, 1536);
key.shadow.normalBias = .0025;
const flashLight = new THREE.PointLight(0xffa04a, 0, 2.2, 1.6), rim = new THREE.DirectionalLight(0xff7a2a, 0); near.add(rim, rim.target); rim.position.set(5, 1.5, -9); rim.target.position.set(0, 0, -7);

const shadeGun = { value: new THREE.Vector2(1, 1) }, shadeLeft = { value: new THREE.Vector2(1, 0) }, shadeRight = { value: new THREE.Vector2(0, 1) }, bend = { value: 0 };
const hands = {}, left = new THREE.Group(); held.add(left);
// Each gun: its pieces, and the magazine, which the left hand takes away.
const rigs = ARMS.map((arm, i) => { const g = new THREE.Group(), mag = new THREE.Group(); g.add(mag); g.visible = false; held.add(g); return { arm, feel: FEEL[i], g, mag, parts: {}, info: null }; });
let cur = rigs[RIFLE], ready = false; const hip = { pos: new V3(.52, -1.36, -4.75), rot: new Q4() }, grip = { hold: { pos: new V3(), rot: new Q4() }, mag: { pos: new V3(), rot: new Q4() } }, one = new V3();
const unpack = (list, to) => new THREE.Matrix4().set(...list).decompose(to.pos, to.rot, one);

// ---- the ammo screen on the side of the gun
const lcd = document.createElement('canvas'); lcd.width = 256; lcd.height = 156; const ink = lcd.getContext('2d'), lcdTex = new THREE.CanvasTexture(lcd); lcdTex.colorSpace = THREE.SRGBColorSpace; lcdTex.anisotropy = 4;
let shownAmmo = null; const FONT = '"Barlow Condensed", "Arial Narrow", sans-serif';
export function showAmmo(n, max, busy = 0) {
  const f = cur.feel, k = `${f.cal}|${n}|${busy ? Math.round(busy * 16) : -1}`; if (k === shownAmmo) return; shownAmmo = k; const low = n <= cur.arm.low, c = low ? '#ff4b2b' : f.ink;
  ink.fillStyle = '#080503'; ink.fillRect(0, 0, 256, 156); ink.fillStyle = low ? '#2a0a05' : f.dim; for (let y = 0; y < 156; y += 4) ink.fillRect(0, y, 256, 1);
  ink.fillStyle = c; ink.textBaseline = 'alphabetic'; ink.font = `700 122px ${FONT}`; ink.textAlign = 'right';
  if (busy) { ink.font = `600 34px ${FONT}`; ink.textAlign = 'left'; ink.fillText('RELOADING', 18, 62); for (let i = 0; i < 16; i++) { ink.globalAlpha = i / 16 < busy ? 1 : .18; ink.fillRect(18 + i * 14, 84, 10, 44); } ink.globalAlpha = 1; }
  else { ink.fillText(String(n), 152, 112); ink.font = `600 40px ${FONT}`; ink.textAlign = 'left'; ink.globalAlpha = .7; ink.fillText('/' + max, 164, 112); const w = 228 / max; for (let i = 0; i < max; i++) { ink.globalAlpha = i < n ? 1 : .15; ink.fillRect(16 + i * w, 128, w - Math.min(4, w * .34), 14); } ink.globalAlpha = 1; ink.font = `600 22px ${FONT}`; ink.fillText(low ? 'LOW' : f.cal, 166, 70); }
  lcdTex.needsUpdate = true;
}
const nearShader = (uniforms, vertex, fragment, more) => new THREE.ShaderMaterial({ uniforms: { ...gunView, ...uniforms }, vertexShader: NEAR_GLSL + vertex, fragmentShader: fragment, ...more });
const screen = new THREE.Mesh(new THREE.PlaneGeometry(.5, .3), nearShader({ t: { value: lcdTex }, k: { value: 1.5 } }, 'varying vec2 vUv; void main() { vUv = uv; vec4 p = modelViewMatrix * vec4(position, 1.); p.xyz *= .985; gl_Position = throughGunLens(p); }', 'varying vec2 vUv; uniform sampler2D t; uniform float k; void main() { vec3 c = texture2D(t, vUv).rgb; vec2 e = abs(vUv - .5) * 2.; gl_FragColor = vec4(c * k * (1. - .35 * pow(max(e.x, e.y), 4.)) + vec3(.004), 1.); }'));
screen.position.set(-.44, .33, .98).add(new V3(0, 0, .0325).applyEuler(new THREE.Euler(-.3, 0, 0)).multiplyScalar(.74)); screen.rotation.x = -.3; screen.scale.setScalar(.74); screen.frustumCulled = false; held.add(screen); const screenY = screen.position.y;

// ---- the sight: real glass, with a mark that sits out at the target like a real holographic sight. Each gun has its own mark:
// 0 a ring, 1 a broken ring as wide as the pellets spread, 2 a fine cross, 3 a chevron with marks for further away, -1 none.
const uSize = { value: .05 }, sightGlass = (kind, ink) => nearShader({ ...light, uRing: { value: 1 }, uKind: { value: kind }, uInk: { value: new V3(...ink) }, uSize }, 'varying vec2 vUv; varying vec3 vRay, vN, vP; void main() { vUv = uv; vec4 p = modelViewMatrix * vec4(position, 1.); vP = p.xyz; vN = normalize(normalMatrix * normal); vec3 eye = (inverse(modelViewMatrix) * vec4(0., 0., 0., 1.)).xyz; vRay = position - eye; gl_Position = throughGunLens(p); }', ROOM_GLSL + `varying vec2 vUv; varying vec3 vRay, vN, vP; uniform float uRing, uSize; uniform int uKind; uniform vec3 uInk;
void main() {
  vec2 a = vRay.xy / -vRay.z, q = abs(a); float r = length(a), px = fwidth(r) * .9 + .00025, w = .00062 + px * .5, k = 0., halo = exp(-r * 420.) * .12, dot_ = 1. - smoothstep(.0011, .0011 + px, r), m = max(q.x, q.y), l = min(q.x, q.y); vec3 v = normalize(-vP), n = normalize(vN); if (dot(n, v) < 0.) n = -n;
  if (uKind == 0) { float tick = (1. - smoothstep(w, w + px, l)) * step(.0235, m) * (1. - step(.0285, m)) * (a.y > .0235 ? 0. : 1.); k = max(max(1. - smoothstep(w, w + px, abs(r - .0235)), dot_), tick); halo += exp(-abs(r - .0235) * 260.) * .07; }
  else if (uKind == 1) { float t = abs(fract(atan(a.y, a.x) / 1.5707963 + .5) - .5); k = max((1. - smoothstep(w * 1.25, w * 1.25 + px, abs(r - uSize))) * step(.075, t), dot_); halo += exp(-abs(r - uSize) * 200.) * .06; }
  else if (uKind == 2) { float cross_ = (1. - smoothstep(w * .8, w * .8 + px, l)) * step(.0045, m) * (1. - step(.034, m)), tick = (1. - smoothstep(w * .7, w * .7 + px, abs(fract(q.x / .0085 + .5) - .5) * .0085)) * step(.004, q.x) * step(q.x, .031) * step(q.y, .0022); k = max(max(cross_, tick), dot_); halo += exp(-l * 700.) * step(m, .034) * .05; }
  else if (uKind == 3) { float up = a.y + q.x * 1.15, y = -a.y - .013, i = clamp(floor(y / .0125 + .5), 0., 2.); k = (1. - smoothstep(w * 1.2, w * 1.2 + px, abs(up))) * step(q.x, .0125); k = max(k, (1. - smoothstep(w, w + px, abs(y - i * .0125))) * step(q.x, .0082 - i * .0019)); halo += exp(-r * 130.) * .06; }
  float f = .035 + .9 * pow(1. - abs(dot(n, v)), 5.); vec2 e = abs(vUv - .5) * 2.; float rim = smoothstep(.86, 1., max(e.x, e.y));
  vec3 c = roomShine(v, n, .06) * f * vec3(.75, 1., 1.05) + (uKind < 0 ? vec3(0.) : uInk * (k + halo) * uRing) + vec3(.02, .05, .055) * rim; gl_FragColor = vec4(c, .05 + rim * .25); }`, { transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor });
const MARKS = [[0, [9, 1.1, .25]], [1, [9, 1.3, .25]], [2, [1.2, 8, 6.6]], [3, [9, 4.4, .6]]];

// ---- the rail gun's lights: they run out to the muzzle as it charges, and its battery shows the shots that are left
const charge = { value: 1 }, cells = { value: 1 }, burst = { value: 0 }, lights = level => nearShader({ uLevel: level, uBurst: burst }, 'varying float vAt; varying vec3 vN, vP; void main() { vAt = uv.x; vec4 p = modelViewMatrix * vec4(position, 1.); vP = p.xyz; vN = normalMatrix * normal; gl_Position = throughGunLens(p); }',
  'varying float vAt; varying vec3 vN, vP; uniform float uLevel, uBurst; void main() { float f = max(0., dot(normalize(vN), normalize(-vP))), on = smoothstep(vAt - .05, vAt + .03, uLevel), edge = exp(-pow((uLevel - vAt) * 9., 2.)) * step(uLevel, .985); vec3 c = vec3(.012, .05, .046) + vec3(.16, 1.5, 1.25) * on * (1.1 + edge * 1.6) + vec3(1.2, 2.6, 2.6) * uBurst; gl_FragColor = vec4(c * (.45 + .8 * f * f), 1.); }');

const muzzle = new THREE.Object3D(); held.add(muzzle); muzzle.add(flashLight); flashLight.position.set(-.5, .9, 1.4);
export async function load() {
  const pic = async n => { const [base, orm, normal] = await Promise.all([picture(n + '_base', { color: true }), picture(n + '_orm'), picture(n + '_normal')]); return { base, orm, normal }; }, own = m => painted(m, { nearby: true, shade: shadeGun });
  const add = (to, name, geo, mat, parent) => { const q = to[name] = new THREE.Mesh(geo, mat); q.frustumCulled = false; q.castShadow = q.receiveShadow = true; parent.add(q); return q; };
  const pane = (rig, name, geo, mark, ink) => { const q = add(rig.parts, name, geo, sightGlass(mark, ink), rig.g); q.castShadow = q.receiveShadow = false; q.renderOrder = 30; };
  await Promise.all([set.load(), (async () => {
    const [m, a, b, h] = await Promise.all([model('gun.bin'), pic('rifle_a'), pic('rifle_b'), pic('hands')]), r = rigs[RIFLE], g = m.parts, A = own(a), B = own(b); r.info = m.info;
    add(r.parts, 'near', g.near, A, r.g); add(r.parts, 'far', g.far, B, r.g); add(r.parts, 'bolt', g.bolt, A, r.g); add(r.parts, 'handle', g.handle, A, r.g); add(r.parts, 'trigger', g.trigger, A, r.g); add(r.parts, 'mag', g.mag, B, r.mag); pane(r, 'glass', g.glass, ...MARKS[RIFLE]);
    add(hands, 'right', g.right, painted(h, { nearby: true, shade: shadeRight, cloth: .9 }), held); add(hands, 'left', g.left, painted(h, { nearby: true, shade: shadeLeft, bend, cloth: .9 }), left).customDepthMaterial = bendingShadow(bend);
    unpack(m.info.hold, hip); unpack(m.info.left, grip.hold); unpack(m.info.leftMag, grip.mag);
  })(), ...[SHOTGUN, RAILGUN, LAUNCHER].map(async i => {
    const r = rigs[i], [m, maps] = await Promise.all([model(r.arm.id + '.bin'), pic(r.arm.id)]), g = m.parts, skin = own(maps); r.info = m.info;
    for (const n of ['body', 'slide', 'bolt', 'trigger', 'mag', 'drum']) if (g[n]) add(r.parts, n, g[n], skin, n === 'mag' || n === 'drum' ? r.mag : r.g);
    if (r.parts.drum) r.parts.drum.position.y = r.info.drum; pane(r, 'glass', g.glass, ...MARKS[i]); if (g.glass2) pane(r, 'glass2', g.glass2, -1, [0, 0, 0]);
    if (g.glow) { add(r.parts, 'glow', g.glow, lights(charge), r.g).castShadow = false; add(r.parts, 'magglow', g.magglow, lights(cells), r.mag).castShadow = false; }
  })]);
  ready = true; use(RIFLE); showAmmo(30, 30);
}
// Puts another gun in the hands.
export function use(i) { cur.g.visible = false; cur = rigs[i]; cur.g.visible = true; if (!cur.info) return; muzzle.position.set(...cur.info.muzzle); screen.position.y = screenY + (cur.info.screen ?? 0); flashLight.color.setRGB(...cur.feel.color); shotAge = 9; shownAmmo = null; renderer.shadowMap.needsUpdate = true; }
// All of them at once, for the first picture, so the phone has everything prepared.
export function rehearse(on) { for (const r of rigs) r.g.visible = on || r === cur; for (const s of shells) s.visible = on; }

// ---- spent rounds: brass from the rifle, red shells from the shotgun
const brass = painted({}, { nearby: true, color: new THREE.Color(.62, .36, .1), roughness: .26, metalness: 1 }), plastic = painted({}, { nearby: true, color: new THREE.Color(.46, .03, .02), roughness: .38, metalness: 0 }), turned = list => new THREE.LatheGeometry(list.map(([x, y]) => new THREE.Vector2(x, y)), 18);
const casing = (...parts) => { const m = new THREE.Group(); for (const [geo, mat] of parts) { const q = new THREE.Mesh(geo, mat); q.frustumCulled = false; m.add(q); } m.visible = false; m.v = new V3(); m.spin = new V3(); near.add(m); return m; };
const small = turned([[0, -.18], [.05, -.18], [.053, -.172], [.053, -.162], [.046, -.156], [.046, -.146], [.051, -.136], [.049, .09], [.034, .135], [.033, .19], [.028, .19], [.028, .15], [0, .14]]), base = turned([[0, -.36], [.122, -.36], [.122, -.335], [.112, -.32], [.112, -.19], [.108, -.185]]), tube = turned([[.108, -.19], [.108, .34], [.1, .37], [.093, .34], [.093, -.05], [0, -.05]]);
const spent = { brass: Array.from({ length: 12 }, () => casing([small, brass])), red: Array.from({ length: 4 }, () => casing([base, brass], [tube, plastic])) }, shells = [...spent.brass, ...spent.red]; let shellAt = 0;
function eject(list, vx, vy, spin) {
  const c = list[shellAt++ % list.length]; near.worldToLocal(held.localToWorld(c.position.set(...cur.info.port))); c.quaternion.copy(hold.quaternion).multiply(held.quaternion); c.rotateX(-1.57); c.visible = true; c.v.set(rand(vx * .8, vx * 1.2), rand(vy * .8, vy * 1.25), rand(.6, 2.4)).applyQuaternion(hold.quaternion); c.spin.set(rand(-18, 18), rand(-6, 6), rand(14, 30)).multiplyScalar(spin);
}

// ---- springs, so the gun settles like something with weight
const spring = (k, c) => ({ x: 0, v: 0, step(dt, to = 0) { const n = Math.max(1, Math.ceil(dt / .008)), h = dt / n; for (let i = 0; i < n; i++) { this.v += ((to - this.x) * k - this.v * c) * h; this.x += this.v * h; } return this.x; } });
const back = spring(420, 25), rise = spring(300, 21), rollS = spring(260, 17), sideS = spring(260, 19), lagX = spring(120, 15), lagY = spring(120, 15), jolt = spring(330, 17), drumS = spring(620, 27);
let playing = false, W = 1, H = 1, aimK = 0, flashFor = 0, hot = 0, boltBack = 0, lastR = 0, shotSide = 1, shotAge = 9, ejected = true, turns = 0, steam = 0, shownFor = 9;
export function resize(w, h) { W = w; H = h; }
export function setPlaying(on) { playing = on; setKey(!on); for (const s of shells) s.visible = false; for (const s of [back, rise, rollS, sideS, lagX, lagY, jolt, drumS]) s.x = s.v = 0; aimK = flashFor = hot = lastR = turns = 0; shotAge = 9; ejected = true; }
let every = 1, shadowAge = 0; export const setShadows = n => { every = n; key.castShadow = n > 0; renderer.shadowMap.needsUpdate = true; };      // drawn again every n pictures, 0 for none

const tmp = new V3(), q1 = new Q4(), q2 = new Q4(), eul = new THREE.Euler(), span = ([a, b]) => rand(a, b);
// Where the muzzle is out in the room, about a metre from the player, so tracers leave the barrel.
export function muzzleAt(out) { muzzle.getWorldPosition(out).applyMatrix4(lens.matrixWorldInverse).applyMatrix4(gunLens.projectionMatrix); out.z = .5; out.unproject(lens); return out.sub(lens.position).normalize().multiplyScalar(1.1); }

// What comes out of each muzzle. p: where it is, s: how big one unit is there.
const petals = () => 3 + (Math.random() * 4 | 0), FIRE = [
  (p, s) => {
    gunFlare({ pos: p, size: rand(1.5, 2.3) * s, turn: rand(0, 6.28), kind: petals(), life: .05, hold: true, color: [3.6, 3.3, 3] }); gunFlare({ pos: p, size: rand(2.6, 3.4) * s, life: .06, color: [1.1, .42, .1] });
    if (!calm || Math.random() < .3) gunSmoke(p, rand(1.1, 1.8) * s, { v: new V3(rand(-.6, .6), rand(.3, .9), rand(-4, -1.5)), life: rand(.45, .8), alpha: .34, bright: 1.1, tint: [.5, .49, .47] });
  },
  (p, s) => {
    gunFlare({ pos: p, size: rand(2.4, 3) * s, turn: rand(0, 6.28), kind: petals(), life: .07, hold: true, color: [4.4, 3.7, 3] }); gunFlare({ pos: p, size: rand(1.4, 1.9) * s, turn: rand(0, 6.28), kind: petals(), life: .05, hold: true, color: [4, 3.4, 3] }); gunFlare({ pos: p, size: rand(3.8, 4.5) * s, life: .09, color: [1.2, .45, .1] });
    for (let i = 0; i < (calm ? 1 : 4); i++) gunSmoke(p, rand(1.7, 2.9) * s, { v: new V3(rand(-1, 1), rand(.2, 1.3), rand(-7, -2)), life: rand(.6, 1.15), alpha: .4, bright: 1.1, tint: [.52, .5, .47] });
  },
  (p, s) => {
    gunFlare({ pos: p, size: .55 * s, grow: 7, kind: 2, life: .24, ease: 2, color: [.5, 2.3, 2.6] }); gunFlare({ pos: p, size: rand(4.4, 5.2) * s, kind: 1, turn: rand(-.3, .3), life: .12, color: [.9, 2.8, 3.1] }); gunFlare({ pos: p, size: 4.6 * s, life: .15, color: [.17, .75, .88] });
    for (let i = 0; i < (calm ? 1 : 3); i++) gunSmoke(p, rand(1.2, 2) * s, { v: new V3(rand(-1.2, 1.2), rand(-.2, 1.2), rand(-3, -.5)), life: rand(.4, .7), alpha: .2, bright: 1.5, tint: [.55, .7, .74] });
  },
  (p, s) => {
    gunFlare({ pos: p, size: rand(1.7, 2.3) * s, turn: rand(0, 6.28), kind: petals(), life: .05, hold: true, color: [3, 2.4, 1.9] }); gunFlare({ pos: p, size: rand(2.8, 3.4) * s, life: .07, color: [1, .42, .12] });
    for (let i = 0; i < (calm ? 1 : 5); i++) gunSmoke(p, rand(1.6, 2.8) * s, { v: new V3(rand(-1, 1), rand(.1, 1.2), rand(-6, -1.5)), life: rand(.7, 1.35), alpha: .46, bright: 1.05, tint: [.55, .54, .52] });
  },
];
export function shoot() {
  const f = cur.feel, k = 1 - aimK * .5; back.v += f.back * (1 - aimK * .35); rise.v += f.up * k; shotSide = Math.random() < .62 ? shotSide : -shotSide; rollS.v += shotSide * span(f.roll) * k; sideS.v += shotSide * span(f.side) * k; flashFor = f.lit; boltBack = 1; hot = Math.min(1, hot + f.heat); shotAge = 0; ejected = false; turns++; if (!ready) return;
  held.updateWorldMatrix(true, true); near.worldToLocal(muzzle.getWorldPosition(tmp)); FIRE[rigs.indexOf(cur)](tmp, UNIT * (1 - aimK * .5)); if (cur === rigs[RIFLE]) { ejected = true; eject(spent.brass, 7, 4.5, 1); }
}

const smooth = x => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); }, ramp = (x, a, b) => smooth((x - a) / (b - a)), easeIn = x => { x = Math.min(1, Math.max(0, x)); return x * x; };
const from = new V3(), to = new V3();
// reload: 0, or progress from 0 to 1. turn: how fast the view is turning {x, y}. aiming: 0 to 1. dry: the magazine is empty.
// stow: 0 in the hands, 1 lowered out of sight, for changing guns. full: how much of the magazine is left, 0 to 1.
export function draw(t, dt, { reload = 0, turn = { x: 0, y: 0 }, aiming = 0, dry = false, stow = 0, full = 1 } = {}) {
  hold.visible = ready; if (!ready) return; const aspect = W / H, P = cur.parts, info = cur.info; near.quaternion.copy(lens.quaternion); shotAge += dt; const busy = reload || stow || shotAge < .6;
  hands.left.visible = hands.right.visible = left.visible = playing; if (every && (++shadowAge >= every || busy)) { shadowAge = 0; renderer.shadowMap.needsUpdate = true; }
  if (!playing) { menuPose(t, dt, aspect); return; }
  gunLens.aspect = aspect; aimK += (aiming - aimK) * (1 - Math.exp(-dt * 13)); if (aiming && aimK > .995) aimK = 1; const k = smooth(aimK), live = calm ? 0 : 1; gunLens.fov = 50 - 9 * k; gunLens.updateProjectionMatrix(); uSize.value = (cur.arm.cone?.[1] ?? .05) / view.y * Math.tan(gunLens.fov * Math.PI / 360);
  key.color.setRGB(1, .955, .89).multiply(room.tint); key.intensity = room.level * 2.1 * room.dim; rim.intensity = 0; light.uGain.value = room.dim;

  // from the hip: lower right. Aiming: the sight sits on the middle of the screen.
  const wide = Math.max(0, Math.min(1.5, aspect / .46 - 1)); from.copy(hip.pos); from.x += wide * .62; from.y -= wide * .1; from.z += .75; to.set(0, -info.sight, -2.5); hold.position.lerpVectors(from, to, k); q1.identity(); hold.quaternion.copy(hip.rot).slerp(q1, k); hold.position.y -= Math.sin(k * Math.PI) * .12;
  const lim = v => Math.max(-.16, Math.min(.16, v)), lx = lagX.step(dt, lim(turn.x * .05)), ly = lagY.step(dt, lim(turn.y * .05)), b = back.step(dt), up = rise.step(dt), rl = rollS.step(dt), sd = sideS.step(dt), still = 1 - k * .86;
  const f = cur.feel, glare = Math.max(0, flashFor / f.lit); flashFor -= dt; hot = Math.max(0, hot - dt * .35); boltBack = Math.max(0, boltBack - dt * 17); const lit = flashFor > 0; flashLight.intensity = lit ? span(f.bright) * (f.lit > .1 ? glare : 1) : 0;
  if (lit && !calm) lamp(.5 + (hold.position.x * .12) * (1 - k), .45, .3, span(f.glare), ...f.color);      // kept small: big flashes this fast can harm people sensitive to them

  // ---- reload
  const r = reload, turnUp = r ? ramp(r, 0, .17) * (1 - ramp(r, .84, 1)) : 0; if (r && !lastR) jolt.v += .6; for (const [at, v] of f.clicks) if (lastR < at && r >= at) jolt.v += v; lastR = r; const j = jolt.step(dt);
  held.position.set(Math.sin(t * 1.1) * .013 * still * live + lx * (1 - k * .6), Math.sin(t * 1.9 + .6) * .012 * still * live + ly * (1 - k * .6) - up * .05 + j * .08, b * .62);
  held.rotation.set(up * (1 - k * .55) + j * .035 + Math.sin(t * 1.5) * .0022 * live * still, -lx * .5 * (1 - k * .8) + sd * .22, rl * .12 + Math.sin(t * .9) * .003 * live * still);
  if (turnUp) { held.position.x += turnUp * -.02; held.position.y += turnUp * .92; held.position.z += turnUp * -.75; eul.set(turnUp * .32, turnUp * .30, turnUp * -.50, 'YXZ'); held.quaternion.premultiply(q2.setFromEuler(eul)); }
  if (stow) { const s = smooth(stow); held.position.x += s * .5; held.position.y -= s * 2.7; held.position.z += s * .4; eul.set(s * -.72, s * .16, s * -.42, 'YXZ'); held.quaternion.premultiply(q2.setFromEuler(eul)); }
  const toMag = r ? ramp(r, .035, .17) * (1 - ramp(r, .72, .87)) : 0, out = r > .2 && r < .61 ? (r < .4 ? easeIn((r - .2) / .15) : 1 - smooth((r - .43) / .17)) : 0, mag = cur.mag;      // out: 0 in the gun, 1 out of sight below
  mag.position.set(out * -.9, out * -4.6, out * .62); mag.rotation.set(out * -.35, 0, out * -.3); mag.visible = !(r > .37 && r < .43);
  bend.value = toMag; shadeLeft.value.set(1 - toMag, toMag); shadeGun.value.x = 1 - ramp(toMag, 0, .5);
  left.position.lerpVectors(grip.hold.pos, grip.mag.pos, toMag); left.quaternion.copy(grip.hold.rot).slerp(grip.mag.rot, toMag); left.position.y -= Math.sin(toMag * Math.PI) * .5; left.position.x -= Math.sin(toMag * Math.PI) * .32;
  if (out) { tmp.copy(left.position).applyEuler(mag.rotation).add(mag.position); left.position.copy(tmp); left.quaternion.premultiply(mag.quaternion); }

  // ---- what moves on each gun
  if (P.slide) {      // the pump, with the left hand on it: back to throw out the shell, forward for the next
    const pump = Math.max(ramp(shotAge, .16, .25) * (1 - ramp(shotAge, .34, .43)), r ? ramp(r, .83, .87) * (1 - ramp(r, .905, .945)) : 0); P.slide.position.z = pump * .45; P.bolt.position.z = pump * .5; left.position.z += pump * .45 * (1 - toMag); held.rotation.x -= pump * .035; held.rotation.z += pump * .03; held.position.z += pump * .06;
    if (!ejected && shotAge > .22) { ejected = true; held.updateWorldMatrix(true, false); eject(spent.red, 5.2, 4.6, .55); }
  } else if (P.glow) {      // the rail gun fills up again after every shot, and needs its battery for that
    charge.value = r ? r < .2 ? 1.05 : r < .64 ? Math.max(0, 1.05 - (r - .2) * 14) : (r - .64) / .3 * 1.05 : Math.min(1.05, shotAge / .98); cells.value = (r > .4 ? 1 : full) + .05; burst.value = Math.max(0, 1 - shotAge / .11);
    if (!calm && shotAge < 1 && (steam += dt * 14) > 1) { steam = 0; const i = Math.random() * 5 | 0; near.worldToLocal(held.localToWorld(tmp.set(rand(-.2, .2), .34, -4.12 - i * .55))); gunSmoke(tmp, rand(.7, 1.1) * UNIT, { v: new V3(rand(-.2, .2), rand(.7, 1.2), 0), life: rand(.4, .7), alpha: .2 * (1 - shotAge), drag: .8, bright: 1.4, tint: [.6, .68, .7] }); }
  } else if (P.drum) { if (r > .37 && r < .43) drumS.x = drumS.v = turns = 0; P.drum.rotation.z = drumS.step(dt, turns * Math.PI / 3); }      // one sixth of a turn for the next grenade
  else P.bolt.position.z = Math.max(boltBack * .5, (dry && (!r || r < .725)) || (r > .16 && r < .725) ? .5 : 0);

  for (const s of shells) if (s.visible) { s.v.y -= 26 * dt; s.position.addScaledVector(s.v, dt); s.rotateX(s.spin.x * dt); s.rotateY(s.spin.y * dt); s.rotateZ(s.spin.z * dt); if (s.position.y < -8 || s.position.x > 12) s.visible = false; }
  if (!calm && hot > .45 && !stow && Math.random() < dt * 16) { near.worldToLocal(muzzle.getWorldPosition(tmp)); gunSmoke(tmp, .7 * UNIT, { v: new V3(rand(-.1, .1), .9, 0), life: rand(.8, 1.3), alpha: .2 * hot, drag: .4, tint: [.55, .54, .52] }); }
}

// On the start screen the gun hangs in front of a painted wall in window light, swaying a little.
function menuPose(t, dt, aspect) {
  const s = calm ? 0 : 1, far = 25, P = cur.parts; gunLens.fov = 30; gunLens.aspect = aspect; gunLens.updateProjectionMatrix(); key.color.setRGB(1, .965, .9); key.intensity = 4.4; rim.intensity = 0; light.uGain.value = .62; shownFor += dt; const come = s * Math.exp(-shownFor * 7);      // come: a gun that was just picked swings in
  const h = 2 * far * Math.tan(Math.PI / 12), w = h * aspect; set.setWall(-far, w, h, w / W); const off = cur.info.long ? (cur.info.long[0] + cur.info.long[1]) / 2 - 1.26 : 0;
  hold.position.set(.215 * w * .62, .74, -16); key.position.x = hold.position.x - 9; key.target.position.x = hold.position.x + 1; hold.rotation.set(0, 0, .36 - come * .5, 'XYZ'); held.position.set(1.15 - .9636 * off, .1 - come * 2.2, .2675 * off); held.rotation.set(.10 + Math.sin(t * .45) * .045 * s + come * .5, -1.30 + Math.sin(t * .33) * .12 * s, Math.sin(t * .27) * .02 * s, 'YXZ'); cur.mag.position.set(0, 0, 0); cur.mag.rotation.set(0, 0, 0); cur.mag.visible = true; shadeGun.value.set(0, 0); flashLight.intensity = 0;
  if (P.bolt) P.bolt.position.z = 0; if (P.slide) P.slide.position.z = 0; if (P.drum) P.drum.rotation.z = 0; charge.value = Math.min(1.05, shownFor / .8); cells.value = 1.05; burst.value = 0; near.quaternion.identity();
}
export function show(i) { use(i); shownFor = 0; const n = ARMS[i].mag; showAmmo(n, n); }      // another one on the start screen
// The key light and its shadow, set for the hand-held gun or for the wall.
function setKey(menu) {
  if (menu) { key.position.set(-9, 11, z0 + 16); key.target.position.set(0, 0, -22); Object.assign(key.shadow.camera, { left: -.72, right: .72, top: .72, bottom: -.72, near: .1, far: 3.4 }); key.shadow.radius = 5; key.shadow.bias = -.0012; }
  else { key.position.set(-4.2, 6.5, 2.6); key.target.position.set(.2, -1, -4.6); Object.assign(key.shadow.camera, { left: -.42, right: .42, top: .46, bottom: -.36, near: .05, far: 1.5 }); key.shadow.radius = 2.2; key.shadow.bias = -.0009; }
  key.shadow.camera.updateProjectionMatrix(); if (set.wall) set.wall.visible = menu;
}
const z0 = -20;
