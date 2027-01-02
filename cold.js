// Cold and lightning: what the freeze gun and the arc gun do to whatever they hit. Cold makes it slower and slower until it is frozen
// solid. Then it stands still or drops out of the air, and the next hit breaks it into pieces of ice. A shock makes it jerk and hang.
import * as THREE from './vendor/three.module.js';
import { stage, light, calm, ROOM_GLSL } from './scene.js';
import { shape, bounce } from './shape.js';
import { body, sized, free, roll, among, pace, unit, FALLS } from './bodies.js';
import { puff, flare, spark, arc, rand, frosty } from './effects.js';
import { glow, haze, HAZE_GLSL } from './film.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (v, a, b) => Math.min(b, Math.max(a, v));

// ---- Rules, easy to change
export const RULES = {
  solid: 4.4,                  // seconds something stays frozen solid
  warms: .15,                  // how much of the cold leaves it in a second
  slows: .62, strong: .52,     // how much slower it is just before it freezes. The gunship and a brute never freeze solid, they only get this much slower
  brittle: 1,                  // how much more a hit does to something just before it freezes, or to a large one that is as cold as it gets: 1 is twice as much
  jerk: .24, hangs: .28,       // how long a shock holds it, in seconds, and how fast it still moves meanwhile
  spreads: .5, near: 1.7,      // how much colder the others get when one breaks, and how close they have to be: as many times its own size
};

// ---- how it looks: frost that grows over it in patches until all of it is white, and light that crawls over it after a shock.
// uCold: how much frost, how strong the light, how fine the frost is next to its size, and which shape the light has.
const pars = `uniform vec4 uCold; float iced = 0.;
vec3 cooled(vec3 c, float k) { return mix(c, dot(c, vec3(.32, .54, .14)) * vec3(.62, .98, 1.32), k); }
float ch(vec3 p) { p = fract(p * .3183099 + .1) * 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float cn(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(mix(mix(ch(i), ch(i + vec3(1., 0., 0.)), f.x), mix(ch(i + vec3(0., 1., 0.)), ch(i + vec3(1., 1., 0.)), f.x), f.y), mix(mix(ch(i + vec3(0., 0., 1.)), ch(i + vec3(1., 0., 1.)), f.x), mix(ch(i + vec3(0., 1., 1.)), ch(i + 1.), f.x), f.y), f.z); }\n`;
const code = `
  if (uCold.x > 0.) { vec3 at = vWall * uCold.z * 1.5; float g = cn(at) * .62 + cn(at * 3.3) * .38, needles = smoothstep(.10, .0, abs(cn(at * vec3(1.9, 1.1, 1.9) + 9.) - .5)) + .6 * smoothstep(.09, .0, abs(cn(at * 4.3 + 3.) - .5)); iced = smoothstep(-.02, .3, uCold.x * 1.42 - g - .08); diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(.34, .56, .78), vec3(.80, .86, .90), clamp(needles * .75 + g * .55, 0., 1.)), iced * .9); }
  if (uCold.y > 0.) { float k = abs(cn(vWall * uCold.z * 1.5 + uCold.w) - .5), fine = abs(cn(vWall * uCold.z * 4.1 - uCold.w) - .5); totalEmissiveRadiance += (vec3(2.6, 2.7, 5.4) * smoothstep(.045, .0, k) + vec3(.5, .42, 1.9) * smoothstep(.16, .0, k) + vec3(.7, .65, 2.2) * smoothstep(.03, .0, fine)) * uCold.y; }`;
const matter = 'metalnessFactor *= 1. - iced * .94; roughnessFactor = mix(roughnessFactor, .42, iced);';
// Ice stays blue in a room with warm lamps, or it would look like stone.
const end = '\n  if (iced > 0.) { float edge = 1. - saturate(dot(geometryNormal, geometryViewDir)); outgoingLight = cooled(outgoingLight, iced * .82); outgoingLight += (roomDiffuse(geometryNormal) * vec3(.55, .85, 1.1) * 1.5 + vec3(.012, .032, .05)) * edge * edge * iced; }';
export const FROST = { pars, code, matter, end };      // for a material with its own look (zombies.js)
export const frosted = u => ({ look: { id: 3, pars: 'varying vec3 vWall;\n' + pars, code, matter, end, uniforms: { uCold: u } } });      // for the machines: what painted() needs
// For the crawlers' legs, which are all one mesh: how cold each is comes with it.
export const frostedMany = { look: { id: 4, vertex: 'attribute vec4 cold; varying vec4 vCold;\n', at: 'position; vCold = cold', pars: 'varying vec3 vWall; varying vec4 vCold;\n#define uCold vCold\n' + pars.replace('uniform vec4 uCold; ', ''), code, matter, end, uniforms: {} } };

// ---- ice: spikes that stand on something frozen, and the pieces it breaks into. All of them are one mesh.
const MOST = 150, lumps = among([]), a = V(), b = V(), c = V(), n = V(), q = new THREE.Quaternion(), m = new THREE.Matrix4(), one = V(1, 1, 1), UP = V(0, 1, 0);
const uneven = () => { const g = new THREE.IcosahedronGeometry(1, 0), p = g.attributes.position, moved = {}; for (let i = 0; i < p.count; i++) { a.fromBufferAttribute(p, i); const k = a.toArray().map(v => v.toFixed(2)).join(); const s = moved[k] ??= .72 + .5 * ((Math.sin(a.x * 12.9 + a.y * 78.2 + a.z * 37.7) * 43758.5) % 1 + 1) % 1 * .9; p.setXYZ(i, a.x * s, a.y * s, a.z * s); } g.computeVertexNormals(); return g; };      // a lump with flat sides, no two alike
const ICE = new THREE.ShaderMaterial({ transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { ...light, ...haze },
  vertexShader: 'attribute vec4 tint; varying vec3 vN, vP, vO; varying vec4 vTint; void main() { mat3 k = mat3(instanceMatrix); vec4 p = modelViewMatrix * instanceMatrix * vec4(position, 1.); vP = p.xyz; vN = mat3(modelViewMatrix) * (k * (normal / vec3(dot(k[0], k[0]), dot(k[1], k[1]), dot(k[2], k[2])))); vO = position + tint.rgb * 7.; vTint = tint; gl_Position = projectionMatrix * p; }',
  fragmentShader: ROOM_GLSL + HAZE_GLSL + `varying vec3 vN, vP, vO; varying vec4 vTint;
float ch(vec3 p) { p = fract(p * .3183099 + .1) * 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float cn(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(mix(mix(ch(i), ch(i + vec3(1., 0., 0.)), f.x), mix(ch(i + vec3(0., 1., 0.)), ch(i + vec3(1., 1., 0.)), f.x), f.y), mix(mix(ch(i + vec3(0., 0., 1.)), ch(i + vec3(1., 0., 1.)), f.x), mix(ch(i + vec3(0., 1., 1.)), ch(i + 1.), f.x), f.y), f.z); }
vec3 cooled(vec3 c, float k) { return mix(c, dot(c, vec3(.32, .54, .14)) * vec3(.62, .98, 1.32), k); }
void main() {
  vec3 N = normalize(vN), v = normalize(-vP); if (dot(N, v) < 0.) N = -N; float on = dot(N, v), f = .05 + .95 * pow(1. - on, 4.), cracks = smoothstep(.12, .0, abs(cn(vO * 1.7) - .5)), cloud = cn(vO * 3.1), far = length(vP);
  vec3 into = refract(-v, N, .76), here = roomDiffuse(N) * .7 + roomDiffuse(-v) * .5, inside = mix(roomShine(into, into, .22) * 1.15, here, .25 + .5 * cloud), c = vTint.rgb * mix(inside, here * (.75 + .5 * cloud), smoothstep(.6, 1., vTint.a)) + here * cracks * .55; c = cooled(c, .8) + roomShine(v, N, .09) * (f * 1.5 + .06);
  if (uTorchOn > 0.) { float k = 1. - (1. + normalize(vP).z) * uBeam; vec3 beam = vec3(1., .95, .86) * uTorchOn * (smoothstep(.915, .985, k) * .75 + smoothstep(.975, .998, k) * .7) / (.55 + far * far * .011); c += (vTint.rgb * on + pow(on, 20.) * 2.) * beam; }
  float al = clamp(mix(vTint.a, 1., max(f, cracks * .5)), 0., 1.); c = mix(c, uFogColor, misty(uLook * vP, far)); gl_FragColor = vec4(c * al, al); }` });
const mesh = new THREE.InstancedMesh(uneven(), ICE, MOST), tints = new THREE.InstancedBufferAttribute(new Float32Array(MOST * 4), 4); mesh.geometry.setAttribute('tint', tints); mesh.frustumCulled = false; mesh.count = 0; mesh.visible = false; mesh.renderOrder = 8; mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); tints.setUsage(THREE.DynamicDrawUsage); stage.add(mesh);
const CLEAR = [.66, .86, 1, .5], WHITE = [.93, .97, 1, .88];
const lump = o => { o.made = 'ice'; if (lumps.length >= MOST) lumps.splice(lumps.findIndex(x => !x.on), 1); lumps.push(o); return o; };
// Spikes on something that has just frozen. They stay where they are on it.
function grow(f) {
  const count = calm ? 8 : 13; f.mesh.updateWorldMatrix(true, false); m.copy(f.mesh.matrixWorld).invert(); f.mesh.matrixWorld.decompose(c, q, one); const back = q.clone().invert(), k = one.x;
  for (let i = 0; i < count; i++) { f.point(a); b.copy(a).sub(f.pos); b.normalize().add(n.set(rand(-.5, .5), i % 3 ? rand(-.2, .5) : -1.1, rand(-.5, .5))).normalize(); const long = f.size * rand(.12, .3) * (i % 4 ? .7 : 1.1), thin = long * rand(.2, .34); lump(body({ on: f, t: rand(-.12, 0), p: a.clone().addScaledVector(b, long * .45).applyMatrix4(m), s: V(thin, long, thin * rand(.7, 1.2)).divideScalar(k), q: new THREE.Quaternion().setFromUnitVectors(UP, b).premultiply(back), tint: i % 3 ? CLEAR : WHITE, left: 99 })); }
}
// What stood on it falls off (or flies off with the rest of it).
const fall = (o, left) => { o.on = null; o.left = left; o.v.multiplyScalar(pace(9)); o.w.set(rand(-11, 11), rand(-11, 11), rand(-11, 11)); Object.assign(free(sized(o, o.s.x * .8, o.s.y * .8, o.s.z * .8)), { spring: 1.1, grip: .3 }); return o; };
function letGo(f, speed) { for (const o of lumps) if (o.on === f) { m.compose(o.p, o.q, o.s).premultiply(f.mesh.matrixWorld).decompose(o.p, o.q, o.s); o.v.copy(o.p).sub(f.pos).normalize().multiplyScalar(speed * rand(.5, 1.2)); o.v.y += speed * .3; fall(o, rand(1.4, 2.6)); } }
const settle = f => { for (let i = lumps.length; i--;) if (lumps[i].on === f) lumps.splice(i, 1); };

// ---- what happens to one of them. Each has: cold (0 to 1), iced (seconds left frozen solid), numb (seconds left of a shock), lag (time it has lost).
let tell = {}; export const listen = events => { tell = events; };      // see `events` in game.js
export function warm(f) { f.cold = f.iced = f.numb = f.hang = f.fell = f.spit = 0; f.broken = false; f.chill.value.set(0, 0, f.grain, 0); if (lumps.length) settle(f); }
// How fast time goes for it now: 1 as ever, 0 frozen solid. To be asked once for every picture.
export function tempo(f, dt) {
  const u = f.chill.value; let k = 1; if (u.y) { u.y = Math.max(0, u.y - dt * 3); u.w += dt * (calm ? 1 : 9); }
  if (f.iced > 0) { f.iced -= dt; u.x += (1 - u.x) * (1 - Math.exp(-dt * 16)); if (f.iced > 0) k = 0; else thaw(f); }
  else if (f.cold > 0) { f.cold = Math.max(0, f.cold - dt * RULES.warms); u.x += (f.cold * .85 - u.x) * (1 - Math.exp(-dt * 12)); k = 1 - f.cold * (f.strong ? RULES.strong : RULES.slows); if (f.cold > .45 && Math.random() < dt * 5) mist(f, .3); } else if (u.x) u.x = Math.max(0, u.x - dt);
  if (f.numb > 0) { f.numb -= dt; k *= RULES.hangs; f.spit -= dt; if (f.spit < 0) { f.spit = .055; crackle(f); } }
  f.lag += dt * (1 - k); return k;
}
const mist = (f, alpha, wide = .5) => { f.point(a); puff(a, f.size * rand(.6, 1) * wide, { v: V(rand(-.1, .1), -.25, rand(-.1, .1)), lift: -.3, life: rand(.7, 1.3), alpha, tint: frosty(.85), from: .5 }); };
const close = f => clamp(f.pos.length() / (2.6 * unit()), .25, 1);      // right in front of the player lightning would fill the whole picture, so there it is fainter
function crackle(f) { f.point(a); f.point(b); const l = a.distanceTo(b); if (l > f.size * .12) { const k = close(f); arc(a, b, { life: .11, wide: [l * .35 * k, l * .35], power: .55 * k }); } if (Math.random() < .4) spark({ pos: a, v: V(rand(-1, 1), rand(-.2, 1.4), rand(-1, 1)).multiplyScalar(f.size * 2), life: rand(.15, .4), fall: 5, color: [3.4, 3.6, 8], wide: .007 }); }
export function shock(f, share = 1) { if (!f.alive || f.iced > 0) return; f.numb = Math.max(f.numb, RULES.jerk * (f.strong ? .4 : 1) * share); f.spit = 0; f.chill.value.y = close(f); f.jolt?.(share); }
// Makes it colder. Something small freezes faster, something in armor (keepsWarm, 0 to 1) more slowly. Returns true when that freezes it solid.
export function chill(f, much) {
  if (!f.alive || f.doomed || f.iced > 0) return false; f.cold = Math.min(1, f.cold + much * (f.strong ? .4 : clamp(140 / f.full, .6, 2.2)) * (f.keepsWarm ?? 1)); for (let i = 0; i < 2; i++) mist(f, .4);
  if (f.cold < 1 || f.strong) return false; f.iced = RULES.solid * rand(.9, 1.15); f.hang = .22; f.fell = 0; f.hot = false; f.numb = 0; f.chill.value.y = 0; grow(f); for (let i = 0; i < 4; i++) mist(f, .45, .8); flare({ pos: f.pos, size: f.size * .25, grow: 5, kind: 2, life: .3, color: [.5, .95, 1.3] }); tell.froze?.(f.pos); return true;
}
function thaw(f) { f.iced = 0; f.cold = .5; letGo(f, .5); tell.thawed?.(f.pos); }
// It drops out of the air. Returns true when it has hit something. r: how big it is.
export function drop(f, dt, r) {
  if ((f.hang -= dt) > 0) return false; f.iced = Math.max(f.iced, .5); f.fell += dt * FALLS * unit(); f.pos.y -= f.fell * dt; a.copy(f.pos); return shape.on ? bounce(a, r, n) : f.pos.y < -2.1; }
// It breaks into pieces of ice, with what it was made of inside. dir: where the shot went, or null.
export function shatter(f, dir = null) {
  const count = calm ? 12 : 24, big = f.size; letGo(f, 2.4); f.broken = true;
  for (let i = 0; i < count; i++) { f.point(a); b.copy(a).sub(f.pos); if (b.lengthSq() < 1e-4) b.set(rand(-1, 1), rand(-1, 1), rand(-1, 1)); b.normalize().multiplyScalar(rand(.5, 2.6)).add(n.set(rand(-.7, .7), rand(.2, 2), rand(-.7, .7))); if (dir) b.addScaledVector(dir, rand(.3, 1.8)); const s = big * (.055 + .15 * Math.random() ** 2), kind = i % 5;
    fall(lump(body({ on: null, t: 0, p: a.clone(), v: b.clone().multiplyScalar(.7 + big * .3), s: V(s * rand(.6, 1.1), s * rand(.8, 1.7), s * rand(.6, 1.1)), q: new THREE.Quaternion().setFromAxisAngle(n.normalize(), rand(0, 6.28)), tint: kind < 2 ? CLEAR : kind < 4 ? WHITE : [...f.tone, 1] })), rand(2, 4)); }
  for (let i = 0; i < (calm ? 14 : 40); i++) { f.point(a); spark({ pos: a, v: V(rand(-1, 1), rand(-.6, 1.4), rand(-1, 1)).multiplyScalar(rand(1, 4)), life: rand(.3, .9), fall: 6, drag: 1.4, long: .014, wide: rand(.004, .010), color: i % 3 ? [1.1, 1.5, 1.9] : [2.6, 3.2, 3.8] }); }
  for (let i = 0; i < 6; i++) { f.point(a); puff(a, big * rand(.5, .95), { v: V(rand(-.5, .5), rand(-.1, .5), rand(-.5, .5)), life: rand(.7, 1.3), alpha: .55, tint: frosty(.95), from: .4 }); }
  flare({ pos: f.pos, size: big * .4, grow: 5, kind: 2, life: .28, ease: 2, color: [.9, 1.5, 1.9] }); flare({ pos: f.pos, size: big * 2.2, kind: 1, life: .12, color: [.9, 1.3, 1.7] }); gleam = { pos: f.pos.clone(), t: 0 };
}
let gleam = null;
// A star of ice that hangs in the air on its own, half a unit of `f.mesh` from its middle to its tips (drops.js).
export function star(f) { for (let i = 0; i < 17; i++) { const y = 1 - 2 * (i + .5) / 17, w = Math.sqrt(1 - y * y), t = i * 2.39996, long = i % 3 ? .36 : .5, thin = i % 3 ? .085 : .07; b.set(Math.cos(t) * w, y, Math.sin(t) * w); lump(body({ on: f, t: -.3 - i * .012, p: b.clone().multiplyScalar(long * .5), s: V(thin, long * .56, thin * rand(.7, 1.1)), q: new THREE.Quaternion().setFromUnitVectors(UP, b), tint: i % 4 ? CLEAR : WHITE, left: 99 })); } for (let i = 0; i < 2; i++) lump(body({ on: f, t: -.3, s: V(.16, .17, .15), q: new THREE.Quaternion().setFromAxisAngle(b.set(1, i, 1).normalize(), i + .4), tint: WHITE, left: 99 })); }
export const melt = settle, loosen = letGo;

// ---- all the ice there is, once for every picture
export function step(dt) {
  if (gleam) { gleam.t += dt; const k = 1 - gleam.t / .22; if (k > 0) glow(gleam.pos, .35 * k, .55, .85, 1); else gleam = null; }
  let i = 0; const slowly = lumps.length ? pace(9) : 1; for (let j = 0; j < lumps.length; j++) {
    const o = lumps[j]; o.t += dt; let k = 1; if (o.on) { k = clamp(o.t / .16, .01, 1); k = k * (2.2 - 1.2 * k); m.compose(o.p, o.q, a.copy(o.s).multiplyScalar(k)).premultiply(o.on.mesh.matrixWorld); }
    else {
      o.left -= dt; if (o.left <= 0 || o.lost > .5) continue; if (o.awake) { const hard = roll(o, dt) / slowly; if (hard > 1.6 && o.knocks++ < 3) { tell.clink?.(o.p, hard); if (Math.random() < .4) spark({ pos: o.p, v: V(rand(-1, 1), rand(.4, 1.6), rand(-1, 1)).multiplyScalar(slowly), life: .3, fall: 6, long: .012, wide: .006, color: [1.2, 1.6, 2] }); } }
      m.compose(o.p, o.q, a.copy(o.s).multiplyScalar(Math.min(1, o.left / .6)));
    }
    lumps[i] = o; mesh.setMatrixAt(i, m); tints.setXYZW(i, ...o.tint); i++;
  }
  lumps.length = i; mesh.count = i; mesh.visible = i > 0; if (i) { mesh.instanceMatrix.needsUpdate = tints.needsUpdate = true; }
}
export const clear = () => { lumps.length = 0; mesh.count = 0; mesh.visible = false; gleam = null; };
// One piece in view while loading, so that the phone has it prepared.
export function rehearse(on) { if (!on) { clear(); return; } lump(body({ on: null, t: 0, p: V(0, 0, -4), s: V(.1, .1, .1), tint: CLEAR, left: 9 })); step(0); }
export const peek = () => lumps;      // for tests
