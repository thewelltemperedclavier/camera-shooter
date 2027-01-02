// Fire, smoke, sparks and flashes. Each kind is one instanced mesh, so hundreds cost a handful of draw calls.
import * as THREE from './vendor/three.module.js';
import { stage, near, pass, run, target, picture, gunView, NEAR_GLSL, room, renderer, calm } from './scene.js';

const V3 = THREE.Vector3; const rand = (a, b) => a + Math.random() * (b - a);
export const UNIT = .08;                                    // the gun is modelled in units of 8 cm
const air = { value: new THREE.Color(1, 1, 1) };            // light on smoke
const books = { blast: { value: null }, puff: { value: null } }, flashTex = { value: null };

// Three grey pictures become the channels of one flipbook: heat, cover, shade.
async function book(name, size, heat) {
  const [h, c, s] = await Promise.all([heat ? picture(name + '_heat') : null, picture(name + '_cover'), picture(name + '_shade')]);
  const t = target(size, size, { type: THREE.UnsignedByteType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }), m = pass(`uniform sampler2D h, c, s; void main() { gl_FragColor = vec4(${heat ? 'texture2D(h, vUv).g' : '0.'}, texture2D(c, vUv).g, texture2D(s, vUv).g, 1.); }`, { h: { value: h }, c: { value: c }, s: { value: s } });
  run(m, t); renderer.setRenderTarget(null); m.dispose(); for (const q of [h, c, s]) q?.dispose(); books[name].value = t.texture;
}
export async function loadEffects() { await Promise.all([book('blast', 2048, true), book('puff', 1024, false), picture('flash_heat').then(t => { flashTex.value = t; })]); }

const RAMP = 'vec3 burn(float h) { return vec3(h, pow(max(0., h - .02), 1.35) * .42, pow(max(0., h - .25), 1.8) * .11); }\n';
const ADD = { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor }, OVER = { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor };
const through = nearby => nearby ? NEAR_GLSL + 'vec4 show(vec4 p) { return throughGunLens(p); }\n' : 'vec4 show(vec4 p) { return projectionMatrix * p; }\n';

// A pool of moving things drawn as instances of a square. `slots` lists the numbers each one needs per frame.
class Pool {
  constructor(max, slots, vertex, fragment, uniforms, more, nearby, order) {
    this.max = max; this.live = []; const g = this.g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); this.slots = slots;
    for (const [n, k] of slots) { const a = new THREE.InstancedBufferAttribute(new Float32Array(max * k), k); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a); }
    const m = this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { ...uniforms, ...(nearby ? gunView : {}) }, transparent: true, depthWrite: false, vertexShader: through(nearby) + slots.map(([n, k]) => `attribute ${['', 'float', 'vec2', 'vec3', 'vec4'][k]} ${n};`).join(' ') + vertex, fragmentShader: fragment, ...more }));
    m.frustumCulled = false; m.renderOrder = order; (nearby ? near : stage).add(m); g.instanceCount = 0; m.visible = false;
  }
  add(o) { if (this.live.length >= this.max) this.live.shift(); this.live.push(o); return o; }
  clear() { this.live.length = 0; this.g.instanceCount = 0; this.mesh.visible = false; }
  // step(o) moves one thing and returns false when it is over; write(o, slots, n) puts its numbers in place n
  update(step, write) {
    const list = this.live, at = this.arrays ??= this.slots.map(([k]) => this.g.attributes[k].array); let n = 0;
    for (let i = 0; i < list.length; i++) { const o = list[i]; if (!step(o)) continue; list[n] = o; write(o, at, n); n++; }
    list.length = n; this.g.instanceCount = n; this.mesh.visible = n > 0; if (n) for (const [k, size] of this.slots) { const a = this.g.attributes[k]; a.clearUpdateRanges(); a.addUpdateRange(0, n * size); a.needsUpdate = true; }
  }
}
const put3 = (a, n, x, y, z) => { n *= 3; a[n] = x; a[n + 1] = y; a[n + 2] = z; }, put4 = (a, n, x, y, z, w) => { n *= 4; a[n] = x; a[n + 1] = y; a[n + 2] = z; a[n + 3] = w; };

// ---- smoke and fire that play a flipbook. World sizes in metres; near the gun, in gun units.
const flip = (name, max, nearby, order) => new Pool(max, [['iPos', 3], ['iForm', 4], ['iLook', 4], ['iTint', 3]], `
varying vec2 vUv; varying vec4 vLook; varying vec3 vTint; varying float vFrame;
void main() { vec4 p = modelViewMatrix * vec4(iPos, 1.); float c = cos(iForm.y), s = sin(iForm.y); vec2 q = position.xy; p.xy += mat2(c, s, -s, c) * q * iForm.x; vUv = q * vec2(iForm.z, 1.) * .5 + .5; vFrame = iForm.w; vLook = iLook; vTint = iTint; gl_Position = show(p); }`, RAMP + `
varying vec2 vUv; varying vec4 vLook; varying vec3 vTint; varying float vFrame; uniform sampler2D uBook; uniform vec3 uAir;
vec3 cell(float f) { f = clamp(f, 0., 63.); vec2 c = vec2(mod(f, 8.), 7. - floor(f / 8.)); return texture2D(uBook, (c + clamp(vUv, .004, .996)) / 8.).rgb; }
void main() {
  float f = floor(vFrame); vec3 t = mix(cell(f), cell(f + 1.), vFrame - f); vec2 e = abs(vUv * 2. - 1.); float rim = smoothstep(1., .78, max(e.x, e.y)), a = t.g * vLook.x * rim, h = t.r * t.r * 5.4 * vLook.y * rim; if (a + h < .004) discard;      // some of the clouds reach the edge of their picture, which must not show
  vec3 smoke = vTint * uAir * (t.b * t.b * 1.5 * vLook.z + .04) + vec3(1.6, .42, .06) * vLook.w * t.b; gl_FragColor = vec4(smoke * a + burn(h) * 2.4, a); }`, { uBook: books[name], uAir: air }, OVER, nearby, order);
const blasts = flip('blast', 44, false, 12), puffs = flip('puff', 90, false, 11), gunPuffs = flip('puff', 26, true, 40);
const flipStep = (dt, o) => { o.t += dt; if (o.t >= o.life) return false; o.v.multiplyScalar(Math.exp(-o.drag * dt)); o.v.y += o.lift * dt; o.pos.addScaledVector(o.v, dt); o.turn += o.spin * dt; return true; };
const flipWrite = curve => (o, at, n) => { const k = o.t / o.life, f = o.fade > 0 ? Math.min(1, (1 - k) / o.fade) : 1; put3(at[0], n, o.pos.x, o.pos.y, o.pos.z); put4(at[1], n, o.size * (o.from + (1 - o.from) * Math.sqrt(k)), o.turn, o.flip, 63 * (o.skip + (1 - o.skip) * k) ** (1 / curve)); put4(at[2], n, o.alpha * f, o.heat, o.bright, o.ember * Math.max(0, 1 - k * 2.5)); put3(at[3], n, o.tint[0], o.tint[1], o.tint[2]); };
const flipNew = o => ({ t: 0, v: new V3(), drag: 1, lift: 0, turn: 0, spin: 0, flip: Math.random() < .5 ? -1 : 1, alpha: 1, heat: 1, bright: 1, ember: 0, fade: 0, from: 1, skip: 0, tint: [.34, .32, .3], ...o, pos: o.pos.clone() });
export const fireball = (pos, size, more) => blasts.add(flipNew({ pos, size, life: 2, turn: rand(-.35, .35), lift: .12, from: .86, fade: .45, tint: [.2, .185, .17], ...more }));
export const puff = (pos, size, more) => puffs.add(flipNew({ pos, size, life: 1.2, turn: rand(0, 6.28), spin: rand(-.4, .4), fade: .5, from: .55, drag: 2, ...more }));
export const gunSmoke = (pos, size, more) => gunPuffs.add(flipNew({ pos, size, life: .9, turn: rand(0, 6.28), spin: rand(-.8, .8), fade: .6, from: .4, drag: 2.6, ...more }));

// ---- glows and flares: kind 0 soft glow, 1 star flare, 2 thin ring, 3 muzzle flash (four pictures), 4 shield ripple
const glow = (max, nearby, order) => new Pool(max, [['iPos', 3], ['iForm', 4], ['iColor', 3]], `
varying vec2 vUv; varying vec3 vColor; varying float vKind;
void main() { vec4 p = modelViewMatrix * vec4(iPos, 1.); float c = cos(iForm.y), s = sin(iForm.y); p.xy += mat2(c, s, -s, c) * position.xy * iForm.x; p.z += iForm.w; vUv = position.xy; vColor = iColor; vKind = iForm.z; gl_Position = show(p); }`, RAMP + `
varying vec2 vUv; varying vec3 vColor; varying float vKind; uniform sampler2D uFlash;
void main() { float r = length(vUv), k; if (r > 1. && vKind < 3.) discard; float e = 1. - r; vec3 c = vColor;
  if (vKind < .5) k = e * e * (exp(-r * r * 14.) * 2.2 + .28 * e);
  else if (vKind < 1.5) k = e * (exp(-r * r * 90.) * 3. + exp(-abs(vUv.y) * 46.) * exp(-abs(vUv.x) * 3.) * 1.2 + exp(-abs(vUv.x) * 60.) * exp(-abs(vUv.y) * 6.) * .7 + .05 * e);
  else if (vKind < 2.5) k = exp(-pow((r - .86) / .045, 2.)) + .1 * smoothstep(.2, .86, r) * step(r, .86);
  else { float n = vKind - 3.; vec2 o = vec2(mod(n, 2.), floor(n / 2.)); float h = texture2D(uFlash, (vUv * .5 + .5 + o) / 2.).g; h = h * h * 4.6; c = vColor * burn(h); k = 1.; }
  gl_FragColor = vec4(c * k, 0.); }`, { uFlash: flashTex }, ADD, nearby, order);
const glows = glow(90, false, 20), gunGlows = glow(10, true, 50);
const glowStep = (dt, o) => { if (o.once) return !o.seen && (o.seen = true); o.t += dt; if (o.t >= o.life) return false; if (o.v) { o.v.y -= o.fall * dt; o.pos.addScaledVector(o.v, dt); } return true; };
const glowWrite = (o, at, n) => { const k = o.t / o.life, f = o.hold ? 1 : (1 - k) ** o.ease; put3(at[0], n, o.pos.x, o.pos.y, o.pos.z); put4(at[1], n, o.size * (1 + (o.grow - 1) * (1 - (1 - k) ** 2)), o.turn, o.kind, o.ahead); put3(at[2], n, o.color[0] * f, o.color[1] * f, o.color[2] * f); };
const glowNew = o => ({ t: 0, life: .2, size: 1, grow: 1, turn: 0, kind: 0, ahead: 0, ease: 1.5, fall: 0, color: [4, 1.4, .3], ...o, pos: o.pos.clone() });
export const flare = o => glows.add(glowNew(o)); export const gunFlare = o => gunGlows.add(glowNew(o));

// ---- streaks: sparks, tracers, trails. Each is drawn from its place back along its path.
const streaks = new Pool(420, [['iA', 3], ['iB', 3], ['iColor', 4]], `
varying vec2 vUv; varying vec4 vColor;
void main() { vec4 a = modelViewMatrix * vec4(iA, 1.), b = modelViewMatrix * vec4(iB, 1.); if (a.z > -.12 && b.z < -.12) a = mix(b, a, (-.12 - b.z) / (a.z - b.z)); if (b.z > -.12 && a.z < -.12) b = mix(a, b, (-.12 - a.z) / (b.z - a.z)); vec4 p = position.x > 0. ? a : b;
  vec2 d = a.xy / -a.z - b.xy / -b.z; float l = length(d); d = l > 1e-5 ? d / l : vec2(1., 0.); float w = max(iColor.w, -p.z * .0011); p.xy += vec2(-d.y, d.x) * position.y * w + d * position.x * w; vUv = position.xy; vColor = vec4(iColor.rgb * min(1., iColor.w / w), 1.); gl_Position = projectionMatrix * p; }`, `
varying vec2 vUv; varying vec4 vColor; void main() { float k = exp(-vUv.y * vUv.y * 3.5) - .03, t = smoothstep(-1., .9, vUv.x) * (1. - smoothstep(.93, 1., vUv.x)); gl_FragColor = vec4(vColor.rgb * max(k, 0.) * t * t, 0.); }`, {}, ADD, false, 21);
const tail = new V3();
export const spark = o => streaks.add({ t: 0, life: .6, fall: 7, drag: 1.2, long: .03, wide: .008, color: [5, 2.2, .5], ...o, pos: o.pos.clone(), v: o.v.clone() });
export function sparks(pos, n, speed, more = {}) { for (let i = 0; i < n; i++) { const v = new V3(rand(-1, 1), rand(-1, 1), rand(-1, 1)).normalize().multiplyScalar(speed * rand(.25, 1)); if (more.push) v.add(more.push); spark({ pos, life: rand(.25, .85), ...more, v }); } }
// A round flying from a to b. `then` runs when it arrives.
export const tracer = (a, b, speed, more = {}) => { const l = a.distanceTo(b); return streaks.add({ t: 0, life: l / speed, tracer: true, a: a.clone(), b: b.clone(), pos: new V3(), long: Math.min(l * .6, 2.6), wide: .011, color: [9, 4.6, 1.3], ...more }); };

// ---- the rail gun's beam: a hard white line that frays into two winding threads and fades
const beams = new Pool(3, [['iA', 3], ['iB', 3], ['iForm', 2]], `
varying vec2 vUv, vForm; varying float vLong;
void main() { vec4 a = modelViewMatrix * vec4(iA, 1.), b = modelViewMatrix * vec4(iB, 1.); if (a.z > -.12 && b.z < -.12) a = mix(b, a, (-.12 - b.z) / (a.z - b.z)); vec4 p = position.x > 0. ? b : a; vec2 d = b.xy / -b.z - a.xy / -a.z; float l = length(d); d = l > 1e-5 ? d / l : vec2(1., 0.);
  p.xy += vec2(-d.y, d.x) * position.y * .3; vUv = position.xy; vLong = distance(iA, iB); vForm = iForm; gl_Position = projectionMatrix * p; }`, `
varying vec2 vUv, vForm; varying float vLong;
void main() { float t = vForm.x, s = vForm.y, x = (vUv.x * .5 + .5) * vLong, bend = (sin(x * 3.1 + s * 9.) * .5 + sin(x * 7.3 - s * 5.) * .3) * .06 * t, y = vUv.y * .3 - bend, grow = .012 + .085 * sqrt(t), ph = x * 13. - t * 4. + s * 6., e = 1. - vUv.y * vUv.y;
  float core = exp(-pow(y / (.0065 + .02 * t), 2.)) * exp(-t * 8.), glow = exp(-pow(y / .07, 2.)) * exp(-t * 9.), w = .0045 + .013 * t, one = exp(-pow((y - sin(ph) * grow) / w, 2.)) * (.55 + .45 * cos(ph)), two = exp(-pow((y + sin(ph) * grow) / w, 2.)) * (.55 - .45 * cos(ph));
  float gaps = smoothstep(0., .5, sin(x * 23. + s * 31.) * sin(x * 5.1 + s) * .5 + 1.05 - t * 1.25); vec3 c = vec3(7., 10., 11.) * core + vec3(.22, 1., 1.2) * glow + vec3(.3, 1.7, 1.9) * (one + two) * gaps * (1. - t) * (1. - t) * smoothstep(0., .06, t); gl_FragColor = vec4(c * e, 0.); }`, {}, ADD, false, 22);
export const beam = (a, b) => beams.add({ t: 0, a: a.clone(), b: b.clone(), seed: Math.random() });

// ---- lightning from a to b: straight pieces between random points, with side branches, leaping to another shape many times a second.
// iForm: which shape it has now, how bright it is, and half the width it may fill at each end, in metres.
const arcs = new Pool(34, [['iA', 3], ['iB', 3], ['iForm', 4]], `
varying vec3 vAt; varying vec4 vForm; varying vec2 vLong;
void main() { vec4 a = modelViewMatrix * vec4(iA, 1.), b = modelViewMatrix * vec4(iB, 1.); float from = 0.; if (a.z > -.12 && b.z < -.12) { from = (-.12 - a.z) / (b.z - a.z); a = mix(a, b, from); } if (b.z > -.12) { gl_Position = vec4(2., 2., 2., 1.); return; }
  float s = position.x * .5 + .5, wide = mix(iForm.z, iForm.w, s); vec4 p = mix(a, b, s); vec2 d = b.xy / -b.z - a.xy / -a.z; float l = length(d); d = l > 1e-5 ? d / l : vec2(1., 0.); float past = max(.05, -p.z * .006); p.xy += vec2(-d.y, d.x) * position.y * wide + d * position.x * past;
  vLong = vec2(distance(a, b), iForm.x); vAt = vec3(s + position.x * past / max(vLong.x, .01), position.y * wide, -p.z); vForm = iForm; gl_Position = projectionMatrix * p; }`, `
varying vec3 vAt; varying vec4 vForm; varying vec2 vLong;
float h(float n) { return fract(sin(n * 12.9898) * 43758.5453); }
float z(float x) { float i = floor(x); return mix(h(i), h(i + 1.), x - i) - .5; }
float way(float x) { float s = vLong.y, n = clamp(vLong.x * 1.3, 3., 9.), k = clamp(x, 0., 1.), room = mix(vForm.z, vForm.w, k) * min(1., min(k, 1. - k) * 5.); return (z(x * n + s) * 1.15 + z(x * n * 2.7 + s * 1.7) * .5 + z(x * n * 7.3 + s * 2.3) * .22) * room; }
void main() {
  float x = vAt.x, y = vAt.y, s = vLong.y, px = vAt.z * .0013, wide = mix(vForm.z, vForm.w, clamp(x, 0., 1.)), in_ = smoothstep(1., .72, abs(y) / wide), step_ = .006; if (in_ <= 0.) discard; float here = way(x), lean = (way(x + step_) - here) / (step_ * vLong.x), over = max(0., max(-x, x - 1.)) * vLong.x;
  float d = length(vec2((y - here) / sqrt(1. + lean * lean), over)), w = .011 + px, k = exp(-d * d / (w * w)), halo = exp(-d / (.05 + px * 2.)) * .42 + exp(-d / .17) * .10;
  for (int i = 0; i < 3; i++) { float q = float(i) * 7.31 + s, x0 = .08 + .72 * h(q), l = .10 + .22 * h(q + 1.), u = (x - x0) / l; if (u < 0. || u > 1.) continue; float side = h(q + 2.) > .5 ? 1. : -1., b = way(x0) + side * u * wide * (.35 + .5 * h(q + 3.)) + z(x * 31. + q) * wide * .32 * u, e = abs(y - b) * .8, f = (1. - u) * (1. - u); k += exp(-e * e / (w * w * .5)) * f * .55; halo += exp(-e / .045) * f * .16; }
  gl_FragColor = vec4((vec3(5.2, 5.4, 8.5) * k + vec3(.62, .55, 2.3) * halo) * vForm.y * in_, 0.); }`, {}, ADD, false, 22);
// life: seconds; wide: half the width at both ends; power: how bright; hold: stays in one shape. a and b may go on moving.
export const arc = (a, b, o = {}) => arcs.add({ t: 0, life: .2, wide: [.06, .3], power: 1, seed: Math.random() * 90, a: a.clone(), b: b.clone(), ...o });

// ---- flames: tongues of fire that stand up straight, however the phone is held. They are cut out of a cloudy picture that runs upwards through them,
// which is worked out here once. iForm: how wide and how high, which part of that picture, and how far it has burnt down, 0 to 1.
const clouds = () => {
  const W = 64, H = 128, d = new Uint8Array(W * H), r = new Map(), at = (x, y, k) => { const i = ((x % k) + k) % k + (((y % (k * 2)) + k * 2) % (k * 2)) * 64 + k * 65536; if (!r.has(i)) r.set(i, Math.random()); return r.get(i); }, soft = x => x * x * (3 - 2 * x);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let v = 0; for (const [k, share] of [[4, .5], [8, .3], [16, .2]]) { const u = x / W * k, w = y / H * k * 2, i = Math.floor(u), j = Math.floor(w), f = soft(u - i), g = soft(w - j); v += share * ((at(i, j, k) * (1 - f) + at(i + 1, j, k) * f) * (1 - g) + (at(i, j + 1, k) * (1 - f) + at(i + 1, j + 1, k) * f) * g); } d[y * W + x] = v * 255; }
  const t = new THREE.DataTexture(d, W, H, THREE.RedFormat); t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.needsUpdate = true; return t; };
const flames = new Pool(64, [['iPos', 3], ['iForm', 4]], `
varying vec2 vUv, vForm;
void main() { vec4 p = modelViewMatrix * vec4(iPos, 1.); vec2 up = normalize((modelViewMatrix * vec4(0., 1., 0., 0.)).xy + vec2(0., 1e-3)); vUv = vec2(position.x, position.y * .5 + .5); vForm = iForm.zw; p.xy += vec2(up.y, -up.x) * position.x * iForm.x + up * (vUv.y - .14) * iForm.y; gl_Position = show(p); }`, RAMP + `
varying vec2 vUv, vForm; uniform sampler2D uClouds;
void main() {
  float s = vForm.x, t = vForm.y, y = vUv.y, sway = texture2D(uClouds, vec2(vUv.x * .16 + s, y * .22 - t * .34 + s * 3.1)).r - .5, lick = texture2D(uClouds, vec2(vUv.x * .42 + s * 2.3, y * .46 - t * .72 + s)).r;
  float x = vUv.x + sway * 2.1 * y, wide = (.34 + .42 * smoothstep(0., .2, y)) * pow(max(0., 1. - y), .72), body = 1. - abs(x) / max(wide, .002);
  float k = smoothstep(-.1, .8, body + (lick - .52) * 2.3 * (.3 + y)) * smoothstep(0., .13, y) * smoothstep(1., .8, abs(vUv.x)), h = k * smoothstep(0., .14, t) * (1. - t * t) * (1.25 - y * .6); if (h < .015) discard; gl_FragColor = vec4(burn(h) * 2.5, min(.8, h * .6)); }`, { uClouds: { value: clouds() } }, OVER, false, 13);
const flameOn = o => { o.t += dt; if (o.t >= o.life) return false; o.pos.addScaledVector(o.v, dt); return true; }, flameWrite = (o, at, n) => { const k = o.t / o.life, g = .55 + .45 * Math.min(1, k * 3); put3(at[0], n, o.pos.x, o.pos.y, o.pos.z); put4(at[1], n, o.wide * g, o.high * (.5 + .5 * Math.sqrt(k)), o.seed, k); };
// wide, high: half its width and its height, in metres. v: how it moves along with whatever burns.
export const flame = (pos, wide, high, v, life = rand(.4, .7)) => flames.add({ t: 0, life, seed: Math.random() * 7, wide, high, pos: pos.clone(), v: v.clone() });

export function clearEffects() { for (const q of [blasts, puffs, gunPuffs, glows, gunGlows, streaks, beams, arcs, flames]) q.clear(); }
let dt = 0; const farFirst = (a, b) => b.pos.lengthSq() - a.pos.lengthSq(), flipOn = o => flipStep(dt, o), glowOn = o => glowStep(dt, o), blastWrite = flipWrite(1.55), puffWrite = flipWrite(1.5);
const beamOn = o => (o.t += dt) < .75, beamWrite = (o, at, n) => { put3(at[0], n, o.a.x, o.a.y, o.a.z); put3(at[1], n, o.b.x, o.b.y, o.b.z); at[2][n * 2] = o.t / .75; at[2][n * 2 + 1] = o.seed; };
const arcOn = o => (o.t += dt) < o.life, arcWrite = (o, at, n) => { const k = o.t / o.life, beat = calm ? 0 : Math.floor(o.t * 24); put3(at[0], n, o.a.x, o.a.y, o.a.z); put3(at[1], n, o.b.x, o.b.y, o.b.z); put4(at[2], n, o.seed + beat * 5.37, o.t < 0 ? 0 : o.power * (1 - k) ** 1.4 * (calm ? .7 : .8 + .4 * Math.abs(Math.sin(o.seed + beat * 2.1))), o.wide[0], o.wide[1]); };
const streakOn = o => {
  o.t += dt; if (o.t >= o.life) { o.then?.(o); return false; }
  if (o.tracer) { const l = o.a.distanceTo(o.b); o.pos.copy(o.a).lerp(o.b, Math.min(l, l * o.t / o.life + .2) / l); return true; }
  o.v.multiplyScalar(Math.exp(-o.drag * dt)); o.v.y -= o.fall * dt; o.pos.addScaledVector(o.v, dt); return true;
};
const streakWrite = (o, at, n) => {
  put3(at[0], n, o.pos.x, o.pos.y, o.pos.z); if (o.tracer) { tail.copy(o.a).sub(o.b).normalize().multiplyScalar(Math.min(o.long, o.pos.distanceTo(o.a))).add(o.pos); put3(at[1], n, tail.x, tail.y, tail.z); put4(at[2], n, o.color[0], o.color[1], o.color[2], o.wide); return; }
  const f = Math.min(1, (1 - o.t / o.life) * 1.6); tail.copy(o.pos).addScaledVector(o.v, -o.long); put3(at[1], n, tail.x, tail.y, tail.z); put4(at[2], n, o.color[0] * f, o.color[1] * f * f, o.color[2] * f * f, o.wide);
};
export function stepEffects(time) {
  dt = time; air.value.setRGB(1.5, 1.44, 1.36).multiply(room.tint).multiplyScalar(room.level * .95 * (.18 + .82 * room.dim)); blasts.live.sort(farFirst); puffs.live.sort(farFirst);
  blasts.update(flipOn, blastWrite); puffs.update(flipOn, puffWrite); gunPuffs.update(flipOn, puffWrite); glows.update(glowOn, glowWrite); gunGlows.update(glowOn, glowWrite); streaks.update(streakOn, streakWrite); beams.update(beamOn, beamWrite); arcs.update(arcOn, arcWrite); flames.update(flameOn, flameWrite);
}
// Loose things glance off a ball round the player, so nothing fills the whole view on its way down.
export function keepOff(p, v, r) { const l = p.length(); if (l > r || l < .01) return; const into = p.dot(v) / l; if (into < 0) v.addScaledVector(p, -into * 1.5 / l); p.multiplyScalar(1 + (r - l) / l * .25); }
// The colour of cold mist. It stays blue, however warm the lamps in the room are.
export const frosty = (k = 1) => { const a = air.value, l = (a.r * .32 + a.g * .54 + a.b * .14) * k; return [l * .68 / Math.max(.001, a.r), l * .95 / Math.max(.001, a.g), l * 1.2 / Math.max(.001, a.b)]; };
export { rand, Pool, OVER, put3, put4, air };
