// Everything on the display that moves while playing: crosshair, hit marks, people's frames, arrows, the buttons, health, radar.
// The buttons are glass set in metal: the room shows through them, bent, and the metal reflects the real room. The pictures on them are part
// of the page (index.html), so they stay sharp. All of this is drawn with the game's own picture. Moving parts of the web page itself for every picture costs a phone far more time.
import * as THREE from './vendor/three.module.js';
import { renderer, calm, light, room, ROOM_GLSL } from './scene.js';
import { onScreen, view, GRADE, last, shown as picture } from './film.js';
import { size as page, WIDE } from './view.js';
import { SWEEP } from './world.js';

const MAX = 220, box = new Float32Array(MAX * 4), form = new Float32Array(MAX * 4), ink = new Float32Array(MAX * 4); let n = 0;
const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
const slots = [['iBox', box], ['iForm', form], ['iInk', ink]].map(([k, a]) => { const b = new THREE.InstancedBufferAttribute(a, 4); b.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, b); return b; });
const uView = { value: new THREE.Vector2(1, 1) }, uPx = { value: .5 }, uDay = { value: 1 };
const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { ...last, ...light, uSpan: picture.uSpan, uView, uPx, uDay }, transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
  vertexShader: `attribute vec4 iBox, iForm, iInk; uniform vec2 uView; varying vec2 vP, vHalf, vAt; varying vec3 vForm; varying vec4 vInk;
void main() { float c = cos(iForm.x), s = sin(iForm.x); vHalf = iBox.zw; vP = position.xy * (iBox.zw + (iForm.y > 9.5 ? 7. : 2.5)); vec2 at = iBox.xy + mat2(c, s, -s, c) * vP; vAt = at; vForm = iForm.yzw; vInk = iInk; gl_Position = vec4(at.x / uView.x * 2. - 1., 1. - at.y / uView.y * 2., 0., 1.); }`,
  fragmentShader: GRADE + ROOM_GLSL + `varying vec2 vP, vHalf, vAt; varying vec3 vForm; varying vec4 vInk; uniform float uPx, uDay; uniform vec2 uSpan, uView;
float on(float d) { return clamp(.5 - d / uPx, 0., 1.); }
float rect(vec2 p, vec2 h) { vec2 d = abs(p) - h; return max(d.x, d.y); }
vec4 over(vec4 a, vec4 b) { return a + b * (1. - a.a); }
vec4 flat_(vec3 c, float a) { return vec4(c * a, a); }
// ---- glass and metal, in light rather than screen colours
const vec3 SUN = vec3(-.48, .7, .53);      // some light always comes from the upper left, so the buttons can be seen in a dark room
vec3 behind(vec2 at) { return texture2D(t, vec2(at.x / uView.x, 1. - at.y / uView.y)).rgb; }
vec3 through(vec2 at, float s) { return min((behind(at) * 2. + behind(at + vec2(s, .4 * s)) + behind(at + vec2(-.4 * s, s)) + behind(at - vec2(s, .4 * s)) + behind(at + vec2(.4 * s, -s))) / 6. + texture2D(b, vec2(at.x / uView.x, 1. - at.y / uView.y)).rgb * uBloom, vec3(2.5)); }
vec3 metal(vec3 n, vec3 v, float rough) { float d = max(dot(n, SUN), 0.); return min(roomShine(v, n, rough), vec3(2.)) * vec3(.5, .51, .54) + (vec3(.2, .207, .22) * (.1 + 1.1 * d * d) + vec3(1., .97, .92) * pow(max(dot(n, normalize(SUN + v)), 0.), 34.) * .8) * uDay; }
vec3 smoke(float up) { return vec3(.27, .285, .29) * (1. + .3 * up); }
// a round button. sunk: how far it is pressed in; well: a groove for a ring of light; zoom: how much larger things look through it; lit: light from inside
vec4 button(vec2 p, float R, float sunk, float well, float zoom, vec3 ink, float lit) {
  float r = length(p), w = clamp(R * .092, 2.8, 5.), ri = R - w; if (r > R + 6.5) return vec4(0.);
  vec2 o = p / max(r, .01), d = o * vec2(1., -1.); vec3 v = normalize(vec3((vAt / uView * 2. - 1.) * vec2(-1., 1.) * uSpan, 1.)), c = vec3(0.);
  if (r < ri + uPx) {
    float q = min(r / ri, 1.), k = q * q * q * q * q; c = through(vAt - p + p * mix(1. / zoom, 1.24, k), 1.3 + 2.4 * k) * smoke(-p.y / R);
    c *= 1. - .5 * well * on(abs(r - ri + 4.1) - 3.2); c *= 1. - (.5 + .2 * sunk) * smoothstep(ri - 7. - 7. * sunk, ri + 2., length(p + vec2(-.57, -.82) * (2.5 + 2. * sunk)));
    c += ink * lit * (.05 + .42 * exp(-5. * q * q) + .3 * k);
    if (q > .5) c += roomShine(v, normalize(vec3(d * q * .8, 1.)), .12) * .43 * (k * q - .0156);
    float arc = smoothstep(.72, .87, q) * (1. - smoothstep(.9, .985, q)), s = dot(d, normalize(SUN.xy)); c += vec3(.92, .96, 1.) * arc * (pow(max(s, 0.), 4.) * .62 + pow(max(-s, 0.), 9.) * .2) * uDay * (1. - .5 * sunk); }
  if (r > ri - uPx) {
    float x = clamp((r - ri) / w, 0., 1.); vec3 n = normalize(vec3(d * 1.5 * (smoothstep(.5, 1., x) - 1. + smoothstep(0., .42, x)), 1.)), m = metal(n, v, .26) * (.55 + .45 * smoothstep(1., .82, x));
    float a = abs(fract(atan(p.y, p.x) / 1.5707963 + 1.) - .5) * 1.5707963 * r; m *= 1. - .75 * on(a - .55) * on(abs(x - .5) - .3); m += ink * lit * .55 * (1. - smoothstep(0., .5, x));
    c = mix(c, m, clamp(.5 + (r - ri) / uPx, 0., 1.)); }
  return over(vec4(graded(c, outward(vec2(vAt.x / uView.x, 1. - vAt.y / uView.y))), 1.) * on(r - R), vec4(0., 0., 0., .5 * exp(-max(r - R, 0.) * .75) * smoothstep(6.5, 4., r - R))); }
// a flat one for a gun, two of its corners cut. mine: this gun is in the player's hands; left: how full it is
vec4 tile(vec2 p, vec2 h, float mine, float left, vec3 ink) {
  float x = abs(p.x) - h.x, y = abs(p.y) - h.y, z = (abs(p.x + p.y) - h.x - h.y + 9.) * .7071, d = max(max(x, y), z), w = 1.1; if (d > 5.) return vec4(0.);
  vec2 o = z > max(x, y) ? vec2(.7071) * sign(p.x + p.y) : x > y ? vec2(sign(p.x), 0.) : vec2(0., sign(p.y)); float e = smoothstep(-10. - w, -w, d), up = -p.y / h.y; vec3 v = normalize(vec3((vAt / uView * 2. - 1.) * vec2(-1., 1.) * uSpan, 1.)), c;
  c = through(vAt + o * e * e * 5., 2.) * smoke(up); c = mix(c, c * .6 + ink * (.035 + .15 * pow(max(-up, 0.), 1.5) + .1 * e * e), mine);
  if (e > .3) c += roomShine(v, normalize(vec3(o * vec2(1., -1.) * e * .8, 1.)), .14) * .25 * (e * e * e * e - .0081); c += vec3(.92, .96, 1.) * .035 * uDay * smoothstep(.2, 1., up);
  vec2 q = p - vec2(-2.5, h.y - 5.); float l = h.x - 9.5, bar = on(rect(q, vec2(l, 1.))); c = mix(c, q.x + l < left * 2. * l ? ink * (.8 + .5 * mine) : c * .45 + .02, bar);
  if (d > -w - uPx) { vec3 m = metal(normalize(vec3(o * vec2(1., -1.) * .8, 1.)), v, .3); m = mix(mix(m, vec3(.3, .31, .31) * (.35 + .65 * uDay), .55), ink * 1.1 + .05, mine); c = mix(c, m, clamp(.5 + (d + w) / uPx, 0., 1.)); }
  return over(vec4(graded(c, outward(vec2(vAt.x / uView.x, 1. - vAt.y / uView.y))), 1.) * on(d), vec4(0., 0., 0., .38 * exp(-max(d, 0.) * .8) * smoothstep(5., 3., d))); }
void main() {
  vec2 p = vP; float kind = vForm.x, a = vForm.y, b = vForm.z, r = length(p); vec4 c = vec4(0.);
  if (kind > 9.5) { vec3 ink = pow(vInk.rgb, vec3(2.2)); c = kind < 10.5 ? button(p, vHalf.x, a > 1.5 ? a - 2. : a, step(1.5, a), b, ink, vInk.a - 1.) : tile(p, vHalf, a, b, ink); }
  else if (kind < .5) { float d = rect(p, vHalf); c = over(flat_(vInk.rgb, on(d)), vec4(0., 0., 0., .42 * on(d - 1.))) * vInk.a; }                                   // a bar with a dark edge
  else if (kind < 1.5) { float d = r - vHalf.x; c = over(flat_(vInk.rgb, on(d)), vec4(0., 0., 0., b * on(d - 1.))) * vInk.a; }                                  // a dot
  else if (kind < 2.5) { vec2 q = abs(p), k = vHalf - q; float d = max(max(rect(p, vHalf), min(k.x, k.y) - 2.), max(k.x, k.y) - a); c = over(flat_(vInk.rgb, on(d)), vec4(0., 0., 0., .3 * on(d - 1.))) * vInk.a; }      // four corners of a frame
  else if (kind < 3.5) { vec2 q = vec2(abs(p.x), p.y); float h = vHalf.y, w = vHalf.x; float d = max(dot(q - vec2(0., -h), normalize(vec2(2. * h, -w))), dot(q - vec2(0., h * a), normalize(vec2(-h * (1. - a), w)))); c = over(flat_(vInk.rgb, on(d)), vec4(0., 0., 0., .35 * on(d - 1.))) * vInk.a; }      // an arrow head
  else if (kind < 4.5) { vec2 q = p + vec2(0., -a); float k = length(q), t = abs(atan(q.x, -q.y)) / b, w = vHalf.y * (1. - t * t); c = flat_(vInk.rgb, on(abs(k - a) - max(0., w)) * step(t, 1.)) * vInk.a; }      // a bow pointing at where a hit came from
  else if (kind < 5.5) { float t = atan(p.x, -p.y) / 6.2831853; t = fract(t + 1.); float i = floor(t * a), f = fract(t * a), R = vHalf.x - 2.6, d = max(abs(r - R) - 2., (abs(f - .5) - .5) * 6.2831853 * R / a + 1.1), lit = step(i + .5, b); c = flat_(mix(vInk.rgb, vec3(1.), .06 * lit), on(d) * mix(.2, 1., lit)) * vInk.a; c.rgb += vInk.rgb * vInk.rgb * lit * vInk.a * .42 * (1. - on(d)) * exp(-max(d, 0.) * .5) * smoothstep(5., 2.5, abs(r - R)); }      // a ring of a ticks, b of them lit
  else if (kind < 6.5) { float t = fract(atan(p.x, -p.y) / 6.2831853 + 1.), R = vHalf.x - 2.6, d = a > 0. ? abs(r - vHalf.x) - a : abs(r - R) - 1.5; float cut = a > 0. ? step(.09, abs(fract(t * 4. + .5) - .5)) : 1.; c = over(flat_(vInk.rgb, on(d) * step(t, b) * cut), vec4(0., 0., 0., a > 0. ? .3 * on(d - 1.) * cut * step(t, b) : 0.)) * vInk.a; }      // a ring that fills up; with a line width in a it is a broken circle
  else if (kind < 7.5) { float R = vHalf.x - 4.7, t = atan(p.x, -p.y), k = clamp(r / R, 0., 1.); c = vec4(vec3(.043, .063, .059) * .22, .22) * on(r - R); float cone = clamp((b - abs(t)) * max(r, 1.) / uPx + .5, 0., 1.) * on(r - R); c = over(flat_(vInk.rgb, cone * mix(.42, .08, k)), c);
    c = over(flat_(vInk.rgb, .25 * on(abs(r - R * .5) - .35)), c); c = over(flat_(vInk.rgb, .82 * on(abs(r - R) - .5)), c); float s = (t - a) / .26179939, i = floor(s + .5), w = abs(s - i) * .26179939 * r, big = step(abs(mod(i + .5, 6.) - .5), .1); c = over(flat_(mix(vInk.rgb, vec3(.92, 1., .98), big), mix(.56, 1., big) * on(max(w - .5, abs(r - R + mix(1.5, 0., big)) - mix(1.5, 3., big)))), c); }      // the radar's dial
  else if (kind > 8.5) { float R = vHalf.x - 4.7, shut = -p.y * ${Math.sin(WIDE).toFixed(4)} - abs(p.x) * ${Math.cos(WIDE).toFixed(4)}; c = over(flat_(vInk.rgb, .6 * on(abs(shut) - .5) * on(r - R)), vec4(vec3(.043, .063, .059) * .62, .62) * on(r - R) * on(shut)) * vInk.a; }      // the part of the radar nothing comes from
  else { p.x += p.y * .2493; float d = rect(p, vHalf), full = step(vHalf.y - p.y, a * vHalf.y * 2.); c = mix(vec4(0., 0., 0., .5), vec4(vInk.rgb * (.86 - .16 * p.y / vHalf.y + .1 * on(p.y + vHalf.y - 1.5)), 1.), full) * on(d) * vInk.a; c.rgb += vInk.rgb * vInk.rgb * full * vInk.a * .2 * (1. - on(d)) * exp(-max(d, 0.) * .9); c.a += .3 * (1. - on(d)) * exp(-max(d, 0.) * 1.4); }      // one piece of the health bar
  if (c.a < .003) discard; gl_FragColor = c; }` }));
mesh.frustumCulled = false; const scene = new THREE.Scene(), eye = new THREE.Camera(); scene.add(mesh); scene.matrixWorldAutoUpdate = false;

export const color = h => { if (typeof h === 'string') h = parseInt(h.slice(1), 16); return [(h >> 16 & 255) / 255, (h >> 8 & 255) / 255, (h & 255) / 255]; };
export const INK = { white: color(0xffffff), signal: color(0xef6a26), amber: color(0xffc27a), harm: color(0xff4530), glass: color(0xa9dcd6), dark: color(0x0b0f0e), gift: color(0x7dffc4), volt: color(0xa79bff) };      // gift: what one of them has left behind, whatever it is
const [BAR, DOT, FRAME, ARROW, BOW, TICKS, FILL, DIAL, PIP, SHUT, BUTTON, TILE] = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
function put(kind, x, y, hw, hh, turn, a, b, c, alpha = 1) { if (n >= MAX || alpha <= 0) return; const i = n++ * 4; box[i] = x; box[i + 1] = y; box[i + 2] = hw; box[i + 3] = hh; form[i] = turn; form[i + 1] = kind; form[i + 2] = a; form[i + 3] = b; ink[i] = c[0]; ink[i + 1] = c[1]; ink[i + 2] = c[2]; ink[i + 3] = alpha; }

// ---- where things go. Read from the page once, whenever its size changes.
const $ = id => document.getElementById(id), spot = id => { const e = $(id); return { x: e.offsetLeft + e.offsetWidth / 2, y: e.offsetTop + e.offsetHeight / 2, r: e.offsetWidth / 2, h: e.offsetHeight }; }; let at = {};
export function layout() { for (const k of ['radar', 'fire', 'aim', 'reload', 'strike', 'hp', 'twice', 'hot', 'vest', 'status', 'quit']) at[k] = spot(k); { const l = $('guns').offsetLeft, t = $('guns').offsetTop; at.guns = [...$('guns').children].map(b => ({ x: l + b.offsetLeft + b.offsetWidth / 2, y: t + b.offsetTop + b.offsetHeight / 2, w: b.offsetWidth / 2, h: b.offsetHeight / 2 })); } for (const k of ['hp', 'twice', 'hot', 'vest']) { at[k].x += $('vital').offsetLeft; at[k].y += $('vital').offsetTop; } at.done = at.fire.r > 0; }
export const laidOut = () => at.done;

// ---- short-lived marks
const mark = { t: 9, life: .2, kind: '' }, blow = { t: 9, angle: 0 }; let sight = 1;
export function hitMark(kind) { mark.t = 0; mark.kind = kind; mark.life = kind === 'kill' ? .48 : .21; }
export function struck(angle) { blow.t = 0; blow.angle = angle; }
export function clear() { mark.t = blow.t = fell = 9; stood = 0; sight = 1; }

// The gunship: how much is left of it, and where to shoot once it opens up.
const p = new THREE.Vector3(); let shown = 1;
function boss(b, W, H, t) {
  const x = W / 2, y = at.status.y + at.status.h / 2 + 9, w = Math.min(130, W * .17), k = Math.max(0, b.hp / b.full), open = b.open > .5 && b.act !== 'dying'; shown = k > shown ? k : shown + (k - shown) * .08; put(BAR, x, y, w, 4.5, 0, 0, 0, INK.dark, .62); put(BAR, x - w + w * shown, y, w * shown, 4.5, 0, 0, 0, INK.white, .75); put(BAR, x - w + w * k, y, w * k, 4.5, 0, 0, 0, open ? INK.amber : INK.harm);
  if (!open) return; b.coreAt(p); onScreen(p, p); if (p.z < 0) return; const r = Math.max(20, .42 / p.z / view.y / 2 * H) * (calm ? 1 : 1 + .06 * Math.sin(t * 11)); put(FRAME, p.x * W, (1 - p.y) * H, r, r, Math.PI / 4, r * .5, 0, INK.amber);
}

// Those of this wave or round: a stroke for each, faint once it has been stopped. More than 20 stand in two rows.
let fell = 9, stood = 0;
function tally(s, W, dt) {
  const rows = s.size > 20 ? 2 : 1, each = Math.ceil(s.size / rows), y = at.status.y - at.status.h / 2 + (s.words ? 31 : 11), gap = Math.min(10, 190 / each); if (s.left < stood) fell = 0; stood = s.left; fell += dt;
  for (let i = 0; i < s.size; i++) { const on = i < s.left, now = i === s.left && fell < .5 && !calm, k = now ? 1 + 1.4 * (1 - fell / .5) : 1, r = i / each | 0, many = r ? s.size - each : each; put(BAR, W / 2 + (i - r * each - (many - 1) / 2) * gap, y + r * 15, 1.7 * k, (on ? 7 : 5) * k / rows ** .3, .14, 0, 0, now ? INK.amber : s.last ? INK.harm : INK.white, on ? .95 : now ? 1 - fell : .26); }
}
// s: see game.js, `display`
const soft = {}; let kick = 0; function ease(k, on, dt) { const to = on ? 1 : 0, v = soft[k] ?? to; return soft[k] = v + (to - v) * (1 - Math.exp(-dt * (to > v ? 30 : 13))); }
export function draw(s, dt) {
  n = 0; const W = page.w, H = page.h, x = W / 2, y = H / 2; uView.value.set(W, H); uPx.value = W / renderer.domElement.width;
  for (const p of s.people) { const c = p.down ? INK.signal : INK.white, k = p.down ? .45 : .9; put(FRAME, p.x, p.y, p.w, p.h, 0, 15, 0, c, k); if (!p.down) { put(BAR, p.x, p.y - p.h - 11, 32, 2.5, 0, 0, 0, INK.dark, .6); put(BAR, p.x - 32 + 32 * p.hp, p.y - p.h - 11, 32 * p.hp, 2.5, 0, 0, 0, INK.signal, 1); } }
  // crosshair, one for each gun, gone while looking through the sight or changing guns
  sight += ((s.aiming || s.away > .3 ? 0 : 1) - sight) * (1 - Math.exp(-dt * 22)); const c = s.gift ? INK.gift : s.on ? INK.signal : INK.white, o = 6 + s.spread + 5.5, bar = (dx, dy, w, h, turn = 0) => put(BAR, x + dx, y + dy, w, h, turn, 0, 0, c, sight); put(DOT, x, y, 1.6, 1.6, 0, 0, .42, c, sight);
  if (s.arm === 1) { const R = s.cone / view.y * H / 2 + s.spread * .8; put(FILL, x, y, R, R, 0, 1.1, 1, c, sight); }                                             // as wide as the pellets spread
  else if (s.arm === 2) { bar(-o - 3, 0, 8, .8); bar(o + 3, 0, 8, .8); bar(0, o + 1, .8, 6); if (s.wait > 0) put(BAR, x - 24 * s.wait, y + 26, 24 * (1 - s.wait), 1.4, 0, 0, 0, INK.glass, sight * .9); }      // a line that fills up as it charges
  else if (s.arm === 3) { bar(-o - 1, 3, 6.5, 1, -.62); bar(o + 1, 3, 6.5, 1, .62); bar(0, 16 + s.spread, 5, .9); bar(0, 23 + s.spread, 3.4, .9); }                                              // a roof, with marks below
  else if (s.arm === 4) { const R = s.cone / view.y * H / 2 * .62 + s.spread; for (let i = 0; i < 3; i++) { const t = i * 2.0944; put(BOW, x + Math.sin(t) * R, y - Math.cos(t) * R, R * .5, 1.5, t, R, .42, c, sight); } }                       // three arcs: whoever is in here is found
  else if (s.arm === 5) for (let i = 0; i < 6; i++) { const t = i * 1.0472, r = o - 1; put(BAR, x + Math.sin(t) * r, y - Math.cos(t) * r, .9, 4.4, t, 0, 0, c, sight); }                                        // like a snowflake
  else if (s.arm === 6) { const r = Math.max(13, s.cone / view.y * H / 2) + s.spread * .7; for (let i = 0; i < 4; i++) { const t = Math.PI / 4 + i * Math.PI / 2; put(BAR, x + Math.sin(t) * r, y - Math.cos(t) * r, 1, 5.5, t, 0, 0, c, sight); put(BOW, x + Math.sin(t) * (r + 5), y - Math.cos(t) * (r + 5), 7, 1.1, t, r + 5, .2, c, sight); } }      // as wide as its shots stray
  else if (s.arm === 7) { const r = o + 5 - (s.wait > 0 ? 7 * s.wait : 0); for (let i = 0; i < 3; i++) { const t = i * 2.0944; put(ARROW, x + Math.sin(t) * r, y - Math.cos(t) * r, 5.5, 4.2, t + Math.PI, .25, 0, c, sight); } }      // everything goes to the middle
  else if (s.arm === 8) { bar(-o - 4, 0, 9, .9); bar(o + 4, 0, 9, .9); for (const k of [-1, 1]) for (let i = 0; i < 3; i++) bar(k * (o - 2 + i * 5.5), 3.1, .9, 2.6, k * .5); }                   // the edge of a saw
  else { bar(-o, 0, 5.5, 1); bar(o, 0, 5.5, 1); bar(0, -o, 1, 5.5); bar(0, o, 1, 5.5); }
  mark.t += dt; if (mark.t < mark.life) { const k = mark.t / mark.life, big = calm ? 1 : 1 + .5 * Math.max(0, 1 - k / .14), a = k < .7 ? 1 : (1 - k) / .3, col = mark.kind === 'kill' ? INK.harm : mark.kind === 'head' ? INK.amber : mark.kind === 'weak' ? INK.glass : INK.white, w = mark.kind === 'kill' ? 2 : mark.kind === 'weak' ? .7 : mark.kind ? 1.6 : 1.2; for (let i = 0; i < 4; i++) { const t = Math.PI / 4 + i * Math.PI / 2, d = 16.7 * big; put(BAR, x + Math.cos(t) * d, y + Math.sin(t) * d, 7.5 * big, w, t, 0, 0, col, a); } }
  if (s.boss) boss(s.boss, W, H, s.t); else if (s.left) tally(s, W, dt); const far = Math.min(180, H * .37); blow.t += dt; if (blow.t < 1.1) { const t = blow.angle, R = far; put(BOW, x + Math.sin(t) * R, y - Math.cos(t) * R, 72, 7, t, R, .42, INK.harm, 1 - blow.t / 1.1); }
  for (const d of s.contacts) if (d.edge !== null) put(ARROW, x + Math.sin(d.edge) * far, y - Math.cos(d.edge) * far, 17, 7.5, d.edge, .24, 0, d.hot ? (calm || s.t * 11 % 2 < 1 ? INK.harm : INK.white) : INK.signal, d.alpha); for (const d of s.gifts) if (d.edge !== null) put(ARROW, x + Math.sin(d.edge) * far, y - Math.cos(d.edge) * far, 17, 7.5, d.edge, .24, 0, INK.gift, 1);
  // the buttons. `ease` lets each of them move and light up softly
  uDay.value = Math.max(.12, Math.min(1, .25 + room.level * .75) * room.dim); const f = at.fire, r = at.reload, a = at.aim, k = at.strike, beat = calm ? .7 : .5 + .5 * Math.sin(s.t * 7), own = s.inks[s.arm]; kick = s.firing || s.shot < .12 ? 1 : kick * Math.exp(-dt * 9); const low = s.rounds <= s.low;
  put(BUTTON, f.x, f.y, f.r, f.r, 0, 2 + ease('fire', s.firing, dt), 1, own, 1 + ease('fired', s.firing, dt) * .8 + kick * .5 * Math.exp(-s.shot * 22)); put(TICKS, f.x, f.y, f.r - 5.6, f.r - 5.6, 0, s.mag, s.rounds, low ? INK.harm : own, 1);
  put(BUTTON, r.x, r.y, r.r, r.r, 0, 2 + ease('reload', s.reloading, dt), 1, low ? INK.harm : own, 1 + (s.need ? .35 + .65 * beat : 0)); if (s.reloading) put(FILL, r.x, r.y, r.r - 4, r.r - 4, 0, 0, s.reloading, own); else if (s.need) put(FILL, r.x, r.y, r.r - 4, r.r - 4, 0, 0, 1, INK.harm, .45 + .55 * beat);
  put(BUTTON, a.x, a.y, a.r, a.r, 0, ease('aim', s.aiming, dt), 1.55, INK.glass, 1 + ease('aimed', s.aiming, dt) * .7);
  put(BUTTON, k.x, k.y, k.r, k.r, 0, 2, 1, INK.signal, 1 + (s.strike ? .45 + .75 * beat : 0)); put(TICKS, k.x, k.y, k.r - 4, k.r - 4, 0, s.strikeOf, s.strike ? s.strikeOf : s.strikeAt, s.strike ? INK.signal : INK.white, 1);
  put(BUTTON, at.quit.x, at.quit.y, 17, 17, 0, 0, 1, INK.white, 1); at.guns.forEach((q, k) => { const i = s.carried[k]; put(TILE, q.x, q.y, q.w, q.h, 0, Math.max(ease('gun' + k, i === s.next, dt), s.hint && !calm ? .5 + .5 * Math.sin(s.t * 9) : s.hint ? .6 : 0), s.ammo[i] / s.mags[i], s.ammo[i] ? s.inks[i] : INK.harm); });
  for (let i = 0; i < s.full / 20; i++) put(PIP, at.hp.x - at.hp.r + 7.5 + i * 18, at.hp.y, 7.5, at.hp.h / 2, 0, Math.max(0, Math.min(1, s.health / 20 - i)), 0, s.health < 35 ? INK.harm : INK.white);
  for (const k of ['twice', 'hot']) { const left = s.gifted[k] / s.lasts[k].lasts, e = at[k]; if (!(left > 0)) continue; const ink = k === 'hot' ? INK.harm : INK.amber; put(BUTTON, e.x, e.y, e.r, e.r, 0, 0, 1, ink, 1.45); put(FILL, e.x, e.y, e.r - 3.4, e.r - 3.4, 0, 0, left, ink, calm || left > .22 || s.t * 4 % 1 < .6 ? 1 : .35); }      // what is at work, and for how much longer
  if (s.vest >= 0) { const e = at.vest, full = s.vest === 1; put(BUTTON, e.x, e.y, e.r, e.r, 0, 0, 1, INK.volt, full ? 1.45 : 1); put(FILL, e.x, e.y, e.r - 3.4, e.r - 3.4, 0, 0, s.vest, full ? INK.volt : INK.white, full ? 1 : .55); }      // the shock vest, and how far it is charged
  // radar: the player in the middle, always facing up. The rim turns with the phone, like a compass.
  const q = at.radar, R = q.r - 4.7, REACH = s.reach; put(BUTTON, q.x, q.y, q.r, q.r, 0, 0, 1, INK.glass, 1); put(DIAL, q.x, q.y, q.r, q.r, 0, s.yaw, s.sees, INK.glass); if (s.front !== null) put(SHUT, q.x, q.y, q.r, q.r, s.front, 0, 0, INK.glass); const blip = (o, h, w, turn, c, alpha) => { const d = Math.min(1, o.dist / REACH) * (R - 4); put(turn === null ? DOT : BAR, q.x + Math.sin(o.angle) * d, q.y - Math.cos(o.angle) * d, h, turn === null ? h : w, turn ?? 0, 0, .3, c, alpha); };
  if (s.sonar !== null && s.sonar < SWEEP * 1.25) { const k = s.sonar / SWEEP, r = Math.min(1, k) * (R - 3); put(FILL, q.x, q.y, r + 1, r + 1, 0, 0, 1, INK.glass, k < 1 ? .85 : .85 - (k - 1) * 3.4); }      // in the dark it only looks now and then
  for (const p of s.people) blip(p, 2, 2, 0, INK.white, p.down ? .35 : 1); for (const d of s.contacts) { if (d.hot) blip(d, 5.6 + Math.sin(s.t * 14) * .8, 0, null, INK.harm, .45); blip(d, 3, 3, Math.PI / 4, d.hot ? INK.harm : INK.signal, d.alpha); } for (const d of s.gifts) { const l = Math.min(1, d.dist / REACH) * (R - 6), e = 5.8 + (calm ? 0 : .7 * Math.sin(s.t * 6)); put(FILL, q.x + Math.sin(d.angle) * l, q.y - Math.cos(d.angle) * l, e, e, 0, 0, 1, INK.gift); } for (const d of s.incoming) blip(d, 1.7, 0, null, INK.amber, 1); put(ARROW, q.x, q.y, 3.4, 4, 0, .3, 0, INK.white);
  if (s.scan) for (let i = 0; i < 24; i++) { const w = (i + .5) / 24 * Math.PI * 2 - Math.PI + s.yaw, o = R * .82; if (s.front !== null && Math.cos(w - s.front) < Math.cos(WIDE)) continue; put(BAR, q.x + Math.sin(w) * o, q.y - Math.cos(w) * o, 5, s.scan[i] ? 3.4 : 1, w, 0, 0, s.scan[i] ? INK.signal : INK.glass, s.scan[i] ? 1 : .4); }
  g.instanceCount = n; for (const b of slots) { b.clearUpdateRanges(); b.addUpdateRange(0, n * 4); b.needsUpdate = true; } renderer.setRenderTarget(null); renderer.render(scene, eye);
}
