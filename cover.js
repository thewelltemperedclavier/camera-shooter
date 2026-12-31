// The main screen: a wall blown open, a burning city behind it and a soldier in front. The still layers come from
// art-source/breachwall.py, each lit twice: by the fire and by cool light from the room. Put together live, so the fire flickers,
// smoke drifts, sparks fly and the layers shift a little against each other.
import * as THREE from './vendor/three.module.js';
import { renderer, picture, pass, run, calm } from './scene.js';
import { turning } from './view.js';

// Places are in metres on the wall. SPAN: how much of it is seen across the screen, from LEFT; TOP: what is at the upper edge. style.css puts words with the same numbers.
const SPAN = 4.06, LEFT = -2.03, TOP = 2.277;
const u = {
  uWF: { value: null }, uWC: { value: null }, uMF: { value: null }, uMC: { value: null }, uCity: { value: null }, uNoise: { value: null }, uRes: { value: new THREE.Vector2(2, 1) }, uT: { value: 0 }, uFire: { value: 1 }, uFlash: { value: 0 }, uLean: { value: new THREE.Vector2() }, uShow: { value: 1 }, uFar: { value: 0 },
};
const COMMON = `uniform sampler2D uWF, uWC, uMF, uMC, uCity, uNoise; uniform vec2 uRes, uLean; uniform float uT, uFire, uFlash, uShow;
const vec4 WALL = vec4(-2.2, .10, 4.4, 2.5), MAN = vec4(__MAN__);
vec2 onWall(vec2 v) { return vec2(${LEFT.toFixed(3)} + v.x * ${SPAN.toFixed(3)}, ${TOP.toFixed(3)} - (1. - v.y) * ${SPAN.toFixed(3)} * uRes.y / uRes.x); }
vec2 wallAt(vec2 p) { return (p + uLean * .010 - WALL.xy) / WALL.zw; }
vec2 manAt(vec2 p) { return (p + uLean * .050 - MAN.xy) / MAN.zw; }
float within(vec2 q) { vec2 e = step(vec2(0.), q) * step(q, vec2(1.)); return e.x * e.y; }
vec3 lin(vec3 c) { return c * c * (c * .2 + .8); }\n`;
const look = pass(COMMON.replace('__MAN__', '0., 0., 1., 1.') + `
float cloud(vec2 p, float t) { vec2 w = texture2D(uNoise, p * .31 + vec2(t * .006, -t * .011)).rg - .5; return texture2D(uNoise, p * .47 + w * .55 + vec2(t * .010, -t * .030)).r * .62 + texture2D(uNoise, p * 1.35 + w * 1.1 + vec2(-t * .013, -t * .055)).g * .38; }
void main() {
  vec2 p = onWall(vUv); vec3 fire = vec3(1., .43, .12);
  // the city, out of focus, with smoke rolling through it
  vec2 c = (p - uLean * .10 - vec2(-.51, .02)) / 2.7; vec3 far = lin(texture2D(uCity, c).rgb) * 3.1;
  float s = cloud(p * vec2(.8, 1.), uT), thick = smoothstep(.44, .80, s + (p.y - 1.1) * .10), glow = smoothstep(1.9, .2, p.y); far *= .88 + .5 * (uFire - 1.) + uFlash * 1.7;
  far = mix(far, vec3(.050, .034, .036) + fire * (.05 + .30 * glow * glow) * uFire + vec3(.5, .42, .36) * uFlash * .5, thick * .74);
  // the wall
  vec2 w = wallAt(p); vec4 wc = texture2D(uWC, w); vec3 col = far * (1. - wc.a) + (lin(texture2D(uWF, w).rgb) * WF_K * (uFire + uFlash * .8) + lin(wc.rgb) * WC_K) * smoothstep(.02, .30, wc.a); float open = 1. - textureLod(uWC, w, 5.5).a, wide = 1. - textureLod(uWC, w, 7.6).a;
  col += fire * (open * open * .16 + wide * .045) * uFire * (.6 + .8 * thick) + vec3(.9, .75, .6) * open * uFlash * .10;
  // him
  vec2 m = manAt(p); float him = 0.; if (within(m) > .5) { vec4 mc = texture2D(uMC, m); col = col * (1. - mc.a) + (lin(texture2D(uMF, m).rgb) * MF_K * 1.25 * (uFire + uFlash * .7) + lin(mc.rgb) * MC_K * .85) * smoothstep(.02, .30, mc.a); him = mc.a; }
  // the glow of the goggles, and thin smoke in front of everything
  for (int i = 0; i < 4; i++) { vec2 d = p + uLean * .050 - EYE(i); float r = dot(d, d); col += vec3(.55, 1., .92) * 1.5 * exp(-r * 4600.) + vec3(.06, .66, .58) * (.50 * exp(-r * 1100.) + .040 * exp(-r * 50.) + .075 * exp(-d.y * d.y * 9000. - d.x * d.x * 16.)); }
  float mist = smoothstep(.50, .86, cloud(p * vec2(.55, .8) + 3.7, uT * 1.5)) * smoothstep(-1.4, .9, p.x); col = mix(col, (vec3(.030, .032, .034) + fire * wide * .22 * uFire), mist * mix(.34, .10, him));
  // darker where words are, and towards the edges
  col *= mix(1., .34, smoothstep(1.42, .72, p.y) * smoothstep(.10, -1.2, p.x)) * (1. - .50 * smoothstep(.62, 1.25, length((vUv - vec2(.56, .54)) * vec2(1.15, 1.))));
  col *= .9; col = clamp((col * (2.51 * col + .03)) / (col * (2.43 * col + .59) + .14), 0., 1.); col = pow(col, vec3(1. / 2.2));
  col += (fract(sin(dot(gl_FragCoord.xy + fract(uT) * 91., vec2(12.9898, 78.233))) * 43758.5453) - .5) * .022; gl_FragColor = vec4(col * uShow, 1.); }`, u);

// ---- sparks: each one a point that rises out of the hole and is carried into the room, over and over
const N = 130, seed = new Float32Array(N * 4), kind = new Float32Array(N); for (let i = 0; i < N * 4; i++) seed[i] = Math.random(); for (let i = 0; i < N; i++) kind[i] = i < 70 ? 0 : i < 118 ? 1 : 2;      // behind the wall, in front of it, close to the eye
const dots = new THREE.BufferGeometry(); dots.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3)); dots.setAttribute('seed', new THREE.BufferAttribute(seed, 4)); dots.setAttribute('kind', new THREE.BufferAttribute(kind, 1));
const sparks = new THREE.Points(dots, new THREE.ShaderMaterial({ uniforms: u, depthTest: false, depthWrite: false, transparent: true, blending: THREE.AdditiveBlending,
  vertexShader: `attribute vec4 seed; attribute float kind; uniform float uT; uniform vec2 uRes, uLean; varying vec3 vC; varying float vBack; varying vec2 vP; varying float vSoft;
void main() {
  float T = mix(3.2, 7.5, seed.x) * (kind > 1.5 ? 1.5 : 1.), k = fract(uT / T + seed.y), n = floor(uT / T + seed.y), r = fract(sin(n * 12.9 + seed.z * 78.2) * 43758.5); vBack = 1. - step(.5, kind);
  vec2 p = kind < .5 ? vec2(mix(.05, 1.65, r), mix(-.1, 1.4, seed.w)) : kind < 1.5 ? vec2(mix(.2, 1.5, r), mix(.2, 1.3, seed.w)) : vec2(mix(-.8, 2.2, r), mix(-.2, 1.0, seed.w));
  p += vec2(mix(-.25, -1.35, seed.z) * (kind < .5 ? .45 : 1.) * k, mix(.7, 1.7, seed.x) * k) + vec2(sin(uT * mix(1.1, 2.6, seed.w) + seed.y * 40.), cos(uT * mix(.9, 2.1, seed.z) + seed.x * 40.)) * .055 * (.4 + k); p += uLean * (kind < .5 ? -.05 : kind < 1.5 ? .07 : .16); vP = p;
  float s = (kind < .5 ? mix(.0045, .0085, seed.z) : kind < 1.5 ? mix(.006, .012, seed.z) : mix(.03, .07, seed.z)); gl_PointSize = max(2., s / ${SPAN.toFixed(3)} * uRes.x * 2.2); vSoft = kind > 1.5 ? 1. : 0.;
  float on = smoothstep(0., .08, k) * smoothstep(1., .55, k) * (.65 + .35 * sin(uT * mix(9., 23., seed.w) + seed.x * 60.)); vC = mix(vec3(1., .34, .07), vec3(1., .66, .28), seed.y) * on * (kind > 1.5 ? .13 : 1.25);
  gl_Position = vec4((p.x - ${LEFT.toFixed(3)}) / ${SPAN.toFixed(3)} * 2. - 1., 1. - (${TOP.toFixed(3)} - p.y) / ${SPAN.toFixed(3)} * uRes.x / uRes.y * 2., 0., 1.); }`,
  fragmentShader: '' }));
sparks.frustumCulled = false; const eye = new THREE.Camera();

// Soft shapeless noise that repeats, for the smoke.
function clouds() {
  const n = 128, out = new Uint8Array(n * n * 4); for (let c = 0; c < 2; c++) { const sum = new Float32Array(n * n); for (let o = 0, g = 4, a = 1; o < 5; o++, g *= 2, a *= .55) { const v = Float32Array.from({ length: g * g }, Math.random), at = (x, y) => v[(y % g) * g + x % g], ease = t => t * t * (3 - 2 * t); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const X = x / n * g, Y = y / n * g, i = X | 0, j = Y | 0, fx = ease(X - i), fy = ease(Y - j); sum[y * n + x] += a * ((at(i, j) * (1 - fx) + at(i + 1, j) * fx) * (1 - fy) + (at(i, j + 1) * (1 - fx) + at(i + 1, j + 1) * fx) * fy); } } let lo = 9, hi = 0; for (const s of sum) { lo = Math.min(lo, s); hi = Math.max(hi, s); } sum.forEach((s, i) => { out[i * 4 + c] = (s - lo) / (hi - lo) * 255; out[i * 4 + 3] = 255; }); }
  const t = new THREE.DataTexture(out, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
}

const LAYERS = { uWF: 'cover_wall_fire', uWC: 'cover_wall_cool', uMF: 'cover_man_fire', uMC: 'cover_man_cool', uCity: 'cover_city' }; let coming = null, info = null;
export let here = false;      // the pictures are on the graphics chip
export function load() {
  return coming ??= (async () => {
    info ??= await (await fetch(new URL('art/cover.json', document.baseURI))).json(); if (!sparks.material.fragmentShader) prepare();
    await Promise.all(Object.entries(LAYERS).map(async ([k, name]) => { u[k].value = await picture(name); })); u.uNoise.value ??= clouds(); here = true;
  })().catch(e => { coming = null; throw e; });
}
// The numbers that go with the pictures: how bright each layer is, where he stands and where his goggles are.
function prepare() {
  const f = v => v.toFixed(4), man = info.man.map(f).join(', '), eyes = info.eyes.map(([x, z], i) => `i == ${i} ? vec2(${f(x)}, ${f(z)}) : `).join('') + 'vec2(0.)', common = COMMON.replace('__MAN__', man);
  look.fragmentShader = look.fragmentShader.replace('vec4(0., 0., 1., 1.)', `vec4(${man})`).replace('EYE(i)', `(${eyes})`).replace('WF_K', f(info.wall_fire)).replace('WC_K', f(info.wall_cool)).replace('MF_K', f(info.man_fire)).replace('MC_K', f(info.man_cool)); look.needsUpdate = true;
  sparks.material.fragmentShader = common + `varying vec3 vC; varying float vBack, vSoft; varying vec2 vP;
void main() { vec2 d = gl_PointCoord - .5; float r = dot(d, d) * 4.; if (r > 1.) discard; float a = vSoft > .5 ? (1. - r) * (.6 + .4 * r) : exp(-r * 5.) - .0067; if (vBack > .5) { vec2 m = manAt(vP); a *= (1. - texture2D(uWC, wallAt(vP)).a) * (1. - within(m) * texture2D(uMC, m).a); } gl_FragColor = vec4(vC * a * uShow, 1.); }`; sparks.material.needsUpdate = true;
}
// Gives the pictures' memory back while a round is played. They come again from the phone's own store.
export function leave() { if (!here) return; here = false; coming = null; for (const k in LAYERS) { u[k].value?.dispose(); u[k].value = null; } }

let W = 0, H = 0, flashIn = 3, flash = 0, leanX = 0, leanY = 0, t = 0;
export const forget = () => { W = 0; };      // something else has set the size of the canvas
export function draw(w, h, dt) {
  const dots_ = Math.min(devicePixelRatio, 2.5), a = Math.round(w * dots_), b = Math.round(h * dots_); if (a !== W || b !== H) { W = a; H = b; renderer.setPixelRatio(1); renderer.setSize(W, H, false); renderer.domElement.style.width = renderer.domElement.style.height = ''; u.uRes.value.set(W, H); }
  const s = calm ? .25 : 1; t += dt * s; u.uT.value = t;
  if (!calm && (flashIn -= dt) < 0) { flashIn = 5 + Math.random() * 9; flash = .35 + Math.random() * .65; } flash *= Math.exp(-dt * 5.5); u.uFlash.value = flash * (.75 + .25 * Math.sin(t * 61));
  u.uFire.value = 1 + (calm ? 0 : .11 * Math.sin(t * 7.3) * Math.sin(t * 3.1 + 1) + .07 * Math.sin(t * 13.7 + 2) * Math.sin(t * 5.3) + .05 * Math.sin(t * 29));
  leanX += (Math.max(-1.6, Math.min(1.6, -turning.x * .9)) - leanX * .7) * dt; leanY += (Math.max(-1, Math.min(1, turning.y * .6)) - leanY * .7) * dt; u.uLean.value.set(Math.sin(t * .23) * .55 + leanX, Math.sin(t * .31 + 1) * .22 + leanY);
  run(look, null); renderer.setRenderTarget(null); renderer.render(sparks, eye);
}
