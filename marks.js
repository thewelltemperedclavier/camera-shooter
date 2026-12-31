// What bullets leave on the real things in the room: broken plaster, splintered wood, stuffing that swells out of a couch, a web of
// cracks in glass, bright dents in metal. Each mark is drawn over the camera picture and keeps its colours: a chip of paint has the
// colour of the wall, a piece of cracked glass shows what is behind it a little shifted. The light on it is the room's own.
// The pictures are made by art-source/bullet_marks.py.
import * as THREE from './vendor/three.module.js';
import { pass, run, target, picture, renderer, light, calm } from './scene.js';
import { shown, solid, PICTURE, FLAT, SOLID, CURVE, onScreen, view, spot as wallColor } from './film.js';
import { shape, reach } from './shape.js';
import { madeOf } from './matter.js';
import { Pool, OVER, put3, put4, rand, air, puff, sparks, flare, keepOff } from './effects.js';

// Where each one is on the sheet of 8 x 4 tiles: column, row, how many tiles across.
const SHEET = { glass: [[0, 0, 2], [2, 0, 2]], scorch: [[4, 0, 2]], plaster: [[6, 0, 1], [7, 0, 1], [6, 1, 1], [7, 1, 1]], wood: [[0, 2, 1], [1, 2, 1], [2, 2, 1], [3, 2, 1]], soft: [[4, 2, 1], [5, 2, 1], [6, 2, 1], [7, 2, 1]], stone: [[0, 3, 1], [1, 3, 1], [2, 3, 1]], cloth: [[3, 3, 1], [4, 3, 1]], metal: [[5, 3, 1], [6, 3, 1]], plain: [[7, 3, 1]] };
// art: which marks. how: 0 something new shows inside, .08 with some of the thing's own colour, .3 so soft that light gets into it, 1 bright metal, 2 glass, 3 a TV. inside: the colour that shows. usual: how much light
// things of this kind mostly give back, which tells from the camera picture how much falls on them. big: how large. free: may be turned any way. loose: may hang over an edge,
// as stuffing does; the others end where the wall or the cupboard ends.
const LOOKS = {
  plain: { art: 'plain', how: .08, inside: [1, .97, .93], usual: .5, big: .56, free: true }, wall: { art: 'plaster', inside: [1, .985, .95], usual: .72, big: .88 }, ceiling: { art: 'plaster', inside: [1, .985, .95], usual: .8, big: .88, free: true },
  floor: { art: 'stone', how: .08, inside: [1, .98, .95], usual: .5, big: .8, free: true }, stone: { art: 'stone', how: .08, inside: [1, .99, .97], usual: .62, big: .8, free: true }, wood: { art: 'wood', inside: [1, .72, .41], usual: .36, big: .8 }, boards: { art: 'wood', inside: [1, .74, .44], usual: .36, big: .76 },
  soft: { art: 'soft', how: .3, inside: [1, .99, .965], usual: .42, big: .78, loose: true }, cloth: { art: 'cloth', inside: [2.2, 2.1, 2], usual: .45, big: .66, loose: true }, metal: { art: 'metal', how: 1, inside: [.93, .97, 1], usual: .5, big: .7, free: true },
  glass: { art: 'glass', how: 2, inside: [1, 1, 1], usual: .5, big: 2.1, free: true, loose: true }, screen: { art: 'glass', how: 3, inside: [1, 1, 1], usual: .3, big: 2.1, free: true, loose: true },
};

const sheets = { uOne: { value: null }, uTwo: { value: null } };
export async function loadMarks() {
  const names = ['nx', 'ny', 'cover', 'mask', 'tone', 'light'], t = await Promise.all(names.map(n => picture('marks_' + n))), W = 2048, H = 1024, more = { type: THREE.UnsignedByteType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, anisotropy: 4 };
  const join = (list, out) => { const m = pass('uniform sampler2D a, b, c, d; void main() { gl_FragColor = vec4(texture2D(a, vUv).g, texture2D(b, vUv).g, texture2D(c, vUv).g, texture2D(d, vUv).g); }', Object.fromEntries(['a', 'b', 'c', 'd'].map((k, i) => [k, { value: list[i] ?? list[0] }]))); run(m, out); m.dispose(); return out.texture; };
  sheets.uOne.value = join(t.slice(0, 4), target(W, H, more)); sheets.uTwo.value = join(t.slice(4), target(W, H, { ...more, format: THREE.RGFormat })); renderer.setRenderTarget(null); for (const q of t) q.dispose();
}

const VERTEX = CURVE + `
uniform mat3 uPic; uniform sampler2D uVideo, uSoft; uniform float uGain; uniform vec3 uAir; varying vec2 vUv; varying vec3 vPic, vRay, vTile, vFace, vSide, vHigh, vHere, vInside; varying vec4 vForm, vPush; varying vec3 vMore;
vec3 falls(vec3 n) { n = normalize(n); vec2 u = vec2(atan(n.x, -n.z) * .15915494 + .5, asin(clamp(n.y, -1., 1.)) * .31830989 + .5); return texture2D(uSoft, vec2(u.x, clamp(u.y, .02, .98) / 3.)).rgb * uGain; }
vec2 inPicture(vec3 p) { vec3 k = uPic * (projectionMatrix * modelViewMatrix * vec4(p, 1.)).xyw; return k.xy / k.z; }
float grey(vec3 c) { return dot(c, vec3(.333)); }
void main() {
  vec3 f = iFace, r = normalize(cross(abs(f.y) > .9 ? vec3(1., 0., 0.) : vec3(0., 1., 0.), f)), u = cross(f, r); float c = cos(iForm.y), s = sin(iForm.y), big = abs(iForm.x);
  vSide = (r * c + u * s) * sign(iForm.x); vHigh = u * c - r * s; vFace = f; vec3 a = vSide * big, b = vHigh * big, p = iPos + a * position.x + b * position.y;
  vRay = p; vUv = position.xy; vTile = iTile; vForm = iForm; vInside = iInside.rgb; vMore = iMore; gl_Position = projectionMatrix * modelViewMatrix * vec4(p * .985, 1.); vPic = uPic * gl_Position.xyw; vec2 mid = inPicture(iPos); vHere = vec3(0.);
  for (int i = 0; i < 4; i++) vHere += toLight(texture2D(uVideo, clamp(inPicture(iPos + (i < 2 ? a : -a) * .6 + (i == 1 || i == 2 ? b : -b) * .6), 0., 1.)).rgb) * .25;
  vec3 all = falls(f); float room = grey(all), seen = grey(vHere); if (iForm.z > .05 && iForm.z < .1) vInside *= mix(vec3(1.), vHere / (seen + .002), .45); vec3 hue = mix(mix(vec3(1.), all / (room + .001), .22), pow(uAir / grey(uAir), vec3(1.6)) * .9, .9 * smoothstep(.3, .65, 1. - min(uAir.r, min(uAir.g, uAir.b)) / max(uAir.r, max(uAir.g, uAir.b)))); vHere = hue * max(max(vHere.r, max(vHere.g, vHere.b)) * 1.06, mix(room, min(seen / iInside.w, room * 3. + .05), .5)); if (iForm.z > .1 && iForm.z < .5) vHere = max(vHere, uAir * .5); vec3 top = vec3(-.25, .6, .2) * .75;      // the light that falls here: from what the camera sees round it, for how bright such things usually are, and from what is known of the room. Its colour counts little, as walls have colours of their own, unless the whole room is bathed in it
  vPush = vec4(clamp(vec2(grey(falls(f + vSide * .8) - falls(f - vSide * .8)), grey(falls(f + vHigh * .8) - falls(f - vHigh * .8))) / (grey(all) + .001) * 1.2, -.8, .8) + vec2(dot(vSide, top), dot(vHigh, top)), length(inPicture(iPos + a) - mid), length(inPicture(iPos + b) - mid)); }      // xy: from which side most of it comes, some always from above`;
const fragment = ({ pars, first = '', last }) => PICTURE + pars + `
varying vec3 vTile, vFace, vSide, vHigh, vHere, vInside; varying vec4 vForm, vPush; varying vec3 vMore; uniform sampler2D uOne, uTwo; uniform float uCalm;
float h1(float x) { return fract(sin(x * 91.7) * 4375.5); }
void main() {
  vec2 at = clamp(vUv * .5 + .5, .004, .996), k = vec2(vTile.x + at.x * vTile.z, 4. - vTile.y - (1. - at.y) * vTile.z) / vec2(8., 4.); vec4 one = texture2D(uOne, k); vec2 two = texture2D(uTwo, k).rg; float how = vForm.z, t = vForm.w, r = length(vUv), mask = one.a, hides = 1., show = 1.;
  if (how > 1.5) { float open = 1. - exp(-t * 16.); show = smoothstep(open * 1.12 + .02, open * .95, r); mask = max(show * smoothstep(1., .93, max(abs(vUv.x), abs(vUv.y))), one.b); }
  mask *= vMore.y; if (mask < .01) { gl_FragColor = vec4(0.); return; } ${first}      // most of each square is empty, and costs next to nothing
  vec2 q = vPic.xy / vPic.z, tilt = one.rg * 2. - 1.; vec3 c, N = vFace;
  if (how < 1.5) {      // broken off: what shows inside, and the thing itself, bent and shaded
    N = normalize(vSide * tilt.x + vHigh * tilt.y + vFace * sqrt(max(.02, 1. - dot(tilt, tilt)))); float bend = clamp((.42 + .58 * sqrt(max(.02, 1. - dot(tilt, tilt)))) * (1. + dot(tilt, vPush.xy)), .22, 2.1); if (how > .1 && how < .5) bend = mix(1., bend, .6); vec3 inside = vInside * two.r * vHere;
    if (how > .5) { float s = dot(tilt, vec2(-.35, .8)); inside *= .5 + 1.3 * smoothstep(-.1, .55, s) + .5 * smoothstep(0., -.6, s); }
    float k = mix(1., bend, .8) * two.g; c = inside * bend * two.g * one.b + caughtAt(q) * max(k - 1., 0.) * (1. - one.b); hides = 1. - (1. - one.b) * min(k, 1.);      // where the thing itself still shows it only gets darker or lighter, so that its own light stays
  } else {      // glass: every piece shifts what is seen in it or through it, and the cracks catch the light
    float side = (two.g - .5) * 2. * show, edge = two.r * show; c = caughtAt(q + tilt * vPush.zw * .17 * show); c = c * (1. + side * 1.15) + vHere * max(side, 0.) * .3; c = c * (1. - edge * .6) + (vHere * .72 + .012) * edge;
    if (how > 2.5) {      // a TV: the picture dies round the hole, and flickers in coloured lines at first
      c *= 1. - .8 * show * smoothstep(.42, .12, r + .1 * sin(atan(vUv.y, vUv.x) * 5. + vForm.y * 7.)); float co = cos(vForm.y), si = sin(vForm.y), across = sign(vForm.x) * co * vUv.x - si * vUv.y, up = sign(vForm.x) * si * vUv.x + co * vUv.y;
      if (t < 1.5 && uCalm < .5) { float line = floor(across * 34. + 40.), left = 1. - t / 1.5; vec3 hue = vec3(h1(line), h1(line + 7.), h1(line + 13.)); c += hue * hue * step(.62, h1(line + floor(t * 9.))) * smoothstep(.65, .15, abs(across)) * smoothstep(1., .5, abs(up)) * left * .55 + vec3(.5, .8, 1.) * exp(-r * r * 60.) * step(.4, h1(floor(t * 11.))) * left; } }
    c = mix(c, vec3(.004), one.b); }
  ${last} c += vec3(5., 1.5, .28) * vMore.x * exp(-r * r * 26.); gl_FragColor = vec4(c * mask, hides * mask); }`;
// Is there a hole in the wall in this direction, in front of what is `far` away?
const BROKEN = `bool broken(vec3 d, float far) {
  for (int i = 0; i < 3; i++) { if (i >= uHoleN) break; vec4 h = uHole[i], n = uHoleFace[i]; float on = dot(d, n.xyz); if (on > -.06) continue; on = dot(h.xyz, n.xyz) / on; if (far < on * .74) continue; vec3 q = d * on - h.xyz, side = normalize(cross(abs(n.y) > .8 ? vec3(1., 0., 0.) : vec3(0., 1., 0.), n.xyz)), high = cross(n.xyz, side); if (length(q) < h.w * uHoleForm[i].x * edgeOf(atan(dot(q, high), dot(q, side)), n.w)) return true; }
  return false; }\n`;
// Until the room is measured there is only the picture to go by. After that a mark ends where the wall does, so that it never hangs in the
// air beside a cupboard. Asked six times
// round each dot, because what is measured has steps in it.
const FLAT_LOOK = fragment({ pars: 'varying vec3 vRay; uniform vec2 uDots;\n' + FLAT, last: 'c = lamped(c, gl_FragCoord.xy / uDots);' }), DEEP_LOOK = fragment({ pars: SOLID + BROKEN, first: 'vec3 d = normalize(vRay); if (broken(d, 1e3)) { gl_FragColor = vec4(0.); return; } vec2 on = round_(d); float cut = 0., len = length(vRay), slope = dot(d, vFace), away = dot(vRay, vFace); for (int i = 0; i < 6; i++) { float a = float(i) * 1.047 + .3, far = uScale / max(texture2D(uShape, on + vec2(cos(a), sin(a)) * (i % 2 == 0 ? 3.6 : 1.8) / vec2(2048., 1024.)).r, .02); cut += vMore.z > .5 ? smoothstep(.5, .9, len - far) : smoothstep(.2, .55, abs(slope * far - away) / max(1., abs(vForm.x) * .8)); } mask *= 1. - cut / 6.;', last: 'c = shine(c, vRay, N, d, length(vRay));' });
const more = { ...sheets, uSoft: light.uSoft, uGain: light.uGain, uAir: air, uCalm: { value: calm ? 1 : 0 }, uDots: { value: new THREE.Vector2(1, 1) } };
const pool = new Pool(72, [['iPos', 3], ['iForm', 4], ['iFace', 3], ['iTile', 3], ['iInside', 4], ['iMore', 3]], VERTEX, FLAT_LOOK, { ...shown, ...more }, { ...OVER, side: THREE.DoubleSide }, false, 3);      // both sides, because half of the marks are drawn mirrored
const flat = pool.mesh.material, deep = new THREE.ShaderMaterial({ uniforms: { ...shown, ...solid, ...more }, transparent: true, depthWrite: false, vertexShader: flat.vertexShader, fragmentShader: DEEP_LOOK, side: THREE.DoubleSide, ...OVER });

// kind: what it is made of (see matter.js); pos, face: where, and which way the surface faces; small: how large next to a rifle's;
// heat: 1 when it glows for a while after; lying: the grain of the wood runs from side to side.
const KEEP = 60;
export function mark(kind, pos, face, small = 1, heat = 0, lying = false) {
  const l = LOOKS[kind] ?? LOOKS.plain, tiles = SHEET[l.art], far = pos.length(), size = (shape.on ? .3 + far * .06 : .44) * l.big * small * rand(.88, 1.14), level = Math.abs(face.y) > .75;
  const o = { t: 0, l, pos: pos.clone(), face: face.clone().normalize(), tile: tiles[Math.floor(Math.random() * tiles.length)], size: Math.random() < .5 ? -size : size, turn: l.free || level ? rand(0, 6.28) : rand(-.12, .12), heat, left: shape.on ? 1e9 : 22 };
  if (l.art === 'wood') o.turn = (level ? GRAIN : lying ? Math.PI / 2 : 0) + rand(-.05, .05); if (l.art === 'glass') fit(o, kind); if (l.loose && shape.on) forward(o); pool.add(o); for (let i = 0; i < pool.live.length - KEEP; i++) pool.live[i].left = Math.min(pool.live[i].left, .8); return o;
}
// What may hang over an edge lies just in front of the nearest part of what it covers, so that a fold or a rim doesn't cut it.
const ahead = new THREE.Vector3(), side = new THREE.Vector3(), high = new THREE.Vector3(), UP = new THREE.Vector3(.001, 1, 0);
const beside = (o, a, k) => ahead.copy(o.pos).addScaledVector(side, Math.cos(a) * k).addScaledVector(high, Math.sin(a) * k).normalize(), square = o => { side.crossVectors(o.pos, UP).normalize(); high.crossVectors(side, o.pos).normalize(); };      // the way to a place near it, as the player sees it
function forward(o) {
  const far = o.pos.length(), big = Math.abs(o.size); let near = far; square(o); for (let i = 0; i < 14; i++) { const n = reach(beside(o, i * 2.4, big * Math.sqrt((i + 1) / 14))); if (n < near && n > far - 1.7) near = n; }
  o.pos.multiplyScalar(near / far); o.size *= near / far;
}
// A web of cracks stays inside its window or TV: it is made smaller until most of its edge lies there.
function fit(o, kind) {
  square(o); for (const k of [1, .75, .55, .38]) { let inside = 0; for (let i = 0; i < 10; i++) { const m = madeOf(beside(o, i * .628, Math.abs(o.size) * k * .78)); if (m === kind || m === 'plain') inside++; } if (inside > 8 || k < .4) { o.size *= k; return; } }
}
const GRAIN = Math.random() * 3.14;      // boards all run one way
const HOT = { metal: [1, 3], plaster: [.4, 9], stone: [.5, 8], wood: [.35, 8], plain: [.5, 8] };
const on = o => { o.t += dt; o.left -= dt; return o.left > 0; };
const write = (o, at, n) => {
  const { l, t } = o, pop = l.art === 'soft' ? 1 - Math.exp(-t * 13) * Math.cos(t * 19) * .7 : Math.min(1, .7 + t * 6), [h, cool] = o.heat ? [2.2 * o.heat, 1.5] : HOT[l.art] ?? [0, 1]; put3(at[0], n, o.pos.x, o.pos.y, o.pos.z); put4(at[1], n, o.size * pop, o.turn, l.how ?? 0, t); put3(at[2], n, o.face.x, o.face.y, o.face.z); put3(at[3], n, ...o.tile); put4(at[4], n, ...l.inside, l.usual); put3(at[5], n, h * Math.exp(-t * cool), Math.min(1, o.left / .8), l.loose ? 1 : 0);
};
let dt = 0;
// Soot from a grenade lies on everything near it, round corners too, so each dot of it goes by where in the room that dot is.
const soot = new Pool(14, [['iPos', 3], ['iForm', 3], ['iFace', 3]], `
varying vec3 vRay, vMid, vSide, vHigh; varying vec2 vForm;
void main() {
  vec3 f = iFace, r = normalize(cross(abs(f.y) > .9 ? vec3(1., 0., 0.) : vec3(0., 1., 0.), f)), u = cross(f, r), e = normalize(iPos), s = normalize(cross(e, vec3(.001, 1., 0.))); float c = cos(iForm.y), k = sin(iForm.y); vSide = r * c + u * k; vHigh = u * c - r * k; vMid = iPos; vForm = iForm.xz;
  vRay = iPos + (s * position.x + cross(s, e) * position.y) * iForm.x * 1.1; gl_Position = projectionMatrix * modelViewMatrix * vec4(vRay, 1.); }`, SOLID + BROKEN + `varying vec3 vMid, vSide, vHigh; varying vec2 vForm; uniform sampler2D uOne;
void main() {
  gl_FragColor = vec4(0.); gl_FragDepth = 1.; float fine = log2(max(length(dFdx(vRay)), length(dFdy(vRay))) / vForm.x * 256.), long_ = length(vRay); vec3 d = vRay / long_; float far = uScale / max(texture2D(uShape, round_(d)).r, .02); vec3 o = d * far - vMid, f = cross(vSide, vHigh); float r = length(o) / vForm.x; if (r > 1. || broken(d, far)) return;
  float off = dot(o, f), flat_ = dot(d, f), on = dot(vMid, f) / min(flat_, -.05); o = mix(o, d * on - vMid, flat_ < -.12 ? smoothstep(1.3, .5, abs(on - far)) : 0.) / vForm.x;      // where it is close to the surface it was thrown on, by that, because what is measured has steps in it
  vec2 p = clamp(vec2(dot(o, vSide), dot(o, vHigh)) * .5 + .5, .004, .996); float a = textureLod(uOne, vec2((4. + p.x * 2.) / 8., (2. + p.y * 2.) / 4.), max(fine, 0.)).b * smoothstep(1., .8, r) * (1. - smoothstep(.12, .8, abs(off) / vForm.x)) * vForm.y; if (a < .01) return;
  gl_FragColor = vec4(vec3(.010, .009, .008) * (1. - uDark * .9) * a, a); gl_FragDepth = deep(far * .985 / (long_ * gl_FragCoord.w)); }`, { ...solid, ...more }, OVER, false, 4);
export const blacken = (pos, face, size) => soot.add({ t: 0, left: 1e9, pos: pos.clone(), face: face.clone().normalize(), size, turn: rand(0, 6.28) });
// Ice from the freeze gun lies on real things the same way: needles that shoot out from where it hit, over a thin white frost. It melts
// from its rim inwards.
const rimes = new Pool(12, [['iPos', 3], ['iForm', 4], ['iFace', 3]], `
varying vec3 vRay, vMid, vSide, vHigh; varying vec4 vForm;
void main() {
  vec3 f = iFace, r = normalize(cross(abs(f.y) > .9 ? vec3(1., 0., 0.) : vec3(0., 1., 0.), f)), u = cross(f, r), e = normalize(iPos), s = normalize(cross(e, vec3(.001, 1., 0.))); vSide = r; vHigh = u; vMid = iPos; vForm = iForm;
  vRay = iPos + (s * position.x + cross(s, e) * position.y) * iForm.x * 1.1; gl_Position = projectionMatrix * modelViewMatrix * vec4(vRay, 1.); }`, SOLID + BROKEN + `varying vec3 vMid, vSide, vHigh; varying vec4 vForm; uniform vec3 uAir;
float r1(float x) { return fract(sin(x * 91.7 + 3.1) * 4375.5); }
float r2(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5); }
float noise2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(r2(i), r2(i + vec2(1., 0.)), f.x), mix(r2(i + vec2(0., 1.)), r2(i + 1.), f.x), f.y); }
vec3 shard(vec2 q, float n, float s) {
  vec2 i = floor(q), f = fract(q), id = i; float a = 9., b = 9.;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 c = vec2(float(x), float(y)), k = i + c; k.x = mod(k.x, n); vec2 e = c + .12 + .76 * vec2(r2(k + s), r2(k.yx + s + 7.)) - f; float l = dot(e, e); if (l < a) { b = a; a = l; id = k; } else b = min(b, l); }
  return vec3(sqrt(b) - sqrt(a), id); }
void main() {
  gl_FragColor = vec4(0.); gl_FragDepth = 1.; float long_ = length(vRay); vec3 d = vRay / long_; float far = uScale / max(texture2D(uShape, round_(d)).r, .02); vec3 o = d * far - vMid, f = cross(vSide, vHigh); if (length(o) > vForm.x || broken(d, far)) return;
  float off = dot(o, f), flat_ = dot(d, f), on = dot(vMid, f) / min(flat_, -.05); o = mix(o, d * on - vMid, flat_ < -.12 ? smoothstep(1.3, .5, abs(on - far)) : 0.) / vForm.x; vec2 p = vec2(dot(o, vSide), dot(o, vHigh)); float r = length(p), turn = atan(p.y, p.x) * .15915494 + .5, grown = vForm.y, s = floor(vForm.w + .5);
  float g = noise2(p * 9. + s) * .6 + noise2(p * 23. + s) * .4, film = smoothstep(.70, .05, r / grown + (g - .5) * .7) * (.26 + .34 * g); vec3 cut = shard(vec2(turn * 13., log(r + .06) * 3.6), 13., s); float h = r2(cut.yz * 1.7 + s), way = 6.2832 * r2(cut.zy + s), there = step((exp((cut.z + .5) / 3.6) - .06) / grown, .16 + .46 * h * h);
  vec3 N = normalize(f + (vSide * cos(way) + vHigh * sin(way)) * .85 * there + (vSide * (g - .5) + vHigh * (noise2(p * 13. - s) - .5)) * .5); float body = there * (.30 + .34 * h), glint = there * smoothstep(.10, .02, cut.x) * .6, shade = .5 + .62 * h * there;
  for (int i = 0; i < 2; i++) { float n = 7. + float(i) * 6., c = mod(floor(turn * n), n), e = r1(c + s + float(i) * 17.3), l = (.34 + .62 * e * e) * grown, t = r / l, x = (fract(turn * n) - .5 + (e - .5) * .5) * r * 6.2832 / n, w = .040 * min(t * 5., 1.) * max(0., 1. - t) * (.6 + .6 * r1(c * 3.1 + s)), in_ = smoothstep(w, w * .72, abs(x)) * step(t, 1.);
    if (in_ > .5) { N = normalize(f * .7 + (x > 0. ? 1. : -1.) * (vHigh * cos(6.2832 * turn) - vSide * sin(6.2832 * turn))); shade = x > 0. ? .98 : .46; } body = max(body, in_ * .86); glint = max(glint * (1. - in_), smoothstep(.0045, .001, abs(x)) * in_ * .8); }
  float a = clamp(max(body, film), 0., 1.) * smoothstep(1., .84, r) * (1. - smoothstep(.15, .8, abs(off) / vForm.x)) * vForm.z; if (a < .012) return;
  vec3 c = shine(uAir * vec3(.275, .40, .50) * (shade + .25 * g + glint), d * far, N, d, far); gl_FragColor = vec4(c * a, a); gl_FragDepth = deep(far * .984 / (long_ * gl_FragCoord.w)); }`, { ...solid, ...more }, OVER, false, 5);
const rimeOn = o => { o.t += dt; return (o.left -= dt) > 0; }, rimeWrite = (o, at, n) => { const melt = Math.min(1, o.left / 2.5); put3(at[0], n, o.pos.x, o.pos.y, o.pos.z); put4(at[1], n, o.size, Math.max(.05, (1 - Math.exp(-o.t * 9)) * (.45 + .55 * melt)), melt ** .7, o.seed); put3(at[2], n, o.face.x, o.face.y, o.face.z); };
// Shots close together make one patch larger instead of many.
export function rime(pos, face, size) {
  const near = rimes.live.find(o => o.pos.distanceTo(pos) < o.size * .55); if (near) { const was = near.size; near.size = Math.min(size * 2, near.size * 1.16); near.t = Math.min(near.t, -Math.log(1 - .98 * was / near.size) / 9); near.left = 11; return near; }
  return rimes.add({ t: 0, left: 11, pos: pos.clone(), face: face.clone().normalize(), size, seed: Math.floor(rand(0, 60)) });      // a whole number: a fraction comes out a hair different from dot to dot, and what is drawn by chance from it would fall apart
}
const sootOn = o => { o.left -= dt; return o.left > 0; }, sootWrite = (o, at, n) => { put3(at[0], n, o.pos.x, o.pos.y, o.pos.z); put3(at[1], n, o.size, o.turn, Math.min(1, o.left / .8)); put3(at[2], n, o.face.x, o.face.y, o.face.z); };
export function stepMarks(time) { dt = time; if (soot.live.length) soot.update(sootOn, sootWrite); if (rimes.live.length) rimes.update(rimeOn, rimeWrite); pool.mesh.material = shape.on ? deep : flat; renderer.getDrawingBufferSize(more.uDots.value); pool.update(on, write); bits.update(bitOn, bitWrite); }
export const clearMarks = () => { pool.clear(); bits.clear(); soot.clear(); rimes.clear(); };
// A wall broke open here: the marks on that part of it are gone.
export function breakAway(pos, r) { for (const o of [...pool.live, ...soot.live, ...rimes.live]) if (o.pos.distanceToSquared(pos) < r * r) o.left = 0; }
// Is there a mark behind this part of the screen (0 to 1, y up), further away than `dist`?
const q = new THREE.Vector3(); export const marksBehind = (x0, y0, x1, y1, dist) => pool.live.some(o => { onScreen(o.pos, q); return q.z > dist && q.x > x0 && q.x < x1 && q.y > y0 && q.y < y1; }) || [soot, rimes].some(l => l.live.some(o => { onScreen(o.pos, q); const m = o.size / q.z / view.y / 2; return q.z > dist - o.size && q.x > x0 - m && q.x < x1 + m && q.y > y0 - m && q.y < y1 + m; }));
export const peek = () => [...pool.live, ...soot.live, ...rimes.live];     // for tests

// ---- what flies off: chips, splinters, tufts of stuffing, shards, threads and leaves, tumbling as they fall
const bits = new Pool(170, [['iPos', 3], ['iForm', 4], ['iTint', 4]], `
varying vec2 vUv; varying vec4 vForm, vTint; void main() { vec4 p = modelViewMatrix * vec4(iPos, 1.); float c = cos(iForm.y), s = sin(iForm.y); p.xy += mat2(c, s, -s, c) * (position.xy * vec2(iForm.z, 1.)) * iForm.x; vUv = position.xy; vForm = iForm; vTint = iTint; gl_Position = projectionMatrix * p; }`, `
varying vec2 vUv; varying vec4 vForm, vTint;
void main() {
  float shape = floor(vForm.w), s = fract(vForm.w), r = length(vUv), a = atan(vUv.y, vUv.x), al, l = 1.; vec2 p = vUv;
  if (shape < .5) { float e = .66 + .22 * sin(a * 2. + s * 40.) + .12 * sin(a * 5. + s * 90.); al = 1. - smoothstep(e - .12, e, r); l = .72 + .4 * step(0., sin(a * 1.5 + s * 30.)); }
  else if (shape < 1.5) { float w = .2 * (1. - pow(abs(p.y), 1.7)) * (1. + .35 * sin(p.y * 9. + s * 50.)); al = 1. - smoothstep(w * .6, w + .02, abs(p.x)); l = .8 + .35 * step(0., p.x); }
  else if (shape < 2.5) { al = smoothstep(.95, .3, r + .15 * sin(a * 2. + s * 60.) + .1 * sin(a * 3. + s * 23.) + .045 * sin(a * 7. + r * 9. + s * 41.)) * .92; l = .82 + .22 * p.y - .1 * p.x + .07 * sin(p.x * 11. + s * 30.) * sin(p.y * 9. + s * 70.); }
  else if (shape < 3.5) { float e = max(dot(p, vec2(.8, .6)), max(dot(p, vec2(-.95, .3)), dot(p, vec2(.1 + s * .3, -1.)))); al = (1. - smoothstep(.5, .56, e)) * (.4 + .6 * smoothstep(.34, .5, e)); }
  else if (shape < 4.5) { float w = .46 * (1. - p.y * p.y) * (1. - .3 * p.y); al = 1. - smoothstep(w - .08, w, abs(p.x)); l = 1. - .35 * smoothstep(.1, 0., abs(p.x)) + .2 * step(0., p.x); }
  else { al = 1. - smoothstep(.05, .11, abs(p.x - .4 * sin(p.y * 2.6 + s * 30.))); al *= step(abs(p.y), .96); }
  al *= vTint.a; if (al < .02) discard; gl_FragColor = vec4(vTint.rgb * l * al, al); }`, {}, OVER, false, 13);
const CHIP = 0, SLIVER = 1, TUFT = 2, SHARD = 3, LEAF = 4, THREAD = 5, OWN = null, PLASTER = [.86, .84, .8], PALE = [.82, .6, .36], FLUFF = [.95, .94, .92], CLEAR = [.75, .85, .9];      // OWN: the colour of the thing that was hit
// shape, how many, smallest and largest, how fast, how long it lasts, how it falls, how the air slows it, colour
const OFF = {
  plain: [[CHIP, 6, .012, .032, 2.2, .8, 8, .5, OWN]], wall: [[CHIP, 6, .012, .044, 2.3, 1, 8, .5, PLASTER], [CHIP, 5, .012, .036, 2.5, 1, 8, .5, OWN]], stone: [[CHIP, 8, .010, .036, 3.2, .8, 9, .3, OWN], [CHIP, 4, .010, .03, 3, .8, 9, .3, [.7, .69, .67]]],
  wood: [[SLIVER, 8, .035, .11, 2.6, 1, 7, .8, PALE], [SLIVER, 4, .03, .08, 2.6, 1, 7, .8, OWN], [CHIP, 3, .01, .024, 2.4, .8, 8, .5, PALE]], soft: [[TUFT, 7, .035, .10, 1.7, 2.4, .9, 2.6, FLUFF], [TUFT, 5, .02, .05, 2.4, 1.8, 1.2, 2.2, FLUFF], [THREAD, 4, .03, .06, 1.8, 1.3, 2.4, 2, OWN]],
  cloth: [[THREAD, 7, .025, .06, 1.7, 1.3, 2.4, 2, OWN], [CHIP, 3, .012, .03, 1.6, 1.2, 2.2, 2.4, OWN]], metal: [[CHIP, 5, .008, .022, 2.8, .7, 8, .4, OWN]], glass: [[SHARD, 9, .014, .05, 2.4, 1, 8.5, .3, CLEAR], [SHARD, 7, .008, .02, 3.4, .8, 8.5, .4, CLEAR]], leaves: [[LEAF, 7, .03, .075, 1.8, 1.9, 2.2, 2.2, OWN]],
};
// how large, how thick, colour, and how many sparks fly
const DUST = { plain: [.5, .72, OWN, 6], wall: [.72, .85, PLASTER, 3], stone: [.52, .72, OWN, 7], wood: [.34, .5, PALE, 1], soft: [.46, .42, FLUFF, 0], cloth: [.3, .34, OWN, 0], metal: [.3, .4, [.3, .3, .32], 15], glass: [.24, .3, CLEAR, 2], leaves: null }, SAME = { ceiling: 'wall', floor: 'stone', boards: 'wood', screen: 'glass' };
const out = new THREE.Vector3(), v = new THREE.Vector3(), tint = c => (c ?? [.14 + wallColor.r * .74, .14 + wallColor.g * .74, .14 + wallColor.b * .74]);
// k: how much larger everything is, for what is further away; small: less of it, for a pellet.
export function burst(kind, pos, face, k = 1, small = 1) {
  const what = SAME[kind] ?? kind, dust = DUST[what], few = small < 1 ? .45 : 1; out.copy(face);
  for (const [shape, n, lo, hi, speed, life, fall, drag, colour] of OFF[what] ?? OFF.plain) for (let i = 0; i < n * few; i++) { v.set(rand(-1, 1), rand(-1, 1), rand(-1, 1)).normalize().multiplyScalar(rand(.1, .75)).addScaledVector(out, rand(.35, 1)).multiplyScalar(speed * k * rand(.5, 1)); v.y += .5 * k; bits.add({ t: 0, pos: pos.clone(), v: v.clone(), size: lo + (hi - lo) * Math.random() ** 2, k, shape: shape + Math.random() * .98, tint: tint(colour), life: life * rand(.7, 1.2), fall: fall * k, drag, turn: rand(0, 6.28), spin: rand(-9, 9), roll: rand(0, 6.28), rolls: shape === TUFT ? rand(-.8, .8) : rand(-15, 15) }); }
  if (dust) { const [size, alpha, colour, sparks_] = dust; puff(pos, rand(.8, 1.15) * size * k * small, { v: v.copy(out).multiplyScalar(.55 * k).setY(v.y + .1), life: rand(.8, 1.3), alpha, tint: tint(colour) }); if (what === 'wall' && small >= 1) puff(pos, .4 * k, { v: v.copy(out).multiplyScalar(.2 * k).setY(-.5 * k), life: 1.5, alpha: .5, tint: PLASTER, lift: -.25 * k });
    if (sparks_) sparks(pos, Math.ceil(sparks_ * few), (what === 'metal' ? 4.6 : 3.4) * k, { life: rand(.2, .42), color: [8, 4.4, 1.6], push: v.copy(out).multiplyScalar(1.6 * k) }); if (kind === 'screen') { sparks(pos, Math.ceil(12 * few), 3 * k, { life: rand(.3, .6), color: [2.2, 4.2, 9], push: v.copy(out).multiplyScalar(1.4 * k) }); flare({ pos, size: .55 * k, life: .16, kind: 1, turn: rand(0, 3), color: [1.6, 3.4, 8] }); } }
  const soft = what === 'soft' || what === 'cloth' || what === 'leaves'; flare({ pos, size: (soft ? .16 : .4) * k, life: .07, color: [6, 4, 2] });
}
const bitOn = o => { o.t += dt; if (o.t >= o.life) return false; o.v.multiplyScalar(Math.exp(-o.drag * dt)); o.v.y -= o.fall * dt; if (o.fall < 3 * o.k) o.pos.x += Math.sin(o.t * 3 + o.turn) * dt * .12 * o.k; o.pos.addScaledVector(o.v, dt); keepOff(o.pos, o.v, 1.1); return true; };
const bitWrite = (o, at, n) => { const flat = Math.cos(o.roll + o.rolls * o.t), shape = Math.floor(o.shape), glint = shape === SHARD ? .5 + 5 * Math.abs(flat) ** 30 : .62 + .38 * Math.abs(flat), a = air.value; put3(at[0], n, o.pos.x, o.pos.y, o.pos.z); put4(at[1], n, o.size * o.k, o.turn + o.spin * o.t * (o.fall < 3 * o.k ? .3 : 1), shape === TUFT ? 1 : Math.max(.16, Math.abs(flat)), o.shape); put4(at[2], n, o.tint[0] * a.r * glint, o.tint[1] * a.g * glint, o.tint[2] * a.b * glint, Math.min(1, (o.life - o.t) * 4)); };
