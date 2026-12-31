// Walls that break open. Something hammers on the other side, cracks run over the real wall, then it bursts: bricks fly into the
// room and stay on the floor, and through the hole the city outside is on fire. The hole itself is cut out of the camera picture by
// film.js; here are the broken edge of the wall, what lies behind it, the bricks and the dust.
import * as THREE from './vendor/three.module.js';
import { stage, painted, picture, light, calm, room, ROOM_GLSL } from './scene.js';
import { holes, glow, wave, spot as wallColor, onScreen, view } from './film.js';
import { shape, toward, reach, panel, askew, isKnown, bounce } from './shape.js';
import { fold } from './view.js';
import { puff, spark, sparks, flare, fireball, rand, keepOff } from './effects.js';
import { breakAway } from './marks.js';
import { madeOf } from './matter.js';

const V3 = THREE.Vector3, V = (x = 0, y = 0, z = 0) => new V3(x, y, z), UP = V(0, 1, 0), X = V(1, 0, 0), MAX = 4;
const edge = (a, s) => 1 + .12 * Math.sin(a * 3 + s) + .08 * Math.sin(a * 5 + s * 2.1) + .06 * Math.sin(a * 9 + s * 3.7) + .045 * Math.sin(a * 17 + s * 5.3) + .03 * Math.sin(a * 29 + s * 7.1);      // the same as in film.js
const smooth = x => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); }, dir = V(), n0 = V(), a = V(), b = V(), c = V();
export const breaches = [];      // those there are now, oldest first
const fire = { value: new V3(1, .42, .13) }, look = { uCity: { value: null }, uFire: fire, uTime: { value: 0 }, uDim: { value: 1 } }, cold = { value: new V3(.10, .16, .27) };

// ---- cracks: red says where one is, green how soon it shows
function crackPicture() {
  const N = 512, k = document.createElement('canvas'); k.width = k.height = N; const g = k.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, N, N); g.lineCap = 'round';
  const run = (x, y, way, long, wide, soon) => { for (let l = 0; l < long;) { const s = rand(7, 19); way += rand(-.5, .5); const nx = x + Math.cos(way) * s, ny = y + Math.sin(way) * s; g.strokeStyle = `rgb(255,${Math.round(255 * soon)},0)`; g.lineWidth = wide * (1 - l / long) + .55; g.beginPath(); g.moveTo(x, y); g.lineTo(nx, ny); g.stroke(); if (wide > 1.2 && Math.random() < .3) run(nx, ny, way + rand(.5, 1.1) * (Math.random() < .5 ? -1 : 1), (long - l) * rand(.3, .6), wide * .55, soon * .72); x = nx; y = ny; l += s; } };
  for (let i = 0; i < 13; i++) { const w = i / 13 * 6.283 + rand(-.2, .2); run(N / 2, N / 2, w, rand(120, 245), rand(1.5, 3.1), 1); } for (let i = 0; i < 26; i++) { const w = rand(0, 6.283), r = rand(18, 120), x = N / 2 + Math.cos(w) * r, y = N / 2 + Math.sin(w) * r, k = rand(2, 6) * (1.3 - r / 130); g.fillStyle = 'rgb(255,215,0)'; g.beginPath(); for (let j = 0; j < 6; j++) { const b = j / 6 * 6.283, q = k * rand(.5, 1.2); g.lineTo(x + Math.cos(b) * q * 1.4, y + Math.sin(b) * q); } g.fill(); }      // and chips that came off
  for (const r of [52, 88, 135]) for (let i = 0; i < 7; i++) if (Math.random() < .7) { const w = rand(0, 6.283); run(N / 2 + Math.cos(w) * r, N / 2 + Math.sin(w) * r, w + 1.57, r * rand(.5, .9), 1.2, .8); }
  const t = new THREE.CanvasTexture(k); t.anisotropy = 4; return t;
}

// ---- the broken edge: a skin of plaster over rows of bricks, some of them sticking out into the hole
const rimLook = uFire => new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { ...light, ...look, uFire }, vertexShader: 'varying vec3 vAt, vPlace; void main() { vAt = position; vec4 p = modelMatrix * vec4(position, 1.); vPlace = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }', fragmentShader: ROOM_GLSL + `varying vec3 vAt, vPlace; uniform vec3 uFire; uniform float uTime, uDim;
float h2(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
float n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h2(i), h2(i + vec2(1., 0.)), f.x), mix(h2(i + vec2(0., 1.)), h2(i + 1.), f.x), f.y); }
void main() {
  vec3 N = normalize(cross(dFdx(vPlace), dFdy(vPlace))), V = normalize(-vPlace); if (dot(N, V) < 0.) N = -N;
  float row = floor(vAt.y / .15), x = vAt.x / .44 + .5 * mod(row, 2.), m = min(min(fract(vAt.y / .15), 1. - fract(vAt.y / .15)) * .15, min(fract(x), 1. - fract(x)) * .44), id = h2(vec2(floor(x), row)), grain = n2(vAt.xy * 34. + vAt.z * 51.) * .6 + n2(vAt.xy * 90. + vAt.z * 130.) * .4;
  vec3 brick = mix(vec3(.30, .095, .055), vec3(.46, .20, .12), id) * (.55 + .7 * grain), mortar = vec3(.36, .33, .29) * (.6 + .6 * grain), plaster = vec3(.62, .59, .53) * (.7 + .45 * grain), c = mix(mortar, brick, smoothstep(.008, .016, m)); c = mix(plaster, c, step(.045, -vAt.z));
  float deep = clamp(-vAt.z / .34, 0., 1.); vec3 room = softAt(sky(N), 0.) * uGain * mix(1.1, .35, deep), out_ = uFire * (.25 + 2.3 * deep) * (.55 + .45 * N.y + .3 * abs(N.x));
  gl_FragColor = vec4(c * (room + out_), 1.); }` }), RIM = rimLook(fire), COLD = rimLook(cold);
function rimOf(q) {
  const A = 168, rows = [[0, 0], [.042, 0], [.046, 1], [.17, 1], [.175, 2], [.34, 2]], pos = new Float32Array((A + 1) * rows.length * 3), idx = [], hash = (x, y) => { const v = Math.sin(x * 41.3 + y * 289.1 + q.seed) * 43758.5453; return v - Math.floor(v); };
  for (let j = 0; j < rows.length; j++) for (let i = 0; i <= A; i++) {
    const w = i / A * 2 * Math.PI, e = edge(w, q.seed) * q.R, [z, layer] = rows[j]; let r = e; if (layer) { const y = Math.sin(w) * e, x = Math.cos(w) * e, row = Math.floor(y / .15), col = Math.floor(x / .44 + .5 * (((row % 2) + 2) % 2)); r = e - Math.max(-.02, hash(col + layer * 7, row) * .3 - .06) * (layer > 1 ? 1.15 : 1) * Math.min(1, q.R); } const o = (j * (A + 1) + i) * 3; pos[o] = Math.cos(w) * r; pos[o + 1] = Math.sin(w) * r; pos[o + 2] = -z; }
  for (let j = 0; j + 1 < rows.length; j++) for (let i = 0; i < A; i++) { const p = j * (A + 1) + i, s = p + A + 1; idx.push(p, s, p + 1, p + 1, s, s + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(idx); return g;
}

// ---- outside. Drawn after the room, so only what the hole shows costs anything.
const CITY = new THREE.ShaderMaterial({ uniforms: look, vertexShader: 'varying vec2 vUv; void main() { vUv = (uv - .5) * 2. + .5; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: `varying vec2 vUv; uniform sampler2D uCity; uniform float uTime;
void main() { vec2 u = clamp(vUv, .002, .998); u.x += sin(u.y * 40. + uTime * 3.) * .0009 * (1. - u.y); vec3 c = pow(texture2D(uCity, u).rgb, vec3(2.2)); float hot = smoothstep(.12, .5, c.r - c.b); c *= 1.05 + hot * (.95 + .5 * sin(uTime * 7. + u.x * 21.) * sin(uTime * 4.3 + u.x * 9.)); gl_FragColor = vec4(c, 1.); }` });
const NIGHT = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { uNight: { value: null }, uTime: look.uTime, uFlash: { value: 0 }, uDawn: { value: 0 } }, vertexShader: CITY.vertexShader, fragmentShader: `varying vec2 vUv; uniform sampler2D uNight; uniform float uTime, uFlash, uDawn;
float h(vec2 p) { return fract(sin(dot(p, vec2(41.7, 289.3))) * 43758.5453); }
float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1., 0.)), f.x), mix(h(i + vec2(0., 1.)), h(i + 1.), f.x), f.y); }
void main() { vec2 u = clamp(abs(mod(vUv + 1., 2.) - 1.), .002, .998); vec3 c = pow(texture2D(uNight, u).rgb, vec3(2.2)); float low = smoothstep(.55, .12, vUv.y), f = n(vUv * vec2(5., 11.) + vec2(uTime * .06, 0.)) * .6 + n(vUv * vec2(12., 23.) - vec2(uTime * .09, 0.)) * .4; c = mix(c, vec3(.105, .15, .2), low * f * .85); float l = dot(c, vec3(.3, .59, .11)); vec2 s = (vUv - vec2(.5, .47)) * vec2(1.35, 1.); vec3 day = vec3(1.5, .82, .38) * exp(-dot(s, s) * 26.) * 3.2 + mix(vec3(1.05, .56, .30), vec3(.42, .52, .72), smoothstep(.42, .95, vUv.y)) * (.35 + l * 5.5); gl_FragColor = vec4(mix(c * (1. + uFlash * 6.), day, uDawn), 1.); }` });
export const night = NIGHT.uniforms;
const cityPlane = new THREE.PlaneGeometry(1, 1);

// ---- bricks and lumps of plaster. They tumble in, bounce on the real floor and stay there.
const BRICKS = 84, lumps = []; let bricks = null, brickAt = 0; const M = new THREE.Matrix4(), S = V();
function brickShape() { const g = new THREE.BoxGeometry(.36, .115, .17, 3, 1, 2), p = g.attributes.position, seen = {}; for (let i = 0; i < p.count; i++) { const k = [p.getX(i), p.getY(i), p.getZ(i)].map(v => v.toFixed(3)).join(), o = seen[k] ??= [rand(-.022, .022), rand(-.016, .016), rand(-.022, .022)]; p.setXYZ(i, p.getX(i) + o[0], p.getY(i) + o[1], p.getZ(i) + o[2]); } const f = g.toNonIndexed(); f.computeVertexNormals(); return f; }
export async function load() {
  [look.uCity.value, night.uNight.value] = await Promise.all([picture('city', { color: false }), picture('night', { color: false })]); holes.uCrack.value = crackPicture();
  bricks = new THREE.InstancedMesh(brickShape(), painted({}, { color: new THREE.Color(1, 1, 1), roughness: .94, metalness: 0, look: { uniforms: {}, pars: `varying vec3 vWall; float q3(vec3 p) { return fract(sin(dot(p, vec3(12.9, 78.2, 37.7))) * 43758.5); }
float s3(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(mix(mix(q3(i), q3(i + vec3(1., 0., 0.)), f.x), mix(q3(i + vec3(0., 1., 0.)), q3(i + vec3(1., 1., 0.)), f.x), f.y), mix(mix(q3(i + vec3(0., 0., 1.)), q3(i + vec3(1., 0., 1.)), f.x), mix(q3(i + vec3(0., 1., 1.)), q3(i + 1.), f.x), f.y), f.z); }`, code: '\ndiffuseColor.rgb *= .45 + .75 * s3(vWall * 24.) + .35 * s3(vWall * 70.);' } }), BRICKS); bricks.frustumCulled = false; bricks.instanceMatrix.setUsage(THREE.DynamicDrawUsage); const tone = new THREE.Color();
  for (let i = 0; i < BRICKS; i++) { const white = i % 3 === 2; lumps.push({ on: false, awake: false, p: V(), v: V(), q: new THREE.Quaternion(), w: V(), size: white ? V(rand(.35, .8), rand(.25, .5), rand(.6, 1.2)) : V(rand(.45, 1), rand(.85, 1.1), rand(.8, 1.1)) }); bricks.setColorAt(i, white ? tone.setRGB(.5, .47, .42).multiplyScalar(rand(.75, 1.1)) : tone.setRGB(.36, .125, .075).multiplyScalar(rand(.65, 1.35))); }
  bricks.visible = false; stage.add(bricks); for (let i = 0; i < MAX; i++) { const m = new THREE.Mesh(cityPlane, CITY); m.renderOrder = 905; m.visible = false; m.frustumCulled = false; stage.add(m); cities.push(m); }
}
const cities = [], tq = new THREE.Quaternion();
export function clear() { for (const q of breaches) { if (q.rim) { stage.remove(q.rim); q.rim.geometry.dispose(); } q.city.visible = false; } breaches.length = 0; for (const l of lumps) l.on = l.awake = false; if (bricks) bricks.visible = false; holes.uHoleN.value = 0; }

// ---- where a wall can break: somewhere flat, upright and near where it is wanted, and rather in a real wall than in a window, a TV or a
// cupboard. There is always an answer, the best there is.
const BREAKS = { wall: 1, stone: .3, plain: 0, wood: -.5, cloth: -.5, ceiling: -.6, soft: -1, metal: -1, floor: -1, boards: -1, leaves: -1, glass: -1.3, screen: -1.6, alive: -2 }, beside = V();
function walled(to, up, r) { let n = 0; for (let i = 0; i < 9; i++) { const w = i * 2.4, k = r * Math.sqrt(i / 8); n += BREAKS[madeOf(toward(to + Math.cos(w) * k, up + Math.sin(w) * k, beside))] ?? 0; } return n / 9; }
export function find(turn, spread, R, rise = [-.1, .13]) {
  let best = null, top = -9; for (let i = 0; i < 46; i++) {
    const to = fold(turn + rand(-spread, spread) * (.4 + i / 46 * 1.5), .28 + R * .08), up = typeof rise === 'function' ? rise(to) : rand(rise[0], rise[1]); toward(to, up, dir); const flat = panel(dir, R, n0), far = panel.far; if (breaches.some(q => q.pos.angleTo(dir) < Math.atan((q.R + R) * 1.15 / far))) continue;
    const s = flat * 1.3 - .3 + (isKnown(dir) ? .4 : -.6) - (askew(n0) > 3 ? .8 : 0) - Math.abs(n0.y) * .9 - (far < 5 || far > 34 ? .6 : 0) - Math.max(0, .55 + n0.dot(dir)) * 1.2 - Math.abs(to - turn) / Math.max(.3, spread) * .12 + walled(to, up, R / far) * .6; if (s > top) { top = s; best = { d: dir.clone(), far, n: n0.clone(), R, good: s, flat }; } if (s > 1.7 && i > 8) break; }
  if (best && best.flat < .8) { if (Math.abs(best.n.y) > .3) { best.n.y = 0; if (best.n.lengthSq() < .04) best.n.copy(best.d).setY(0).negate(); best.n.normalize(); } askew(best.n, true); }      // no clean piece of wall here: then at least upright, and the way walls stand in this room
  return best;
}
// Starts hammering on a wall. `then(q)` runs when it bursts. q.from: behind the hole, where things come in.
export function begin(at, R, events, then, time = 1.35, { rect = 0, night = false } = {}) {
  if (breaches.length >= MAX) { const old = breaches.shift(); stage.remove(old.rim); old.rim?.geometry.dispose(); old.city.visible = false; } const n = at.n.clone(); if (Math.abs(n.y) < .5) { n.y *= .25; n.normalize(); } const side = V().crossVectors(Math.abs(n.y) > .8 ? X : UP, n).normalize(), high = V().crossVectors(n, side), pos = at.d.clone().multiplyScalar(at.far);
  const seed = rand(0, 6.28), q = { pos, n, side, high, R, seed, t: -time, time, hits: 0, crack: 0, open: 0, heat: 0, rim: null, city: cities.find(m => !breaches.some(o => o.city === m)), then, events, rect, night, edge: rect ? w => Math.min(R / Math.max(1e-4, Math.abs(Math.cos(w))), rect / Math.max(1e-4, Math.abs(Math.sin(w)))) : w => edge(w, seed) * R, from: pos.clone().addScaledVector(n, -1.5), smoke: 0 }; breaches.push(q); return q;
}
const inside = (q, k, out) => { const w = rand(0, 6.283), r = Math.sqrt(Math.random()) * q.R * k; return out.copy(q.pos).addScaledVector(q.side, Math.cos(w) * r).addScaledVector(q.high, Math.sin(w) * r); };
const dust = () => [.17 + wallColor.r * .55, .16 + wallColor.g * .55, .15 + wallColor.b * .55];
function toss(q, i, hard) { const l = lumps[brickAt++ % BRICKS]; inside(q, .85, l.p).addScaledVector(q.n, rand(-.25, .05)); a.copy(l.p).sub(q.pos); l.v.copy(q.n).multiplyScalar(rand(1.6, 5.4) * hard).addScaledVector(a, rand(.6, 2.2) * hard).add(b.set(rand(-.6, .6), rand(.2, 2.6) * hard, rand(-.6, .6))); l.w.set(rand(-9, 9), rand(-9, 9), rand(-9, 9)); l.q.setFromAxisAngle(b.set(rand(-1, 1), rand(-1, 1), rand(-1, 1)).normalize(), rand(0, 3)); l.on = l.awake = true; l.age = l.knocks = 0; }
// What is seen through it: far behind, facing the player.
function outside(q) {
  const D = q.pos.length() + 16, turn = Math.atan2(q.pos.x, -q.pos.z), wide = Math.tan(23 * Math.PI / 180) * D * 2 * 2; toward(turn, q.night ? .1 : 0, q.city.position).multiplyScalar(D); q.city.lookAt(0, 0, 0); q.city.scale.set(wide * (Math.random() < .5 ? -1 : 1), wide * (q.night ? .75 : 1), 1); if (q.city.scale.x < 0) CITY.side = THREE.DoubleSide; q.city.material = q.night ? NIGHT : CITY; q.city.visible = true;
}
// A window, open to the night from the start. at: as for `begin`; R and rect: half its width and height.
export function pane(at, R, rect, events) { const q = begin(at, R, events, null, .001, { rect, night: true }); q.t = 0; q.open = 1; outside(q); return q; }
function burst(q) {
  q.rim = new THREE.Mesh(rimOf(q), q.night ? COLD : RIM); M.makeBasis(q.side, q.high, q.n); q.rim.quaternion.setFromRotationMatrix(M); q.rim.position.copy(q.pos); q.rim.frustumCulled = false; stage.add(q.rim);
  outside(q);
  const big = q.R / .95, count = Math.min(BRICKS, Math.round(26 * big)); for (let i = 0; i < count; i++) toss(q, i, .8 + .25 * big); bricks.visible = true; wave(q.pos, 1.1 * big);
  a.copy(q.pos).addScaledVector(q.n, -.5); if (!q.night) { fireball(a, 1.1 * big, { v: q.n.clone().multiplyScalar(1.2), life: 1.4 }); flare({ pos: q.pos, size: 2 * big, life: .16, color: [2.4, 1.2, .45] }); sparks(q.pos, calm ? 10 : 34, 7, { push: q.n.clone().multiplyScalar(3), life: rand(.4, .9), color: [8, 3, .7] }); }
  const tint = dust(); for (let i = 0; i < 13; i++) { inside(q, 1.1, a).addScaledVector(q.n, .15); puff(a, rand(.9, 1.7) * big, { v: q.n.clone().multiplyScalar(rand(.6, 2.6)).add(b.set(rand(-.7, .7), rand(-.3, .8), rand(-.7, .7))), life: rand(1.8, 3.4), alpha: rand(.5, .8), drag: 1.5, tint, from: .35 }); }
  for (let i = 0; i < 26; i++) { inside(q, 1.1, a); spark({ pos: a, v: b.copy(q.n).multiplyScalar(rand(1, 5)).add(c.set(rand(-2, 2), rand(0, 2.5), rand(-2, 2))), life: rand(.5, 1.1), fall: 11, drag: .4, long: .008, wide: rand(.008, .02), color: tint.map(v => v * .7) }); }
  q.heat = q.night ? 0 : 1; q.events.breach?.(q.pos, q.R > 2, q.night); q.then?.(q);
}

// Cold haze that creeps in over the edge.
function continue_(q, dt) { q.smoke -= dt; if (q.smoke > 0) return; q.smoke = rand(.5, .9); inside(q, .8, a); a.addScaledVector(q.high, -q.high.dot(b.copy(a).sub(q.pos)) - (q.rect || q.R) * .7); puff(a, rand(.5, .9) * q.R, { v: b.copy(q.n).multiplyScalar(rand(.25, .6)).add(c.set(0, rand(-.35, -.1), 0)).clone(), life: rand(2, 3.2), alpha: .16, tint: [.2, .27, .36], from: .5, drag: .8 }); }

export function step(dt, t) {
  look.uTime.value = t % 1000; const beat = .82 + .12 * Math.sin(t * 9.1) * Math.sin(t * 5.3) + .06 * Math.sin(t * 23); fire.value.set(1, .42, .13).multiplyScalar(beat); holes.uHoleN.value = breaches.length;
  breaches.forEach((q, i) => {
    const was = q.t; q.t += dt; q.heat = Math.max(q.open ? .22 : 0, q.heat - dt * (q.open ? .35 : 1.6)); if (q.night) q.heat = 0;
    if (q.t < 0) { const k = 1 + q.t / q.time, at = Math.floor(k * 3) + 1; if (at > q.hits) { q.hits = at; q.heat = .1 + at * .07; q.jolt = 1; const tint = dust(); for (let j = 0; j < 3 + at; j++) { inside(q, .2 + at * .3, a).addScaledVector(q.n, .05); puff(a, rand(.3, .6), { v: q.n.clone().multiplyScalar(rand(.3, .9)).add(b.set(0, -.2, 0)), life: rand(.7, 1.3), alpha: .6, tint }); } for (let j = 0; j < 7; j++) { inside(q, .25 + at * .3, a); spark({ pos: a, v: b.copy(q.n).multiplyScalar(rand(.5, 2)), life: rand(.5, .9), fall: 9, drag: .3, long: .006, wide: rand(.006, .014), color: tint.map(v => v * .7) }); } if (at > 1) toss(q, 0, .3); bricks.visible = true; q.events.thump?.(q.pos, at); } q.crack += (Math.min(1, q.hits * .3) - q.crack) * (1 - Math.exp(-dt * 30)); }
    else { if (was < 0) { burst(q); breakAway(q.pos, q.R * 1.3); } q.open = Math.min(1, q.open + dt * 9); q.crack = Math.min(1.12, q.crack + dt * 2); a.copy(q.pos).addScaledVector(q.n, .55); if (q.night) { const w = night.uDawn.value, f = night.uFlash.value; glow(a.addScaledVector(q.n, q.R * .4), Math.min(2.4, q.R) * (.62 + 2.6 * w + 1.9 * f), .42 + .58 * w, .66 + .08 * w, 1 - .6 * w); if (w < .1) continue_(q, dt); } else { glow(a, (.75 + 1.5 * Math.exp(-q.t * 2.2)) * beat * Math.min(1.6, q.R), 1, .45, .16);
      q.smoke -= dt; if (q.smoke < 0) { q.smoke = q.t < 5 ? .16 : .55; inside(q, .9, a).addScaledVector(q.high, q.R * .35).addScaledVector(q.n, -.1); puff(a, rand(.7, 1.2), { v: b.copy(q.n).multiplyScalar(rand(.1, .5)).add(c.set(0, rand(.25, .6), 0)).clone(), life: rand(1.6, 2.8), alpha: .3, ember: .5, tint: [.2, .18, .165], from: .4 }); inside(q, .9, a); spark({ pos: a, v: b.copy(q.n).multiplyScalar(rand(.2, 1)).add(c.set(rand(-.3, .3), rand(.2, .9), rand(-.3, .3))), life: rand(1, 2.2), fall: -.25, drag: .5, long: .025, wide: .006, color: [6, 1.8, .3] }); } } }
    holes.uHole.value[i].set(q.pos.x, q.pos.y, q.pos.z, q.R); holes.uHoleFace.value[i].set(q.n.x, q.n.y, q.n.z, q.seed); holes.uHoleForm.value[i].set(smooth(q.open), q.crack, q.heat, q.rect);
  });
  if (!bricks?.visible) return; let moved = false;
  lumps.forEach((l, i) => {
    if (l.awake) { moved = true; l.age += dt; l.v.y -= 13 * dt; l.p.addScaledVector(l.v, dt); const w = l.w.length(); if (w > .01) l.q.premultiply(tq.setFromAxisAngle(a.copy(l.w).divideScalar(w), w * dt));
      keepOff(l.p, l.v, 1.3); if (l.age > .12 && bounce(l.p, .09, n0)) { const into = l.v.dot(n0); if (into < 0) { if (into < -2.2 && l.knocks++ < 2) breaches.at(-1)?.events.brick?.(l.p, -into); l.v.addScaledVector(n0, -into * 1.32).multiplyScalar(.66); l.w.multiplyScalar(.6).add(b.set(rand(-1, 1), rand(-1, 1), rand(-1, 1)).multiplyScalar(-into * .5)); } if (n0.y > .5 && l.v.lengthSq() < .5 || l.age > 7) l.awake = false; } }
    M.compose(l.p, l.q, l.on ? l.size : S.set(0, 0, 0)); if (l.awake || !l.set || l.set !== l.on) { bricks.setMatrixAt(i, M); l.set = l.on; moved = true; }
  });
  if (moved) bricks.instanceMatrix.needsUpdate = true;
}
// Does a shot this way fly out through a hole?
export function through(d) { for (const q of breaches) { if (q.open < .5) continue; const k = q.pos.dot(q.n) / d.dot(q.n); if (!(k > 0) || reach(d) < k * .74) continue; a.copy(d).multiplyScalar(k).sub(q.pos); const x = a.dot(q.side), y = a.dot(q.high); if (Math.hypot(x, y) < q.edge(Math.atan2(y, x)) * .96) return true; } return false; }
// Is a hole behind this part of the screen, further away than `dist`? Then a person there has to be cut out.
export function behind(x0, y0, x1, y1, dist) { for (const q of breaches) { if (q.pos.length() < dist) continue; onScreen(q.pos, a); if (a.z < 0) continue; const m = Math.max(q.R, q.rect) * 1.7 / a.z / view.y / 2; if (a.x > x0 - m && a.x < x1 + m && a.y > y0 - m && a.y < y1 + m) return true; } return false; }
export function rehearse(on) { if (!bricks) return; if (on) { begin({ d: V(0, 0, -1), far: 5, n: V(0, 0, 1) }, .95, {}, null, .001); pane({ d: V(.3, 0, -1).normalize(), far: 5, n: V(0, 0, 1) }, .5, .5, {}); step(.02, 0); step(.02, 0); } else clear(); }
