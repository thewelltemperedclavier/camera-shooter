// The dead: their bodies, how they move, where they can be hit, and what becomes of them. They stand on the real floor (floor.js), so
// places are in real metres here, x to the right and z behind the player, until they are drawn. Where they come in is made by gates.js,
// and when and how many come is up to battle.js.
import * as THREE from './vendor/three.module.js';
import { stage, lens, painted, pictureOf, model, light, calm } from './scene.js';
import { Foe, others, force, explode, scorch } from './world.js';
import { ground, way, height, thing, wall, floorAt } from './floor.js';
import { shove } from './bodies.js';
import { puff, spark, flare, rand } from './effects.js';
import { shade, glow, haze, HAZE_GLSL, sighted } from './film.js';
import { field, arc } from './view.js';
import * as cold from './cold.js';
import { mul, turned, euler, R, Q } from './turns.js';
import { Doll } from './ragdoll.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), PI = Math.PI, clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), smooth = v => { v = clamp(v); return v * v * (3 - 2 * v); }, wrap = a => Math.atan2(Math.sin(a), Math.cos(a));

// ---- Rules, easy to change. Distances in real metres, times in seconds
const SLOTS = 9, grow = () => clamp(ground.eye * .665, .92, 1.08);      // how many there can be at once, and how large they are next to real people: their heads come to about the height of the phone
const REACH = 1.12, CRAWL_REACH = 1.3, CLOSE = .92;          // how close they come to strike, on their feet and on the floor, and how close the others can push them
export const rules = { most: 2, apart: 1.5, pace: 1 };      // how many can be striking at the same time, seconds between two strikes, and how much faster than usual they are. The player can't step back, so battle.js sets this wave by wave
const PARTS = { head: 1, neck: 1, torso: 1, armL: .55, armR: .55, legL: .6, legR: .6, blast: 1 };      // what a hit there takes off them, next to one in the body
const LIMB = { arm: 42, leg: 50 }, TOUGH = 6;                // this much, and it comes off; that many times as much for a strong one
const HURL = 6, BLAST = 5.4, HEAVY = .45, DOWN = 1.7;        // how fast shots can throw one that falls, and a blast, in metres a second; how much of that is left for a strong one; and a push that brings one down that is still on its feet
// The furnace has a fire in its belly. When it is stopped it swells and bursts, and takes everyone near it along; when it gets to the
// player it does that by itself. Frozen and shattered, it doesn't. swells, hisses: seconds until it bursts, after it is stopped and when it
// has got to the player. wide: how far that reaches. harms: how close the player has to be to feel all of it, and to feel any of it.
// stopped: how much of it is left for the player if it was shot while it hissed. hp, pace: next to the others of its round
export const FIRE = { swells: .32, hisses: .95, wide: 2.3, harms: [1.35, 2.5], stopped: .55, hp: 1.3, pace: .84 };
// how they get about: movement, metres a second, how much their arms reach out
export const GAITS = { shamble: { clip: 'shamble', speed: .56, arms: .55 }, reach: { clip: 'reach', speed: .4, arms: 0 }, drag: { clip: 'drag', speed: .42, arms: .35 }, run: { clip: 'run', speed: 1.55, arms: .25, quick: 1.6 } };      // quick: how much faster it climbs in

// ---- bodies, bones and movements
const LOOKS = ['suit', 'worker', 'drifter', 'gown'], looks = []; let clips = {}, UP = [], MOVED = [], LEGS = [], B = {}, loading = null;
export const load = () => loading ??= (async () => {
  const [m, ...pics] = await Promise.all([model('zombies-2.bin'), ...LOOKS.flatMap(n => [pictureOf('dead', `zom_${n}_c`, { color: true }), pictureOf('dead', `zom_${n}_n`)])]), { info } = m;
  UP = info.up; info.bones.forEach((n, i) => { B[n.replace('.', '')] = i; }); MOVED = info.moved.map(n => info.bones.indexOf(n)); LEGS = ['thigh.L', 'shin.L', 'thigh.R', 'shin.R'].map(n => info.bones.indexOf(n));
  const turns = Float32Array.from(m.list(Int16Array, info.turns), v => v / 32767), hips = Float32Array.from(m.list(Int16Array, info.hips), v => v / 4000);
  for (const [k, c] of Object.entries(info.clips)) clips[k] = { ...c, name: k, q: turns.subarray(c.at * 80, (c.at + c.n) * 80), h: hips.subarray(c.at * 3, (c.at + c.n) * 3), pace: Math.hypot(...c.total) / c.T, hip: info.meshes[2].joints[0][1] };
  info.meshes.forEach((o, i) => { const j = Float32Array.from(o.joints.flat()); looks.push({ name: o.name, geometry: m.parts[o.name], color: pics[i * 2], bumps: pics[i * 2 + 1], rest: j, mark: Object.fromEntries(Object.entries(o.mark).map(([k, v]) => [k, V(...v)])), ratio: j[1] / info.meshes[2].joints[0][1] }); });
  for (const z of all) z.make();
})().catch(e => { loading = null; throw e; });

// One moment of a movement: the turn of each moved bone, and where the hips are.
const pose = () => ({ q: new Float32Array(80), x: 0, y: 0, z: 0 }), P0 = pose(), P1 = pose(), P2 = pose();
function sample(c, t, out) {
  let f = c.loop ? ((t / c.T) % 1 + 1) % 1 * c.n : clamp(t / c.T) * (c.n - 1), i = Math.min(c.n - 1, Math.floor(f)), j = c.loop ? (i + 1) % c.n : Math.min(c.n - 1, i + 1); f -= i; const { q, h } = c, a = i * 80, b = j * 80;
  for (let k = 0; k < 80; k += 4) { const s = q[a + k] * q[b + k] + q[a + k + 1] * q[b + k + 1] + q[a + k + 2] * q[b + k + 2] + q[a + k + 3] * q[b + k + 3] < 0 ? -f : f, g = 1 - f; const x = q[a + k] * g + q[b + k] * s, y = q[a + k + 1] * g + q[b + k + 1] * s, z = q[a + k + 2] * g + q[b + k + 2] * s, w = q[a + k + 3] * g + q[b + k + 3] * s, l = 1 / Math.sqrt(x * x + y * y + z * z + w * w); out.q[k] = x * l; out.q[k + 1] = y * l; out.q[k + 2] = z * l; out.q[k + 3] = w * l; }
  out.y = h[i * 3] * (1 - f) + h[j * 3] * f; if (!c.loop) { out.x = out.z = 0; return out; }      // the way they go is in `gone`; here is only how they sway
  const back = j < i ? 1 : 0; out.x = (h[i * 3 + 1] - c.total[0] * i / c.n) * (1 - f) + (h[j * 3 + 1] + back * c.total[0] * 0 - c.total[0] * j / c.n) * f; out.z = (h[i * 3 + 2] - c.total[1] * i / c.n) * (1 - f) + (h[j * 3 + 2] - c.total[1] * j / c.n) * f; return out;
}
// How far a movement that doesn't go round has taken them by then: [x, z].
const G0 = [0, 0], G1 = [0, 0];
function gone(c, t, out) { const f = clamp(t / c.T) * (c.n - 1), i = Math.min(c.n - 1, Math.floor(f)), j = Math.min(c.n - 1, i + 1), k = f - i; out[0] = c.h[i * 3 + 1] * (1 - k) + c.h[j * 3 + 1] * k; out[1] = c.h[i * 3 + 2] * (1 - k) + c.h[j * 3 + 2] * k; return out; }
function blend(a, b, w, mask = null) {      // a becomes a mix of both
  for (let k = 0, n = 0; k < 80; k += 4, n++) { const m = mask ? w * mask[n] : w; if (!m) continue; const p = a.q, q = b.q, s = p[k] * q[k] + p[k + 1] * q[k + 1] + p[k + 2] * q[k + 2] + p[k + 3] * q[k + 3] < 0 ? -m : m, g = 1 - m, x = p[k] * g + q[k] * s, y = p[k + 1] * g + q[k + 1] * s, z = p[k + 2] * g + q[k + 2] * s, v = p[k + 3] * g + q[k + 3] * s, l = 1 / Math.sqrt(x * x + y * y + z * z + v * v); p[k] = x * l; p[k + 1] = y * l; p[k + 2] = z * l; p[k + 3] = v * l; }
  if (!mask) { a.x += (b.x - a.x) * w; a.y += (b.y - a.y) * w; a.z += (b.z - a.z) * w; } return a;
}
const ARMS = [0, 0, .25, .5, .4, .2, 1, 1, 1, 1, 0, 0, 0, 1, 1, 1, 1, 0, 0, 0];      // how much each moved bone follows when only the arms do something

// ---- where they can be hit: from one bone to another (or a mark), how thick, and what it is called
const HITS = () => [[B.head, 'top', .108, 'head'], [B.neck, B.head, .08, 'neck'], [B.chest, B.neck, .175, 'torso'], [B.hips, B.chest, .165, 'torso'], [B.armL, B.foreL, .062, 'armL'], [B.foreL, 'tipL', .055, 'armL'], [B.armR, B.foreR, .062, 'armR'], [B.foreR, 'tipR', .055, 'armR'], [B.thighL, B.shinL, .09, 'legL'], [B.shinL, B.footL, .068, 'legL'], [B.thighR, B.shinR, .09, 'legR'], [B.shinR, B.footR, .068, 'legR']];
const SPOTS = [0, 1, 2, 2, 2, 3, 3, 3, 4, 5, 6, 7, 8, 9, 10, 11];      // which of those ice grows on, and how often
let HIT = null; const OF = { head: () => B.head, neck: () => B.neck, torso: () => B.chest, armL: () => B.foreL, armR: () => B.foreR, legL: () => B.shinL, legR: () => B.shinR };

// ---- how they look: painted cloth and skin, burnt where they were hit, and at the end they burn away to ash
export const night = { uMoon: { value: 0 } };               // how strong the cold light is that comes round their edges
// uBelly: for those with a fire in them. How high up it is, how far the belly has swollen, and how hot it is.
export const LOOK = { id: 2, matter: cold.FROST.matter, vertex: 'uniform vec3 uBelly; varying float vMist;\n' + HAZE_GLSL, late: 'vMist = misty(uLook * mvPosition.xyz, length(mvPosition.xyz)); ', form: 'if (uBelly.y > 0.) { vec3 m = position - vec3(0., uBelly.x, .03), e = m / vec3(.25, .25, .24); float k = .13 * uBelly.y * exp(-dot(e, e) * .8) * smoothstep(-.16, .10, m.z + .05); vec3 way = normalize(vec3(m.x, m.y * .7, max(.05, m.z + .12))); rest.xyz += way * k; faces = normalize(normal + way * k * 2.4); } ',
  pars: cold.FROST.pars + `uniform vec3 uFogColor; varying float vMist; varying vec3 vWall; uniform vec3 uBelly; uniform vec4 uWound[5]; uniform float uGone, uSore, uMoon, uVeil, uEmber; uniform int uWounds; uniform vec3 uTint;
float zh(vec3 p) { p = fract(p * .3183099 + .1) * 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float zn(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(mix(mix(zh(i), zh(i + vec3(1., 0., 0.)), f.x), mix(zh(i + vec3(0., 1., 0.)), zh(i + vec3(1., 1., 0.)), f.x), f.y), mix(mix(zh(i + vec3(0., 0., 1.)), zh(i + vec3(1., 0., 1.)), f.x), mix(zh(i + vec3(0., 1., 1.)), zh(i + 1.), f.x), f.y), f.z); }`,
  code: `
  diffuseColor.rgb *= uTint;
  if (uEmber > 0.) { float g = zn(vWall * 5.5) * .62 + zn(vWall * 13.) * .38, k = abs(g - .5), deep = smoothstep(.05, .0, k); diffuseColor.rgb *= 1. - .75 * smoothstep(.11, .02, k) * uEmber; totalEmissiveRadiance += vec3(3.6, .30, .045) * deep * deep * uEmber * (.35 + .65 * zn(vWall * 2.3 + uEmber)); }
  if (uBelly.z > 0.) {      // burnt through from the inside: a black crust with the fire showing through its cracks
    vec3 e = (vWall - vec3(0., uBelly.x + .02, .07)) / vec3(.19, .19, .21); float n = zn(vWall * 11.) * .6 + zn(vWall * 29.) * .4, d = length(e) + (n - .5) * .9, burnt = smoothstep(1.1, .92, d), core = exp(-d * d * 1.7), hot = uBelly.z;
    float rough = zn(vWall * 47.), wide = (.012 + .055 * core * min(2.2, hot)) * (.45 + 1.1 * rough), a = abs(zn(vWall * 12. + 3.) * .62 + zn(vWall * 29.) * .26 + rough * .12 - .5), b = abs(zn(vWall * 25. + 9.) * .8 + rough * .2 - .5), vein = max(smoothstep(wide, wide * .1, a), .5 * smoothstep(wide * .7, .0, b) * smoothstep(.35, .6, n));
    diffuseColor.rgb = mix(diffuseColor.rgb * mix(.32, 1., smoothstep(.95, 2.2, d)), vec3(.040, .027, .022) * (.5 + n), burnt * .96); totalEmissiveRadiance += ((vec3(5.6, 1.25, .11) * vein * (.22 + .78 * core) + vec3(1.15, .13, .006) * core * core * n) * burnt + vec3(1.9, .34, .02) * exp(-pow((d - 1.02) / .05, 2.))) * hot;
  }
  if (uWounds > 0 || uGone > 0.) {
    float g = zn(vWall * 13.) * .6 + zn(vWall * 34.) * .4, k = 0., rim = 0.;
    for (int i = 0; i < 5; i++) { if (i >= uWounds) break; if (uWound[i].w < 0.) continue; float d = distance(vWall, uWound[i].xyz) / uWound[i].w + (g - .5) * .75; k = max(k, 1. - smoothstep(.35, 1., d)); rim = max(rim, exp(-pow((d - .62) / .16, 2.))); }
    diffuseColor.rgb *= mix(vec3(1.), vec3(.085, .05, .042), k); totalEmissiveRadiance += vec3(2.6, .46, .04) * rim * rim * uSore;
    if (uGone > 0.) { float e = g + clamp(vWall.y * .16, 0., .3) - uGone * 1.42; if (e < 0.) discard; diffuseColor.rgb *= mix(.05, 1., smoothstep(0., .42, e) * (1. - uGone * .7)); totalEmissiveRadiance += vec3(5.2, 1.15, .1) * pow(1. - smoothstep(0., .075, e), 1.5) + vec3(1.1, .16, .01) * smoothstep(.3, .0, e) * .35; }
  }` + cold.FROST.code,
  end: cold.FROST.end + `
  { float edge = 1. - saturate(dot(geometryNormal, geometryViewDir)); vec3 up = uLook * geometryNormal; outgoingLight += vec3(.34, .52, .86) * uMoon * edge * edge * edge * (.35 + .65 * saturate(up.y * .7 + .4)) * (.10 + diffuseColor.rgb); float torch = uTorchOn * smoothstep(.915, .985, 1. - (1. + normalize(geometryPosition).z) * uBeam);
    outgoingLight = mix(outgoingLight, vec3(.055, .08, .11) * mix(.1, 1., uMoon), uVeil); outgoingLight = mix(outgoingLight, uFogColor + vec3(.05) * torch, vMist); }` };

// ---- one of them
export const all = [], p = V(), q = V(), s = V(), toward = [0, 0], axis = V(), tmp = new Float32Array(4), UPRIGHT = { shamble: 1, reach: 1, drag: 1, bang: 1, swipe: 1 }, STANDS = { walk: 1, swipe: 1, stand: 1, wind: 1, spew: 1, choke: 1 };
let clock = 0, struckAt = -9; const striking = () => { let n = 0; for (const z of all) if (z.alive && z.act === 'swipe' && !(z.iced > 0)) n++; return n; };
let tell = {};      // what the rest of the game wants to hear about: see `events` in game.js
const DETAIL = .99;      // how much of half the picture's height one metre of somebody covers, until they are drawn with everything they have: that is a good three metres away
export class Zombie extends Foe {
  kind = 'zombie'; sort = 'zombie'; name = 'Zombie'; gaze = [1.35, .36, .03]; main = 'torso'; skin = .02; grain = 8; tone = [.10, .105, .085]; act = 'off'; layers = []; l = new Float32Array(92); w = new Float32Array(92); at = new Float32Array(69); rows = new Float32Array(276); lost = {}; limb = {}; tip = { L: V(), R: V() }; top = V(); before = new Float32Array(69); past = [0, 0, 0, 0, 1]; shoved = V(); doll = new Doll(); limp = false; sides = THREE.DoubleSide;
  u = { uBones: { value: this.rows }, uWound: { value: Array.from({ length: 5 }, () => new THREE.Vector4()) }, uWounds: { value: 0 }, uGone: { value: 0 }, uSore: { value: 0 }, uTint: { value: new THREE.Color(1, 1, 1) }, uMoon: night.uMoon, uVeil: { value: 0 }, uEmber: { value: 0 }, uBelly: { value: new THREE.Vector3() }, uCold: this.chill, ...haze };
  make() {
    if (this.mesh) return; HIT ??= HITS(); const { uBones, ...rest } = this.u; const m = painted({ base: looks[0].color, normal: looks[0].bumps }, { metalness: 0, alphaTest: .5, side: THREE.DoubleSide, cloth: .45, skin: { uBones }, look: { ...LOOK, uniforms: rest } });
    this.mesh = new THREE.Mesh(looks[0].geometry, m); this.mesh.visible = false; this.mesh.frustumCulled = false; stage.add(this.mesh);
  }
  // o: { hp, gait, look, x, z, turn (the way it faces: 0 is towards where the player's back was), big: times as tall, strong: hard to stop, with
  // embers showing through its skin }
  start(o) {
    cold.warm(this); const look = this.look = this.pick(o); this.mesh.geometry = look.geometry; const m = this.mesh.material; m.map = look.color; m.normalMap = look.bumps; this.gait = GAITS[o.gait ?? 'shamble'];
    Object.assign(this, { alive: true, doomed: 0, hp: o.hp ?? 130, full: o.hp ?? 130, x: o.x, z: o.z, turn: o.turn ?? 0, y: o.y ?? 0, size_: grow() * rand(.96, 1.05) * (o.big ?? 1), strong: !!o.strong, act: 'walk', t: 0, went: 0, hot: false, part: null, vy: 0, vx: 0, vz: 0, tip_: 0, since: 0, s: 0, lean: rand(-.09, .12), tilt: rand(-.3, .3), jaw: .2, jawTo: .2, moan: rand(1, 4), kick: V(), kickV: V(), slow: 0, sore: 0, swung: 0, gate: null, limp: false, knocked: false, pace: rand(.88, 1.14) * rules.pace, arms: this.gait.arms * rand(.5, 1.3), armsAt: rand(0, 1.7), seed: rand(0, 100), foot: 0 });
    const more = o.strong ? TOUGH : 1; this.limb = { armL: LIMB.arm * more, armR: LIMB.arm * more, legL: LIMB.leg * more, legR: LIMB.leg * more }; this.name = o.strong ? 'Brute' : 'Zombie'; this.u.uEmber.value = o.strong ? 1 : 0; this.lost = {}; this.u.uWounds.value = 0; this.u.uGone.value = this.u.uSore.value = this.u.uVeil.value = 0; this.floor = this.lift = this.stride = this.reach = this.heed = this.off = undefined; this.sag = this.back = 0; this.low = this.outside = this.thud = this.burns = false; this.lies = 0; this.u.uTint.value.setRGB(rand(.86, 1.08), rand(.88, 1.05), rand(.86, 1.04)); if (o.strong) this.u.uTint.value.multiplyScalar(.62); this.wounds = 0; this.shoved.set(0, 0, 0); this.past[4] = 0; this.fire = !!o.fire; this.swollen = this.heat = this.smoke = 0; this.u.uBelly.value.set((look.rest[B.hips * 3 + 1] + look.rest[B.chest * 3 + 1]) / 2 + .01, 0, 0); if (this.fire) { this.name = 'Furnace'; this.heat = 1; this.pace *= FIRE.pace; this.lean = rand(-.15, -.07); this.u.uTint.value.multiplyScalar(.78); } this.layers.length = 0; this.play(this.gait.clip, { at: rand(0, 2), fade: 0 }); this.mesh.visible = true; return this;
  }
  pick(o) { return looks[o.look ?? Math.floor(rand(0, looks.length))]; }
  // Goes over to another movement within `fade` seconds. back: played from its end to its start.
  play(name, { fade = .28, speed = 1, back = false, at = 0 } = {}) { const c = clips[name]; this.layers.push(this.now = { c, t: back ? c.T - at : at, speed, w: this.layers.length && fade ? 0 : 1, in: fade ? 1 / fade : 99, back }); if (this.layers.length > 3) this.layers.shift(); return this.now; }
  get over() { const n = this.now; return !n.c.loop && (n.back ? n.t <= 0 : n.t >= n.c.T); }
  get far() { return Math.hypot(this.x, this.z); }

  // ---- the bones
  move(dt) {
    for (const o of this.layers) { const was = o.t; o.t += dt * o.speed * (o.back ? -1 : 1); o.w = Math.min(1, o.w + dt * o.in); if (!o.c.loop && o === this.now) { gone(o.c, was, G0); gone(o.c, o.t, G1); const k = this.size_ * this.look.ratio * (this.stride ?? 1), x = (G1[0] - G0[0]) * k, z = (G1[1] - G0[1]) * k, a = Math.sin(this.turn), c = Math.cos(this.turn); this.x += c * x + a * z; this.z += c * z - a * x; } }
    while (this.layers.length > 1 && this.layers[1].w >= 1) this.layers.shift();
  }
  bones(dt) {
    if (this.limp) { this.doll.pose(this); this.shape(); return; } const { l, w, at, look, kick } = this, rest = look.rest; sample(this.layers[0].c, this.layers[0].t, P0); for (let i = 1; i < this.layers.length; i++) blend(P0, sample(this.layers[i].c, this.layers[i].t, P1), smooth(this.layers[i].w));
    const reach_ = this.reach ?? 0; if (reach_ > .01) blend(P0, sample(clips.reach, this.armsAt += dt, P2), reach_, ARMS);
    l.fill(0); for (let b = 0; b < 23; b++) l[b * 4 + 3] = 1; for (let n = 0; n < 20; n++) { const b = MOVED[n] * 4; l[b] = P0.q[n * 4]; l[b + 1] = P0.q[n * 4 + 1]; l[b + 2] = P0.q[n * 4 + 2]; l[b + 3] = P0.q[n * 4 + 3]; }
    if (this.sag > 0) for (const b of LEGS) { const i = b * 4, k = 1 - this.sag, s = l[i + 3] < 0 ? -1 : 1, x = l[i] * k, y = l[i + 1] * k, z = l[i + 2] * k, v = l[i + 3] * k + s * this.sag, n = Math.hypot(x, y, z, v) || 1; l[i] = x / n; l[i + 1] = y / n; l[i + 2] = z / n; l[i + 3] = v / n; }      // over a window sill the legs come after, in line with the body
    // hits push it about, each has its own bent back, and the jaw hangs
    const add = (b, x, y, z) => { euler(x, y, z); tmp.set(Q); mul(tmp, 0, l, b * 4, l, b * 4); }; add(B.spine1, this.lean + kick.x * .4, kick.y * .4, kick.z * .35); add(B.chest, kick.x * .6, kick.y * .6, kick.z * .4); add(B.jaw, this.jaw, 0, 0); add(B.fingersL, 0, 0, .25 + this.jaw * .3); add(B.fingersR, 0, 0, -.25 - this.jaw * .3); if (this.tip_) add(B.hips, this.tip_, 0, 0);
    // where to look: at the player
    const S = this.size_, a = Math.sin(this.turn), c = Math.cos(this.turn), lx = (-this.x * c + this.z * a) / S, lz = (-this.x * a - this.z * c) / S, ly = (ground.eye - this.y) / S, H = this.heed ?? .75;
    for (let b = 0; b < 23; b++) {
      const u = UP[b], i = b * 4, j = b * 3; if (u < 0) { w.set(l.subarray(i, i + 4), i); at[j] = P0.x * look.ratio; at[j + 1] = P0.y * look.ratio; at[j + 2] = P0.z * look.ratio; continue; }
      mul(w, u * 4, l, i, w, i); turned(w, u * 4, rest[j] - rest[u * 3], rest[j + 1] - rest[u * 3 + 1], rest[j + 2] - rest[u * 3 + 2]); at[j] = at[u * 3] + R[0]; at[j + 1] = at[u * 3 + 1] + R[1]; at[j + 2] = at[u * 3 + 2] + R[2];
      if ((b === B.neck || b === B.head) && H > 0) { turned(w, i, 0, .08, 1); const [fx, fy, fz] = R; let tx = lx - at[j], ty = ly - at[j + 1], tz = lz - at[j + 2]; const n = Math.hypot(tx, ty, tz) || 1, m = Math.hypot(fx, fy, fz); tx /= n; ty /= n; tz /= n; const d = clamp((fx * tx + fy * ty + fz * tz) / m, -1, 1), off = Math.acos(d); if (off > .02 && off < 2.4) { axis.set(fy * tz - fz * ty, fz * tx - fx * tz, fx * ty - fy * tx).normalize(); const g = Math.min(b === B.neck ? .45 : .75, off * (b === B.neck ? .35 : .85)) * H, h = Math.sin(g / 2); tmp[0] = axis.x * h; tmp[1] = axis.y * h; tmp[2] = axis.z * h; tmp[3] = Math.cos(g / 2); mul(tmp, 0, w, i, w, i); } if (b === B.head) { turned(w, i, 0, 0, 1); const g = this.tilt / 2, h = Math.sin(g); tmp[0] = R[0] * h; tmp[1] = R[1] * h; tmp[2] = R[2] * h; tmp[3] = Math.cos(g); mul(tmp, 0, w, i, w, i); } }
    }
    // the soles of the feet are on the ground, however long the legs are
    let low = 9; const foot = (b, x, y, z) => { const j = b * 3; turned(w, b * 4, x, y, z); low = Math.min(low, at[j + 1] + R[1]); }, stands = this.layers.at(-1).c.name, sole = b => { const y = -rest[b * 3 + 1] + .008; foot(b, 0, y, -.05); foot(b, 0, y, .15); }; if (!this.lost.legL) sole(B.footL); if (!this.lost.legR) sole(B.footR); foot(B.handL, 0, -.03, 0); foot(B.handR, 0, -.03, 0); foot(B.shinL, 0, 0, .05); foot(B.shinR, 0, 0, .05); foot(B.head, 0, .1, .1); foot(B.hips, 0, -.05, -.08); foot(B.chest, 0, 0, .1);
    const want = UPRIGHT[stands] && !this.tip_ && low < .3 ? -low : low < 0 ? -low : 0; this.lift = this.lift === undefined ? want : this.lift + (want - this.lift) * (1 - Math.exp(-dt * 18)); for (let b = 0; b < 23; b++) at[b * 3 + 1] += this.lift;
    this.shape();
  }
  shape() {
    const { w, at, rows, look } = this, { rest } = look; for (let b = 0; b < 23; b++) {      // three rows of a matrix for each bone. What came off is drawn together into the joint it hung from, but not to nothing: a surface without a direction comes out as a white blot
      const i = b * 4, j = b * 3, r = b * 12, off = this.off?.[b] ?? -1, x = w[i], y = w[i + 1], z = w[i + 2], v = w[i + 3], X = rest[j], Y = rest[j + 1], Z = rest[j + 2]; let a0 = 1 - 2 * (y * y + z * z), a1 = 2 * (x * y - z * v), a2 = 2 * (x * z + y * v), b0 = 2 * (x * y + z * v), b1 = 1 - 2 * (x * x + z * z), b2 = 2 * (y * z - x * v), c0 = 2 * (x * z - y * v), c1 = 2 * (y * z + x * v), c2 = 1 - 2 * (x * x + y * y), px = at[j], py = at[j + 1], pz = at[j + 2];
      if (off >= 0) { const k = off * 3; px = at[k]; py = at[k + 1]; pz = at[k + 2]; const e = .004; a0 *= e; a1 *= e; a2 *= e; b0 *= e; b1 *= e; b2 *= e; c0 *= e; c1 *= e; c2 *= e; }
      rows[r] = a0; rows[r + 1] = a1; rows[r + 2] = a2; rows[r + 3] = px - a0 * X - a1 * Y - a2 * Z; rows[r + 4] = b0; rows[r + 5] = b1; rows[r + 6] = b2; rows[r + 7] = py - b0 * X - b1 * Y - b2 * Z; rows[r + 8] = c0; rows[r + 9] = c1; rows[r + 10] = c2; rows[r + 11] = pz - c0 * X - c1 * Y - c2 * Z; }
    this.place(B.head, look.mark.head, this.top); this.place(B.handL, look.mark['finger3-3L'], this.tip.L); this.place(B.handR, look.mark['finger3-3R'], this.tip.R);
  }
  // Where a point of the body at rest is now, in its own metres.
  place(b, v, out) { const j = b * 3, r = this.look.rest; turned(this.w, b * 4, v.x - r[j], v.y - r[j + 1], v.z - r[j + 2]); return out.set(this.at[j] + R[0], this.at[j + 1] + R[1], this.at[j + 2] + R[2]); }
  // From its own metres to the game's.
  out(v) { const k = this.size_ * ground.unit, a = Math.sin(this.turn), c = Math.cos(this.turn), { x, y, z } = v; return v.set(this.mesh.position.x + (c * x + a * z) * k, this.mesh.position.y + y * k, this.mesh.position.z + (c * z - a * x) * k); }
  into(v) { const k = 1 / (this.size_ * ground.unit), a = Math.sin(this.turn), c = Math.cos(this.turn), x = v.x - this.mesh.position.x, y = v.y - this.mesh.position.y, z = v.z - this.mesh.position.z; return v.set((c * x - a * z) * k, y * k, (a * x + c * z) * k); }
  draw(dt) {
    const U = ground.unit, m = this.mesh, real = this.outside ? ground.y : floorAt(this.x, this.z), y = real ?? this.floor ?? ground.y; if (this.act === 'climb') this.y = Math.max(-.2, this.hips - this.at[1] * this.size_); this.floor = this.floor === undefined || Math.abs(this.floor - y) > U ? y : this.floor + (y - this.floor) * (1 - Math.exp(-dt * 6));
    m.position.set(this.x * U, this.floor + this.y * U, this.z * U); m.rotation.y = this.turn; m.scale.setScalar(this.size_ * U); m.updateMatrixWorld(); const j = B.chest * 3; this.out(this.pos.set(this.at[j], this.at[j + 1], this.at[j + 2])); this.r = .42 * U; this.size = .45 * U;
    if (!this.outside && (this.alive || this.u.uGone.value < .5)) { p.set(this.at[0], this.limp ? this.at[1] : 0, this.at[2]); this.out(p); p.y += (this.limp ? .12 : .3) * U; shade(p, .27 * U * this.size_ * (this.heft ?? 1)); }
    if (this.fire && this.act !== 'dying') this.blaze(dt, U); if (this.alive && !this.lost.head && !(this.iced > 0)) this.eyes(U);
  }
  // For the picture that is about to be drawn: not at all when it is out of sight, and further away with far fewer triangles and without their backs.
  sight(always, wide, tall) {
    const m = this.mesh, g = this.look.geometry, f = g.userData.far, U = ground.unit, R = 1.35 * this.size_ * U; s.copy(this.pos).applyMatrix4(lens.matrixWorldInverse); const away = Math.max(0, -s.z);
    m.layers.mask = always || (-s.z > -R && Math.abs(s.x) < away * wide + R * Math.hypot(1, wide) && Math.abs(s.y) < away * tall + R * Math.hypot(1, tall)) ? 1 : 0;
    if (!f) return; const near = this.size_ * U / tall > away * (m.geometry === f ? DETAIL * 1.14 : DETAIL); const met = m.material.userData; m.geometry = near ? g : f; m.material.side = near || !met.drawn ? this.sides : THREE.FrontSide; met.drawn ||= m.layers.mask > 0;      // three keeps the program of its first picture for both
  }
  // The fire in it: it flickers, lights the room, smokes, and can be seen in its mouth. swollen: 0 to 1, about to burst.
  blaze(dt, U) {
    const ice = this.iced > 0, k = this.swollen, b = this.u.uBelly.value, s_ = this.size_, want = ice ? .05 : .8 + .3 * Math.sin(this.seed + clock * 7.3) * Math.sin(this.seed * 1.7 + clock * 4.1) + (calm ? .12 : .3 * Math.random()) + k * 3; this.heat += (want - this.heat) * (1 - Math.exp(-(dt || .016) * (ice ? 6 : 14))); b.y = 1 + .05 * Math.sin(this.seed + clock * 2.6) + k * 1.5 + (k ? .12 * Math.sin(clock * 46) * k : 0); b.z = this.heat;
    this.out(this.place(B.spine2, q.set(0, b.x, .16 + .1 * b.y), p)); const h = this.heat; glow(p, (this.outside ? .12 : .34) * h * (1 + k), 1, .40, .075); if (ice) return; flare({ pos: p, size: (.62 + k * .9) * U * s_, once: true, hold: true, ahead: .12 * U, color: [.13 * h, .030 * h, .003 * h] }); const veil = this.u.uVeil.value;
    if (!this.lost.head) { this.out(this.place(B.head, this.look.mark.mouth, p)); const l = p.length(); p.multiplyScalar(1 - .07 * U / l); flare({ pos: p, size: (.10 + .10 * this.jaw + k * .2) * U * s_, once: true, hold: true, color: [1.5 * h, .42 * h, .05 * h] }); }
    if (veil > .5 || (this.smoke -= dt) > 0) return; this.smoke = (calm ? .34 : .13) / (1 + k * 2); this.out(this.place(B.chest, q.set(rand(-.16, .16), b.x + rand(.1, .42), rand(-.12, .14)), p)); puff(p, rand(.16, .30) * U, { v: V(rand(-.06, .06), rand(.24, .44), rand(-.06, .06)).multiplyScalar(U), life: rand(1, 1.7), alpha: .42, ember: rand(0, .5), tint: [.05, .045, .042], from: .35 });
    for (let i = k ? 3 : 1; i--;) spark({ pos: p, v: V(rand(-.22, .22), rand(.25, .8), rand(-.22, .22)).multiplyScalar(U), life: rand(.6, 1.3), fall: -.1 * U, drag: .8, long: .012, wide: rand(.003, .006) * U, color: [5, 1.5, .2] });
  }
  eyes(U) { for (const k of ['eyeL', 'eyeR']) { this.place(B.head, this.look.mark[k], p); this.out(p); const l = p.length(), near = clamp(l / U * .34, .42, 1); p.multiplyScalar(1 - .05 * U / l); const z = .036 * U * (this.hot ? 1.2 : 1) * near, g = (.8 + .2 * Math.sin(this.seed + this.t * 7)) * (this.hot ? 1.4 : 1), c = this.gaze; flare({ pos: p, size: z, once: true, hold: true, color: [c[0] * g, c[1] * g, c[2]] }); flare({ pos: p, size: z * 3.6, once: true, hold: true, color: [c[0] * .074 * g, c[1] * .067 * g, c[2] * .07] }); } }

  // ---- frozen, or with a shock running through it (cold.js)
  point(out) {      // some place on its skin
    let s, n = 9; do s = HIT[SPOTS[Math.floor(rand(0, SPOTS.length))]]; while (this.lost[s[3]] && --n); const at = this.at, [b, e, r] = s, j = b * 3, k = Math.random(), E = e === 'top' ? this.top : e === 'tipL' ? this.tip.L : e === 'tipR' ? this.tip.R : q.fromArray(at, e * 3); out.set(at[j] + (E.x - at[j]) * k, at[j + 1] + (E.y - at[j + 1]) * k, at[j + 2] + (E.z - at[j + 2]) * k); const x = rand(-1, 1), y = rand(-1, 1), z = rand(-1, 1), l = r * rand(.5, 1) / (Math.hypot(x, y, z) || 1); out.x += x * l; out.y += y * l; out.z += z * l; return this.out(out);
  }
  jolt(share) { this.kickV.x += rand(-9, 4) * share; this.kickV.y += rand(-9, 9) * share; this.kickV.z += rand(-8, 8) * share; this.jawTo = .75; }
  crumbles() { if (this.gate) this.gate.left?.(this); }

  // ---- being shot at
  meets(ray) {
    const k = 1 / (this.size_ * ground.unit), a = Math.sin(this.turn), c = Math.cos(this.turn), m = this.mesh.position, ox = ray.origin.x - m.x, oy = ray.origin.y - m.y, oz = ray.origin.z - m.z, d = ray.direction, o = p.set((c * ox - a * oz) * k, oy * k, (a * ox + c * oz) * k), v = q.set(c * d.x - a * d.z, d.y, a * d.x + c * d.z), { at } = this; let best = 0, n = -1;
    for (const [i, e, r, name] of HIT) {
      n++; if (this.lost[name]) continue; const j = i * 3, E = e === 'top' ? this.top : e === 'tipL' ? this.tip.L : e === 'tipR' ? this.tip.R : null, x = at[j], y = at[j + 1], z = at[j + 2], X = (E ? E.x : at[e * 3]) - x, Y = (E ? E.y : at[e * 3 + 1]) - y, Z = (E ? E.z : at[e * 3 + 2]) - z;
      // the closest the line of the shot comes to the line of the bone
      const L = X * X + Y * Y + Z * Z || 1e-6, wx = o.x - x, wy = o.y - y, wz = o.z - z, b = v.x * X + v.y * Y + v.z * Z, dd = v.x * wx + v.y * wy + v.z * wz, ee = X * wx + Y * wy + Z * wz, den = L - b * b; let g = den > 1e-6 ? clamp((ee - b * dd) / den) : 0; const t = b * g - dd; if (t < 0) continue;
      const fx = wx + v.x * t - X * g, fy = wy + v.y * t - Y * g, fz = wz + v.z * t - Z * g, easy = r * (this.bulk ?? 1) * (this.thick?.[n] ?? 1) * (this.fire && name === 'torso' ? 1.35 : 1) + t * .008, off = fx * fx + fy * fy + fz * fz; if (off > easy * easy) continue; const hit = Math.max(.05, t - Math.sqrt(easy * easy - off)); if (!best || hit < best) { best = hit; this.part = name; this.spot = n; } }
    return best / k;
  }
  // What a hit looks like: dust and old cloth, no blood.
  struck(at, dir, quiet) {
    const U = ground.unit; if (!quiet) { flare({ pos: at, size: .16 * U, kind: 1, life: .07, turn: rand(0, 3), color: [3.2, 1.9, .9] }); } puff(at, rand(.1, .17) * U, { v: V(rand(-.2, .2), rand(-.1, .3), rand(-.2, .2)).multiplyScalar(U * .4), life: rand(.5, .9), alpha: .62, tint: [.075, .062, .055], from: .35 });
    for (let i = 0; i < (quiet ? 3 : 8); i++) spark({ pos: at, v: V(rand(-1, 1), rand(-.4, 1.3), rand(-1, 1)).multiplyScalar(U * .38).addScaledVector(dir ?? p.copy(at).normalize(), (i & 1 ? 1 : -.6) * U * .3), life: rand(.35, .8), fall: 4 * U / 2.6, drag: .8, long: .012, wide: rand(.003, .008) * U, color: i % 4 ? [.05, .035, .03] : [2.6, .8, .12] });
  }
  hurt(damage, at, where) {
    if (!this.alive) return false; const blown = where === 'blast', part = blown ? 'torso' : where ?? this.part ?? 'torso'; if (!blown && this.blow) { this.shoved.addScaledVector(this.blow.dir, Math.min(4, .6 + damage * .1)); if (this.shoved.length() > HURL) this.shoved.setLength(HURL); } let took = damage * (PARTS[part] ?? 1); this.hp -= took; this.sore = 1; if (this.moan > .7) this.moan = Math.min(this.moan, rand(.1, .7));
    // where it was hit, on the body at rest: burnt there from now on
    if (!blown && at) this.scar(at, OF[part](), (rand(.075, .11) + Math.min(.08, damage * .0006)) * (part === 'head' ? .62 : 1));
    else if (blown) { for (let i = 0; i < 3; i++) this.u.uWound.value[this.wounds++ % 5].set(rand(-.18, .18), rand(.7, 1.5), rand(0, .16), rand(.16, .28)); this.u.uWounds.value = Math.min(5, this.wounds); }
    this.u.uSore.value = 1; const hard = Math.min(1.6, damage / 60) * (this.strong ? .35 : 1), away = Math.atan2(this.x, this.z), side = Math.sin(away - this.turn), front = -Math.cos(away - this.turn);      // the way the shot pushes, seen from its own front
    this.kickV.x += -front * hard * (part === 'head' ? 9 : 6) * (calm ? .5 : 1); this.kickV.z += (part.endsWith('L') ? -1 : part.endsWith('R') ? 1 : rand(-.6, .6)) * hard * 4; this.kickV.y += (part.endsWith('L') ? -1 : part.endsWith('R') ? 1 : rand(-.7, .7)) * hard * 6 + side * hard * 2; this.slow = Math.min(1, this.slow + hard * .55); const push = Math.min(1.5, damage * .006) * (blown ? 1.4 : 1) * (this.strong ? .3 : 1); this.vx += Math.sin(away) * push; this.vz += Math.cos(away) * push;
    if (this.hp > 0) { if (part in this.limb) { this.limb[part] -= damage; if (this.limb[part] <= 0) this.lose(part); } else if (blown && damage > 60 && Math.random() < .7) this.lose(Math.random() < .5 ? 'legL' : 'legR'); if (this.hp > 0) return false; }
    if (part === 'head') this.lose('head'); this.die(blown || force.kills ? 1.3 : 1); return true;
  }
  // A mark on its skin, where it goes along with bone `b`. wide: how large, or below 0 for a dent (warden.js).
  scar(at, b, wide) {
    const j = b * 3, r = this.look.rest; this.into(s.copy(at)); const x = s.x - this.at[j], y = s.y - this.at[j + 1], z = s.z - this.at[j + 2]; tmp[0] = -this.w[b * 4]; tmp[1] = -this.w[b * 4 + 1]; tmp[2] = -this.w[b * 4 + 2]; tmp[3] = this.w[b * 4 + 3]; turned(tmp, 0, x, y, z); this.u.uWound.value[this.wounds++ % 5].set(r[j] + R[0], r[j + 1] + R[1], r[j + 2] + R[2], wide); this.u.uWounds.value = Math.min(5, this.wounds);
  }
  // An arm, a leg or the head comes off, in a burst of dust and cinders.
  lose(part) {
    if (this.lost[part]) return; this.lost[part] = true; const S = part.at(-1), off = this.off ??= {}, U = ground.unit; let b;
    if (part === 'head') { off[B.head] = off[B.jaw] = b = B.neck; off[B.head] = B.head; off[B.jaw] = B.head; b = B.head; } else if (part.startsWith('arm')) { b = B['fore' + S]; off[b] = off[B['hand' + S]] = off[B['fingers' + S]] = b; } else { b = B['shin' + S]; off[b] = off[B['foot' + S]] = b; }
    this.out(p.set(this.at[b * 3], this.at[b * 3 + 1], this.at[b * 3 + 2])); const at = p.clone(); for (let i = 0; i < 4; i++) puff(at, rand(.18, .3) * U, { v: V(rand(-.4, .4), rand(-.1, .5), rand(-.4, .4)).multiplyScalar(U * .6), life: rand(.7, 1.3), alpha: .75, ember: i ? 0 : 1.1, tint: [.07, .058, .052], from: .35 });
    for (let i = 0; i < (calm ? 10 : 24); i++) spark({ pos: at, v: V(rand(-1, 1), rand(-.3, 1.4), rand(-1, 1)).multiplyScalar(U * rand(.3, .95)), life: rand(.4, 1), fall: 4 * U / 2.6, drag: .9, long: .012, wide: rand(.004, .012) * U, color: i % 3 ? [.05, .036, .03] : [4.2, 1.2, .16] }); tell.torn?.(at, part);
    if (part.startsWith('leg') && this.alive && this.act !== 'climb' && this.act !== 'dying' && !this.outside) this.drop();
  }
  // On hands and knees from now on.
  drop() { if (this.low) return; this.low = true; this.hp = Math.max(this.hp, 30); this.act = 'fall'; this.t = 0; this.stride = .55; this.play('down', { fade: .16, speed: 2.1, at: .15 }); }
  gone() { super.gone(); this.doll.open(false); this.limp = false; this.act = 'off'; this.gate = null; this.off = null; this.low = this.outside = false; this.lift = this.floor = this.stride = this.reach = this.heed = undefined; }
  die(big = 1) {
    if (this.act === 'dying' || this.act === 'off') return; const was = this.act, { gate, doll } = this, U = ground.unit, b = this.blow, heavy = this.strong ? HEAVY : 1; this.alive = this.hot = false; this.heed = 0; this.t = 0; this.act = 'dying'; this.wait = rand(.5, .9); if (gate) gate.left?.(this); tell.dead?.(this.pos, this);
    if (this.fire) { this.act = 'swell'; this.early = was === 'fuse'; this.from = this.swollen; this.tip_ = 0; tell.swell?.(this.pos, this); return; }
    // From here on it is a body that falls (ragdoll.js), pushed by what stopped it, and never on top of the player.
    this.lain = 0; this.limp = true; this.thud = this.burns = false; doll.start(this, gate, b ? b.part === 'blast' ? 'blast' : this.part : ''); if (b?.part === 'blast') doll.blown(b.at.x / U, (b.at.y - this.floor) / U, b.at.z / U, BLAST * heavy); else { const k = this.shoved.length() * heavy * (big > 1.2 ? 1.5 : 1); if (k > .1) { s.copy(b?.at ?? this.pos); q.copy(this.shoved).normalize(); doll.push(s.x / U, (s.y - this.floor) / U, s.z / U, q.x, q.y + .12, q.z, k, this.part === 'head' ? .35 : this.part?.startsWith('leg') ? .2 : .7); } }
    if (!this.outside && this.far < 2.1) doll.away(1.5); doll.open(b?.part !== 'blast'); this.numb = 0;      // the blast that stopped it doesn't push it twice
  }
  // In the pull of a black hole (hole.js): it is dragged over the floor and bent towards it, until it can't stand any more.
  drawn(at, k, axis, dt) {
    if (this.outside || this.act === 'climb' || this.act === 'rise') return; const U = ground.unit, dx = at.x / U - this.x, dz = at.z / U - this.z, l = Math.hypot(dx, dz) || 1, x = dx / l, z = dz / l, heavy = this.strong ? HEAVY : 1, a = Math.sin(this.turn), c = Math.cos(this.turn), stood = !!UPRIGHT[this.now?.c.name] || this.low;
    if (stood && thing(this.x + x * .4, this.z + z * .4) < .3) { const go = 3.3 * k * heavy * Math.min(1, l / .5), h = 1 - Math.exp(-dt * 9); this.vx += (x * go - z * go * .35 - this.vx) * h; this.vz += (z * go + x * go * .35 - this.vz) * h; }
    this.kickV.x += (a * x + c * z) * 62 * k * heavy * dt; this.kickV.z -= (c * x - a * z) * 50 * k * heavy * dt; this.kickV.y += Math.sin(clock * 17 + this.seed) * 30 * k * dt; this.slow = 1; this.jawTo = .6; if (!this.strong) { this.hot = false; if (this.act === 'swipe') { this.act = 'walk'; this.swung = .6; this.play(this.gait.clip, { fade: .2 }); } }
  }
  // What something at this place touches: the nearest part of it that is still there.
  touches(at, wide) {
    if (at.distanceTo(this.pos) > 1.5 * this.size_ * ground.unit) return false; const k = 1 / (this.size_ * ground.unit), o = this.into(s.copy(at)), { at: P } = this; let best = wide * k, found = null, n = -1;
    for (const [i, e, r, name] of HIT) { n++; if (this.lost[name]) continue; const j = i * 3, E = e === 'top' ? this.top : e === 'tipL' ? this.tip.L : e === 'tipR' ? this.tip.R : null, x = P[j], y = P[j + 1], z = P[j + 2], X = (E ? E.x : P[e * 3]) - x, Y = (E ? E.y : P[e * 3 + 1]) - y, Z = (E ? E.z : P[e * 3 + 2]) - z, g = clamp(((o.x - x) * X + (o.y - y) * Y + (o.z - z) * Z) / (X * X + Y * Y + Z * Z || 1e-6)), off = Math.hypot(o.x - x - X * g, o.y - y - Y * g, o.z - z - Z * g) - r * (this.bulk ?? 1) * (this.thick?.[n] ?? 1); if (off < best) { best = off; found = name; this.spot = n; } }
    if (found) this.part = found; return !!found;
  }
  // Stopped by lightning.
  shaken(k) { if (this.limp) this.doll.shake(.5 + .5 * k); }
  // A blast close by, or somebody thrown against it: it reels, and falls on its hands when that was hard enough. way: length 1; k: how fast, in the game's metres a second
  push(way, k) {
    if (this.outside || !UPRIGHT[this.now?.c.name] && !this.low) return; const v = k / ground.unit * (this.strong ? HEAVY * .6 : 1), a = Math.sin(this.turn), c = Math.cos(this.turn); this.vx += way.x * v * .7; this.vz += way.z * v * .7; this.kickV.x += (a * way.x + c * way.z) * v * 5; this.kickV.z -= (c * way.x - a * way.z) * v * 4; this.slow = 1; if (v > DOWN && this.kind === 'zombie' && !this.strong && !this.low && STANDS[this.act]) { this.hot = false; this.knocked = true; this.act = 'fall'; this.t = 0; this.stride = .55; this.play('down', { fade: .14, speed: 2.3, at: .15 }); }
  }

  // ---- what it does
  // Turns towards an angle and walks on, at most `speed` metres a second.
  go(dt, to, speed, quick = 2.6) {
    const off = wrap(to - this.turn); this.turn += clamp(off, -quick * dt, quick * dt); const v = speed * this.pace * (1 - this.slow * .75) * clamp(1.25 - Math.abs(off)); this.x += Math.sin(this.turn) * v * dt; this.z += Math.cos(this.turn) * v * dt; this.went = v; const n = this.now; if (n.c.loop && n.c.pace > .1) n.speed = clamp(v / (n.c.pace * this.size_ * this.look.ratio), .15, 2.2); return Math.abs(off);
  }
  ahead(dt) {      // towards the player, round what stands in the way, or over it
    way(this.x, this.z, toward); return Math.atan2(toward[0], toward[1]); }
  live(dt, t) {
    if (this.act === 'off') return; this.t += dt; if (this.limp) { this.jaw += (this.jawTo - this.jaw) * (1 - Math.exp(-dt * 9)); this.u.uSore.value = Math.max(0, this.u.uSore.value - dt * 1.3); this.dying(dt); if (this.act !== 'off') { this.bones(dt); this.draw(dt); } return; }
    const { past } = this; past[0] = this.x; past[1] = this.y; past[2] = this.z; past[3] = this.turn; past[4] = dt; this.before.set(this.at); this.shoved.multiplyScalar(Math.exp(-dt * 9)); const far = this.far, k = this.kick, v = this.kickV, damp = Math.exp(-dt * 7); v.addScaledVector(k, -90 * dt).multiplyScalar(damp); k.addScaledVector(v, dt); k.clampScalar(-.8, .8); this.sore = Math.max(0, this.sore - dt * 5); this.u.uSore.value = Math.max(0, this.u.uSore.value - dt * 1.3); this.slow = Math.max(0, this.slow - dt * 1.5);
    const rub = Math.exp(-dt * (this.y > .02 && this.act === 'dying' ? .6 : 5)); if (!this.outside && (this.vx || this.vz)) { const l = this.far || .01, v = (this.x * this.vx + this.z * this.vz) / l; if (v > 0 && l > wall(Math.atan2(this.x, -this.z)) - .3) { this.vx -= this.x / l * v; this.vz -= this.z / l * v; } } this.x += this.vx * dt; this.z += this.vz * dt; this.vx *= rub; this.vz *= rub; this.jaw += (this.jawTo - this.jaw) * (1 - Math.exp(-dt * 9)); this.moan -= dt; if (this.moan < 0 && this.alive) { this.moan = rand(2.4, 6); this.jawTo = rand(.35, .6); tell.moan?.(this.pos, this); } else if (this.jawTo > .3) this.jawTo -= dt * .3;
    this[this.act]?.(dt, t, far); if (this.act === 'off') return; this.move(dt); this.bones(dt); this.draw(dt);
  }
  walk(dt, t, far) {
    this.hot = false; const reach_ = this.low ? CRAWL_REACH : REACH; this.reach = this.low ? 0 : this.arms * smooth((far > 3 ? .6 : 1)); const facing = Math.atan2(-this.x, -this.z);
    if (this.fire && far < reach_ + .22) { this.act = 'fuse'; this.t = 0; this.hot = true; if (!this.low) this.play('reach', { fade: .3, speed: .6 }); tell.fuse?.(this.pos, this); return; }
    if (far < reach_ + .06) { this.go(dt, facing, 0, 3.4); this.swung -= dt; if (this.swung <= 0 && Math.abs(wrap(facing - this.turn)) < .5 && clock - struckAt > rules.apart && striking() < rules.most) this.swing(); else if (this.swung > 0 && !this.low && this.now.c.name !== 'reach') this.play('reach', { fade: .35, speed: .35 }); return; }
    if (far > 1.7 && (this.since += dt) > .8 && wall(Math.atan2(this.x, -this.z)) - far > .5) { const h = height(this.x + Math.sin(this.turn) * .42, this.z + Math.cos(this.turn) * .42); if (h > .3 && h < 1.2) { this.act = 'cross'; this.t = 0; if (!this.low) this.play('crawl', { fade: .45 }); return; } }
    const clip = this.low ? 'crawl' : this.gait.clip; if (this.now.c.name !== clip) this.play(clip, { fade: .35, at: rand(0, 1) }); this.go(dt, this.ahead(dt), this.low ? .42 : this.gait.speed * (far < reach_ + .5 && this.gait.clip === 'run' ? .6 : 1));
  }
  // On hands and knees over a couch or a table, and down on the other side.
  cross(dt, t, far) {
    this.hot = false; this.reach = 0; const s = Math.sin(this.turn), c = Math.cos(this.turn), at = height(this.x, this.z), on = height(this.x + s * .4, this.z + c * .4), was = height(this.x - s * .3, this.z - c * .3), want = at < .12 ? 0 : Math.min(1.15, Math.max(at, on * .75)); this.y += (want - this.y) * (1 - Math.exp(-dt * (want > this.y ? 6 : 4.5))); const lean = clamp(Math.atan((was - on) / .7) * .85, -.65, .6); this.tip_ += (lean - this.tip_) * (1 - Math.exp(-dt * 5));
    this.go(dt, this.ahead(dt), .5, 1.8); if (far < CRAWL_REACH && at < .2) { this.stands(); return; } if (this.t > .7 && this.y < .1 && on < .2 && thing(this.x, this.z) < .25) this.stands(); if (this.t > 9) this.stands();
  }
  // Up from hands and knees, unless it can't stand any more.
  stands() { this.tip_ = 0; this.y = Math.max(0, this.y); this.t = 0; this.since = 0; if (this.low || this.lost.legL || this.lost.legR) { this.low = true; this.act = 'walk'; this.stride = undefined; return; } this.act = 'up'; this.stride = clamp((this.far - 1.25) / .88, 0, 1); this.play('up', { fade: .25, speed: this.gait.clip === 'run' ? 1.55 : 1.2 }); }
  up(dt) { this.reach = 0; this.y += -this.y * (1 - Math.exp(-dt * 6)); if (this.over) { this.act = 'walk'; this.y = 0; this.since = 0; this.stride = undefined; this.play(this.gait.clip, { fade: .3 }); } }

  // ---- coming in through a gate (gates.js). s: how far along the opening, u: how far in from the wall, both in real metres
  at_(u) { const g = this.gate; this.x = g.x + g.nx * u + g.sx * this.s; this.z = g.z + g.nz * u + g.sz * this.s; }
  get in() { const g = this.gate; return (this.x - g.x) * g.nx + (this.z - g.z) * g.nz; }
  come(dt) {
    const g = this.gate, n = Math.max(0, g.queue.indexOf(this)), want = n < g.room ? -.5 - this.back : -1.05 - .3 * (n - g.room), u = this.in, run_ = this.gait.clip === 'run'; this.reach = this.arms; this.u.uVeil.value = clamp((-u - .35) / 2.3) * .88; const low = g.sill < .36;
    if (g.open && low && (g.climbing === this || !g.climbing && n < g.room)) { g.climbing = this; this.go(dt, g.turn, this.gait.speed, 2); this.y = g.sill * smooth(1 - Math.abs(u) / .55); this.lean += ((Math.abs(u) < .6 && g.kind === 'hole' ? .32 : .02) - this.lean) * (1 - Math.exp(-dt * 5)); if (u > -.1) this.outside = false; if (u > .5) { g.left(this); this.gate = null; this.outside = false; this.y = 0; this.act = 'walk'; this.since = 0; this.u.uVeil.value = 0; } return; }
    if (u < want - .04) { if (this.now.c.name !== this.gait.clip) this.play(this.gait.clip, { fade: .3 }); this.go(dt, g.turn, this.gait.speed * (run_ ? 1.1 : 1.9), 2); return; } this.go(dt, g.turn, 0); const idle = this.gait.idle ?? 'reach'; if (n >= g.room) { if (this.now.c.name !== idle) this.play(idle, { fade: .4, speed: .5 }); return; }
    if (!g.open) { if (g.kind === 'window') { this.act = 'bang'; this.t = 0; this.beat = rand(.2, .5); this.play('bang', { fade: .3, speed: rand(.8, 1.05), at: rand(0, .8) }); } else if (this.now.c.name !== 'bang') this.play('bang', { fade: .3 }); return; }
    if (g.climbing) { if (this.now.c.name !== idle) this.play(idle, { fade: .4, speed: .5 }); return; } g.climbing = this; if (g.nailed) g.burst(); this.act = 'climb'; this.t = 0; this.u0 = u; this.y0 = this.hips = Math.max(0, g.sill - 1.05) + this.at[1] * this.size_; this.tall = clamp(g.pos.y, -99, 99); this.play('crawl', { fade: .5, speed: 1.35 }); this.jawTo = .6; tell.lunge?.(this.pos, this);
    let h = 9; for (const k of [.62, .78, .92]) h = Math.min(h, thing(g.x + g.nx * k + g.sx * this.s, g.z + g.nz * k + g.sz * this.s)); this.land = h > .25 && h < 1.15 ? h : 0;
  }
  bang(dt) {
    const g = this.gate; this.reach = 0; this.u.uVeil.value = clamp((-this.in - .35) / 2.3) * .88; this.turn += wrap(g.turn - this.turn) * (1 - Math.exp(-dt * 6)); if (g.open) { this.act = 'come'; return; } this.beat -= dt; if (this.beat < 0) { this.beat = rand(.75, 1.25) / (this.strong ? 2 : 1) / rules.pace; this.jawTo = rand(.35, .7); g.hit(this.s, Math.max(g.sill + .15, 1.25 + rand(-.45, .45)), tell); if (this.strong) g.hit(this.s, g.sill + rand(.2, 1), tell); }
  }
  climb(dt) {
    const g = this.gate, quick = (this.gait.quick ?? 1) * rules.pace, k = Math.min(1, this.t * quick / 1.95), mid = g.sill + .27, end = this.land + .44 * this.size_, up = smooth(k / .46), down = smooth((k - .52) / .42), u = this.u0 + (.66 - this.u0) * (.35 * k + .65 * smooth((k - .08) / .86)); this.reach = 0; this.turn += wrap(g.turn - this.turn) * (1 - Math.exp(-dt * 8)); const goes = this.low || this.hp > 0; if (goes) this.at_(u);
    this.hips = k < .5 ? this.y0 + (Math.max(mid, this.y0 * .8) - this.y0) * up : mid + (end - mid) * down * down; this.tip_ = -.42 * Math.sin(PI * clamp(k / .42)) + .62 * Math.sin(PI * clamp((k - .44) / .5)); this.sag = smooth(k / .16) * (1 - smooth((k - .6) / .25)); this.u.uVeil.value = clamp((-u - .35) / 2.3) * .88; if (u > -.12) this.outside = false; this.now.speed = 1.2 * quick;
    if (k >= 1) { this.y = Math.max(0, this.hips - this.at[1] * this.size_); g.left(this); this.gate = null; this.outside = false; this.tip_ = 0; this.u.uVeil.value = 0; tell.thud?.(this.pos, this); if (this.land) { this.act = 'cross'; this.t = 0; } else this.stands(); }
  }
  swing() { struckAt = clock; this.act = 'swipe'; this.t = 0; this.hot = true; this.landed = false; this.jawTo = .7; tell.lunge?.(this.pos, this); if (this.low) { this.was = this.now.speed; } else this.play('swipe', { fade: .2, speed: 1.12 }); }
  swipe(dt, t, far) {
    this.reach = 0; const facing = Math.atan2(-this.x, -this.z), hit = this.low ? .62 : .68; this.turn += clamp(wrap(facing - this.turn), -2 * dt, 2 * dt); if (this.low) { const n = smooth(Math.min(1, this.t / .5)) * (1 - smooth((this.t - .75) / .5)); this.now.speed = .2; this.tip_ = -.5 * n; }
    if (!this.landed && this.t > hit) { this.landed = true; if (far < (this.low ? CRAWL_REACH : REACH) + .45) tell.struck?.(Math.atan2(-this.x, -this.z), this.strong ? 'maul' : 'claw'); } if (this.t > .95) this.hot = false;
    if (this.low ? this.t > 1.3 : this.over) { this.act = 'walk'; this.t = 0; this.tip_ = 0; this.swung = this.strong ? rand(1.1, 1.9) : rand(.35, 1.1); }
  }
  // The fire gets the better of it: it stands there and hisses, and then it bursts.
  fuse(dt) { this.reach = this.low ? 0 : .6; this.go(dt, Math.atan2(-this.x, -this.z), 0, 3); this.jawTo = .85; this.kickV.x -= dt * 26; this.swollen = clamp(this.t / FIRE.hisses) ** 1.6; if (this.t > FIRE.hisses) this.burst(1); }
  swell() { this.reach = 0; this.jawTo = .9; const k = clamp(this.t / FIRE.swells); this.swollen = this.from + (1 - this.from) * k * k; if (k === 1) this.burst(this.early ? FIRE.stopped : 1); }
  burst(full) {
    const U = ground.unit, { far, gate } = this, at = this.out(this.place(B.spine2, q.set(0, this.u.uBelly.value.x, .05), p)).clone(), low = V(at.x, this.mesh.position.y, at.z); if (this.outside && gate?.nailed) gate.burst(); this.alive = this.hot = false; gate?.left?.(this);
    explode(p.copy(at).multiplyScalar(Math.max(.5, 1 - .45 * U / at.length())), .66 * U); scorch(at); if (!this.outside) scorch(low); for (let i = 0; i < (calm ? 3 : 7); i++) puff(at, rand(.45, .8) * U, { v: V(rand(-1, 1), rand(-.1, .9), rand(-1, 1)).multiplyScalar(U * .55), life: rand(1.2, 2.2), alpha: .7, ember: i < 3 ? 1.4 : .2, tint: [.055, .048, .044], from: .35 });
    for (let i = 0; i < (calm ? 10 : 30); i++) { const hot = i % 3; spark({ pos: at, v: V(rand(-1, 1), rand(-.2, 1.5), rand(-1, 1)).multiplyScalar(U * rand(.6, 1.7)), life: rand(.6, 1.5), fall: 4.2 * U / 2.6, drag: .6, long: hot ? .02 : .012, wide: rand(.006, hot ? .012 : .02) * U, color: hot ? [6, 1.7, .22] : [.05, .035, .028] }); }
    this.gone(); tell.erupt?.(at, far, full, this);
  }
  // Out of ash and embers, up from the floor.
  rise(dt) {
    const U = ground.unit, g = this.u.uGone; g.value = Math.max(0, 1 - this.t / 1.5); this.reach = 0; this.heed = .75 * smooth((this.t - 1.6) / 1.2); this.now.speed = this.t < .7 ? .001 : 1.3; if (g.value > .15) { glow(q.copy(this.pos).setY(this.mesh.position.y + .25 * U), .2 * Math.sin(g.value * PI), 1, .36, .08); for (let i = 0; i < (calm ? 1 : 2); i++) { const b = Math.floor(rand(0, 23)) * 3; this.out(p.set(this.at[b] + rand(-.12, .12), this.at[b + 1] + rand(-.08, .1), this.at[b + 2] + rand(-.12, .12))); spark({ pos: p, v: V(rand(-.1, .1), rand(.05, .3), rand(-.1, .1)).multiplyScalar(U), life: rand(.5, 1.2), fall: -.08 * U, drag: .7, long: .012, wide: rand(.0025, .006) * U, color: [4.4, 1.25, .16] }); } }
    if (this.over) { this.heed = undefined; this.act = 'walk'; this.since = 0; this.play(this.gait.clip, { fade: .35 }); }
  }
  // Puts it where it is now, without a step in time.
  here() { this.bones(0); this.draw(0); }
  fall() { if (!this.over) return; if (this.knocked) { this.knocked = false; this.stands(); return; } this.act = 'walk'; this.stride = undefined; this.play('crawl', { fade: .25 }); }
  // It falls, lies there for a moment, and burns to ash.
  dying(dt) {
    const U = ground.unit, { doll } = this, g = this.u.uGone; doll.step(dt, this.floor); doll.open(this.u.uGone.value < .3); if (doll.gate) { const d = doll.gate, u = (doll.p[0] - d.x) * d.nx + (doll.p[2] - d.z) * d.nz; this.outside = doll.side[0] < 0; this.u.uVeil.value = clamp((-u - .35) / 2.3) * .88; }
    if (!this.thud && doll.landed) { this.thud = true; tell.thud?.(this.pos, this); const j = 3; for (let i = 0; i < (calm ? 1 : 3); i++) puff(p.set(doll.p[j] * U, this.floor + Math.max(.04, doll.p[j + 1] - .1) * U, doll.p[j + 2] * U), rand(.2, .34) * U, { v: V(rand(-.5, .5), rand(.05, .2), rand(-.5, .5)).multiplyScalar(U), life: rand(.7, 1.2), alpha: .3, tint: [.15, .135, .12], from: .4 }); shove(p, .5 * U, .7); }
    if (!this.lain && (doll.calm || this.t > 1.9)) this.lain = this.t; const start = this.wait < 0 ? .9 + this.wait : this.lain ? this.lain + this.wait * .6 : 99;
    if (this.t > start) { g.value = Math.min(1, (this.t - start) / 1.7); const n = g.value; if (n < .85) { glow(q.copy(this.pos), .2 * Math.sin(n * PI) * (.8 + Math.random() * .3), 1, .36, .08); for (let i = 0; i < (calm ? 1 : 2); i++) { const b = Math.floor(rand(0, 23)) * 3; if (this.off?.[b / 3] !== undefined) continue; this.out(p.set(this.at[b] + rand(-.1, .1), this.at[b + 1] + rand(-.08, .1), this.at[b + 2] + rand(-.1, .1))); spark({ pos: p, v: V(rand(-.1, .1), rand(.1, .4), rand(-.1, .1)).multiplyScalar(U), life: rand(.7, 1.6), fall: -.12 * U, drag: .7, long: .012, wide: rand(.0025, .006) * U, color: Math.random() < .55 ? [4.4, 1.25, .16] : [.06, .05, .045] }); if (Math.random() < .16) puff(p, rand(.12, .24) * U, { v: V(0, .22 * U, 0), life: rand(.8, 1.4), alpha: .34, ember: .35, tint: [.09, .08, .075], from: .4 }); } } if (n >= 1) { this.thud = false; this.gone(); } if (!this.burns) { this.burns = true; tell.burn?.(this.pos, this); } }
  }
}
for (let i = 0; i < SLOTS; i++) all.push(new Zombie(i)); others.push(step); sighted(always => { const e = lens.projectionMatrix.elements; for (const z of all) if (z.mesh?.visible) z.sight(always, 1 / e[0], 1 / e[5]); });
// The sun is up: whoever is still about burns to ash.
export function sunrise() { for (const z of all) if (z.alive) { z.fire = false; z.die(1); z.wait = rand(-.7, -.2); } }
export const free = (sort = 'zombie') => all.find(z => z.act === 'off' && z.sort === sort);
// One more, standing in the room. See Zombie.start.
export const spawn = o => { const z = free(o.as)?.start(o) ?? null; z?.here(); return z; };
// One more, that comes together out of ash on the floor. Where is up to `o`.
export function raise(o) { const z = spawn(o); if (!z) return null; z.act = 'rise'; tell.burn?.(z.pos, z); z.u.uGone.value = 1; z.heed = 0; z.play('rise', { fade: 0, speed: .001 }); z.here(); return z; }
// One more, on its way to a gate (gates.js) from outside.
export function send(gate, o = {}) {
  const z = spawn({ hp: 130, ...o, x: 0, z: 0, turn: gate.turn }); if (!z) return null; const side = Math.max(0, gate.wide - .3); z.gate = gate; z.s = gate.room > 1 ? (gate.queue.length % 2 ? 1 : -1) * Math.min(side, rand(.28, .4)) : rand(-side, side) * .7; z.at_(-(o.out ?? rand(1.5, 2.1)) - gate.queue.length * .25); z.outside = true; z.back = gate.sill + gate.tall < 1.72 * z.size_ ? .14 : 0; z.y = Math.max(0, gate.sill - 1.05); z.act = 'come'; gate.queue.push(z); z.here(); return z;
}

export function step(dt, t, events) {
  if (!looks.length) return; tell = events; clock += dt; for (const z of all) { const k = z.alive ? cold.tempo(z, dt) : 1; if (k) z.live(dt * k, t - z.lag); else z.draw(0); }
  for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) { const a = all[i], b = all[j]; if (!a.alive || !b.alive || a.act === 'climb' || b.act === 'climb' || a.outside || b.outside) continue; const x = b.x - a.x, z = b.z - a.z, l = Math.hypot(x, z), R_ = .52; if (l > R_ || l < 1e-3) continue; const k = (R_ - l) / l * Math.min(1, dt * 6) * .5, i_ = a.iced > 0 ? 0 : b.iced > 0 ? 2 : 1, j_ = b.iced > 0 ? 0 : a.iced > 0 ? 2 : 1; a.x -= x * k * i_; a.z -= z * k * i_; b.x += x * k * j_; b.z += z * k * j_; }      // they don't stand in each other
  for (const z of all) {      // one that is thrown takes those along that it runs into
    if (!z.limp || z.outside || z.doll.asleep) continue; const { v, met } = z.doll, go = Math.hypot(v[0], v[2]); if (go < 1.5) continue;
    for (const o of all) if (o.alive && !o.outside && o.act !== 'climb' && !met.has(o) && !(o.iced > 0) && Math.hypot(o.x - z.x, o.z - z.z) < .55 && (o.x - z.x) * v[0] + (o.z - z.z) * v[2] > 0) { met.add(o); o.push(p.set(v[0] / go, 0, v[2] / go), go * .85 * ground.unit); for (let j = 0; j < v.length; j++) if (j % 3 !== 1) v[j] *= .55; tell.thud?.(o.pos, o); break; } }
  for (const z of all) {      // nor right in the player's face, nor, when only the room in front is played in, beside or behind the player
    if (!z.alive || z.outside || z.act === 'climb') continue; let l = z.far || .01; if (l < CLOSE) { const k = 1 + (CLOSE / l - 1) * Math.min(1, dt * 5); z.x *= k; z.z *= k; l *= k; }
    if (arc() < 9 && l < 2.2) { const a = Math.atan2(z.x, -z.z), off = wrap(a - field.front), most = arc() - .3 / l; if (Math.abs(off) > most) { const to = a - (off - Math.sign(off) * most) * Math.min(1, dt * 4); z.x = Math.sin(to) * l; z.z = -Math.cos(to) * l; } }
  }
}
export function rehearse(on) { if (!looks.length) return; if (on) { const z = all[0]; z.start({ x: 0, z: -3, look: 0 }); z.u.uWounds.value = 1; z.move(.01); z.bones(.01); z.draw(.01); } else for (const z of all) z.gone(); }
export { clips, looks, HIT, HITS, B };
