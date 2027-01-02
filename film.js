// The camera picture as part of the scene, people cut out of it so they can stand in front of things, and the film look
// that everything goes through at the end: glow, blast waves, tone, grain.
import * as THREE from './vendor/three.module.js';
import { renderer, stage, lens, canvas, wideTriangle, pass, run, target, light, room, seeRoom, roomLight, calm } from './scene.js';
import { cam, look, size as page, newPicture } from './view.js';
import { shape, uniforms as roomShape, GLSL as SHAPE_GLSL, COPY as SURVEY } from './shape.js';

const V2 = THREE.Vector2, V3 = THREE.Vector3, V4 = THREE.Vector4;
// Screen colours turned into light and back. Bright parts of the picture become brighter than white, so lamps and windows glow.
const CURVE = `vec3 toLight(vec3 c) { c = min(pow(c, vec3(2.2)), vec3(.985)); return mix(c, .6 - .4 * log(1. - max(c - .6, 0.) / .4), step(.6, c)); }
vec3 toFilm(vec3 c) { return mix(c, .6 + .4 * (1. - exp(-max(c - .6, 0.) / .4)), step(.6, c)); }\n`;

// ---- lamps: short-lived lights that fall on the camera picture. x, y on screen (0 to 1), reach as part of the screen height
const LAMPS = 5, lamps = { at: Array.from({ length: LAMPS }, () => new V4(.5, .5, 1, 0)), color: Array.from({ length: LAMPS }, () => new V3()) };
let lampN = 0;
export function lamp(x, y, reach, strength, r, g, b) { if (lampN >= LAMPS || strength < .004) return; lamps.at[lampN].set(x, y, reach, strength); lamps.color[lampN++].set(r, g, b); }

const shown = { uVideo: { value: null }, uPic: { value: new THREE.Matrix3() }, uAspect: { value: 1 }, uLamp: { value: lamps.at }, uLampColor: { value: lamps.color }, uLampN: { value: 0 }, uTime: { value: 0 }, uSpan: { value: new V2(1, 1) } };
const ACROSS = 'varying vec2 vUv; varying vec3 vPic; uniform mat3 uPic; ';
const PICTURE = CURVE + `varying vec2 vUv; varying vec3 vPic; uniform sampler2D uVideo; uniform float uAspect, uTime;
vec3 caughtAt(vec2 q) {      // what the camera saw at a place in its picture, as light
  vec2 e = max(abs(q - .5) - .5, 0.); vec3 c = texture2D(uVideo, q).rgb;
  if (e.x + e.y > 0.) { float s = min(.05, (e.x + e.y) * .9); vec2 d = e.x > e.y ? vec2(0., s) : vec2(s, 0.); c = c * .3 + (texture2D(uVideo, q + d).rgb + texture2D(uVideo, q - d).rgb) * .2 + (texture2D(uVideo, q + d * 2.2).rgb + texture2D(uVideo, q - d * 2.2).rgb) * .15; }      // past the edge in a fast turn: the edge, smeared
  return toLight(c); }
vec3 caught() { return caughtAt(vPic.xy / vPic.z); }\n`;
const FLAT = `uniform vec4 uLamp[${LAMPS}]; uniform vec3 uLampColor[${LAMPS}]; uniform int uLampN;
vec3 lamped(vec3 c, vec2 at) { vec3 l = vec3(1.), haze = vec3(0.);
  for (int i = 0; i < ${LAMPS}; i++) { if (i >= uLampN) break; vec4 q = uLamp[i]; float d = length((at - q.xy) * vec2(uAspect, 1.)) / q.z, k = q.w / (1. + d * d * 5.); l += uLampColor[i] * k; haze += uLampColor[i] * k * .006; }
  return c * l + haze; }
vec3 lit(vec2 at) { return lamped(caught(), at); }\n`;

// ---- the camera picture as a room with a shape. Every dot of it has a place and a direction it faces, so light falls on
// walls and furniture the way it would, things cast shadows on them, walls can break open, and what is behind something real is hidden.
const GLOWS = 8, SHADES = 8, HOLES = 4, fours = n => Array.from({ length: n }, () => new V4());
// ---- haze over the floor, as in a cold night. uFog: how high the floor is, how thick the layer, how dense (0: none), and the time. The dead stand in it too (zombies.js).
export const haze = { uFog: { value: new V4(-4, .8, 0, 0) }, uFogColor: { value: new V3(.05, .068, .09) } };
export const HAZE_GLSL = `uniform vec4 uFog; uniform vec3 uFogColor;
float hz(vec2 p) { return fract(sin(dot(p, vec2(41.7, 289.3))) * 43758.5453); }
float hazy(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hz(i), hz(i + vec2(1., 0.)), f.x), mix(hz(i + vec2(0., 1.)), hz(i + 1.), f.x), f.y); }
float misty(vec3 P, float far) {      // how much of the haze is between the eye and this place: 0 to 1
  float k = P.y / uFog.y; if (uFog.z <= 0. || k > -1.) return 0.; float thick = far * exp(uFog.x / uFog.y) * (1. - exp(-k)) / k; vec2 q = P.xz / uFog.y * .34; float s = hazy(q + vec2(uFog.w * .05, uFog.w * .021)) * .65 + hazy(q * 2.7 - vec2(uFog.w * .06, -uFog.w * .04)) * .35;
  return 1. - exp(-thick * uFog.z * (.12 + 1.75 * s * s)); }
`;
const solid = { uGlow: { value: fours(GLOWS) }, uGlowColor: { value: Array.from({ length: GLOWS }, () => new V3()) }, uGlowN: { value: 0 }, uShade: { value: fours(SHADES) }, uShadeN: { value: 0 }, uHole: { value: fours(HOLES) }, uHoleFace: { value: fours(HOLES) }, uHoleForm: { value: fours(HOLES) }, uHoleN: { value: 0 }, uCrack: { value: null }, uDepthOf: { value: new V2() }, uMean: { value: .2 }, uDark: { value: 0 }, uTorch: { value: new V4(0, 0, -1, 0) }, uTight: light.uBeam, uScan: { value: -1 }, uNight: { value: 0 }, uPitch: { value: 0 }, ...haze, ...roomShape };
let glowN = 0, shadeN = 0;
// Light at a place in the room, for this picture only.
export function glow(pos, strength, r, g, b) { if (glowN >= GLOWS || strength < .01) return; solid.uGlow.value[glowN].set(pos.x, pos.y, pos.z, strength * 2.6); solid.uGlowColor.value[glowN++].set(r, g, b); }
// Something this big, here, that takes light away from what is near it and leaves a shadow below.
export function shade(pos, size, drop = 1) { if (shadeN >= SHADES) return; solid.uShade.value[shadeN++].set(pos.x, pos.y, pos.z, size * (drop ? 1 : -1)); }
// How far the edge of a hole in a wall is from its middle, going round. The same in breach.js.
export const HOLE_EDGE = 'float edgeOf(float a, float s) { return 1. + .12 * sin(a * 3. + s) + .08 * sin(a * 5. + s * 2.1) + .06 * sin(a * 9. + s * 3.7) + .045 * sin(a * 17. + s * 5.3) + .03 * sin(a * 29. + s * 7.1); }\n';
const SOLID = SHAPE_GLSL + HOLE_EDGE + HAZE_GLSL + `uniform vec4 uGlow[${GLOWS}], uShade[${SHADES}], uHole[${HOLES}], uHoleFace[${HOLES}], uHoleForm[${HOLES}], uTorch; uniform vec3 uGlowColor[${GLOWS}]; uniform int uGlowN, uShadeN, uHoleN; uniform float uMean, uDark, uScan, uNight, uPitch, uTight; uniform vec2 uDepthOf; uniform sampler2D uCrack; varying vec3 vRay;
vec3 shine(vec3 c, vec3 P, vec3 N, vec3 d, float far) {      // c: light from the camera; P: where it is; N: the way it faces; d: the way there
  vec3 skin = min(c / (uMean * 2.4 + .035), vec3(1.)), add = vec3(0.), air = uFogColor; float shadow = 1., mist = misty(P, far);
  for (int i = 0; i < ${SHADES}; i++) { if (i >= uShadeN) break; vec4 e = uShade[i]; float r = abs(e.w); vec3 L = e.xyz - P; float q = dot(L, L); shadow *= 1. - min(.72, r * r / (q + r * r * .25) * max(0., dot(N, L) / sqrt(q) * .85 + .1) * .8); if (e.w > 0. && N.y > .2 && L.y > 0.) { float w = r * (.8 + L.y * .22); shadow *= 1. - .55 * exp(-dot(L.xz, L.xz) / (w * w)) / (1. + L.y * .28) * N.y; } }
  c *= shadow; vec3 night = vec3(dot(c, vec3(.2126, .7152, .0722))) * vec3(.42, .6, 1.) * .045 + c * .012; if (uPitch > 0.) { float l = dot(c, vec3(.2126, .7152, .0722)); night = mix(night, vec3(.42, .62, 1.) * .0135 * l / (l + uMean * 1.2), uPitch); } c = mix(c, night, uDark);
  if (uNight > 0.) { float l = dot(c, vec3(.2126, .7152, .0722)); skin *= mix(1., .38, smoothstep(uMean * 1.5, uMean * 4., l) * uNight); float n = .6 * l / (l + uMean * 1.5); c = mix(c, vec3(n) * vec3(.115, .175, .29) + c * (.05 / (1. + l / uMean)), uNight); }
  if (uTorch.w > 0.) { float m = 1. - (1. - dot(d, uTorch.xyz)) * uTight, k = smoothstep(.915, .985, m) * .75 + smoothstep(.975, .998, m) * .7 + smoothstep(.6, .95, m) * .05; vec3 beam = vec3(1., .95, .86) * k * uTorch.w / (.8 + far * far / (uScale * uScale) * .09); add += beam * max(.12, dot(N, -d)); air += beam * .075; }
  for (int i = 0; i < ${GLOWS}; i++) { if (i >= uGlowN) break; vec3 L = uGlow[i].xyz - P; float q = dot(L, L); vec3 g = uGlowColor[i] * uGlow[i].w / (1. + q); add += g * max(0., dot(N, L) / sqrt(q) * .86 + .14); air += g * .09; }
  return mix(c + skin * add, air, mist); }
vec3 scanned(vec3 c, vec3 P, vec3 N, float far) {      // the lines that run over the room when it is measured
  P *= 3.2 / uScale; vec3 g = abs(fract(P) - .5) / max(fwidth(P), vec3(.004)), w = 1. - abs(N); g = 1. - smoothstep(vec3(.5), vec3(1.6), .5 / .5 * g); float line = max(max(g.x * w.x, g.y * w.y), g.z * w.z), off = uScan - far * 2. / uScale;
  float ring = exp(-off * off * 14.), trail = smoothstep(0., .15, off) * exp(-off * .75); return c * (1. - trail * .35) + vec3(1., .42, .1) * (ring * (.5 + line * 2.4) + trail * line * 1.15 + trail * .03); }
float deep(float z) { return clamp((uDepthOf.y / z - uDepthOf.x) * .5 + .5, 0., .99998); }\n`;
const WITH_RAY = 'varying vec3 vRay; uniform mat3 uLook; uniform vec2 uSpan; ';
const flatLook = new THREE.ShaderMaterial({ uniforms: shown, depthWrite: false, vertexShader: ACROSS + 'void main() { vUv = position.xy * .5 + .5; vPic = uPic * vec3(position.xy, 1.); gl_Position = vec4(position.xy, .99999, 1.); }', fragmentShader: PICTURE + FLAT + 'void main() { gl_FragColor = vec4(lit(vUv), 1.); }' });
const solidLook = new THREE.ShaderMaterial({ uniforms: { ...shown, ...solid }, vertexShader: ACROSS + WITH_RAY + 'void main() { vUv = position.xy * .5 + .5; vPic = uPic * vec3(position.xy, 1.); vRay = uLook * vec3(position.xy * uSpan, -1.); gl_Position = vec4(position.xy, .5, 1.); }', fragmentShader: PICTURE + SOLID + `
void main() {
  vec3 d = normalize(vRay); vec2 at_ = round_(d); float far = uScale / max(texture2D(uShape, at_).r, .02); vec3 P = d * far, N = normalize(texture2D(uFacing, at_).rgb * 2. - 1.), c = caught(); float heat = 0., cracked = 0., chipped = 0., behind = 0.;
  for (int i = 0; i < ${HOLES}; i++) {
    if (i >= uHoleN) break; vec4 h = uHole[i], n = uHoleFace[i], f = uHoleForm[i]; float R = h.w, on = dot(d, n.xyz); if (on > -.06) continue; on = dot(h.xyz, n.xyz) / on; vec3 q = d * on - h.xyz; if (far < on * .74 || dot(q, q) > (R * R + f.w * f.w) * 9.) continue;      // where the line of sight meets the wall. A curtain just before it goes too, a chair well before it stays.
    vec3 side = normalize(cross(abs(n.y) > .8 ? vec3(1., 0., 0.) : vec3(0., 1., 0.), n.xyz)), high = cross(n.xyz, side); vec2 p = vec2(dot(q, side), dot(q, high)); if (f.w > 0.) { vec2 o = abs(p) - vec2(R, f.w); float x = max(o.x, o.y); if (x < 0.) discard; c *= mix(.3, 1., smoothstep(0., .16 * R, x)); if (x < R * .4) behind = on * 1.05; continue; } float r = length(p) / R, a = atan(p.y, p.x), e = edgeOf(a, n.w);
    if (r < e * f.x) discard; vec2 at = p / R * .2 + .5; vec2 t = texture2D(uCrack, at).rg; float shown = smoothstep(f.y * 2.4, f.y * 1.5, r + (1. - t.g) * .5), k = t.r * shown; cracked = max(cracked, k); chipped = max(chipped, (texture2D(uCrack, at + vec2(-.0022, .003)).r * shown - k)); heat = max(heat, k * f.z * .3 * smoothstep(1.9, .6, r));
    if (f.x > 0.) { float x = r - e * f.x; c *= mix(vec3(.16, .13, .11), vec3(1.), smoothstep(-.02, .5, x)) ; heat = max(heat, f.z * exp(-x * 13.) * .3); } }
  c *= (1. - cracked * .84) * (1. + max(0., chipped) * .3); c = shine(c, P, N, d, far) + vec3(3.2, .75, .1) * heat; if (uScan >= 0.) c = scanned(c, P, N, far);
  gl_FragColor = vec4(c, 1.); gl_FragDepth = deep((max(far, behind) * 1.012 + .1) / length(vRay)); }` });      // measured surfaces are a little rough, so something resting on one isn't cut into
export const holes = solid;                                 // breach.js fills in the holes
export { shown, solid, PICTURE, FLAT, SOLID, CURVE };         // for marks.js, which draws on the camera picture
const picture = new THREE.Mesh(wideTriangle, flatLook);
picture.frustumCulled = false; picture.renderOrder = 900; picture.visible = false; stage.add(picture);

// ---- the backdrop behind the start screen
const backdrop = new THREE.Mesh(wideTriangle, new THREE.ShaderMaterial({ uniforms: { uTime: shown.uTime, uAspect: shown.uAspect }, depthWrite: false, vertexShader: 'varying vec2 vUv; void main() { vUv = position.xy * .5 + .5; gl_Position = vec4(position.xy, .99999, 1.); }', fragmentShader: `varying vec2 vUv; uniform float uTime, uAspect;
float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1., 0.)), f.x), mix(h(i + vec2(0., 1.)), h(i + 1.), f.x), f.y); }
float fog(vec2 p) { return n(p) * .5 + n(p * 2.1 + 7.) * .28 + n(p * 4.3 + 3.) * .14 + n(p * 8.7) * .08; }
void main() {
  vec2 p = (vUv - vec2(.5, .53)) * vec2(uAspect, 1.); float t = uTime * .035, f = fog(p * 2.6 + vec2(t, -t * .6) + fog(p * 1.7 - t) * 1.3);
  float beam = exp(-pow(abs(p.x * .82 - p.y * .58 + .05) * 3.4, 1.6)) * smoothstep(-.75, .5, p.y), glow = exp(-dot(p, p) * 5.5);
  vec3 c = vec3(.0105, .0125, .0145) + vec3(.052, .06, .066) * f * (beam * 1.5 + glow * .9) + vec3(.30, .058, .008) * pow(f, 2.2) * exp(-dot(p - vec2(.18, -.16), p - vec2(.18, -.16)) * 13.) * 1.1;
  gl_FragColor = vec4(c, 1.); }` }));
backdrop.frustumCulled = false; backdrop.renderOrder = 900; stage.add(backdrop);

// ---- the person in view, cut out: drawn again at their own distance, so drones and blasts further away go behind them
const maskTex = new THREE.DataTexture(new Uint8Array(256 * 256), 256, 256, THREE.RedFormat); maskTex.minFilter = maskTex.magFilter = THREE.LinearFilter; maskTex.unpackAlignment = 1;
const cut = { ...shown, uMask: { value: maskTex }, uOn: { value: new THREE.Matrix3() }, uDepth: { value: 0 }, uHit: { value: new V3(.5, .5, 9) }, uDown: { value: 0 }, uHead: { value: 0 }, uAway: { value: 3 }, uLook: light.uLook };
const personLook = (more, light, uniforms) => new THREE.ShaderMaterial({ uniforms, transparent: true, vertexShader: ACROSS + WITH_RAY + 'varying vec3 vOn; uniform mat3 uOn; uniform float uDepth; void main() { vUv = position.xy * .5 + .5; vPic = uPic * vec3(position.xy, 1.); vRay = uLook * vec3(position.xy * uSpan, -1.); vOn = uOn * vec3(position.xy, 1.); gl_Position = vec4(position.xy, uDepth, 1.); }', fragmentShader: PICTURE + more + `varying vec3 vOn; uniform float uAway; uniform sampler2D uMask; uniform vec3 uHit; uniform float uDown, uHead;
float hexes(vec2 p) { p *= vec2(1., 1.1547); vec2 a = mod(p, vec2(1., 2.)) - vec2(.5, 1.), b = mod(p + vec2(.5, 1.), vec2(1., 2.)) - vec2(.5, 1.); vec2 g = dot(a, a) < dot(b, b) ? a : b; g = abs(g); return max(g.x, dot(g, vec2(.5, .8660254))); }
void main() {
  if (vOn.z <= 0.) discard; vec2 m = vOn.xy / vOn.z; if (m.x < 0. || m.y < 0. || m.x > 1. || m.y > 1.) discard;
  float s = texture2D(uMask, m).r, inside = smoothstep(.34, .62, s); if (inside < .02) discard;
  vec3 c = ${light}; float t = uHit.z, edge = smoothstep(.2, .5, s) * (1. - smoothstep(.55, .97, s));
  vec3 hot = mix(vec3(6., 1.25, .12), vec3(6.5, 3.4, .9), uHead);
  if (t < 1.) {                 // a hit: light runs over them from where the shot landed
    vec2 d = (vUv - uHit.xy) * vec2(uAspect, 1.); float r = length(d), w = exp(-pow((r - t * .5) / .035, 2.)) * (1. - t), cell = smoothstep(.36, .5, hexes(vUv * vec2(uAspect, 1.) * 46.));
    c += hot * (w * (.25 + cell * 1.1) + edge * pow(1. - t, 2.) * .9 + exp(-r * r * 900.) * pow(1. - t, 4.) * 2.); }
  if (uDown > 0.) { float l = dot(c, vec3(.2126, .7152, .0722)), scan = .5 + .5 * sin(vUv.y * 520. - uTime * 9.); c = mix(c, vec3(l) * vec3(1.15, .62, .42) + vec3(.05, .011, .002) * scan, uDown * .78) + hot * edge * uDown * .16; }
  gl_FragColor = vec4(c, inside); }` });
const flatPerson = personLook(FLAT, 'lit(vUv)', cut), solidPerson = personLook(SOLID, 'shine(caught(), normalize(vRay) * uAway, -normalize(vRay), normalize(vRay), uAway)', { ...cut, ...solid }), person = new THREE.Mesh(wideTriangle, flatPerson);
person.frustumCulled = false; person.renderOrder = 5; person.visible = false; stage.add(person);
export const cutout = { on: false, look: new THREE.Quaternion(), box: new V4(0, 0, 1, 1), dist: 3 };
// A fresh outline: how sure we are that each of 256 x 256 dots is person, top row first. box: left, bottom, width and height of
// those dots as seen at 1 m by a camera pointing the way `q` does.
export function setCutout(mask, box, q, dist) { maskTex.image.data.set(mask); maskTex.needsUpdate = true; cutout.box.copy(box); cutout.look.copy(q); cutout.dist += (dist - cutout.dist) * (cutout.on ? .5 : 1); cutout.on = true; }
export const lit = () => hitAge < .6;      // light is running over someone
let hitAge = 9; export function hitPerson(x, y, head) { cut.uHit.value.set(x, y, 0); cut.uHead.value = head ? 1 : 0; hitAge = 0; }

// ---- blast waves: rings that bend the picture as they pass
const waves = Array.from({ length: 3 }, () => ({ pos: new V3(), age: 9, big: 1 })); let waveAt = 0;
export function wave(pos, big = 1) { if (calm) return; const w = waves[waveAt++ % 3]; w.pos.copy(pos); w.age = 0; w.big = big; }

// ---- black holes bend what is seen round them (hole.js): where they are, and how large, in the game's metres; 0 for none. The gun is nearer
// than they are and stays as it is: it has written 0 into the fourth channel of the picture.
export const bends = [new V4(), new V4()];

// ---- the last passes
const KINDS = [[THREE.HalfFloatType, 4], [THREE.HalfFloatType, 0], [THREE.UnsignedByteType, 0]]; let kind = 0;      // colour depth, and samples per dot for smooth edges
let frame = null, steps = [], W = 0, H = 0, W0 = 2, H0 = 2;
const pick = pass(`uniform sampler2D t; uniform vec2 p; vec3 g(vec2 o) { vec3 c = min(max(vec3(0.), texture2D(t, vUv + o * p).rgb), vec3(40.)); float l = max(c.r, max(c.g, c.b)), k = clamp(l - 1.0, 0., 1.6); k = max(k * k / 3.2, l - 2.6); c *= max(k, 0.) / max(l, 1e-4); return c / (1. + dot(c, vec3(.25))); }
void main() { vec3 c = g(vec2(-1., -1.)) + g(vec2(1., -1.)) + g(vec2(-1., 1.)) + g(vec2(1., 1.)); c *= .25; gl_FragColor = vec4(c / (1. - min(.96, dot(c, vec3(.25)))), 1.); }`, { t: { value: null }, p: { value: new V2() } });
const down = pass(`uniform sampler2D t; uniform vec2 p; vec3 g(float x, float y) { return texture2D(t, vUv + vec2(x, y) * p).rgb; }
void main() { vec3 a = g(-1., -1.) + g(1., -1.) + g(-1., 1.) + g(1., 1.), b = g(-2., 0.) + g(2., 0.) + g(0., -2.) + g(0., 2.); gl_FragColor = vec4(a * .165 + b * .085, 1.); }`, { t: { value: null }, p: { value: new V2() } });
const up = pass(`uniform sampler2D t; uniform vec2 p; uniform float k; vec3 g(float x, float y) { return texture2D(t, vUv + vec2(x, y) * p).rgb; }
void main() { vec3 c = g(0., 0.) * 4. + (g(-1., 0.) + g(1., 0.) + g(0., -1.) + g(0., 1.)) * 2. + g(-1., -1.) + g(1., -1.) + g(-1., 1.) + g(1., 1.); gl_FragColor = vec4(c / 16. * k, 1.); }`, { t: { value: null }, p: { value: new V2() }, k: { value: 1 } }, { transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor });
// From light to the colours of the screen. far: how far out on the screen, 0 in the middle to about 1 in the corners. The glass of the buttons
// shows the room through this too (hud.js).
export const GRADE = CURVE + `uniform sampler2D t, b; uniform float uAspect, uTime, uHurt, uLow, uBloom, uFlash, uFilm, uSlow;
float outward(vec2 uv) { vec2 e = (uv - .5) * vec2(min(1., uAspect * 1.5), 1.); return dot(e, e) * 2.2; }
vec3 graded(vec3 c, float far) {
  c *= 1. + uFlash * .12; c *= 1. - .5 * uFilm * smoothstep(.12, 1.15, far);
  if (uSlow > 0.) { float g = dot(c, vec3(.2126, .7152, .0722)); c = mix(c, g * vec3(.72, 1.02, 1.34), uSlow * (.38 + .34 * smoothstep(.05, .9, far))); c *= 1. + uSlow * (.14 - .5 * smoothstep(.1, 1.1, far)); }      // time goes slowly: colder, and darker towards the edges
  float beat = uLow * (.72 + .28 * pow(.5 + .5 * sin(uTime * 7.2), 3.)); c = mix(c, vec3(dot(c, vec3(.2126, .7152, .0722))) * vec3(1.04, .97, .95), uLow * .62);
  c = mix(c, c * vec3(1.1, .16, .1) + vec3(.09, .003, .0), clamp((uHurt + beat * .8) * smoothstep(.08, .8, far), 0., .9));
  c = pow(max(toFilm(c), 0.), vec3(.4545)); float l = dot(c, vec3(.299, .587, .114));
  c = mix(c, c * c * (3. - 2. * c), .2 * uFilm); c = mix(vec3(l), c, 1. + .06 * uFilm);
  return c + uFilm * (vec3(-.012, .003, .014) * (1. - smoothstep(0., .5, l)) + vec3(.02, .006, -.018) * smoothstep(.45, 1., l)); }\n`;
// ---- slime on the glass: what a spitter hits the player with (spitter.js). It bends the picture, runs down and thins out within about three
// seconds. uGoo: how much of it there is, how far it has run, and which part of its picture this is. Costs nothing while there is none.
const SPLAT = [176, 88]; let gooAge = 99, gooK = 0;
function splatPicture() {
  const [w, h] = SPLAT, a = new Uint8Array(w * h), blobs = []; let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, blob = (x, y, r, k = 1) => blobs.push([x, y, r, k]);
  for (let i = 0; i < 7; i++) {      // large ones, each with smaller ones flung out from it and a run below
    const x = (i + .15 + rnd() * .7) / 7 * 2, y = .30 + rnd() * .55, r = .085 + rnd() * .10; blob(x, y, r); for (let k = 0; k < 9; k++) { const t = rnd() * 6.283, d = r * (1 + rnd() * 1.5); blob(x + Math.cos(t) * d, y + Math.sin(t) * d, r * (.16 + rnd() * .34)); } for (let k = 0; k < 9; k++) blob(x + r * .25 * Math.sin(k * .9 + i), y - r * (.5 + k * .33), r * (.42 - k * .03)); }
  for (let i = 0; i < 46; i++) blob(rnd() * 2, rnd(), .008 + rnd() * .02);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const x = (i + .5) / w * 2, y = (j + .5) / h; let v = 0; for (const [X, Y, r, k] of blobs) { let dx = Math.abs(x - X); if (dx > 1) dx = 2 - dx; const q = (dx * dx + (y - Y) * (y - Y)) / (r * r); if (q < 1) v += k * (1 - q) * (1 - q); } a[j * w + i] = 255 * Math.min(1, v * .8); }
  const t = new THREE.DataTexture(a, w, h, THREE.RedFormat); t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = THREE.RepeatWrapping; t.unpackAlignment = 1; t.needsUpdate = true; return t;
}
// k: how much of it. 0 wipes it off.
export function goo(k = 1) { if (!k) { gooAge = 99; gooK = 0; last.uGoo.value.x = 0; return; } const u = last.uGoo.value; if (!u.x) { u.z = Math.random() < .5 ? -1 : 1; u.w = Math.random(); } gooK = Math.min(1.15, k + u.x * .3); gooAge = 0; }
export const last = { uGoo: { value: new V4(0, 0, 1, 0) }, uSplat: { value: splatPicture() }, t: { value: null }, b: { value: null }, uAspect: shown.uAspect, uTime: shown.uTime, uWave: { value: waves.map(() => new V4(.5, .5, 0, 0)) }, uHole: { value: bends.map(() => new V4()) }, uHurt: { value: 0 }, uLow: { value: 0 }, uBloom: { value: 1 }, uFlash: { value: 0 }, uFilm: { value: 1 }, uSlow: { value: 0 } };
const finish = pass(GRADE + `uniform vec4 uWave[3], uHole[2], uGoo; uniform sampler2D uSplat;
float rnd(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
void main() {
  vec2 uv = vUv, a = vec2(uAspect, 1.); float bend = 0.;
  for (int i = 0; i < 3; i++) { vec4 w = uWave[i]; if (w.w <= 0.) continue; vec2 d = (uv - w.xy) * a; float r = length(d), k = (r - w.z) / (.03 + w.z * .16); float s = w.w * exp(-k * k) * sign(k + .001) * min(1., abs(k) * 1.6); uv -= d / max(r, .001) / a * s; bend += abs(s); }
  vec2 was = uv; float bent = 0.; for (int i = 0; i < 2; i++) { vec4 w = uHole[i]; if (w.z <= 0.) continue; vec2 d = (uv - w.xy) * a; float r = length(d) / w.z; if (r > 7. || r < .5) continue; float m = smoothstep(1.5, 2.3, r) * (1. - smoothstep(3.2, 7., r)), t = m * 1.15 / r; uv = w.xy + mat2(cos(t), sin(t), -sin(t), cos(t)) * d * (1. - m * 1.6 / (r * r)) / a; bent += m * .007; }
  if (bent > 0.) { float k = texture2D(t, was).a * step(.5, texture2D(t, uv).a); uv = mix(was, uv, k); bend += bent * k; }
  float goo = 0.; vec3 wet = vec3(0., 0., 1.);
  if (uGoo.x > 0.) {      // it runs faster in some places than in others, and where it is thin it goes first
    vec2 g = vec2(vUv.x * uGoo.z + uGoo.w, vUv.y); float r = .5 + .5 * sin(g.x * 37.7) * sin(g.x * 12.57 + 1.3); g.y += uGoo.y * (.15 + r * r) + .004 * sin(g.x * 90. + g.y * 30.); vec2 o = vec2(.0062, .0125); float h = texture2D(uSplat, g).r, far = length((vUv - .5) * vec2(1., .8));
    vec2 d = vec2(texture2D(uSplat, g + vec2(o.x, 0.)).r - texture2D(uSplat, g - vec2(o.x, 0.)).r, texture2D(uSplat, g + vec2(0., o.y)).r - texture2D(uSplat, g - vec2(0., o.y)).r); d.x *= uGoo.z; h *= .62 + .75 * smoothstep(.05, .42, far); float cut = 1. - uGoo.x; goo = smoothstep(cut * .9 + .05, cut * .9 + .22, h); wet = normalize(vec3(-d * 2.4, 1.)); uv += d * goo * .055; }
  vec2 e = uv - .5; float edge = outward(uv), split = (.0011 + uHurt * .012 + uSlow * .0065) * edge * 2. + bend * .35;
  vec3 c = split > .0006 ? vec3(texture2D(t, uv + e * split).r, texture2D(t, uv).g, texture2D(t, uv - e * split).b) : texture2D(t, uv).rgb;
  if (goo > 0.) { float rim = 1. - wet.z, s = max(0., dot(wet, normalize(vec3(-.45, .62, .64)))); c = mix(c, c * vec3(.56, .80, .05) * (1. - .45 * goo) + vec3(.052, .092, .0015) * (1. + 1.4 * goo), goo * .9) * (1. - .6 * goo * smoothstep(.06, .5, rim)); c += vec3(.72, 1., .42) * (pow(s, 46.) * 1.1 + pow(s, 9.) * .05) * goo; }
  c = graded(c + texture2D(b, uv).rgb * uBloom, edge); float l = dot(c, vec3(.299, .587, .114));
  c += (rnd(vUv * vec2(1709., 2237.) + fract(uTime) * 91.) - .5) * .045 * uFilm * (1. - l * .75);
  gl_FragColor = vec4(c, 1.); }`, last);

let now0 = null;
// level: { dots: per CSS pixel, smooth: samples per dot, glow: how many sizes of glow }
export function size(w, h, level) {
  now0 = level; W0 = w; H0 = h; const [type, most] = KINDS[kind], samples = Math.min(most, level.smooth), dpr = Math.min(devicePixelRatio, level.dots); W = Math.max(2, Math.round(w * dpr)); H = Math.max(2, Math.round(h * dpr)); renderer.setPixelRatio(1); renderer.setSize(W, H, false); canvas.style.width = canvas.style.height = '';
  frame?.dispose(); steps.forEach(s => s.dispose()); steps = []; frame = target(W, H, { type, samples, depthBuffer: true }); let a = W >> 1, b = H >> 1;
  for (let i = 0; i < level.glow && Math.min(a, b) > 6; i++) { steps.push(target(a, b, { type })); a >>= 1; b >>= 1; }
  shown.uAspect.value = w / h;
}
export const mood = { hurt: 0, low: 0, film: 1, flash: 0, slow: 0, tempo: 1, dark: 0, pitch: 0, night: 0, torch: 0, scan: -1 };

const p = new V3(); let videoTexture = null, copyCanvas = null;
// Is there anything in this picture at all?
function empty(texture) {
  const t = target(8, 8, { type: THREE.UnsignedByteType }), m = pass('uniform sampler2D t; void main() { gl_FragColor = vec4(texture2D(t, vUv).rgb * 4., 1.); }', { t: { value: texture } }), px = new Uint8Array(256); run(m, t); renderer.readRenderTargetPixels(t, 0, 0, 8, 8, px); t.dispose(); m.dispose(); renderer.setRenderTarget(null);
  let s = 0; for (let i = 0; i < 256; i += 4) s += px[i] + px[i + 1] + px[i + 2]; return s < 400;
}
// Some phones may not be able to draw into the kind of picture used here, and give back black. Tried once on the start screen while
// loading, with simpler kinds to fall back to. Returns which kind works.
export function trial() { for (;; kind++) { size(W0, H0, now0); present(null, 0, .016); if (kind === KINDS.length - 1 || !empty(frame.texture)) return kind; } }
// How long the graphics chip needs for one picture, in ms.
export function timing(draw) { const px = new Uint8Array(4), wait = () => { renderer.setRenderTarget(probe); renderer.readRenderTargetPixels(probe, 0, 0, 1, 1, px); renderer.setRenderTarget(null); }, one = n => { const t = performance.now(); for (let i = 0; i < n; i++) { draw(); run(touch, probe); } wait(); return (performance.now() - t) / n; }; one(1); const a = one(1); return a > 40 ? a : Math.min(one(6), one(6)); }
const probe = target(1, 1, { type: THREE.UnsignedByteType }), touch = pass('uniform sampler2D t; void main() { gl_FragColor = texture2D(t, vUv); }', { t: { value: null } });

// ---- the camera picture. A new one is fetched only when the camera has one, about 30 times a second.
const setup = () => { videoTexture.colorSpace = THREE.NoColorSpace; videoTexture.minFilter = videoTexture.magFilter = THREE.LinearFilter; videoTexture.generateMipmaps = false; shown.uVideo.value = videoTexture; };
let arrived = 0, taken = 0, shownAt = -1, told = -1e9, caught = NaN, waiting = null, dark = 0;
const onPicture = (now, info) => { told = now; caught = info.captureTime ?? NaN; arrived++; waiting?.requestVideoFrameCallback(onPicture); };
export function watch(video) { const asked = !!waiting; waiting = video.requestVideoFrameCallback ? video : null; told = -1e9; dark = 0; if (!asked) waiting?.requestVideoFrameCallback(onPicture); }
export function forgetVideo() { videoTexture?.dispose(); videoTexture = copyCanvas = null; taken = shownAt = -1; cutout.on = own.on = false; picture.visible = person.visible = selfMesh.visible = false; backdrop.visible = true; hitAge = 9; for (const w of waves) w.age = 9; }
// Takes the newest camera picture, if there is one. Call before the view is worked out.
export function takePicture(video, now) {
  if (video.readyState < 2 || !video.videoWidth) return false; const announced = waiting && now - told < 400; let fresh = announced ? arrived !== taken : video.currentTime !== shownAt; if (!fresh) return false;
  taken = arrived; shownAt = video.currentTime; if (!videoTexture) { videoTexture = new THREE.Texture(video); videoTexture.isVideoTexture = true; videoTexture.update = () => {}; setup(); }
  if (copyCanvas) { if (copyCanvas.width !== video.videoWidth) { copyCanvas.width = video.videoWidth; copyCanvas.height = video.videoHeight; } copyCanvas.getContext('2d').drawImage(video, 0, 0); } videoTexture.needsUpdate = true; renderer.initTexture(videoTexture); newPicture(video, announced ? told : now, announced ? caught : NaN); pictures++; return true;
}
export let pictures = 0;      // how many so far

// ---- lining the 3D view up with it
const shaken = new THREE.Quaternion(), jolt = new THREE.Quaternion(), held = new THREE.Quaternion(), A = new THREE.Matrix4(), M3 = new THREE.Matrix3(), K = new THREE.Matrix3(), S = new THREE.Matrix3(), FAR = .09; export const view = { x: 1, y: 1 };      // x, y: how far to the side and up the screen shows at 1 m
const TURNS = { 0: [1, 0, 0, 1], 90: [0, 1, -1, 0], 180: [-1, 0, 0, -1], 270: [0, -1, 1, 0] };
export function aim(zoom, sx = 0, sy = 0) {
  const w = W0, h = H0, k = Math.max(w / cam.w, h / cam.h) * zoom, T = cam.half; view.x = T * w / (cam.w * k); view.y = T * h / (cam.w * k);
  shown.uSpan.value.set(view.x, view.y); lens.fov = 2 * Math.atan(view.y) * 180 / Math.PI; lens.aspect = w / h; lens.updateProjectionMatrix(); lens.quaternion.copy(shaken.copy(look).multiply(jolt.set(sy * view.y / h, sx * view.x / w, 0, 1).normalize())); lens.updateMatrixWorld(); light.uLook.value.setFromMatrix4(lens.matrixWorld);
  held.copy(cam.q); const off = held.angleTo(shaken); if (off > FAR) held.copy(shaken).slerp(cam.q, FAR / off);      // never pull the picture further than this
  const [a, b, c, d] = TURNS[cam.turn], fx = .5 / T, fy = fx * cam.w / cam.h; K.set(a * fx, b * fy, -.5, c * fx, d * fy, -.5, 0, 0, -1); across(held, shown.uPic.value);
}
// The matrix from a point on screen (-1 to 1) to K of the same point seen by a camera pointing the way `q` does.
function across(q, out) { M3.setFromMatrix4(A.makeRotationFromQuaternion(q)).transpose().multiply(light.uLook.value); out.copy(K).multiply(M3).multiply(S.set(view.x, 0, 0, 0, view.y, 0, 0, 0, -1)); }
// ---- the player's own legs, lap or hands: drawn again in front of everything in the room, so that nothing shows through them. Only the part of
// the screen where they are is gone over. The outline is some 0.1 s old, so past the edge of the picture it came from it goes on a bit.
const selfTex = new THREE.DataTexture(new Uint8Array(320 * 180), 320, 180, THREE.RedFormat); selfTex.minFilter = selfTex.magFilter = THREE.LinearFilter; selfTex.unpackAlignment = 1;
const selfOf = { ...shown, uMask: { value: selfTex }, uOn: { value: new THREE.Matrix3() }, uDepth: { value: 0 }, uAway: { value: 3 }, uBox: { value: new V4(-1, -1, 1, 1) }, uLook: light.uLook };
const selfLook = (more, light, uniforms) => new THREE.ShaderMaterial({ uniforms, transparent: true, vertexShader: ACROSS + WITH_RAY + 'varying vec3 vOn; uniform mat3 uOn; uniform float uDepth; uniform vec4 uBox; void main() { vec2 p = mix(uBox.xy, uBox.zw, position.xy * .5 + .5); vUv = p * .5 + .5; vPic = uPic * vec3(p, 1.); vRay = uLook * vec3(p * uSpan, -1.); vOn = uOn * vec3(p, 1.); gl_Position = vec4(p, uDepth, 1.); }',
  fragmentShader: PICTURE + more + `varying vec3 vOn; uniform float uAway; uniform sampler2D uMask;
void main() { if (vOn.z <= 0.) discard; vec2 m = vOn.xy / vOn.z, q = clamp(m, vec2(.004), vec2(.996)); if (distance(m, q) > .25) discard; float inside = smoothstep(.36, .6, texture2D(uMask, q).r); if (inside < .02) discard; gl_FragColor = vec4(${light}, inside); }` });
const flatSelf = selfLook(FLAT, 'lit(vUv)', selfOf), solidSelf = selfLook(SOLID, 'shine(caught(), normalize(vRay) * uAway, -normalize(vRay), normalize(vRay), uAway)', { ...selfOf, ...solid }), selfMesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), flatSelf);
selfMesh.frustumCulled = false; selfMesh.renderOrder = 5; selfMesh.visible = false; stage.add(selfMesh);
export const own = { on: false, look: new THREE.Quaternion(), half: 1, tall: 1, seen: 0, l: 0, t: 0, r: 1, b: 1 };      // l, t, r, b: the part of the picture they take up, y down
// o: what people.js knows of them (`self` there)
export function setSelf(o) {
  own.on = o.on; if (!o.on) return; const m = o.mask, W = 320, H = 180; selfTex.image.data.set(m); selfTex.needsUpdate = true; own.look.copy(o.q); own.half = o.half; own.tall = o.tall; own.seen = o.seen; let l = W, r = -1, t = H, b = -1;
  for (let y = 0; y < H; y += 2) for (let x = 0, i = y * W; x < W; x += 2, i += 2) if (m[i] > 88) { if (x < l) l = x; if (x > r) r = x; if (y < t) t = y; b = y; } if (r < 0) { own.on = false; return; }
  own.l = l < 4 ? -.25 : (l - 3) / W; own.r = r > W - 5 ? 1.25 : (r + 4) / W; own.t = t < 4 ? -.25 : (t - 3) / H; own.b = b > H - 5 ? 1.25 : (b + 4) / H;
}
const back = new THREE.Matrix3(), corner = new V3();
function placeSelf(e) {
  const { half, tall } = own, d = 1, box = selfOf.uBox.value; selfOf.uAway.value = shape.on ? shape.scale * .8 : 1.5; K.set(.5 / half, 0, -.5, 0, -.5 / tall, -.5, 0, 0, -1); across(own.look, selfOf.uOn.value); selfOf.uDepth.value = Math.min(.9999, (e[10] * -d + e[14]) / d); back.copy(selfOf.uOn.value).invert(); box.set(1, 1, -1, -1);
  for (const x of [own.l, (own.l + own.r) / 2, own.r]) for (const y of [own.t, (own.t + own.b) / 2, own.b]) { corner.set(x, y, 1).applyMatrix3(back); if (corner.z < .15) { box.set(-1, -1, 1, 1); return; } const X = corner.x / corner.z, Y = corner.y / corner.z; box.x = Math.min(box.x, X); box.y = Math.min(box.y, Y); box.z = Math.max(box.z, X); box.w = Math.max(box.w, Y); }
  box.x = Math.max(-1, box.x - .02); box.y = Math.max(-1, box.y - .02); box.z = Math.min(1, box.z + .02); box.w = Math.min(1, box.w + .02); if (box.x >= box.z || box.y >= box.w) selfMesh.visible = false;
}

// Where a point in the room is on screen: 0 to 1, y up. z is below 0 when it is behind the player.
export function onScreen(pos, out) { out.copy(pos).applyMatrix4(lens.matrixWorldInverse); const z = -out.z; if (z < .05) return out.set(out.x >= 0 ? 2 : -1, .5, -1); out.applyMatrix4(lens.projectionMatrix); return out.set(out.x * .5 + .5, out.y * .5 + .5, z); }

// ---- small copies of the camera picture for the program that finds people. They are fetched from the graphics chip once it is done
// with them, a picture or two later, so nothing has to wait.
// The whole picture, 320 x 180, with 256 x 256 dots round one person beside it when wanted. Rows are `wide` dots apart.
export const COPY = { w: 320, h: 180, crop: 256, bytes: 576 * 256 * 4 }; const copies = target(COPY.w + COPY.crop, COPY.crop, { type: THREE.UnsignedByteType }), gl = renderer.getContext();
const copy = pass(`uniform sampler2D t; uniform mat2 m; uniform vec4 part; uniform vec2 dot_; vec3 at(vec2 o) { vec2 q = part.xy + vec2(vUv.x + o.x * dot_.x, 1. - vUv.y - o.y * dot_.y) * part.zw; return q.x < 0. || q.y < 0. || q.x > 1. || q.y > 1. ? vec3(0.) : texture2D(t, m * (q - .5) + .5).rgb; }
void main() { gl_FragColor = vec4((at(vec2(-.25)) + at(vec2(.25)) + at(vec2(-.25, .25)) + at(vec2(.25, -.25))) * .25, 1.); }`, { t: { value: null }, m: { value: new THREE.Matrix2() }, part: { value: new V4(0, 0, 1, 1) }, dot_: { value: new V2() } });
const stores = []; let fence = null, polls = 0, job = null;
export const busy = () => !!job;
// crop: left, bottom, width, height in parts of the picture, y up. then(pixels, wide) runs on a later picture.
export function glance(crop, pixels, then) {
  if (job || !videoTexture) return false; const u = copy.uniforms, C = COPY.crop; u.t.value = videoTexture; u.m.value.set(...TURNS[cam.turn]); u.part.value.set(0, 0, 1, 1); u.dot_.value.set(1 / COPY.w, 1 / COPY.h);
  copies.viewport.set(0, 0, COPY.w, COPY.h); run(copy, copies); if (crop) { u.part.value.copy(crop); u.dot_.value.set(1 / C, 1 / C); copies.viewport.set(COPY.w, 0, C, C); run(copy, copies); }
  return fetchCopy(crop ? 1 : 0, crop ? COPY.w + C : COPY.w, crop ? C : COPY.h, pixels, then);
}
// The whole picture again, a little larger, for measuring the room, or a part of it: [left, bottom, width, height].
export function survey(pixels, then, part) {
  if (job || !videoTexture) return false; const u = copy.uniforms, { w, h } = SURVEY; u.t.value = videoTexture; u.m.value.set(...TURNS[cam.turn]); u.part.value.set(...part); u.dot_.value.set(1 / w, 1 / h); copies.viewport.set(0, 0, w, h); run(copy, copies); return fetchCopy(2, w, h, pixels, then, true);
}
function fetchCopy(which, wide, high, pixels, then, other = false) {
  const store = stores[which] ??= gl.createBuffer(), size = wide * high * 4; gl.bindBuffer(gl.PIXEL_PACK_BUFFER, store); gl.bufferData(gl.PIXEL_PACK_BUFFER, size, gl.STREAM_READ); gl.readPixels(0, 0, wide, high, gl.RGBA, gl.UNSIGNED_BYTE, 0); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
  renderer.setRenderTarget(null); fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush(); polls = 0; job = { pixels, then, store, wide, size, other }; return true;
}
// Call at the very start of a picture, before anything is drawn.
export function collect() {
  if (!job) return; if (gl.clientWaitSync(fence, 0, 0) === gl.TIMEOUT_EXPIRED && ++polls < 20) return; gl.deleteSync(fence); const { pixels, then, store, wide, size, other } = job; job = null;
  gl.bindBuffer(gl.PIXEL_PACK_BUFFER, store); gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, pixels, 0, size); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null); if (other) { then(pixels, wide); return; }
  let r = 0, g = 0, b = 0, n = 0; for (let y = 2; y < COPY.h; y += 5) for (let x = 2, i = (y * wide + 2) * 4; x < COPY.w; x += 5, i += 20) { r += LIGHT[pixels[i]]; g += LIGHT[pixels[i + 1]]; b += LIGHT[pixels[i + 2]]; n++; } roomLight(r / n, g / n, b / n);
  { let a = 0, c = 0, d = 0; for (let y = -5; y < 5; y++) for (let x = -5; x < 5; x++) { const i = ((COPY.h / 2 + y) * wide + COPY.w / 2 + x) * 4; a += LIGHT[pixels[i]]; c += LIGHT[pixels[i + 1]]; d += LIGHT[pixels[i + 2]]; } const m = Math.max(a, c, d, .5); spot.setRGB(a / m, c / m, d / m).multiplyScalar((m / 100) ** .4); }
  // Some browsers hand over an empty camera picture. Then it is drawn to a canvas first, which always works.
  if (r + g + b > 0) dark = -1e9; else if (++dark === 10 && !copyCanvas && videoTexture) { console.warn('camera picture is copied by canvas'); copyCanvas = document.createElement('canvas'); copyCanvas.width = copyCanvas.height = 1; videoTexture.dispose(); videoTexture = new THREE.CanvasTexture(copyCanvas); setup(); shownAt = -1; taken = -1; }
  then(pixels, wide);
}
export const spot = new THREE.Color(.6, .56, .5);             // about the colour of what the player points at
const LIGHT = Float32Array.from({ length: 256 }, (_, i) => (i / 255) ** 2.2);

const torch = new V3();
// Called just before every picture, when it is settled which way the phone points. `all`: everything has to be drawn, seen or not.
const sights = []; export const sighted = fn => sights.push(fn);
// quiet: draws everything but shows nothing, so the graphics chip has it ready.
export function present(live, now, dt, { hidden = false, fallen = 0, rehearse = false, quiet = false } = {}) {
  dt *= mood.tempo; shown.uTime.value = now / 1000 % 1000; live = !!(live && videoTexture); if (live) seeRoom(videoTexture, cam, TURNS[cam.turn], now);
  picture.visible = live; backdrop.visible = !live; shown.uLampN.value = lampN; const e = lens.projectionMatrix.elements; if (shape.on) { solid.uGlowN.value = glowN; solid.uShadeN.value = shadeN; solid.uDepthOf.value.set(e[10], e[14]); solid.uMean.value = room.mean; solid.uDark.value = mood.dark; solid.uPitch.value = mood.pitch; solid.uNight.value = mood.night; haze.uFog.value.w = now / 1000 % 5000; torch.set(0, 0, -1).applyQuaternion(lens.quaternion); solid.uTorch.value.set(torch.x, torch.y, torch.z, mood.torch); solid.uScan.value = mood.scan; }
  picture.material = shape.on ? solidLook : flatLook; person.material = shape.on ? solidPerson : flatPerson; selfMesh.material = shape.on ? solidSelf : flatSelf; glowN = shadeN = 0; selfMesh.visible = live && own.on; if (selfMesh.visible) placeSelf(e);
  hitAge += dt; cut.uHit.value.z = hitAge / .55; cut.uDown.value += (fallen - cut.uDown.value) * (1 - Math.exp(-dt * 9)); person.visible = !!(live && cutout.on && (hidden || hitAge < .55 || cut.uDown.value > .02)); if (rehearse) picture.visible = person.visible = selfMesh.visible = true;
  if (person.visible) { const b = cutout.box, d = cutout.dist; cut.uAway.value = d; K.set(1 / b.z, 0, b.x / b.z, 0, -1 / b.w, -1 - b.y / b.w, 0, 0, -1); across(cutout.look, cut.uOn.value); cut.uDepth.value = Math.min(.9999, (e[10] * -d + e[14]) / d); }
  waves.forEach((w, i) => { w.age += dt; const u = last.uWave.value[i], life = .55; if (w.age > life) { u.w = 0; return; } onScreen(w.pos, p); if (p.z < 0) { u.w = 0; return; } const s = 1 / p.z / view.y / 2; u.set(p.x, p.y, (.4 + w.age * 11) * s * w.big, .05 * w.big * Math.pow(1 - w.age / life, 2) * Math.min(1, s * 6)); });

  bends.forEach((o, i) => { const u = last.uHole.value[i]; u.z = 0; if (!o.w) return; p.set(o.x, o.y, o.z); onScreen(p, p); if (p.z > .2) u.set(p.x, p.y, o.w / p.z / view.y / 2, 0); });

  if (gooK) { gooAge += dt; const k = gooAge / 3.1; if (k >= 1) goo(0); else { last.uGoo.value.x = gooK * Math.min(1, gooAge / .05) * (1 - Math.max(0, (k - .3) / .7) ** 1.5); last.uGoo.value.y = .30 * (1 - Math.exp(-gooAge * .9)); } } if (rehearse) last.uGoo.value.x = .5;
  for (const fn of sights) fn(rehearse); renderer.setRenderTarget(frame); renderer.setClearColor(0, 1); renderer.clear(); renderer.render(stage, lens);
  let from = frame.texture, m = pick; for (const s of steps) { m.uniforms.t.value = from; m.uniforms.p.value.set(1 / (s.width * 2), 1 / (s.height * 2)); run(m, s); from = s.texture; m = down; }
  for (let i = steps.length - 1; i > 0; i--) { up.uniforms.t.value = steps[i].texture; up.uniforms.p.value.set(1 / steps[i].width, 1 / steps[i].height); up.uniforms.k.value = .92; run(up, steps[i - 1]); }
  last.t.value = frame.texture; last.b.value = steps[0].texture; last.uBloom.value = .42; last.uHurt.value = mood.hurt; last.uLow.value = mood.low; last.uFilm.value = mood.film; last.uFlash.value = mood.flash; last.uSlow.value = mood.slow; if (!quiet) run(finish, null); lampN = 0; touch.uniforms.t.value = frame.texture;
  if (rehearse) goo(0); if (rehearse) for (const w of waves) w.age = 9;      // what was only tried out must not bend the first pictures of the game
}
