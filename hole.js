// The gravity gun's shot: a small black hole. It flies to where the crosshair was, or until it meets one of them, and opens there. Whoever and
// whatever is near is drawn in and goes round it, until it gives way and everything is thrown out again. Places are the game's metres round
// the phone, like those in world.js.
import * as THREE from './vendor/three.module.js';
import { stage, calm } from './scene.js';
import { foes, others, thrown, harm, blast, scorch, r3 } from './world.js';
import { all as dead } from './zombies.js';
import { drag, unit } from './bodies.js';
import { flare, puff, spark, rand } from './effects.js';
import { glow, wave, bends, shade } from './film.js';
import { shape } from './shape.js';

// ---- Rules, easy to change. Distances in real metres, times in seconds
export const RULES = {
  speed: 11, opens: .24, lasts: 1.75, ends: .2,     // how fast it flies, how long it takes to open, how long it pulls, and how long it takes to fall in on itself
  clear: .42, near: 1.5, goes: 5.5,                 // how far from walls and furniture it opens, how close to the player at most, and how far it flies when nothing stops it
  wide: 2.2, mouth: .2,                             // how far it reaches, and how close small things come before they are gone
  wears: 62, tick: .16,                             // damage a second in its middle, less further out, and how often that is dealt
  bursts: 1.9,                                      // how far the end of it reaches; how much damage that does is the arm's `body` (arms.js)
  ball: .145 };                                     // how large the black part is
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), smooth = x => { x = clamp(x); return x * x * (3 - 2 * x); };
const a = V(), b = V(), c = V(), side = V(), up = V();

// ---- how it looks: no light comes out of the middle. Round it goes what it has torn up, white hot inside, and the far side of that ring is seen
// over the top and under the bottom, because its light is bent round. k: how far it is open, hot: how bright the ring is.
export const LOOK = `uniform float uTime, uOpen, uHot; uniform sampler2D uRing; varying vec2 vAt;
// the ring at a distance e from the middle, turned by angle t: streaks that run faster further in
float streaks(float e, float t) { return texture2D(uRing, vec2(e * .5 - .5, t * .159155 + uTime * .43333 / sqrt(e))).r * 2.; }
vec3 heat(float e) { float x = clamp((e - 1.15) / 1.6, 0., 1.); return mix(mix(vec3(3.4, 2.7, 3.3), vec3(2.7, .62, 1.75), smoothstep(0., .28, x)), vec3(.62, .07, .78), smoothstep(.22, 1., x)); }
vec4 hole(vec2 p) {
  float r = length(p), black = 1. - smoothstep(.94, 1.02, r); vec3 light = vec3(0.); vec2 q = mat2(.9359, -.3523, .3523, .9359) * p;
  if (abs(r - 1.07) < .16) { float k = (r - 1.07) / .055; light += vec3(3.1, 2.1, 2.9) * exp(-k * k) * (.7 + .3 * q.x / max(r, .01)); }
  if (r > 1.02 && r < 1.95) light += heat(r * .92 + .15) * smoothstep(1.02, 1.14, r) * (1. - smoothstep(1.2, 1.95, r)) * streaks(r, atan(q.y, q.x)) * .62;
  vec2 d = vec2(q.x, q.y / .2); float e = length(d);
  if (e > 1.12 && e < 2.95) { float s = smoothstep(1.12, 1.3, e) * (1. - smoothstep(1.9, 2.95, e)) * streaks(e, atan(d.y, d.x)) * (q.y < 0. ? 1. : smoothstep(.98, 1.1, r)) * (1. + .55 * q.x / e); light += heat(e) * s * 1.15; black = max(black * (1. - .85 * step(q.y, 0.) * clamp(s, 0., 1.)), 0.); }
  light += vec3(.5, .09, .42) * exp(-r * 1.15) * (1. - black) * .55; return vec4(light * uHot, black); }\n`;
// What the streaks are read from: outwards from 1 to 3 times the black part, and once round. Worked out here once, not for each point of each picture.
export const uRing = { value: (() => {
  const W = 192, H = 256, d = new Uint8Array(W * H), h = (x, y) => { let n = Math.imul(x, 374761393) + Math.imul(y, 668265263); n = Math.imul(n ^ n >>> 13, 1274126177); return ((n ^ n >>> 16) >>> 0) / 4294967296; }, n2 = (x, y, round) => { const i = Math.floor(x), j = Math.floor(y), f = smooth(x - i), g = smooth(y - j), m = (j + 1) % round; return (h(i, j) * (1 - f) + h(i + 1, j) * f) * (1 - g) + (h(i, m) * (1 - f) + h(i + 1, m) * f) * g; };
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const e = 1 + 2 * (x + .5) / W, w = 6 * (y + .5) / H; d[y * W + x] = 127.5 * (.35 + 1.1 * n2(e * 7, w * 3, 18) * n2(e * 17 + 9, w * 2, 12) + .5 * n2(e * 31, w * 5, 30)); }
  const t = new THREE.DataTexture(d, W, H, THREE.RedFormat); t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapT = THREE.RepeatWrapping; t.needsUpdate = true; return t; })() };
const uTime = { value: 0 }, uNear = { value: 1 }, quad = new THREE.PlaneGeometry(2, 2), SPAN = 3.1;      // SPAN: how far the picture of it reaches, in times the black part. uNear: what is in front of it by less than this doesn't hide it, so it can be seen among those it holds
const make = () => { const u = { uTime, uNear, uRing, uOpen: { value: 0 }, uHot: { value: 1 } }, m = new THREE.Mesh(quad, new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, vertexShader: `varying vec2 vAt; uniform float uNear; void main() { vAt = position.xy * ${SPAN.toFixed(1)}; vec4 p = modelViewMatrix * vec4(0., 0., 0., 1.); float s = length(modelMatrix[0].xyz); p.xy += position.xy * s; gl_Position = projectionMatrix * p; vec4 n = projectionMatrix * vec4(p.xy, min(p.z + uNear, -.3), 1.); gl_Position.z = n.z / n.w * gl_Position.w; }`, fragmentShader: LOOK + 'void main() { float r = length(vAt); if (r > 3.1) discard; vec4 c = hole(vAt); c.rgb *= smoothstep(3.1, 2.4, r); gl_FragColor = c; }' })); m.renderOrder = 19; m.frustumCulled = false; m.visible = false; stage.add(m); return { mesh: m, u, on: '', p: V(), v: V(), t: 0, tick: 0, arm: null, stopAt: 0, far: 0, hit: false, sucks: 0 }; };
const holes = Array.from({ length: 2 }, make);

const clear = () => { for (const o of holes) { o.on = ''; o.mesh.visible = false; } for (const u of bends) u.w = 0; };
// from: the muzzle; way, far: where the crosshair was; arm: see arms.js; stopAt: how far away a person in its way is, or 0
export function send(from, way, far, arm, stopAt = 0) {
  const U = unit(), o = holes.find(x => !x.on) ?? holes.reduce((x, y) => x.t > y.t ? x : y); o.p.copy(from); b.copy(way).multiplyScalar(Math.max(RULES.near * U, Math.min(far, stopAt || 1e9, RULES.goes * U) - RULES.clear * U)); o.far = b.distanceTo(from); o.v.copy(b).sub(from).divideScalar(o.far || 1).multiplyScalar(RULES.speed * U); Object.assign(o, { on: 'flies', t: 0, tick: 0, arm, hit: false, sucks: 0 }); o.mesh.visible = true; return o;
}
const open = (o, events) => { const U = unit(); o.on = 'pulls'; o.t = 0; if (o.p.length() < RULES.near * U) o.p.setLength(RULES.near * U); o.v.set(0, 0, 0); wave(o.p, .9); flare({ pos: o.p, size: .5 * U, grow: 4, kind: 2, life: .3, ease: 2, color: [1.5, .5, 1.2] }); events.opened(o.p); };

// ---- one of them for a moment
function fly(o, dt, events) {
  const U = unit(), step = Math.min(dt, .05) * RULES.speed * U; o.p.addScaledVector(o.v, Math.min(dt, .05)); o.far -= step; const k = .55; look(o, k, 1.2);
  flare({ pos: o.p, size: .5 * U, once: true, hold: true, color: [.9, .16, .62] }); for (let i = 0; i < (calm ? 1 : 2); i++) spark({ pos: a.copy(o.p).add(r3(.06 * U)), v: r3(.4 * U).addScaledVector(o.v, -.12), life: rand(.15, .32), fall: 0, drag: 2, long: .05, wide: .004 * U, color: [3, .8, 2.3] });
  if (o.far <= 0) { open(o, events); return; } for (const f of foes) if (f.alive && !f.doomed && o.p.distanceTo(f.pos) < f.r + .22 * U) { open(o, events); return; }
}
const size = (o, k) => RULES.ball * (o.arm?.reach ? 1.16 : 1) * unit() * k;
function look(o, k, hot) { o.mesh.position.copy(o.p); o.mesh.scale.setScalar(Math.max(.001, size(o, k) * SPAN)); o.u.uOpen.value = k; o.u.uHot.value = hot; }
function pull(o, dt, events) {
  const U = unit(), R = RULES, rise = smooth(o.t / R.opens), left = R.opens + R.lasts - o.t, fall = left < 0 ? clamp(1 + left / R.ends) : 1, shake = calm ? 0 : .05 * Math.sin(o.t * 41) * (1 - fall * .7), k = rise * (fall + shake) * (1 + .12 * Math.sin(o.t * 9)), far = o.arm.reach ?? R.wide, wide = far * U, axis = c.copy(o.p).normalize();
  look(o, k * (fall < 1 ? .25 + .75 * fall : 1), .9 + (1 - fall) * 2.4); glow(o.p, (.34 + (1 - fall) * .5) * rise, 1, .28, .78); shade(a.copy(o.p), .34 * k); if (o.t > R.opens + R.lasts + R.ends) { burst(o, events); return; }
  const on = rise * (fall < 1 ? 1.25 : 1); for (const f of foes) { if (!f.alive || f.doomed || f.iced > 0) continue; const l = f.pos.distanceTo(o.p) - f.r * .3; if (l > wide) continue; f.drawn?.(o.p, (1 - Math.max(0, l) / wide) * on, axis, dt); }
  for (const z of dead) if (z.limp && !z.outside && z.u.uGone.value < .35) z.doll.drawn(o.p.x / U, (o.p.y - z.floor) / U, o.p.z / U, far, on, axis, dt);
  o.sucks += drag(o.p, wide, 15 * U * on, R.mouth * U, axis, dt);
  if ((o.tick -= dt) <= 0) {      // what is close is worn down, a little at a time
    o.tick += R.tick; let any = false, dead = false; for (const f of foes) { if (!f.alive || f.doomed) continue; const l = Math.max(0, f.pos.distanceTo(o.p) - f.r * .6); if (l > wide * .9) continue; any = true; if (harm(f, R.wears * (o.arm.crush ?? 1) * (o.arm.body / 160) * R.tick * rise * (1 - .72 * l / (wide * .9)), f.pos, f.main ?? 'blast', a.copy(o.p).sub(f.pos).normalize())) { dead = true; events.broke(f); } } if (any) { events.worn(dead, !o.hit); o.hit = true; }
  }
  // dust and light run in from all round
  const n = (calm ? 24 : 62) * dt * rise; for (let i = n + Math.random() | 0; i--;) { side.set(-axis.z, 0, axis.x).normalize(); up.crossVectors(side, axis); const w = rand(0, 6.283), r = rand(.5, 1.25) * U; a.copy(o.p).addScaledVector(side, Math.cos(w) * r).addScaledVector(up, Math.sin(w) * r).addScaledVector(axis, rand(-.3, .2) * U); b.copy(o.p).sub(a); const l = b.length(), life = rand(.22, .42); b.multiplyScalar(.95 / life); b.addScaledVector(side, -Math.sin(w) * l * 1.6).addScaledVector(up, Math.cos(w) * l * 1.6); spark({ pos: a, v: b, life, fall: 0, drag: .1, long: .045, wide: rand(.0025, .005) * U, color: i % 3 ? [2.3, .5, 1.8] : [1.2, .9, 2.4] }); }
  if (!calm && Math.random() < dt * 6) { side.set(-axis.z, 0, axis.x).normalize(); const w = rand(0, 6.283); up.crossVectors(side, axis); a.copy(o.p).addScaledVector(side, Math.cos(w) * .9 * U).addScaledVector(up, Math.sin(w) * .7 * U); puff(a, rand(.13, .22) * U, { v: b.copy(o.p).sub(a).multiplyScalar(2.1), drag: .2, life: .46, alpha: .36, tint: [.3, .22, .3], from: 1 }); }
}
function burst(o, events) {
  const U = unit(), at = o.p.clone(), wide = RULES.bursts * U * (o.arm.reach ? 1.25 : 1); o.on = 'fades'; o.t = 0; o.mesh.visible = false; if (at.length() < 1.8) at.setLength(1.8); flare({ pos: at, size: 1.5 * U, life: .14, color: [3.4, 1.6, 2.9] }); flare({ pos: at, size: 2.2 * U, kind: 1, life: .22, turn: rand(-.2, .2), color: [2.4, .6, 1.9] }); flare({ pos: at, size: .3 * U, grow: 9, kind: 2, life: .42, ease: 1.6, color: [1.6, .5, 1.3] }); flare({ pos: at, size: .2 * U, grow: 7, kind: 2, life: .3, ease: 2, color: [.7, .5, 1.5] });
  wave(at, 2); for (let i = 0; i < (calm ? 4 : 11); i++) puff(b.copy(at).add(r3(.16 * U)), rand(.3, .55) * U, { v: r3(1.1 * U), drag: 1.8, life: rand(.5, 1), alpha: .5, tint: [.15, .1, .17], from: .35 }); for (let i = 0; i < (calm ? 12 : 44); i++) { a.set(rand(-1, 1), rand(-1, 1), rand(-1, 1)).normalize(); spark({ pos: b.copy(at).addScaledVector(a, .1 * U), v: a.multiplyScalar(rand(1.6, 5) * U), life: rand(.25, .7), fall: 1.2 * U, drag: 2.2, long: .035, wide: rand(.003, .007) * U, color: i % 3 ? [5, 1.2, 3.6] : [3, 2.4, 6] }); }
  if (shape.on) scorch(at); const gone = blast(at, wide, o.arm.body * (o.arm.crush ?? 1)); events.collapse(at, gone, wide, o);
}
function step(dt, t, events) {
  uTime.value = t % 1000; uNear.value = .42 * unit(); let n = 0; for (const o of holes) { if (o.on) { o.t += dt; if (o.on === 'flies') fly(o, dt, events); else if (o.on === 'pulls') pull(o, dt, events); else if (o.t > .4) o.on = ''; else glow(o.p, 1.7 * (1 - o.t / .4) ** 2, 1, .35, .85); } const u = bends[n++], k = calm ? 0 : o.on === 'pulls' ? smooth(o.t / RULES.opens) : o.on === 'flies' ? .4 : 0; u.set(o.p.x, o.p.y, o.p.z, k ? size(o, 1) * k : 0); }
}
others.push(step);
thrown.push({ clear, rehearse(on) { for (const o of holes) { o.p.set(0, 0, -6); look(o, 1, 1); o.mesh.visible = on; } }, some: f => holes.some(o => o.on && o.on !== 'fades' && f(o.p, .7 * unit())) });
// Is there one, and where? For the sound that stays with it.
export const active = holes;
