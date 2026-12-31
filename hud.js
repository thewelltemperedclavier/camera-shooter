// Everything on the display that moves while playing: crosshair, hit marks, people's frames, arrows, button rings, health, radar.
// It is drawn with the game's own picture. Moving parts of the web page itself for every picture costs a phone far more time.
import * as THREE from './vendor/three.module.js';
import { renderer, calm } from './scene.js';
import { onScreen, view } from './film.js';
import { size as page, WIDE } from './view.js';

const MAX = 220, box = new Float32Array(MAX * 4), form = new Float32Array(MAX * 4), ink = new Float32Array(MAX * 4); let n = 0;
const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
const slots = [['iBox', box], ['iForm', form], ['iInk', ink]].map(([k, a]) => { const b = new THREE.InstancedBufferAttribute(a, 4); b.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, b); return b; });
const uView = { value: new THREE.Vector2(1, 1) }, uPx = { value: .5 };
const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { uView, uPx }, transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
  vertexShader: `attribute vec4 iBox, iForm, iInk; uniform vec2 uView; varying vec2 vP, vHalf; varying vec3 vForm; varying vec4 vInk;
void main() { float c = cos(iForm.x), s = sin(iForm.x); vHalf = iBox.zw; vP = position.xy * (iBox.zw + 2.5); vec2 at = iBox.xy + mat2(c, s, -s, c) * vP; vForm = iForm.yzw; vInk = iInk; gl_Position = vec4(at.x / uView.x * 2. - 1., 1. - at.y / uView.y * 2., 0., 1.); }`,
  fragmentShader: `varying vec2 vP, vHalf; varying vec3 vForm; varying vec4 vInk; uniform float uPx;
float on(float d) { return clamp(.5 - d / uPx, 0., 1.); }
float rect(vec2 p, vec2 h) { vec2 d = abs(p) - h; return max(d.x, d.y); }
vec4 over(vec4 a, vec4 b) { return a + b * (1. - a.a); }
vec4 flat_(vec3 c, float a) { return vec4(c * a, a); }
void main() {
  vec2 p = vP; float kind = vForm.x, a = vForm.y, b = vForm.z, r = length(p); vec4 c = vec4(0.);
  if (kind < .5) { float d = rect(p, vHalf); c = over(flat_(vInk.rgb, on(d)), vec4(0., 0., 0., .42 * on(d - 1.))) * vInk.a; }                                   // a bar with a dark edge
  else if (kind < 1.5) { float d = r - vHalf.x; c = over(flat_(vInk.rgb, on(d)), vec4(0., 0., 0., b * on(d - 1.))) * vInk.a; }                                  // a dot
  else if (kind < 2.5) { vec2 q = abs(p), k = vHalf - q; float d = max(max(rect(p, vHalf), min(k.x, k.y) - 2.), max(k.x, k.y) - a); c = over(flat_(vInk.rgb, on(d)), vec4(0., 0., 0., .3 * on(d - 1.))) * vInk.a; }      // four corners of a frame
  else if (kind < 3.5) { vec2 q = vec2(abs(p.x), p.y); float h = vHalf.y, w = vHalf.x; float d = max(dot(q - vec2(0., -h), normalize(vec2(2. * h, -w))), dot(q - vec2(0., h * a), normalize(vec2(-h * (1. - a), w)))); c = over(flat_(vInk.rgb, on(d)), vec4(0., 0., 0., .35 * on(d - 1.))) * vInk.a; }      // an arrow head
  else if (kind < 4.5) { vec2 q = p + vec2(0., -a); float k = length(q), t = abs(atan(q.x, -q.y)) / b, w = vHalf.y * (1. - t * t); c = flat_(vInk.rgb, on(abs(k - a) - max(0., w)) * step(t, 1.)) * vInk.a; }      // a bow pointing at where a hit came from
  else if (kind < 5.5) { float t = atan(p.x, -p.y) / 6.2831853; t = fract(t + 1.); float i = floor(t * a), f = fract(t * a), R = vHalf.x * .92, d = abs(r - R) - vHalf.x * .05, s = (abs(f - .5) - .5) * 6.2831853 * R / a + 1.35; c = flat_(vInk.rgb, on(max(d, s)) * (i < b ? 1. : .28)) * vInk.a; }      // a ring of a ticks, b of them lit
  else if (kind < 6.5) { float t = fract(atan(p.x, -p.y) / 6.2831853 + 1.), R = vHalf.x * .92, d = a > 0. ? abs(r - vHalf.x) - a : abs(r - R) - vHalf.x * .05; float cut = a > 0. ? step(.09, abs(fract(t * 4. + .5) - .5)) : 1.; c = over(flat_(vInk.rgb, on(d) * step(t, b) * cut), vec4(0., 0., 0., a > 0. ? .3 * on(d - 1.) * cut * step(t, b) : 0.)) * vInk.a; }      // a ring that fills up; with a line width in a it is a broken circle
  else if (kind < 7.5) { float R = vHalf.x - 4.7, t = atan(p.x, -p.y), k = clamp(r / R, 0., 1.); c = vec4(vec3(.043, .063, .059) * .5, .5) * on(r - R); float cone = clamp((b - abs(t)) * max(r, 1.) / uPx + .5, 0., 1.) * on(r - R); c = over(flat_(vInk.rgb, cone * mix(.42, .08, k)), c);
    c = over(flat_(vInk.rgb, .25 * on(abs(r - R * .5) - .35)), c); c = over(flat_(vInk.rgb, .82 * on(abs(r - R) - .5)), c); float s = (t - a) / .26179939, i = floor(s + .5), w = abs(s - i) * .26179939 * r, big = step(abs(mod(i + .5, 6.) - .5), .1); c = over(flat_(mix(vInk.rgb, vec3(.92, 1., .98), big), mix(.56, 1., big) * on(max(w - .5, abs(r - R + mix(1.5, 0., big)) - mix(1.5, 3., big)))), c); }      // the radar's dial
  else if (kind > 8.5) { float R = vHalf.x - 4.7, shut = -p.y * ${Math.sin(WIDE).toFixed(4)} - abs(p.x) * ${Math.cos(WIDE).toFixed(4)}; c = over(flat_(vInk.rgb, .6 * on(abs(shut) - .5) * on(r - R)), vec4(vec3(.043, .063, .059) * .62, .62) * on(r - R) * on(shut)) * vInk.a; }      // the part of the radar nothing comes from
  else { p.x += p.y * .2493; float d = rect(p, vHalf), full = step(vHalf.y - p.y, a * vHalf.y * 2.); c = mix(vec4(0., 0., 0., .5), vec4(vInk.rgb, 1.), full) * on(d) * vInk.a; }      // one piece of the health bar
  if (c.a < .003) discard; gl_FragColor = c; }` }));
mesh.frustumCulled = false; const scene = new THREE.Scene(), eye = new THREE.Camera(); scene.add(mesh); scene.matrixWorldAutoUpdate = false;

const color = h => [(h >> 16 & 255) / 255, (h >> 8 & 255) / 255, (h & 255) / 255];
export const INK = { white: color(0xffffff), signal: color(0xef6a26), amber: color(0xffc27a), harm: color(0xff4530), glass: color(0xa9dcd6), dark: color(0x0b0f0e) };
const [BAR, DOT, FRAME, ARROW, BOW, TICKS, FILL, DIAL, PIP, SHUT] = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];
function put(kind, x, y, hw, hh, turn, a, b, c, alpha = 1) { if (n >= MAX || alpha <= 0) return; const i = n++ * 4; box[i] = x; box[i + 1] = y; box[i + 2] = hw; box[i + 3] = hh; form[i] = turn; form[i + 1] = kind; form[i + 2] = a; form[i + 3] = b; ink[i] = c[0]; ink[i + 1] = c[1]; ink[i + 2] = c[2]; ink[i + 3] = alpha; }

// ---- where things go. Read from the page once, whenever its size changes.
const $ = id => document.getElementById(id), spot = id => { const e = $(id); return { x: e.offsetLeft + e.offsetWidth / 2, y: e.offsetTop + e.offsetHeight / 2, r: e.offsetWidth / 2, h: e.offsetHeight }; }; let at = {};
export function layout() { for (const k of ['radar', 'fire', 'aim', 'reload', 'strike', 'hp', 'status']) at[k] = spot(k); at.hp.x += $('vital').offsetLeft; at.hp.y += $('vital').offsetTop; at.done = at.fire.r > 0; }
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

// The dead of this wave: a stroke for each, faint once it has been stopped.
let fell = 9, stood = 0;
function tally(s, W, dt) {
  const y = at.status.y - at.status.h / 2 + (s.words ? 31 : 11), gap = Math.min(10, 150 / s.size); if (s.left < stood) fell = 0; stood = s.left; fell += dt;
  for (let i = 0; i < s.size; i++) { const on = i < s.left, now = i === s.left && fell < .5 && !calm, k = now ? 1 + 1.4 * (1 - fell / .5) : 1; put(BAR, W / 2 + (i - (s.size - 1) / 2) * gap, y, 1.7 * k, (on ? 7 : 5) * k, .14, 0, 0, now ? INK.amber : s.last ? INK.harm : INK.white, on ? .95 : now ? 1 - fell : .26); }
}
// s: see game.js, `display`
export function draw(s, dt) {
  n = 0; const W = page.w, H = page.h, x = W / 2, y = H / 2; uView.value.set(W, H); uPx.value = W / renderer.domElement.width;
  for (const p of s.people) { const c = p.down ? INK.signal : INK.white, k = p.down ? .45 : .9; put(FRAME, p.x, p.y, p.w, p.h, 0, 15, 0, c, k); if (!p.down) { put(BAR, p.x, p.y - p.h - 11, 32, 2.5, 0, 0, 0, INK.dark, .6); put(BAR, p.x - 32 + 32 * p.hp, p.y - p.h - 11, 32 * p.hp, 2.5, 0, 0, 0, INK.signal, 1); } }
  // crosshair, one for each gun, gone while looking through the sight or changing guns
  sight += ((s.aiming || s.away > .3 ? 0 : 1) - sight) * (1 - Math.exp(-dt * 22)); const c = s.on ? INK.signal : INK.white, o = 6 + s.spread + 5.5, bar = (dx, dy, w, h, turn = 0) => put(BAR, x + dx, y + dy, w, h, turn, 0, 0, c, sight); put(DOT, x, y, 1.6, 1.6, 0, 0, .42, c, sight);
  if (s.arm === 1) { const R = s.cone / view.y * H / 2 + s.spread * .8; put(FILL, x, y, R, R, 0, 1.1, 1, c, sight); }                                             // as wide as the pellets spread
  else if (s.arm === 2) { bar(-o - 3, 0, 8, .8); bar(o + 3, 0, 8, .8); bar(0, o + 1, .8, 6); if (s.wait > 0) put(BAR, x - 24 * s.wait, y + 26, 24 * (1 - s.wait), 1.4, 0, 0, 0, INK.glass, sight * .9); }      // a line that fills up as it charges
  else if (s.arm === 3) { bar(-o - 1, 3, 6.5, 1, -.62); bar(o + 1, 3, 6.5, 1, .62); bar(0, 16 + s.spread, 5, .9); bar(0, 23 + s.spread, 3.4, .9); }                                              // a roof, with marks below
  else if (s.arm === 4) { const R = s.cone / view.y * H / 2 * .62 + s.spread; for (let i = 0; i < 3; i++) { const t = i * 2.0944; put(BOW, x + Math.sin(t) * R, y - Math.cos(t) * R, R * .5, 1.5, t, R, .42, c, sight); } }                       // three arcs: whoever is in here is found
  else if (s.arm === 5) for (let i = 0; i < 6; i++) { const t = i * 1.0472, r = o - 1; put(BAR, x + Math.sin(t) * r, y - Math.cos(t) * r, .9, 4.4, t, 0, 0, c, sight); }                                        // like a snowflake
  else { bar(-o, 0, 5.5, 1); bar(o, 0, 5.5, 1); bar(0, -o, 1, 5.5); bar(0, o, 1, 5.5); }
  mark.t += dt; if (mark.t < mark.life) { const k = mark.t / mark.life, big = calm ? 1 : 1 + .5 * Math.max(0, 1 - k / .14), a = k < .7 ? 1 : (1 - k) / .3, col = mark.kind === 'kill' ? INK.harm : mark.kind === 'head' ? INK.amber : mark.kind === 'weak' ? INK.glass : INK.white, w = mark.kind === 'kill' ? 2 : mark.kind === 'weak' ? .7 : mark.kind ? 1.6 : 1.2; for (let i = 0; i < 4; i++) { const t = Math.PI / 4 + i * Math.PI / 2, d = 16.7 * big; put(BAR, x + Math.cos(t) * d, y + Math.sin(t) * d, 7.5 * big, w, t, 0, 0, col, a); } }
  if (s.boss) boss(s.boss, W, H, s.t); else if (s.left) tally(s, W, dt); const far = Math.min(180, H * .37); blow.t += dt; if (blow.t < 1.1) { const t = blow.angle, R = far; put(BOW, x + Math.sin(t) * R, y - Math.cos(t) * R, 72, 7, t, R, .42, INK.harm, 1 - blow.t / 1.1); }
  for (const d of s.contacts) if (d.edge !== null) put(ARROW, x + Math.sin(d.edge) * far, y - Math.cos(d.edge) * far, 17, 7.5, d.edge, .24, 0, d.hot ? (calm || s.t * 11 % 2 < 1 ? INK.harm : INK.white) : INK.signal);
  // buttons
  const f = at.fire, r = at.reload, a = at.aim, k = at.strike; put(DOT, f.x, f.y, f.r, f.r, 0, 0, 0, s.firing ? INK.signal : INK.dark, s.firing ? .69 : .42); put(TICKS, f.x, f.y, f.r, f.r, 0, s.mag, s.rounds, s.rounds <= s.low ? INK.harm : INK.amber);
  put(DOT, r.x, r.y, r.r, r.r, 0, 0, 0, s.need ? INK.amber : INK.dark, s.need ? 1 : .42); if (!s.need) put(FILL, r.x, r.y, r.r, r.r, 0, 0, 1, INK.white, .28); if (s.reloading) put(FILL, r.x, r.y, r.r, r.r, 0, 0, s.reloading, INK.white);
  put(DOT, a.x, a.y, a.r, a.r, 0, 0, 0, s.aiming ? INK.glass : INK.dark, s.aiming ? 1 : .42); if (!s.aiming) put(FILL, a.x, a.y, a.r, a.r, 0, 0, 1, INK.white, .28);
  put(DOT, k.x, k.y, k.r, k.r, 0, 0, 0, s.strike ? INK.signal : INK.dark, s.strike ? 1 : .42); put(TICKS, k.x, k.y, k.r, k.r, 0, s.strikeOf, s.strike ? s.strikeOf : s.strikeAt, s.strike ? INK.dark : INK.white);
  for (let i = 0; i < 5; i++) put(PIP, at.hp.x - at.hp.r + 7.5 + i * 18, at.hp.y, 7.5, at.hp.h / 2, 0, Math.max(0, Math.min(1, s.health / 20 - i)), 0, s.health < 35 ? INK.harm : INK.white);
  // radar: the player in the middle, always facing up. The rim turns with the phone, like a compass.
  const q = at.radar, R = q.r - 4.7, REACH = s.reach; put(DIAL, q.x, q.y, q.r, q.r, 0, s.yaw, s.sees, INK.glass); if (s.front !== null) put(SHUT, q.x, q.y, q.r, q.r, s.front, 0, 0, INK.glass); const blip = (o, h, w, turn, c, alpha) => { const d = Math.min(1, o.dist / REACH) * (R - 4); put(turn === null ? DOT : BAR, q.x + Math.sin(o.angle) * d, q.y - Math.cos(o.angle) * d, h, turn === null ? h : w, turn ?? 0, 0, .3, c, alpha); };
  for (const p of s.people) blip(p, 2, 2, 0, INK.white, p.down ? .35 : 1); for (const d of s.contacts) { if (d.hot) blip(d, 5.6 + Math.sin(s.t * 14) * .8, 0, null, INK.harm, .45); blip(d, 3, 3, Math.PI / 4, d.hot ? INK.harm : INK.signal, 1); } for (const d of s.incoming) blip(d, 1.7, 0, null, INK.amber, 1); put(ARROW, q.x, q.y, 3.4, 4, 0, .3, 0, INK.white);
  if (s.scan) for (let i = 0; i < 24; i++) { const w = (i + .5) / 24 * Math.PI * 2 - Math.PI + s.yaw, o = R * .82; if (s.front !== null && Math.cos(w - s.front) < Math.cos(WIDE)) continue; put(BAR, q.x + Math.sin(w) * o, q.y - Math.cos(w) * o, 5, s.scan[i] ? 3.4 : 1, w, 0, 0, s.scan[i] ? INK.signal : INK.glass, s.scan[i] ? 1 : .4); }
  g.instanceCount = n; for (const b of slots) { b.clearUpdateRanges(); b.addUpdateRange(0, n * 4); b.needsUpdate = true; } renderer.setRenderTarget(null); renderer.render(scene, eye);
}
