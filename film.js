// The camera picture as part of the scene, people cut out of it so they can stand in front of things, and the film look
// that everything goes through at the end: glow, blast waves, tone, grain.
import * as THREE from './vendor/three.module.js';
import { renderer, stage, lens, canvas, wideTriangle, pass, run, target, light, room, seeRoom, calm } from './scene.js';

const V2 = THREE.Vector2, V3 = THREE.Vector3, V4 = THREE.Vector4;
// Screen colours turned into light and back. Bright parts of the picture become brighter than white, so lamps and windows glow.
const CURVE = `vec3 toLight(vec3 c) { c = min(pow(c, vec3(2.2)), vec3(.985)); return mix(c, .6 - .4 * log(1. - max(c - .6, 0.) / .4), step(.6, c)); }
vec3 toFilm(vec3 c) { return mix(c, .6 + .4 * (1. - exp(-max(c - .6, 0.) / .4)), step(.6, c)); }\n`;

// ---- lamps: short-lived lights that fall on the camera picture. x, y on screen (0 to 1), reach as part of the screen height
const LAMPS = 5, lamps = { at: Array.from({ length: LAMPS }, () => new V4(.5, .5, 1, 0)), color: Array.from({ length: LAMPS }, () => new V3()) };
let lampN = 0;
export function lamp(x, y, reach, strength, r, g, b) { if (lampN >= LAMPS || strength < .004) return; lamps.at[lampN].set(x, y, reach, strength); lamps.color[lampN++].set(r, g, b); }

const shown = { uVideo: { value: null }, uScale: { value: new V2(1, 1) }, uShift: { value: new V2() }, uAspect: { value: 1 }, uLamp: { value: lamps.at }, uLampColor: { value: lamps.color }, uLampN: { value: 0 }, uTime: { value: 0 } };
const PICTURE = CURVE + `varying vec2 vUv; uniform sampler2D uVideo; uniform vec2 uScale, uShift; uniform float uAspect, uTime; uniform vec4 uLamp[${LAMPS}]; uniform vec3 uLampColor[${LAMPS}]; uniform int uLampN;
vec3 lit(vec2 at) {
  vec3 c = toLight(texture2D(uVideo, (at - .5) * uScale + .5 + uShift).rgb), l = vec3(1.), haze = vec3(0.);
  for (int i = 0; i < ${LAMPS}; i++) { if (i >= uLampN) break; vec4 q = uLamp[i]; float d = length((at - q.xy) * vec2(uAspect, 1.)) / q.z, k = q.w / (1. + d * d * 5.); l += uLampColor[i] * k; haze += uLampColor[i] * k * .006; }
  return c * l + haze; }\n`;
const picture = new THREE.Mesh(wideTriangle, new THREE.ShaderMaterial({ uniforms: shown, depthWrite: false, vertexShader: 'varying vec2 vUv; void main() { vUv = position.xy * .5 + .5; gl_Position = vec4(position.xy, .99999, 1.); }', fragmentShader: PICTURE + 'void main() { gl_FragColor = vec4(lit(vUv), 1.); }' }));
picture.frustumCulled = false; picture.renderOrder = 900; picture.visible = false; stage.add(picture);

// ---- the backdrop behind the start screen
const backdrop = new THREE.Mesh(wideTriangle, new THREE.ShaderMaterial({ uniforms: { uTime: shown.uTime, uAspect: shown.uAspect }, depthWrite: false, vertexShader: picture.material.vertexShader, fragmentShader: `varying vec2 vUv; uniform float uTime, uAspect;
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
const cut = { ...shown, uMask: { value: maskTex }, uBack: { value: new THREE.Matrix3() }, uTan: { value: new V2() }, uF: { value: new V2() }, uBox: { value: new V4() }, uDepth: { value: 0 }, uHit: { value: new V3(.5, .5, 9) }, uDown: { value: 0 }, uHead: { value: 0 } };
const person = new THREE.Mesh(wideTriangle, new THREE.ShaderMaterial({ uniforms: cut, transparent: true, vertexShader: 'varying vec2 vUv; uniform float uDepth; void main() { vUv = position.xy * .5 + .5; gl_Position = vec4(position.xy, uDepth, 1.); }', fragmentShader: PICTURE + `uniform sampler2D uMask; uniform mat3 uBack; uniform vec2 uTan, uF; uniform vec4 uBox; uniform vec3 uHit; uniform float uDown, uHead;
float hexes(vec2 p) { p *= vec2(1., 1.1547); vec2 a = mod(p, vec2(1., 2.)) - vec2(.5, 1.), b = mod(p + vec2(.5, 1.), vec2(1., 2.)) - vec2(.5, 1.); vec2 g = dot(a, a) < dot(b, b) ? a : b; g = abs(g); return max(g.x, dot(g, vec2(.5, .8660254))); }
void main() {
  vec3 q = uBack * vec3((vUv - .5) * uTan, -1.); vec2 v = .5 + q.xy / -q.z * uF, m = (vec2(v.x, 1. - v.y) - uBox.xy) / uBox.zw; if (m.x < 0. || m.y < 0. || m.x > 1. || m.y > 1.) discard;
  float s = texture2D(uMask, m).r, inside = smoothstep(.34, .62, s); if (inside < .02) discard;
  vec3 c = lit(vUv); float t = uHit.z, edge = smoothstep(.2, .5, s) * (1. - smoothstep(.55, .97, s));
  vec3 hot = mix(vec3(6., 1.25, .12), vec3(6.5, 3.4, .9), uHead);
  if (t < 1.) {                 // a hit: light runs over them from where the shot landed
    vec2 d = (vUv - uHit.xy) * vec2(uAspect, 1.); float r = length(d), w = exp(-pow((r - t * .5) / .035, 2.)) * (1. - t), cell = smoothstep(.36, .5, hexes(vUv * vec2(uAspect, 1.) * 46.));
    c += hot * (w * (.25 + cell * 1.1) + edge * pow(1. - t, 2.) * .9 + exp(-r * r * 900.) * pow(1. - t, 4.) * 2.); }
  if (uDown > 0.) { float l = dot(c, vec3(.2126, .7152, .0722)), scan = .5 + .5 * sin(vUv.y * 520. - uTime * 9.); c = mix(c, vec3(l) * vec3(1.15, .62, .42) + vec3(.05, .011, .002) * scan, uDown * .78) + hot * edge * uDown * .16; }
  gl_FragColor = vec4(c, inside); }` }));
person.frustumCulled = false; person.renderOrder = 5; person.visible = false; stage.add(person);
export const cutout = { on: false, look: new THREE.Matrix3(), dist: 3, x: 0, y: 0, w: 1, h: 1 };
// A fresh outline: how sure we are that each of 256 x 256 points is person. Box in parts of the picture, top left corner first.
export function setCutout(data, w, h, box, look, dist) {
  if (w !== 256 || h !== 256) return; const d = maskTex.image.data; for (let i = 0; i < d.length; i++) d[i] = data[i] * 255; maskTex.needsUpdate = true; cut.uBox.value.set(box.x, box.y, box.w, box.h); cutout.look.setFromMatrix4(look); cutout.dist += (dist - cutout.dist) * (cutout.on ? .5 : 1); cutout.on = true;
}
export const lit = () => hitAge < .6;      // light is running over someone
let hitAge = 9; export function hitPerson(x, y, head) { cut.uHit.value.set(x, y, 0); cut.uHead.value = head ? 1 : 0; hitAge = 0; }

// ---- blast waves: rings that bend the picture as they pass
const waves = Array.from({ length: 3 }, () => ({ pos: new V3(), age: 9, big: 1 })); let waveAt = 0;
export function wave(pos, big = 1) { if (calm) return; const w = waves[waveAt++ % 3]; w.pos.copy(pos); w.age = 0; w.big = big; }

// ---- the last passes
const KINDS = [[THREE.HalfFloatType, 4], [THREE.HalfFloatType, 0], [THREE.UnsignedByteType, 0]]; let kind = 0;      // colour depth, and samples per dot for smooth edges
let frame = null, steps = [], W = 0, H = 0, W0 = 2, H0 = 2, dpr0 = 1;
const pick = pass(`uniform sampler2D t; uniform vec2 p; vec3 g(vec2 o) { vec3 c = min(texture2D(t, vUv + o * p).rgb, vec3(40.)); float l = max(c.r, max(c.g, c.b)), k = clamp(l - 1.0, 0., 1.6); k = max(k * k / 3.2, l - 2.6); c *= max(k, 0.) / max(l, 1e-4); return c / (1. + dot(c, vec3(.25))); }
void main() { vec3 c = g(vec2(-1., -1.)) + g(vec2(1., -1.)) + g(vec2(-1., 1.)) + g(vec2(1., 1.)); c *= .25; gl_FragColor = vec4(c / (1. - min(.96, dot(c, vec3(.25)))), 1.); }`, { t: { value: null }, p: { value: new V2() } });
const down = pass(`uniform sampler2D t; uniform vec2 p; vec3 g(float x, float y) { return texture2D(t, vUv + vec2(x, y) * p).rgb; }
void main() { vec3 a = g(-1., -1.) + g(1., -1.) + g(-1., 1.) + g(1., 1.), b = g(-2., 0.) + g(2., 0.) + g(0., -2.) + g(0., 2.); gl_FragColor = vec4(a * .165 + b * .085, 1.); }`, { t: { value: null }, p: { value: new V2() } });
const up = pass(`uniform sampler2D t; uniform vec2 p; uniform float k; vec3 g(float x, float y) { return texture2D(t, vUv + vec2(x, y) * p).rgb; }
void main() { vec3 c = g(0., 0.) * 4. + (g(-1., 0.) + g(1., 0.) + g(0., -1.) + g(0., 1.)) * 2. + g(-1., -1.) + g(1., -1.) + g(-1., 1.) + g(1., 1.); gl_FragColor = vec4(c / 16. * k, 1.); }`, { t: { value: null }, p: { value: new V2() }, k: { value: 1 } }, { transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor });
const last = { t: { value: null }, b: { value: null }, uAspect: shown.uAspect, uTime: shown.uTime, uWave: { value: waves.map(() => new V4(.5, .5, 0, 0)) }, uHurt: { value: 0 }, uLow: { value: 0 }, uBloom: { value: 1 }, uFlash: { value: 0 }, uFilm: { value: 1 } };
const finish = pass(CURVE + `uniform sampler2D t, b; uniform float uAspect, uTime, uHurt, uLow, uBloom, uFlash, uFilm; uniform vec4 uWave[3];
float rnd(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
void main() {
  vec2 uv = vUv, a = vec2(uAspect, 1.); float bend = 0.;
  for (int i = 0; i < 3; i++) { vec4 w = uWave[i]; if (w.w <= 0.) continue; vec2 d = (uv - w.xy) * a; float r = length(d), k = (r - w.z) / (.03 + w.z * .16); float s = w.w * exp(-k * k) * sign(k + .001) * min(1., abs(k) * 1.6); uv -= d / max(r, .001) / a * s; bend += abs(s); }
  vec2 e = uv - .5; float edge = dot(e * vec2(min(1., uAspect * 1.5), 1.), e * vec2(min(1., uAspect * 1.5), 1.)) * 2.2, split = (.0011 + uHurt * .012) * edge * 2. + bend * .35;
  vec3 c = split > .0006 ? vec3(texture2D(t, uv + e * split).r, texture2D(t, uv).g, texture2D(t, uv - e * split).b) : texture2D(t, uv).rgb;
  c += texture2D(b, uv).rgb * uBloom; c *= 1. + uFlash * .12; c *= 1. - .5 * uFilm * smoothstep(.12, 1.15, edge);
  float beat = uLow * (.72 + .28 * pow(.5 + .5 * sin(uTime * 7.2), 3.)); c = mix(c, vec3(dot(c, vec3(.2126, .7152, .0722))) * vec3(1.04, .97, .95), uLow * .62);
  c = mix(c, c * vec3(1.1, .16, .1) + vec3(.09, .003, .0), clamp((uHurt + beat * .8) * smoothstep(.08, .8, edge), 0., .9));
  c = pow(max(toFilm(c), 0.), vec3(.4545)); float l = dot(c, vec3(.299, .587, .114));
  c = mix(c, c * c * (3. - 2. * c), .2 * uFilm); c = mix(vec3(l), c, 1. + .06 * uFilm);
  c += uFilm * (vec3(-.012, .003, .014) * (1. - smoothstep(0., .5, l)) + vec3(.02, .006, -.018) * smoothstep(.45, 1., l));
  c += (rnd(vUv * vec2(1709., 2237.) + fract(uTime) * 91.) - .5) * .045 * uFilm * (1. - l * .75);
  gl_FragColor = vec4(c, 1.); }`, last);

let detail = 1;                       // drops when the phone can't keep up
export function size(w, h, dpr, quality) {
  detail = quality; W0 = w; H0 = h; dpr0 = dpr; const [type, most] = KINDS[kind], samples = quality ? most : 0; W = Math.max(2, Math.round(w * dpr)); H = Math.max(2, Math.round(h * dpr)); renderer.setPixelRatio(1); renderer.setSize(W, H, false); canvas.style.width = canvas.style.height = '';
  frame?.dispose(); steps.forEach(s => s.dispose()); steps = []; frame = target(W, H, { type, samples, depthBuffer: true }); let a = W >> 1, b = H >> 1;
  for (let i = 0; i < (quality ? 6 : 4) && Math.min(a, b) > 6; i++) { steps.push(target(a, b, { type })); a >>= 1; b >>= 1; }
  shown.uAspect.value = w / h;
}
export const mood = { hurt: 0, low: 0, film: 1, flash: 0 };

const p = new V3(), back = new THREE.Matrix3(), look4 = new THREE.Matrix4();
let videoTexture = null, copyCanvas = null, checked = 0, shownAt = -1;
// Is there anything in this picture at all?
function empty(texture) {
  const t = target(8, 8, { type: THREE.UnsignedByteType }), m = pass('uniform sampler2D t; void main() { gl_FragColor = vec4(texture2D(t, vUv).rgb * 4., 1.); }', { t: { value: texture } }), px = new Uint8Array(256); run(m, t); renderer.readRenderTargetPixels(t, 0, 0, 8, 8, px); t.dispose(); m.dispose(); renderer.setRenderTarget(null);
  let s = 0; for (let i = 0; i < 256; i += 4) s += px[i] + px[i + 1] + px[i + 2]; return s < 400;
}
// Some browsers hand over an empty camera picture. Then draw it to a canvas first, which always works.
function check(video) {
  if (room.mean < .004 || !empty(videoTexture)) return; console.warn('camera picture is copied by canvas'); copyCanvas = document.createElement('canvas'); copyCanvas.width = video.videoWidth; copyCanvas.height = video.videoHeight; videoTexture.dispose(); videoTexture = new THREE.CanvasTexture(copyCanvas); setup();
}
// Some phones may not be able to draw into the kind of picture used here, and give back black. Tried once on the start screen while
// loading, with simpler kinds to fall back to. Returns which kind works.
export function trial() { for (;; kind++) { size(W0, H0, dpr0, detail); present(null, 0, .016); if (kind === KINDS.length - 1 || !empty(frame.texture)) return kind; } }
const setup = () => { videoTexture.colorSpace = THREE.NoColorSpace; videoTexture.minFilter = videoTexture.magFilter = THREE.LinearFilter; videoTexture.generateMipmaps = false; shown.uVideo.value = videoTexture; };
export function forgetVideo() { videoTexture?.dispose(); videoTexture = copyCanvas = null; checked = 0; cutout.on = false; picture.visible = person.visible = false; backdrop.visible = true; hitAge = 9; for (const w of waves) w.age = 9; }

// Lines the 3D view up with the camera picture. An iPhone's main camera sees about 66 degrees along its long side.
export function aimLens(video, w, h, zoom, sx, sy, look) {
  const vw = video.videoWidth || 720, vh = video.videoHeight || 1280, k = Math.max(w / vw, h / vh) * zoom, focal = Math.max(vw, vh) * k / 2 / Math.tan(33 * Math.PI / 180);
  lens.fov = 2 * Math.atan(h / 2 / focal) * 180 / Math.PI; lens.aspect = w / h; if (sx || sy) lens.setViewOffset(w, h, -sx, -sy, w, h); else lens.clearViewOffset(); lens.updateProjectionMatrix(); lens.quaternion.copy(look); lens.updateMatrixWorld();
  shown.uScale.value.set(w / (vw * k), h / (vh * k)); shown.uShift.value.set(-sx / (vw * k), sy / (vh * k)); light.uLook.value.setFromMatrix4(lens.matrixWorld);
  cut.uTan.value.set(w / focal, h / focal); cut.uF.value.set(Math.max(vw, vh) / 2 / Math.tan(33 * Math.PI / 180) / vw, Math.max(vw, vh) / 2 / Math.tan(33 * Math.PI / 180) / vh);
}
// Where a point in the room is on screen: 0 to 1, y up. z is below 0 when it is behind the player.
export function onScreen(pos, out) { out.copy(pos).applyMatrix4(lens.matrixWorldInverse); const z = -out.z; if (z < .05) return out.set(out.x >= 0 ? 2 : -1, .5, -1); out.applyMatrix4(lens.projectionMatrix); return out.set(out.x * .5 + .5, out.y * .5 + .5, z); }

const vel = new V3();
export function present(video, now, dt, { hidden = false, fallen = 0, rehearse = false } = {}) {
  shown.uTime.value = now / 1000 % 1000; const live = video && video.readyState >= 2 && video.videoWidth;
  if (live) {
    if (!videoTexture) { videoTexture = new THREE.VideoTexture(video); setup(); }
    if (video.currentTime !== shownAt) { shownAt = video.currentTime; copyCanvas?.getContext('2d').drawImage(video, 0, 0); videoTexture.needsUpdate = true; }
    if (checked < 40 && ++checked === 40 && !copyCanvas) check(video);
    seeRoom(videoTexture, video.videoWidth, video.videoHeight, light.uLook.value, now);
  }
  picture.visible = !!live; backdrop.visible = !live; shown.uLampN.value = lampN;
  hitAge += dt; cut.uHit.value.z = hitAge / .55; cut.uDown.value += (fallen - cut.uDown.value) * (1 - Math.exp(-dt * 9)); person.visible = !!(live && cutout.on && (hidden || hitAge < .55 || cut.uDown.value > .02)); if (rehearse) picture.visible = person.visible = true;
  if (person.visible) { look4.copy(lens.matrixWorld); back.copy(cutout.look).transpose().multiply(light.uLook.value); cut.uBack.value.copy(back); const d = cutout.dist, e = lens.projectionMatrix.elements; cut.uDepth.value = Math.min(.9999, (e[10] * -d + e[14]) / d); }
  waves.forEach((w, i) => { w.age += dt; const u = last.uWave.value[i], life = .55; if (w.age > life) { u.w = 0; return; } onScreen(w.pos, p); if (p.z < 0) { u.w = 0; return; } const s = 1 / p.z / Math.tan(lens.fov * Math.PI / 360) / 2; u.set(p.x, p.y, (.4 + w.age * 11) * s * w.big, .05 * w.big * Math.pow(1 - w.age / life, 2) * Math.min(1, s * 6)); });

  renderer.setRenderTarget(frame); renderer.setClearColor(0, 1); renderer.clear(); renderer.render(stage, lens);
  let from = frame.texture, m = pick; steps.forEach((s, i) => { m.uniforms.t.value = from; m.uniforms.p.value.set((i ? 1 : 1) / (s.width * 2), 1 / (s.height * 2)); run(m, s); from = s.texture; m = down; });
  for (let i = steps.length - 1; i > 0; i--) { up.uniforms.t.value = steps[i].texture; up.uniforms.p.value.set(1 / steps[i].width, 1 / steps[i].height); up.uniforms.k.value = .92; run(up, steps[i - 1]); }
  last.t.value = frame.texture; last.b.value = steps[0].texture; last.uBloom.value = .42; last.uHurt.value = mood.hurt; last.uLow.value = mood.low; last.uFilm.value = mood.film; last.uFlash.value = mood.flash; run(finish, null); lampN = 0;
}
