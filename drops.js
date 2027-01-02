// What the dead leave behind: something that hangs in the air where one of them fell, for a while. Whoever shoots it has taken it. Here is
// which one comes when, where it hangs and how it looks; what it does for the player is in game.js (`take`). The models come from
// art-source/drops/.
import * as THREE from './vendor/three.module.js';
import { stage, lens, painted, pictureOf, model, calm } from './scene.js';
import { others, foes, force, yaw, yawTo } from './world.js';
import { ground, wall } from './floor.js';
import { space, clear as open, toward, reach, facing } from './shape.js';
import { flare, spark, puff, rand, frosty } from './effects.js';
import { rime } from './marks.js';
import { glow, wave, view } from './film.js';
import { field, arc } from './view.js';
import * as cold from './cold.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (v, a, b) => Math.min(b, Math.max(a, v)), wrap = a => Math.atan2(Math.sin(a), Math.cos(a));

// ---- Rules, easy to change. Times in seconds, distances in real metres
const LASTS = 15, BLINKS = 4;                                // how long one hangs there, and for how much of that it blinks at the end
const SIZE = .42, LOW = .22, NEAR = 1.9, FAR = 4.4;          // how large it is, how far below the phone it hangs, and how close to the player and how far off it can be
const HURT = .62, CHANCE = .6;                               // somebody with less than this much of their health often gets the stim shot
const MANY = 18;                                             // a round of more than this many has two
// says: its name. ink: its light. lasts: how long it works, for those that go on working.
export const KINDS = {
  stim: { says: 'Full health', ink: [.08, 1, .74] }, twice: { says: 'Double points', ink: [1, .58, .12], lasts: 20 }, hot: { says: 'One-hit kills', ink: [1, .2, .05], lasts: 12 }, missile: { says: 'Airstrike', ink: [1, .42, .14] },
  ice: { says: 'Deep freeze', ink: [.36, .78, 1], lasts: 6 }, boards: { says: 'New boards', ink: [1, .6, .3] }, coin: { says: 'Coins', ink: [1, .62, .14] },
};
const NAMES = Object.keys(KINDS), SWINGS = { twice: .55, boards: .7, coin: 0 };      // swings: those with a front don't turn all the way round
export const on = { twice: 0, hot: 0, ice: 0 };              // what is at work now, and for how many seconds more
let still = false; export const hold = v => { still = v; };      // while nobody is there, or the sun is up, that doesn't run out

// ---- which one comes when
let due = [], stopped = 0, bag = [], was = '', taken = false; try { taken = !!localStorage.getItem('breach-took'); } catch { /* private mode */ }
// A round begins. size: how many come in it. more: how many more than usual are left behind (upgrades.js). The very first one is there for whoever has never taken any.
export function round(n, size, more = 0) { stopped = 0; const some = (a, b) => Math.max(1, Math.round(size * rand(a, b))); due = n < 2 ? taken ? [] : [size] : size > MANY ? [some(.15, .45), some(.6, .9)] : [some(.25, .85)]; for (let i = 0; i < more; i++) due.push(some(.1, .95)); due.sort((a, b) => a - b); }
// One of them has been stopped. s: how much health the player has (0 to 1), how many are left, and whether a window has lost boards.
export function fell(f, s) { stopped++; if (f.strong) { leave('coin', f.pos, f.iced > 0 || f.broken); return; } if (!due.length || stopped < due[0] && s.left) return; due.shift(); leave(choose(s), f.pos, f.broken); }
function choose(s) {
  if (!taken) return 'twice'; if (s.health < HURT && was !== 'stim' && Math.random() < CHANCE) return was = 'stim'; const fits = k => k !== was && (k !== 'boards' || s.torn);
  if (!bag.some(fits)) { bag = ['twice', 'hot', 'missile', 'ice', 'boards', 'coin']; for (let i = bag.length; i-- > 1;) { const j = Math.floor(Math.random() * (i + 1)); [bag[i], bag[j]] = [bag[j], bag[i]]; } } const i = bag.findIndex(fits); return was = bag.splice(i, 1)[0];
}

// ---- how they look: painted, lit by the room like everything else, with some light of their own, or nobody would find them at night
const LOOK = { id: 7, pars: `varying vec3 vWall; uniform vec3 uInk; uniform float uGone, uLit;
float dh(vec3 p) { p = fract(p * .3183099 + .1) * 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float dn(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(mix(mix(dh(i), dh(i + vec3(1., 0., 0.)), f.x), mix(dh(i + vec3(0., 1., 0.)), dh(i + vec3(1., 1., 0.)), f.x), f.y), mix(mix(dh(i + vec3(0., 0., 1.)), dh(i + vec3(1., 0., 1.)), f.x), mix(dh(i + vec3(0., 1., 1.)), dh(i + 1.), f.x), f.y), f.z); }`,
  code: `
  totalEmissiveRadiance += diffuseColor.rgb * mix(vec3(1.), uInk, .65) * .2 * uLit;
  if (uGone > 0.) { float e = dn(vWall * 9.) * .6 + dn(vWall * 24.) * .4 + .04 - uGone * 1.1; if (e < 0.) discard; totalEmissiveRadiance += uInk * 6. * pow(1. - smoothstep(0., .11, e), 1.5); }`,
  end: `
  { float nv = saturate(dot(geometryNormal, geometryViewDir)), edge = 1. - nv; vec3 h = normalize(vec3(-.45, .62, .64)); outgoingLight += uLit * (uInk * (.9 * edge * edge * edge) + mix(vec3(.5), material.specularColor, .8) * pow(saturate(dot(geometryNormal, h)), 22.) * .9); }` };
const LIT = { vertexShader: 'varying vec3 vN, vP, vO; void main() { vec4 p = modelViewMatrix * vec4(position, 1.); vP = p.xyz; vO = position; vN = normalMatrix * normal; gl_Position = projectionMatrix * p; }', fragmentShader: LOOK.pars.replace('varying vec3 vWall;', '') + 'varying vec3 vN, vP, vO; uniform float uTime; void main() { float e = dn(vO * 9.) * .6 + dn(vO * 24.) * .4 + .04 - uGone * 1.1; if (e < 0.) discard; float f = abs(dot(normalize(vN), normalize(vP))), w = dn(vO * 13. - vec3(0., uTime * 1.3, 0.)); gl_FragColor = vec4(mix(uInk, vec3(1.), .12 * f * f) * (.5 + 1.1 * f * f + 1.1 * w * w) * (.45 + 1.3 * uLit), 1.); }' };
// Its name hangs below it, always the same size on the screen.
const ROW = 64, WIDE = 384, TALL = 25;                       // dots, and how high a line is in points of a screen 400 high
function names() {
  const c = document.createElement('canvas'), x = c.getContext('2d'); c.width = WIDE; c.height = ROW * NAMES.length; x.font = '700 50px "Barlow Condensed","Arial Narrow",sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round';
  NAMES.forEach((k, i) => { const y = ROW * (i + .5) + 2; x.shadowColor = '#000'; x.shadowBlur = 7; x.lineWidth = 7; x.strokeStyle = '#000000b0'; x.strokeText(KINDS[k].says, WIDE / 2, y); x.shadowBlur = 0; x.fillStyle = '#fff'; x.fillText(KINDS[k].says, WIDE / 2, y); }); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.NoColorSpace; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 4; return t;
}
const TAG = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, vertexShader: 'uniform vec3 uSize; uniform float uRow; varying vec2 v; void main() { vec4 p = modelViewMatrix * vec4(0., 0., 0., 1.); p.xy += position.xy * uSize.xy - vec2(0., uSize.z); v = vec2(uv.x, (uv.y + uRow) / ' + NAMES.length.toFixed(1) + '); gl_Position = projectionMatrix * p; }', fragmentShader: 'uniform sampler2D t; uniform float uShow; varying vec2 v; void main() { vec4 c = texture2D(t, v); float a = c.a * uShow; if (a < .004) discard; gl_FragColor = vec4(c.rgb * c.a * uShow * vec3(.94, .92, .87), a); }' };

// ---- one of them. act: 'off', 'comes', 'here' or 'goes'
let parts = null, loading = null, tell = {}; const p = V(), q = V(), d1 = V(), slots = [], flashes = [];
class Drop {
  act = 'off'; t = 0; left = 0; kind = 'coin'; pos = V(); from = V(); seed = 0; size = 1; icy = false; angle = 0; dist = 0; edge = null; trail = 0;
  u = { uInk: { value: new THREE.Color() }, uGone: { value: 1 }, uLit: { value: 1 }, uTime: { value: 0 } };
  constructor(pics, tags) {
    const g = this.mesh = new THREE.Group(); this.body = new THREE.Mesh(parts.coin, painted(pics, { look: { ...LOOK, uniforms: this.u } })); this.lit = new THREE.Mesh(parts.hot_lit, new THREE.ShaderMaterial({ ...LIT, uniforms: this.u })); g.add(this.body, this.lit);
    const w = this.w = { t: { value: tags }, uSize: { value: V(1, 1, 1) }, uRow: { value: 0 }, uShow: { value: 0 } }; this.tag = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ ...TAG, uniforms: w })); this.tag.frustumCulled = false; this.tag.renderOrder = 23; g.visible = this.tag.visible = false; stage.add(g, this.tag);
  }
  // kind: see KINDS. at: where somebody fell. icy: in pieces of ice
  start(kind, at, icy) {
    Object.assign(this, { act: 'comes', t: 0, left: LASTS, kind, icy, seed: rand(0, 9), trail: 0 }); this.from.copy(at); this.u.uInk.value.setRGB(...KINDS[kind].ink); this.u.uGone.value = 1; this.w.uRow.value = NAMES.length - 1 - NAMES.indexOf(kind);
    this.body.visible = !!parts[kind]; if (parts[kind]) this.body.geometry = parts[kind]; this.lit.visible = !!parts[kind + '_lit']; if (this.lit.visible) this.lit.geometry = parts[kind + '_lit']; this.place(at); this.draw(0); if (kind === 'ice') cold.star(this);
  }
  // Where it hangs: near where that one fell, in front of everything real and of the others that hang there.
  place(at) {
    const U = ground.unit; let a = Math.atan2(at.x, -at.z), l = clamp(Math.hypot(at.x, at.z) / U, NEAR, FAR); const most = arc() - .28 / l, inside = () => { if (most < 9) a = field.front + clamp(wrap(a - field.front), -most, most); }; inside();
    for (const o of slots) if (o !== this && o.act !== 'off') { const off = wrap(a - Math.atan2(o.pos.x, -o.pos.z)), need = .62 / l; if (Math.abs(off) < need) { a += (off < 0 ? -1 : 1) * need - off; if (most < 9 && Math.abs(wrap(a - field.front)) > most) a -= 2 * ((off < 0 ? -1 : 1) * need); } } l = Math.min(l, Math.max(NEAR * .75, wall(a) - .4)); let best = 0;
    for (const k of [1, .86, .72, .58, .46]) for (let y = -LOW; y < .5; y += .13) { const m = l * k, far = Math.hypot(m, y); toward(a, Math.atan2(y, m), d1); const room = space(d1, .17 * U) / U, v = Math.min(room, far) / far - (1 - k) * .25 - Math.abs(y + LOW) * .22; if (open(d1, far * U) && v > best) { best = v; this.pos.copy(d1).multiplyScalar(Math.min(room, far) * U); } }
    if (!best) this.pos.copy(toward(a, -.1, d1)).multiplyScalar(1.4 * U);
  }
  get shown() { return this.act !== 'off' && this.t > .34; }
  // Where it is now, and its light.
  draw(t) {
    const U = ground.unit, g = this.mesh, far = this.pos.length() / U, k = clamp((this.t - .3) / .34, 0, 1), pop = k ? 1 + 2.2 * (k - 1) ** 3 + 1.2 * (k - 1) ** 2 : 0, blink = this.act === 'here' && this.left < BLINKS, lit = this.act === 'goes' ? .4 : !blink ? 1 : calm ? .35 + .65 * this.left / BLINKS : (this.left * (this.left < BLINKS / 2 ? 3.6 : 2.1)) % 1 < .55 ? 1 : .12;
    const size = this.size = SIZE * U * (1 + .45 * clamp((far - 2.2) / 2.4, 0, 1)); g.visible = pop > 0; g.position.copy(this.pos); g.position.y += Math.sin(t * 2.1 + this.seed) * .028 * U; g.scale.setScalar(size * Math.max(.01, pop)); const face = Math.atan2(g.position.z, -g.position.x), sw = SWINGS[this.kind]; g.rotation.y = calm ? face + (sw === undefined ? t * .4 : 0) : face + (sw ? Math.sin(t * 1.5 + this.seed) * sw : t * 1.7); g.updateMatrixWorld(true); this.now = g.position;
    this.u.uLit.value = lit; this.u.uTime.value = t; const c = this.u.uInk.value, { uSize, uShow } = this.w, line = 2 * view.y * far * U / 400 * TALL; uSize.value.set(line * WIDE / ROW, line, size * .5 + line * .62); uShow.value = k * (this.act === 'goes' ? Math.max(0, 1 - this.t * 2) : .35 + .65 * lit); this.tag.visible = k > .2; this.tag.position.copy(g.position);
    if (!pop) return; flare({ pos: g.position, size: size * 1.15, once: true, hold: true, ahead: size * .7, color: [c.r * .17 * lit, c.g * .17 * lit, c.b * .17 * lit] }); p.copy(g.position); p.y -= .34 * U; glow(p, (.13 + .02 * Math.sin(t * 3 + this.seed)) * lit * k, c.r, c.g, c.b);
  }
  step(dt, t) {
    this.t += dt; const U = ground.unit, c = KINDS[this.kind].ink, gone = this.u.uGone;
    if (this.act === 'comes') {      // out of the embers of the one that fell
      if (this.t < .62) for (let i = 0; i < (calm ? 1 : 3); i++) { q.copy(this.from).add(d1.set(rand(-.3, .3), rand(-.55, .35), rand(-.3, .3)).multiplyScalar(U)); const life = rand(.26, .5); p.copy(this.pos).sub(q).divideScalar(life); d1.crossVectors(p, q).normalize().multiplyScalar(rand(-.5, .5) * U); spark({ pos: q, v: p.add(d1), life, fall: 0, drag: 0, long: .035, wide: rand(.004, .008) * U, color: this.icy ? [1.6, 2.6, 3.4] : i % 2 ? [4.4, 1.25, .16] : [c[0] * 4, c[1] * 4, c[2] * 4] }); }
      if (!this.burst && this.t > .3) { this.burst = true; flare({ pos: this.pos, size: 2.2 * U * SIZE, kind: 1, life: .22, ahead: SIZE * U, color: [c[0] * 3, c[1] * 3, c[2] * 3] }); flare({ pos: this.pos, size: SIZE * U * .5, grow: 3.4, kind: 2, life: .34, ahead: SIZE * U, color: [c[0] * 1.2, c[1] * 1.2, c[2] * 1.2] }); } gone.value = clamp(1 - (this.t - .3) / .5, 0, 1); if (this.t > .85) { this.act = 'here'; gone.value = this.burst = 0; if (!taken) tell.hint?.(); }
    } else if (this.act === 'here') { this.left -= dt; if ((this.trail -= dt) < 0 && !calm) { this.trail = rand(.1, .2); q.copy(this.pos).add(d1.set(rand(-1, 1), rand(-.8, .6), rand(-1, 1)).multiplyScalar(this.size * .55)); spark({ pos: q, v: d1.set(rand(-.04, .04), rand(.08, .22), rand(-.04, .04)).multiplyScalar(U), life: rand(.6, 1.2), fall: -.05 * U, drag: .6, long: .012, wide: rand(.0025, .005) * U, color: [c[0] * 2.4, c[1] * 2.4, c[2] * 2.4] }); } if (this.left <= 0) { this.act = 'goes'; this.t = 1; this.out = 0; tell.faded?.(this.pos); cold.loosen(this, .25); } }
    else { this.out += dt; gone.value = clamp(this.out / .9, 0, 1); for (let i = 0; i < (calm ? 1 : 2); i++) { q.copy(this.pos).add(d1.set(rand(-1, 1), rand(-1, 1), rand(-1, 1)).multiplyScalar(this.size * .4)); spark({ pos: q, v: d1.set(rand(-.1, .1), rand(-.25, .1), rand(-.1, .1)).multiplyScalar(U), life: rand(.4, .9), fall: .25 * U, drag: .8, long: .012, wide: rand(.003, .005) * U, color: i ? [.06, .05, .045] : [3.2, .9, .12] }); } if (this.out >= .9) { this.off(); return; } } this.draw(t);
  }
  off() { this.act = 'off'; this.burst = 0; this.mesh.visible = this.tag.visible = false; cold.melt(this); tell.unlit?.(this.pos); }
}
// Leaves something behind. Returns it, or null when there is no more room.
export function leave(kind, at, icy = false) { if (!parts) return null; let d = slots.find(o => o.act === 'off'); if (!d) { d = slots.reduce((a, o) => o.left < a.left ? o : a); d.off(); } d.start(kind, at, icy); tell.left?.(d.pos, kind); return d; }
// The one right ahead in direction `dir` (length 1), or null. A generous one: nobody has to hit it exactly.
export function aimed(dir) { let best = null, near = 1; for (const d of slots) { if (!d.shown || d.act === 'goes') continue; const l = d.now.length(), off = Math.acos(clamp(d.now.dot(dir) / l, -1, 1)) / ((d.size * .62) / l + .022); if (off < near) { near = off; best = d; } } return best; }
// It has been shot. gun: where the light of it goes.
export function take(d, gun) {
  const U = ground.unit, c = KINDS[d.kind].ink, at = d.now; taken = true; try { localStorage.setItem('breach-took', '1'); } catch { /* private mode */ } if (KINDS[d.kind].lasts) on[d.kind] = KINDS[d.kind].lasts; if (d.kind === 'ice') freeze(at); if (flashes.length > 2) flashes.shift(); flashes.push({ pos: at.clone(), t: 0, c }); wave(at, .6);
  const ahead = d.size * 1.6; flare({ pos: at, size: 2.4 * d.size, kind: 1, life: .2, ahead, color: [c[0] * 4, c[1] * 4, c[2] * 4] }); flare({ pos: at, size: .6 * d.size, grow: 4.4, kind: 2, life: .36, ease: 2, ahead, color: [c[0] * 1.8, c[1] * 1.8, c[2] * 1.8] }); flare({ pos: at, size: 2 * d.size, life: .3, ahead, color: [c[0] * 1.3, c[1] * 1.3, c[2] * 1.3] });
  for (let i = 0; i < (calm ? 8 : 26); i++) { q.copy(at).add(d1.set(rand(-1, 1), rand(-1, 1), rand(-1, 1)).multiplyScalar(d.size * .4)); const life = rand(.24, .5); p.copy(gun).sub(q).divideScalar(life); p.add(d1.set(rand(-.5, .5), rand(-.2, .7), rand(-.3, .3)).multiplyScalar(U * 1.2)); spark({ pos: q, v: p, life, fall: 0, drag: .1, long: .04, wide: rand(.004, .008) * U, color: i % 4 ? [c[0] * 5, c[1] * 5, c[2] * 5] : [5, 4.6, 4] }); }
  for (let i = 0; i < (calm ? 4 : 14); i++) spark({ pos: at, v: d1.set(rand(-1, 1), rand(-.6, 1.2), rand(-1, 1)).multiplyScalar(U * 1.1), life: rand(.3, .8), fall: 1.6 * U, drag: 1.6, long: .018, wide: rand(.003, .006) * U, color: [c[0] * 4, c[1] * 4, c[2] * 4] }); cold.loosen(d, 1.6); d.off(); return d.kind;
}
// Takes whatever hangs there of one kind, wherever the player looks.
export const sweep = kind => slots.filter(d => d.act !== 'off' && d.kind === kind);

// ---- the deep freeze: cold that runs outwards over the floor from where it was. Everyone it gets to is frozen solid until it is over, and
// whoever comes in meanwhile too; the large ones are as cold as they can be. Ice grows on the real walls it reaches.
const SPEED = 8.5, cold_ = { at: V(), r: 0, walls: [] };
function freeze(at) {
  const U = ground.unit, h = -yaw(); cold_.at.copy(at); cold_.r = 0; cold_.walls.length = 0;
  for (let i = 0; i < 11; i++) { const d = toward(h + (i / 10 - .5) * 1.7 + rand(-.05, .05), i % 2 ? rand(-.42, -.1) : rand(-.02, .3), V()), l = reach(d); q.copy(d).multiplyScalar(l); cold_.walls.push({ d, p: q.clone(), r: q.distanceTo(at) }); } cold_.walls.sort((a, b) => a.r - b.r);
  for (let i = 0; i < 3; i++) flare({ pos: at, size: .5 * U, grow: 9 + i * 5, kind: 2, life: .5 + i * .16, ease: 2, color: [.5, .95, 1.4] });
}
function chills(dt) {
  const U = ground.unit, c = cold_, was = c.r; c.r += SPEED * U * dt; while (c.walls.length && c.walls[0].r < c.r) { const w = c.walls.shift(); rime(w.p, facing(w.d, d1), .95 + w.p.length() * .06); }
  for (const f of foes) { if (!f.alive || f.doomed || f.pos.distanceTo(c.at) > c.r) continue; if (f.strong) { if (f.cold < .7) cold.chill(f, 9); f.cold = 1; } else { if (!(f.iced > 0)) cold.chill(f, 9); if (f.iced > 0) f.iced = Math.max(f.iced, Math.min(on.ice + .3, 3)); } }
  if (was < 9 * U) for (let i = 0; i < (calm ? 3 : 7); i++) { const a = rand(0, 6.283), x = c.at.x + Math.cos(a) * c.r, z = c.at.z + Math.sin(a) * c.r, l = Math.hypot(x, z) / U; if (l < .6 || l > wall(Math.atan2(x, -z)) - .1) continue; p.set(x, ground.y + rand(.06, .4) * U, z); puff(p, rand(.3, .55) * U, { v: V(Math.cos(a), .1, Math.sin(a)).multiplyScalar(U * 1.3), lift: -.15, life: rand(.8, 1.5), alpha: .42, tint: frosty(.95), from: .4 }); }
  if (Math.random() < dt * (calm ? 8 : 34)) { toward(-yaw() + rand(-.7, .7), rand(-.3, .35), d1); const l = Math.min(reach(d1) * .95, rand(.9, 3.6) * U); p.copy(d1).multiplyScalar(l); spark({ pos: p, v: V(rand(-.12, .12), rand(-.22, -.05), rand(-.12, .12)).multiplyScalar(U), life: rand(.9, 1.8), fall: 0, drag: .3, long: .01, wide: rand(.002, .0045) * U, color: [1.5, 2.1, 2.7] }); }
  const k = Math.max(0, 1 - c.r / (9 * U)); if (k > 0) glow(c.at, .9 * k, .5, .82, 1); if (Math.random() < dt * 3) { toward(-yaw() + rand(-.5, .5), rand(-.2, .2), d1); flare({ pos: p.copy(d1).multiplyScalar(Math.min(reach(d1) * .9, 2.6 * U)), size: .07 * U, kind: 1, life: .22, turn: rand(0, 3), color: [1.6, 2.4, 3] }); }
}

// ---- what the radar and the arrows show: angle from where the player looks, distance, and the way to it on the screen when it is out of view
export const marks = [];
export function survey() {
  marks.length = 0; const h = yaw(); for (const d of slots) { if (!d.shown || d.act === 'goes') continue; d.angle = wrap(h - yawTo(d.now)); d.dist = d.now.length(); q.copy(d.now).applyMatrix4(lens.matrixWorldInverse); d.edge = q.z < 0 && Math.abs(q.y / -q.z) < view.y && Math.abs(q.x / -q.z) < view.x ? null : Math.atan2(q.x, q.z > 0 ? q.y * .3 : q.y); marks.push(d); }
}
export function step(dt, t, events) {
  tell = events; for (const d of slots) if (d.act !== 'off') d.step(dt, t); if (on.ice > 0) chills(dt); force.kills = on.hot > 0; if (!still) for (const k in on) if (on[k] > 0) { on[k] = Math.max(0, on[k] - dt); if (!on[k]) events.over?.(k); }
  for (let i = flashes.length; i--;) { const f = flashes[i], k = 1 - f.t / .45; f.t += dt; if (k <= 0) { flashes.splice(i, 1); continue; } glow(f.pos, .95 * k * k, ...f.c); }
}
export function clear() { for (const d of slots) d.off(); due = []; flashes.length = marks.length = cold_.walls.length = 0; still = force.kills = false; for (const k in on) on[k] = 0; }
export const load = () => loading ??= (async () => {
  const [m, base, orm, normal] = await Promise.all([model('drops.bin'), pictureOf('drops', 'drops_base', { color: true }), pictureOf('drops', 'drops_orm'), pictureOf('drops', 'drops_normal'), document.fonts.load('700 50px "Barlow Condensed"').catch(() => {})]), tags = names(); parts = m.parts; for (let i = 0; i < 3; i++) slots.push(new Drop({ base, orm, normal }, tags)); others.push(step);
})().catch(e => { loading = null; throw e; });
export function rehearse(yes) { if (!parts) return; if (!yes) { clear(); return; } const d = slots[0]; d.start('hot', V(0, 0, -4), false); d.pos.set(0, 0, -4); d.act = 'here'; d.t = 2; d.u.uGone.value = .2; d.draw(0); }
export { slots };                                            // for tests
