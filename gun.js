// The guns, the hands that hold them, and everything they do: sway, aim, recoil, reload, changing from one to another.
import * as THREE from './vendor/three.module.js';
import { near, gunLens, lens, stage, painted, bendingShadow, picture, loose, model, room, calm, gunView, NEAR_GLSL, ROOM_GLSL, light, renderer } from './scene.js';
import { stepEffects, frosty, UNIT, gunSmoke, gunFlare, rand } from './effects.js';
import { lamp, view } from './film.js';
import { ARMS, RIFLE, SHOTGUN, RAILGUN, LAUNCHER, ARCGUN, FREEZER, MINIGUN, GRAVGUN, BLADEGUN } from './arms.js';
import { LOOK as HOLE, uRing } from './hole.js';
import * as blades from './blades.js';
import * as set from './wall.js';

const V3 = THREE.Vector3, Q4 = THREE.Quaternion;
near.scale.setScalar(UNIT); gunLens.near = .008; gunLens.far = 6;
const hold = new THREE.Group(), held = new THREE.Group(); near.add(hold); hold.add(held);      // held: the gun in the hands, moved by its springs

// ---- how each gun feels: its kick, its flash, and what is written on its screen
// back, up, roll, side: how hard it kicks. lit: seconds the flash lasts; bright, glare: how strong it is on the gun and on the room.
// clicks: when in the reload something snaps in or out, and how much that jolts. ready: the part of the reload after which it is loaded.
const FEEL = [
  { back: 7.2, up: 1.05, roll: [.3, 1], side: [.1, .45], heat: .1, lit: .045, bright: [.5, .85], glare: [.28, .42], color: [1, .63, .29], clicks: [[.215, -1.5], [.60, 3.4], [.725, 1.6]], cal: '5.56', dim: '#1d1207' },
  { back: 17, up: 3.1, roll: [.9, 1.9], side: [.3, .8], heat: .3, lit: .07, bright: [1.3, 1.8], glare: [.5, .65], color: [1, .6, .26], clicks: [[.215, -1.8], [.60, 3.8], [.85, 1.3], [.93, -1.6]], cal: '12 GA', dim: '#1f0f06' },
  { back: 14, up: 1.9, roll: [.3, .9], side: [.1, .4], heat: 0, lit: .13, bright: [.9, 1.1], glare: [.3, .36], color: [.4, .92, 1], clicks: [[.215, -1.5], [.60, 3.2]], cal: 'CELL', dim: '#06201d' },
  { back: 13, up: 2.3, roll: [.6, 1.4], side: [.2, .6], heat: .12, lit: .05, bright: [.5, .8], glare: [.25, .35], color: [1, .68, .36], clicks: [[.215, -2], [.60, 4.6], [.76, .9]], cal: '40 MM', dim: '#1b1407' },
  { back: 8.4, up: 1.15, roll: [.4, 1.1], side: [.15, .5], heat: 0, lit: .10, bright: [.8, 1], glare: [.08, .12], color: [.58, .52, 1], clicks: [[.215, -1.5], [.60, 3.2]], cal: 'VOLT', dim: '#0e0b24' },
  { back: 4.4, up: .5, roll: [.2, .6], side: [.08, .3], heat: 0, lit: .06, bright: [.3, .42], glare: [.05, .08], color: [.5, .86, 1], clicks: [[.215, -1.7], [.60, 3.4]], cal: 'CRYO', dim: '#06202a' },
  { back: 2.7, up: .3, roll: [.15, .6], side: [.08, .36], heat: .05, lit: .09, bright: [.5, .58], glare: [.17, .19], color: [1, .6, .27], clicks: [[.215, -2], [.60, 4.4], [.74, 1.2]], cal: '7.62', dim: '#200c08' },      // its light hardly changes from one shot to the next: at 18 a second it would flicker
  { back: 13, up: 1.8, roll: [.3, .9], side: [.1, .4], heat: 0, lit: .16, bright: [.9, 1.1], glare: [.2, .25], color: [1, .34, .8], clicks: [[.215, -1.8], [.60, 3.6]], cal: 'MASS', dim: '#22081c' },
  { back: 9.5, up: 1.2, roll: [.5, 1.2], side: [.2, .6], heat: 0, lit: .05, bright: [.16, .26], glare: [.02, .03], color: [1, .78, .4], clicks: [[.215, -1.7], [.60, 4]], cal: 'SAW', dim: '#131b08' },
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
  const f = cur.feel, k = `${f.cal}|${n}|${busy ? Math.round(busy * 16) : -1}`; if (k === shownAmmo) return; shownAmmo = k; const low = n <= Math.round(cur.arm.low * max / cur.arm.mag), c = low ? '#ff4b2b' : cur.arm.ink;
  ink.fillStyle = '#080503'; ink.fillRect(0, 0, 256, 156); ink.fillStyle = low ? '#2a0a05' : f.dim; for (let y = 0; y < 156; y += 4) ink.fillRect(0, y, 256, 1);
  ink.fillStyle = c; ink.textBaseline = 'alphabetic'; ink.font = `700 122px ${FONT}`; ink.textAlign = 'right';
  if (busy) { ink.font = `600 34px ${FONT}`; ink.textAlign = 'left'; ink.fillText('RELOADING', 18, 62); for (let i = 0; i < 16; i++) { ink.globalAlpha = i / 16 < busy ? 1 : .18; ink.fillRect(18 + i * 14, 84, 10, 44); } ink.globalAlpha = 1; }
  else { ink.fillText(String(n), 152, 112); ink.font = `600 40px ${FONT}`; ink.textAlign = 'left'; ink.globalAlpha = .7; ink.fillText('/' + max, 164, 112); const w = 228 / max; for (let i = 0; i < max; i++) { ink.globalAlpha = i < n ? 1 : .15; ink.fillRect(16 + i * w, 128, w - Math.min(4, w * .34), 14); } ink.globalAlpha = 1; ink.font = `600 22px ${FONT}`; ink.fillText(low ? 'LOW' : f.cal, 166, 70); }
  lcdTex.needsUpdate = true;
}
const nearShader = (uniforms, vertex, fragment, more) => new THREE.ShaderMaterial({ uniforms: { ...gunView, ...uniforms }, vertexShader: NEAR_GLSL + vertex, fragmentShader: fragment, ...more });
const screen = new THREE.Mesh(new THREE.PlaneGeometry(.5, .3), nearShader({ t: { value: lcdTex }, k: { value: 1.5 } }, 'varying vec2 vUv; void main() { vUv = uv; vec4 p = modelViewMatrix * vec4(position, 1.); p.xyz *= .985; gl_Position = throughGunLens(p); }', 'varying vec2 vUv; uniform sampler2D t; uniform float k; void main() { vec3 c = texture2D(t, vUv).rgb; vec2 e = abs(vUv - .5) * 2.; gl_FragColor = vec4(c * k * (1. - .35 * pow(max(e.x, e.y), 4.)) + vec3(.004), 0.); }'));
screen.position.set(-.44, .33, .98).add(new V3(0, 0, .0325).applyEuler(new THREE.Euler(-.3, 0, 0)).multiplyScalar(.74)); screen.rotation.x = -.3; screen.scale.setScalar(.74); screen.frustumCulled = false; held.add(screen); const screenY = screen.position.y;

// ---- the sight: real glass, with a mark that sits out at the target like a real holographic sight. Each gun has its own mark:
// 0 a ring, 1 a broken ring as wide as the pellets spread, 2 a fine cross, 3 a chevron with marks for further away, 4 three arcs,
// 5 six strokes like a snowflake, 6 a web of rings as on an old anti-aircraft gun, 7 three arms that wind inwards, 8 the teeth of a saw, -1 none.
const CLEAR = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor };
const uSize = { value: .05 }, sightGlass = (kind, ink) => nearShader({ ...light, uRing: { value: 1 }, uKind: { value: kind }, uInk: { value: new V3(...ink) }, uSize }, 'varying vec2 vUv; varying vec3 vRay, vN, vP; void main() { vUv = uv; vec4 p = modelViewMatrix * vec4(position, 1.); vP = p.xyz; vN = normalize(normalMatrix * normal); vec3 eye = (inverse(modelViewMatrix) * vec4(0., 0., 0., 1.)).xyz; vRay = position - eye; gl_Position = throughGunLens(p); }', ROOM_GLSL + `varying vec2 vUv; varying vec3 vRay, vN, vP; uniform float uRing, uSize; uniform int uKind; uniform vec3 uInk;
void main() {
  vec2 a = vRay.xy / -vRay.z, q = abs(a); float r = length(a), px = fwidth(r) * .9 + .00025, w = .00062 + px * .5, k = 0., halo = exp(-r * 420.) * .12, dot_ = 1. - smoothstep(.0011, .0011 + px, r), m = max(q.x, q.y), l = min(q.x, q.y); vec3 v = normalize(-vP), n = normalize(vN); if (dot(n, v) < 0.) n = -n;
  if (uKind == 0) { float tick = (1. - smoothstep(w, w + px, l)) * step(.0235, m) * (1. - step(.0285, m)) * (a.y > .0235 ? 0. : 1.); k = max(max(1. - smoothstep(w, w + px, abs(r - .0235)), dot_), tick); halo += exp(-abs(r - .0235) * 260.) * .07; }
  else if (uKind == 1) { float t = abs(fract(atan(a.y, a.x) / 1.5707963 + .5) - .5); k = max((1. - smoothstep(w * 1.25, w * 1.25 + px, abs(r - uSize))) * step(.075, t), dot_); halo += exp(-abs(r - uSize) * 200.) * .06; }
  else if (uKind == 2) { float cross_ = (1. - smoothstep(w * .8, w * .8 + px, l)) * step(.0045, m) * (1. - step(.034, m)), tick = (1. - smoothstep(w * .7, w * .7 + px, abs(fract(q.x / .0085 + .5) - .5) * .0085)) * step(.004, q.x) * step(q.x, .031) * step(q.y, .0022); k = max(max(cross_, tick), dot_); halo += exp(-l * 700.) * step(m, .034) * .05; }
  else if (uKind == 3) { float up = a.y + q.x * 1.15, y = -a.y - .013, i = clamp(floor(y / .0125 + .5), 0., 2.); k = (1. - smoothstep(w * 1.2, w * 1.2 + px, abs(up))) * step(q.x, .0125); k = max(k, (1. - smoothstep(w, w + px, abs(y - i * .0125))) * step(q.x, .0082 - i * .0019)); halo += exp(-r * 130.) * .06; }
  else if (uKind == 4) { float t = abs(fract(atan(a.x, a.y) * .4774648) - .5); k = max((1. - smoothstep(w * 1.3, w * 1.3 + px, abs(r - .031))) * step(.17, t), dot_); halo += exp(-abs(r - .031) * 220.) * step(.17, t) * .08; }
  else if (uKind == 5) { float t = atan(a.x, a.y) * .9549297, c = (fract(t + .5) - .5) / .9549297, off = abs(sin(c)) * r, on = step(.011, r) * (1. - step(.0255, r)); k = max((1. - smoothstep(w, w + px, off)) * on, dot_); float barb = abs(off - (r - .0165) * .8); k = max(k, (1. - smoothstep(w * .8, w * .8 + px, barb)) * step(.0165, r) * (1. - step(.0215, r))); halo += exp(-off * 420.) * on * .06; }
  else if (uKind == 6) { float d = abs(q.x - q.y) * .7071, on = step(.013, r) * (1. - step(.036, r)); k = max(max(1. - smoothstep(w, w + px, abs(r - .036)), 1. - smoothstep(w * .8, w * .8 + px, abs(r - .013))), max((1. - smoothstep(w * .8, w * .8 + px, d)) * on, dot_)); halo += exp(-abs(r - .036) * 240.) * .06; }
  else if (uKind == 7) { float t = atan(a.x, a.y) * .4774648 - log(max(r, .002) / .009) * .52, c = (fract(t + .5) - .5) * 6.2831853 / 3. * r * .86, on = smoothstep(.0085, .011, r) * (1. - smoothstep(.030, .036, r)); k = max((1. - smoothstep(w * 1.3, w * 1.3 + px, abs(c))) * on, dot_); halo += exp(-abs(c) * 300.) * on * .07; }
  else if (uKind == 8) { float t = fract(atan(a.x, a.y) * 1.9098593), R = .0265 + .0062 * t; k = max(1. - smoothstep(w, w + px, abs(r - R)), (1. - smoothstep(w, w + px, min(t, 1. - t) * r * .5236)) * step(.0265, r) * step(r, .0327)); k = max(k, dot_); halo += exp(-abs(r - R) * 300.) * .04; }
  float f = .035 + .9 * pow(1. - abs(dot(n, v)), 5.); vec2 e = abs(vUv - .5) * 2.; float rim = smoothstep(.86, 1., max(e.x, e.y));
  vec3 c = roomShine(v, n, .06) * f * vec3(.75, 1., 1.05) + (uKind < 0 ? vec3(0.) : uInk * (k + halo) * uRing) + vec3(.02, .05, .055) * rim; gl_FragColor = vec4(c, .05 + rim * .25); }`, { ...CLEAR, side: THREE.DoubleSide });
const MARKS = [[0, [9, 1.1, .25]], [1, [9, 1.3, .25]], [2, [1.2, 8, 6.6]], [3, [9, 4.4, .6]], [4, [4.4, 4, 10]], [5, [1.6, 7, 10]], [6, [9, 3.1, 2.2]], [7, [9, 2.6, 7]], [8, [4, 6.6, 1.1]]];

// ---- lights on the rail gun, the arc gun, the freeze gun and the gravity gun: they run out to the muzzle as it charges, and what is lit on the magazine shows
// the shots that are left. Three colours for each: off, on, and as it fires.
const LIT = { [RAILGUN]: [[.012, .05, .046], [.16, 1.5, 1.25], [1.2, 2.6, 2.6]], [ARCGUN]: [[.016, .013, .05], [.62, .52, 2.4], [1.8, 1.7, 4.2]], [FREEZER]: [[.010, .04, .055], [.2, 1.0, 1.6], [.6, 1.3, 1.8]], [GRAVGUN]: [[.05, .012, .04], [1.7, .28, 1.2], [2.8, 1, 2.2]] };
const charge = { value: 1 }, cells = { value: 1 }, burst = { value: 0 }, clock = { value: 0 }, power = { value: 1 }, lights = (level, [off, on, fires]) => nearShader({ uLevel: level, uBurst: burst, uOff: { value: new V3(...off) }, uOn: { value: new V3(...on) }, uFires: { value: new V3(...fires) } }, 'varying float vAt; varying vec3 vN, vP; void main() { vAt = uv.x; vec4 p = modelViewMatrix * vec4(position, 1.); vP = p.xyz; vN = normalMatrix * normal; gl_Position = throughGunLens(p); }',
  'varying float vAt; varying vec3 vN, vP; uniform float uLevel, uBurst; uniform vec3 uOff, uOn, uFires; void main() { float f = max(0., dot(normalize(vN), normalize(-vP))), on = smoothstep(vAt - .05, vAt + .03, uLevel), edge = exp(-pow((uLevel - vAt) * 9., 2.)) * step(uLevel, .985); vec3 c = uOff + uOn * on * (1.1 + edge * 1.6) + uFires * uBurst; gl_FragColor = vec4(c * (.45 + .8 * f * f), 0.); }');

// ---- the arc gun's glass ball: threads of light that wander from the pin in the middle to the glass, and reach forward as it fires
const BALL = new V3(0, .2, .93), ballLook = () => nearShader({ ...light, uTime: clock, uBurst: burst, uPower: power, uMid: { value: BALL } }, 'varying vec3 vAt, vRay, vN, vP; uniform vec3 uMid; void main() { vec4 p = modelViewMatrix * vec4(position, 1.); vP = p.xyz; vN = normalize(normalMatrix * normal); vAt = (position - uMid) / .285; vRay = position - (inverse(modelViewMatrix) * vec4(0., 0., 0., 1.)).xyz; gl_Position = throughGunLens(p); }', ROOM_GLSL + `varying vec3 vAt, vRay, vN, vP; uniform float uTime, uBurst, uPower;
float h(float n) { return fract(sin(n * 12.9898) * 43758.5453); }
float z(float x) { float i = floor(x), f = x - i; f = f * f * (3. - 2. * f); return mix(h(i), h(i + 1.), f) - .5; }
void main() {
  vec3 d = normalize(vRay), P = vAt, c = vec3(0.), v = normalize(-vP), N = normalize(vN); if (dot(N, v) < 0.) N = -N; float mid = length(P - d * dot(P, d));
  for (int i = 0; i < 6; i++) {
    float k = float(i), y = sin(uTime * (.41 + k * .07) + k * 1.9) * .82, w = k * 2.4 + uTime * (.5 + .16 * k) * (i % 2 == 0 ? 1. : -1.); vec3 E = vec3(cos(w) * sqrt(1. - y * y), y, sin(w) * sqrt(1. - y * y)); E = normalize(mix(E, vec3(E.xy * .5, -1.), min(.85, uBurst))); float b = dot(d, E), s = clamp((dot(E, P) - b * dot(d, P)) / max(.02, 1. - b * b), .1, 1.), far = uTime * 7. + k * 13.;
    vec3 q = E * s + vec3(z(s * 6. + far), z(s * 6. - far + 31.), z(s * 7. + far + 57.)) * .5 * s * (1.15 - s); float off = length(cross(q - P, d)), beat = .55 + .9 * h(floor(uTime * 13.) + k * 3.7), thin = .0024 / (off * off + .0009) + .010 / (off + .05); c += mix(vec3(2.1, .75, 1.9), vec3(.55, .5, 2.2), smoothstep(.1, .6, s)) * thin * beat * .34; vec3 o = P - E; c += vec3(1.1, 1., 3.) * exp(-dot(o, o) * 45.) * beat * .7; }
  c = c * uPower * (1. + 2.2 * uBurst) + vec3(1.6, 1.1, 2.8) * exp(-mid * mid * 34.) * (.5 + uBurst * 2.) * uPower + vec3(.05, .04, .16) * uPower; float f = .04 + .96 * pow(1. - abs(dot(N, v)), 4.); c += roomShine(v, N, .05) * f; gl_FragColor = vec4(c, .16 + f * .35); }`, CLEAR);
// The ice that has grown over the freeze gun's nozzle.
const iceLook = () => nearShader({ ...light }, 'varying vec3 vN, vP, vAt; void main() { vec4 p = modelViewMatrix * vec4(position, 1.); vP = p.xyz; vN = normalMatrix * normal; vAt = position; gl_Position = throughGunLens(p); }', ROOM_GLSL + `varying vec3 vN, vP, vAt;
float h(vec3 p) { p = fract(p * .3183099 + .1) * 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float n3(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(mix(mix(h(i), h(i + vec3(1., 0., 0.)), f.x), mix(h(i + vec3(0., 1., 0.)), h(i + vec3(1., 1., 0.)), f.x), f.y), mix(mix(h(i + vec3(0., 0., 1.)), h(i + vec3(1., 0., 1.)), f.x), mix(h(i + vec3(0., 1., 1.)), h(i + 1.), f.x), f.y), f.z); }
void main() {
  vec3 N = normalize(vN), v = normalize(-vP); if (dot(N, v) < 0.) N = -N; float on = dot(N, v), f = .05 + .95 * pow(1. - on, 4.), cloud = n3(vAt * 14.), crack = smoothstep(.09, .0, abs(n3(vAt * 9. + 5.) - .5)); vec3 here = roomDiffuse(N) * .8 + roomDiffuse(-v) * .35;
  vec3 c = here * mix(vec3(.42, .66, .82), vec3(.92, .97, 1.), clamp(cloud * .8 + crack * .6, 0., 1.)) + roomShine(v, N, .1) * f * 1.5; c = mix(c, dot(c, vec3(.32, .54, .14)) * vec3(.62, .98, 1.32), .8); float a = clamp(.42 + cloud * .3 + f + crack * .2, 0., 1.); gl_FragColor = vec4(c * a, a); }`, CLEAR);

// The small black hole between the prongs of the gravity gun, the same one that it throws. It always faces the eye, like the real thing would.
const core = { uTime: clock, uRing, uOpen: { value: 1 }, uHot: { value: 1 } }, CORE = .25, hole = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), nearShader(core, `varying vec2 vAt; uniform float uOpen; void main() { vAt = position.xy * 3.; vec4 p = modelViewMatrix * vec4(0., 0., 0., 1.); p.xy += position.xy * ${(CORE * 3).toFixed(3)} * length(modelMatrix[0].xyz) * uOpen; gl_Position = throughGunLens(p); }`, HOLE + 'void main() { float r = length(vAt); if (r > 3.) discard; vec4 c = hole(vAt); c.rgb *= smoothstep(3., 2.2, r); gl_FragColor = c; }', CLEAR)); hole.frustumCulled = false; hole.renderOrder = 29;

// The minigun glows when it has its special and fires for a while: dark red at the muzzle first, then brighter and further back. What can be seen of it
// from behind is the inside of the ring that the barrels turn in, through its holes.
const red = { value: 0 }, RED = { id: 41, uniforms: { uRed: red }, pars: 'varying vec3 vWall; uniform float uRed;', code: '', end: 'if (uRed > .01 && vWall.z < -3.) { float k = clamp(uRed * 1.8 - smoothstep(-6.2, -4., vWall.z) * .8, 0., 1.) * smoothstep(-3.2, -3.9, vWall.z) * mix(1., .16, smoothstep(.52, .575, length(vWall.xy - vec2(0., .05)))); outgoingLight += (vec3(1.7, .15, .012) * k + vec3(2.6, .95, .16) * k * k * k) * (.55 + .45 * abs(dot(normal, normalize(vViewPosition)))); }' };

const muzzle = new THREE.Object3D(); held.add(muzzle); muzzle.add(flashLight); flashLight.position.set(-.5, .9, 1.4);
export async function load(carried) {
  const pic = async (n, get = loose) => { const [base, orm, normal] = await Promise.all([get(n + '_base', { color: true }), get(n + '_orm'), get(n + '_normal')]); return { base, orm, normal }; }, own = m => painted(m, { nearby: true, shade: shadeGun });
  const add = (to, name, geo, mat, parent) => { const q = to[name] = new THREE.Mesh(geo, mat); q.frustumCulled = false; q.castShadow = q.receiveShadow = true; const low = geo.userData.low; if (low) { const all = low[0]; q.onBeforeShadow = () => geo.setDrawRange(...low); q.onAfterShadow = () => geo.setDrawRange(0, all); } parent.add(q); return q; };      // low: a coarser shape is enough for the shadow
  const pane = (rig, name, geo, mark, ink) => { const q = add(rig.parts, name, geo, sightGlass(mark, ink), rig.g); q.castShadow = q.receiveShadow = false; q.renderOrder = 30; };
  await Promise.all([set.load(), (async () => {
    const [m, a, b, h] = await Promise.all([model('gun-2.bin'), pic('rifle_a'), pic('rifle_b'), pic('hands', picture)]), r = rigs[RIFLE], g = m.parts, A = own(a), B = own(b); r.info = m.info; r.pics = [...Object.values(a), ...Object.values(b)];
    add(r.parts, 'near', g.near, A, r.g); add(r.parts, 'far', g.far, B, r.g); add(r.parts, 'bolt', g.bolt, A, r.g); add(r.parts, 'handle', g.handle, A, r.g); add(r.parts, 'trigger', g.trigger, A, r.g); add(r.parts, 'mag', g.mag, B, r.mag); pane(r, 'glass', g.glass, ...MARKS[RIFLE]);
    add(hands, 'right', g.right, painted(h, { nearby: true, shade: shadeRight, cloth: .9 }), held); add(hands, 'left', g.left, painted(h, { nearby: true, shade: shadeLeft, bend, cloth: .9 }), left).customDepthMaterial = bendingShadow(bend);
    unpack(m.info.hold, hip); unpack(m.info.left, grip.hold); unpack(m.info.leftMag, grip.mag);
  })(), ...[SHOTGUN, RAILGUN, LAUNCHER, ARCGUN, FREEZER, MINIGUN, GRAVGUN, BLADEGUN].map(async i => {
    const r = rigs[i], [m, maps] = await Promise.all([model(r.arm.id + '-2.bin'), pic(r.arm.id)]), g = m.parts, skin = i === MINIGUN ? painted(maps, { nearby: true, shade: shadeGun, look: RED }) : own(maps); r.info = m.info; r.pics = Object.values(maps);
    for (const n of ['body', 'slide', 'bolt', 'trigger', 'mag', 'drum']) if (g[n]) add(r.parts, n, g[n], skin, n === 'mag' || n === 'drum' && i === LAUNCHER ? r.mag : r.g);
    if (r.parts.drum) r.parts.drum.position.set(0, r.info.drum, -(r.info.ahead ?? 0)); if (i === BLADEGUN) blades.load(g.drum, maps, .93); if (i === GRAVGUN) { r.parts.hole = hole; hole.position.set(...r.info.muzzle); r.g.add(hole); } pane(r, 'glass', g.glass, ...MARKS[i]); if (g.glass2) pane(r, 'glass2', g.glass2, -1, [0, 0, 0]);
    const bare = (name, mat, parent = r.g, order = 0) => { const q = add(r.parts, name, g[name], mat, parent); q.castShadow = q.receiveShadow = false; q.renderOrder = order; }; if (g.glow) { bare('glow', lights(charge, LIT[i])); bare('magglow', lights(cells, LIT[i]), r.mag); } if (g.gauge) bare('gauge', lights(cells, LIT[i])); if (g.ball) bare('ball', ballLook(), r.g, 28); if (g.ice) bare('ice', iceLook(), r.g, 27);
  })]);
  await stock(carried); ready = true; use(RIFLE); showAmmo(30, 30);
}
// Only the guns that are carried have their pictures on the graphics chip: that is nearly all the memory a gun takes. then: what to do once they
// are there, and before the others go.
let wanted = null;
export async function stock(carried, then) { const mine = wanted = [...carried]; await Promise.all(mine.flatMap(i => rigs[i].pics.map(t => t.put()))); if (mine !== wanted) return; then?.(); for (const [i, r] of rigs.entries()) if (!mine.includes(i)) for (const t of r.pics) t.away(); }
// Puts another gun in the hands.
export function use(i) { cur.g.visible = false; cur = rigs[i]; cur.g.visible = true; if (!cur.info) return; muzzle.position.set(...cur.info.muzzle); screen.position.y = screenY + (cur.info.screen ?? 0); flashLight.color.setRGB(...cur.feel.color); shotAge = 9; shownAmmo = null; renderer.shadowMap.needsUpdate = true; }
// All of them at once, for the first picture, so the phone has everything prepared.
export function rehearse(on) {
  if (on) { const at = new V3(0, 0, -1); gunSmoke(at, .1); gunFlare({ pos: at, size: .1 }); stepEffects(.01); }      // its smoke and its flash too, or they stutter the first time
  for (const r of rigs) r.g.visible = on || r === cur; for (const s of shells) s.visible = on;
}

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
let playing = false, W = 1, H = 1, aimK = 0, flashFor = 0, hot = 0, boltBack = 0, lastR = 0, shotSide = 1, shotAge = 9, ejected = true, turns = 0, steam = 0, shownFor = 9, grown = 1;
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
  (p, s) => {
    gunFlare({ pos: p, size: rand(3, 3.8) * s, kind: 1, turn: rand(-.5, .5), life: .12, color: [.95, .9, 3] }); gunFlare({ pos: p, size: 3 * s, life: .15, color: [.2, .18, .85] }); gunFlare({ pos: p, size: .4 * s, grow: 5, kind: 2, life: .16, ease: 2, color: [.7, .65, 2.2] });
    if (!calm) gunSmoke(p, rand(.9, 1.4) * s, { v: new V3(rand(-.6, .6), rand(.2, .9), rand(-2, -.5)), life: rand(.35, .6), alpha: .12, bright: 1.5, tint: [.6, .58, .75] });
  },
  (p, s) => {
    gunFlare({ pos: p, size: rand(1.8, 2.3) * s, kind: 1, turn: rand(0, 3), life: .07, color: [.8, 1.9, 2.7] }); gunFlare({ pos: p, size: 2.1 * s, life: .08, color: [.12, .4, .62] });
    for (let i = 0; i < (calm ? 1 : 2); i++) gunSmoke(p, rand(1, 1.8) * s, { v: new V3(rand(-.7, .7), rand(-.5, .5), rand(-6, -2)), lift: -1.2, life: rand(.4, .8), alpha: .3, bright: 1.35, tint: frosty(.85) });
  },
  (p, s, n, aim) => {      // a flame that stands there while it fires and only changes its shape, with smoke now and then. Small while aiming, or it would hide what is aimed at
    s *= 1 - aim * .45; gunFlare({ pos: p, size: rand(1.35, 1.85) * s, turn: rand(0, 6.28), kind: petals(), life: .075, hold: true, color: [3.3, 2.8, 2.3] }); if (n % 2) gunFlare({ pos: p, size: 2.7 * s, life: .13, color: [.75, .29, .08] });
    if (n % (calm ? 9 : 3) === 0) gunSmoke(p, rand(1, 1.7) * s, { v: new V3(rand(-.6, .6), rand(.3, 1), rand(-4, -1.5)), life: rand(.4, .75), heat: 0, skip: .2, alpha: .3, bright: 1.1, tint: [.5, .49, .47] });
  },
  (p, s) => {
    gunFlare({ pos: p, size: .5 * s, grow: 8, kind: 2, life: .28, ease: 2, color: [2.3, .6, 1.8] }); gunFlare({ pos: p, size: rand(4.2, 4.9) * s, kind: 1, turn: rand(-.3, .3), life: .13, color: [2.9, .9, 2.3] }); gunFlare({ pos: p, size: 4.4 * s, life: .17, color: [.72, .14, .54] });
    if (!calm) gunSmoke(p, rand(1.2, 2) * s, { v: new V3(rand(-.9, .9), rand(-.3, .9), rand(-3, -.5)), life: rand(.4, .7), alpha: .2, bright: 1.3, tint: [.62, .5, .6] });
  },
  (p, s) => {
    gunFlare({ pos: p, size: rand(1.5, 2) * s, kind: 1, turn: rand(-.4, .4), life: .06, color: [2.6, 2.1, .9] }); gunFlare({ pos: p, size: 1.5 * s, life: .07, color: [.4, .36, .12] });
    for (let i = 0; i < (calm ? 1 : 2); i++) gunSmoke(p, rand(.9, 1.5) * s, { v: new V3(rand(-1.6, 1.6), rand(-.3, .5), rand(-4, -1)), life: rand(.25, .5), alpha: .2, bright: 1.3, tint: [.62, .63, .6] });
  },
];
export function shoot() {
  const f = cur.feel, k = 1 - aimK * .5; back.v += f.back * (1 - aimK * .35); rise.v += f.up * k; shotSide = Math.random() < .62 ? shotSide : -shotSide; rollS.v += shotSide * span(f.roll) * k; sideS.v += shotSide * span(f.side) * k; flashFor = f.lit; boltBack = 1; hot = Math.min(1, hot + f.heat); shotAge = 0; ejected = false; turns++; if (!ready) return;
  held.updateWorldMatrix(true, true); near.worldToLocal(muzzle.getWorldPosition(tmp)); FIRE[rigs.indexOf(cur)](tmp, UNIT * (1 - aimK * .5), turns, aimK); if (cur === rigs[RIFLE] || cur === rigs[MINIGUN] && turns % 2) { ejected = true; eject(spent.brass, 7, 4.5, 1); }
}

const smooth = x => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); }, ramp = (x, a, b) => smooth((x - a) / (b - a)), easeIn = x => { x = Math.min(1, Math.max(0, x)); return x * x; };
const from = new V3(), to = new V3();
// reload: 0, or progress from 0 to 1. turn: how fast the view is turning {x, y}. aiming: 0 to 1. dry: the magazine is empty.
// heat: how hot the minigun's barrels are, 0 to 1. stow: 0 in the hands, 1 lowered out of sight, for changing guns. full: how much of the magazine is left, 0 to 1. spin: how fast the minigun's barrels turn, 0 to 1.
export function draw(t, dt, { reload = 0, turn = { x: 0, y: 0 }, aiming = 0, dry = false, stow = 0, full = 1, spin = 0, heat = 0 } = {}) {
  hold.visible = ready; if (!ready) return; clock.value = t % 1000; const aspect = W / H, P = cur.parts, info = cur.info; near.quaternion.copy(lens.quaternion); shotAge += dt; const busy = reload || stow || shotAge < .6;
  hands.left.visible = hands.right.visible = left.visible = playing; if (every && (++shadowAge >= every || busy)) { shadowAge = 0; renderer.shadowMap.needsUpdate = true; }
  if (!playing) { menuPose(t, dt, aspect); return; }
  gunLens.aspect = aspect; aimK += (aiming - aimK) * (1 - Math.exp(-dt * 13)); if (aiming && aimK > .995) aimK = 1; const k = smooth(aimK), live = calm ? 0 : 1; gunLens.fov = 50 - 9 * k; gunLens.updateProjectionMatrix(); uSize.value = (cur.arm.cone?.[1] ?? .05) / view.y * Math.tan(gunLens.fov * Math.PI / 360);
  key.color.setRGB(1, .955, .89).multiply(room.tint); key.intensity = room.level * 2.1 * room.dim; rim.intensity = cur === rigs[MINIGUN] ? heat * heat * .8 : 0; light.uGain.value = room.dim;

  // from the hip: lower right. Aiming: the sight sits on the middle of the screen.
  const wide = Math.max(0, Math.min(1.5, aspect / .46 - 1)); from.copy(hip.pos); from.x += wide * .62; from.y -= wide * .1; from.z += .75; to.set(0, -info.sight, -2.5); hold.position.lerpVectors(from, to, k); q1.identity(); hold.quaternion.copy(hip.rot).slerp(q1, k); hold.position.y -= Math.sin(k * Math.PI) * .12;
  const lim = v => Math.max(-.16, Math.min(.16, v)), lx = lagX.step(dt, lim(turn.x * .05)), ly = lagY.step(dt, lim(turn.y * .05)), b = back.step(dt), up = rise.step(dt), rl = rollS.step(dt), sd = sideS.step(dt), still = 1 - k * .86;
  const f = cur.feel, glare = Math.max(0, flashFor / f.lit); flashFor -= dt; hot = Math.max(0, hot - dt * .35); boltBack = Math.max(0, boltBack - dt * 17); const lit = flashFor > 0; flashLight.intensity = lit ? span(f.bright) * (f.lit > .1 ? glare : 1) : 0;
  light.uShot.value = lit && !calm ? span(f.glare) : 0; if (lit && !calm) lamp(.5 + (hold.position.x * .12) * (1 - k), .45, .3, span(f.glare), ...f.color);      // kept small: big flashes this fast can harm people sensitive to them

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
  } else if (P.ball) {      // the arc gun: light runs through its coils after every shot, and now and then a spark jumps between its prongs
    charge.value = r > .2 && r < .64 ? Math.max(0, 1.05 - (r - .2) * 14) : r >= .64 ? (r - .64) / .3 * 1.05 : Math.min(1.05, shotAge / .3); cells.value = (r > .4 ? 1 : full) + .05; burst.value = Math.max(0, 1 - shotAge / .16); power.value += ((r > .2 && r < .62 || dry ? .12 : 1) - power.value) * (1 - Math.exp(-dt * 9));
    if (!calm && !stow && power.value > .5 && Math.random() < dt * 3.5) { near.worldToLocal(muzzle.getWorldPosition(tmp)); tmp.x += rand(-.02, .02); tmp.y += rand(-.02, .02); gunFlare({ pos: tmp, size: rand(.5, 1) * UNIT, kind: 1, turn: rand(0, 3), life: rand(.05, .1), color: [1.2, 1.1, 3.4] }); }
  } else if (P.ice) {      // the freeze gun: cold air falls off its nozzle
    charge.value = 1.05; cells.value = (r > .4 ? 1 : r ? Math.max(0, full - r) : full) + .04; burst.value = Math.max(0, 1 - shotAge / .1) * .6;
    if (!calm && !stow && (steam += dt * (shotAge < .4 ? 9 : 4)) > 1) { steam = 0; near.worldToLocal(held.localToWorld(tmp.set(rand(-.3, .3), rand(-.34, .1), rand(-5.95, -5.1)))); gunSmoke(tmp, rand(.8, 1.3) * UNIT, { v: new V3(rand(-.12, .12), rand(-.5, -.2), rand(-.1, .2)), lift: -.5, life: rand(.8, 1.4), alpha: .17, drag: .8, bright: 1.35, tint: frosty(.85) }); }
  } else if (P.hole) {      // the gravity gun: another black hole grows between its prongs, and dust runs into it
    const there = dry && !r || r > .2 && r < .64 ? 0 : r >= .64 ? ramp(r, .66, .95) : ramp(shotAge, .3, 1.1); charge.value = r ? r < .2 ? 1.05 : r < .64 ? Math.max(0, 1.05 - (r - .2) * 14) : (r - .64) / .3 * 1.05 : Math.min(1.05, shotAge / 1.05); cells.value = (r > .4 ? 1 : full) + .05; burst.value = Math.max(0, 1 - shotAge / .14);
    grown += (there - grown) * (1 - Math.exp(-dt * (there < grown ? 22 : 9))); P.hole.visible = grown > .01; core.uOpen.value = Math.max(.001, grown * (1 + .035 * live * Math.sin(t * 7.3))); core.uHot.value = .85 + .5 * burst.value;
  } else if (P.glow) {      // the rail gun fills up again after every shot, and needs its battery for that
    charge.value = r ? r < .2 ? 1.05 : r < .64 ? Math.max(0, 1.05 - (r - .2) * 14) : (r - .64) / .3 * 1.05 : Math.min(1.05, shotAge / .98); cells.value = (r > .4 ? 1 : full) + .05; burst.value = Math.max(0, 1 - shotAge / .11);
    if (!calm && shotAge < 1 && (steam += dt * 14) > 1) { steam = 0; const i = Math.random() * 5 | 0; near.worldToLocal(held.localToWorld(tmp.set(rand(-.2, .2), .34, -4.12 - i * .55))); gunSmoke(tmp, rand(.7, 1.1) * UNIT, { v: new V3(rand(-.2, .2), rand(.7, 1.2), 0), life: rand(.4, .7), alpha: .2 * (1 - shotAge), drag: .8, bright: 1.4, tint: [.6, .68, .7] }); }
  } else if (cur === rigs[MINIGUN]) { red.value = heat; if (!calm && heat > .3 && !stow && (steam += dt * 11 * heat) > 1) { steam = 0; near.worldToLocal(held.localToWorld(tmp.set(rand(-.3, .3), .5, rand(-4.2, -3.5)))); gunSmoke(tmp, rand(.7, 1.2) * UNIT, { v: new V3(rand(-.15, .15), rand(.7, 1.2), 0), life: rand(.5, .9), alpha: .2 * heat, drag: .8, tint: [.5, .47, .45] }); } P.drum.rotation.z -= spin * dt * 19; if (spin > .05 && live) { held.position.x += Math.sin(t * 61) * .006 * spin; held.position.y += Math.sin(t * 73 + 1) * .007 * spin; } }      // six barrels, three times round a second
  else if (cur === rigs[BLADEGUN]) {      // the next blade comes up from the magazine, and runs faster for a moment when one has left
    const up = r ? r < .2 ? +!dry : ramp(r, .66, .78) : dry ? 0 : ramp(shotAge, .15, .3); P.drum.visible = up > .02; P.drum.position.y = info.drum - (1 - up) * .3; P.drum.rotation.y += dt * (3 + 34 * Math.exp(-shotAge * 2.4)) * (r ? .3 : 1);
  } else if (P.drum) { if (r > .37 && r < .43) drumS.x = drumS.v = turns = 0; P.drum.rotation.z = drumS.step(dt, turns * Math.PI / 3); }      // one sixth of a turn for the next grenade
  else P.bolt.position.z = Math.max(boltBack * .5, (dry && (!r || r < .725)) || (r > .16 && r < .725) ? .5 : 0);

  for (const s of shells) if (s.visible) { s.v.y -= 26 * dt; s.position.addScaledVector(s.v, dt); s.rotateX(s.spin.x * dt); s.rotateY(s.spin.y * dt); s.rotateZ(s.spin.z * dt); if (s.position.y < -8 || s.position.x > 12) s.visible = false; }
  if (!calm && hot > .45 && !stow && Math.random() < dt * 16) { near.worldToLocal(muzzle.getWorldPosition(tmp)); gunSmoke(tmp, .7 * UNIT, { v: new V3(rand(-.1, .1), .9, 0), life: rand(.8, 1.3), alpha: .2 * hot, drag: .4, tint: [.55, .54, .52] }); }
}

// On the start screen the gun hangs in front of a painted wall in window light, swaying a little.
function menuPose(t, dt, aspect) {
  const s = calm ? 0 : 1, far = 25, P = cur.parts; gunLens.fov = 30; gunLens.aspect = aspect; gunLens.updateProjectionMatrix(); key.color.setRGB(1, .965, .9); key.intensity = 4.4; rim.intensity = 0; light.uGain.value = .62; shownFor += dt; const come = s * Math.exp(-shownFor * 7);      // come: a gun that was just picked swings in
  const h = 2 * far * Math.tan(Math.PI / 12), w = h * aspect; set.setWall(-far, w, h); const off = cur.info.long ? (cur.info.long[0] + cur.info.long[1]) / 2 - 1.26 : 0;
  hold.position.set(.113 * w, .52, -18.5); key.position.x = hold.position.x - 9; key.target.position.x = hold.position.x + 1; hold.rotation.set(0, 0, .36 - come * .5, 'XYZ'); held.position.set(1.15 - .9636 * off, .1 - come * 2.2, .2675 * off); held.rotation.set(.10 + Math.sin(t * .45) * .045 * s + come * .5, -1.30 + Math.sin(t * .33) * .12 * s, Math.sin(t * .27) * .02 * s, 'YXZ'); cur.mag.position.set(0, 0, 0); cur.mag.rotation.set(0, 0, 0); cur.mag.visible = true; shadeGun.value.set(0, 0); flashLight.intensity = 0;
  if (P.bolt) P.bolt.position.z = 0; if (P.slide) P.slide.position.z = 0; if (P.drum) { P.drum.rotation.z = 0; P.drum.visible = true; P.drum.position.y = cur.info.drum; if (cur === rigs[BLADEGUN]) P.drum.rotation.y = t * 1.6 * s; } if (P.hole) { P.hole.visible = true; core.uOpen.value = grown = ramp(shownFor, .1, .9) * (1 + .035 * s * Math.sin(t * 7.3)); core.uHot.value = 1; } charge.value = Math.min(1.05, shownFor / .8); cells.value = power.value = 1.05; burst.value = 0; near.quaternion.identity();
}
export function show(i, n = ARMS[i].mag) { use(i); shownFor = 0; showAmmo(n, n); }      // another one on the start screen
// The key light and its shadow, set for the hand-held gun or for the wall.
function setKey(menu) {
  if (menu) { key.position.set(-9, 11, z0 + 16); key.target.position.set(0, 0, -22); Object.assign(key.shadow.camera, { left: -.72, right: .72, top: .72, bottom: -.72, near: .1, far: 3.4 }); key.shadow.radius = 5; key.shadow.bias = -.0012; }
  else { key.position.set(-4.2, 6.5, 2.6); key.target.position.set(.2, -1, -4.6); Object.assign(key.shadow.camera, { left: -.42, right: .42, top: .46, bottom: -.36, near: .05, far: 1.5 }); key.shadow.radius = 2.2; key.shadow.bias = -.0009; }
  key.shadow.camera.updateProjectionMatrix(); if (set.wall) set.wall.visible = menu;
}
const z0 = -20;
