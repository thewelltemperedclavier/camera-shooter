// The bulwark: a drone that spreads four arms and holds a shield of light between them. It puts that in front of whoever is with it, so no shot
// gets past while it lasts. To shoot it has to open the shield in the middle, and then its eye can be hit. Worn down, the shield fails, and for
// a few seconds there is nothing but the drone. Its model comes from art-source/machines, and much of what it does is in machines.js.
import * as THREE from './vendor/three.module.js';
import { stage, calm } from './scene.js';
import { Machine, kit, bend } from './machines.js';
import { foes, bolt, yawTo } from './world.js';
import { freeSpot, inFront, isIn, angle, view } from './foes.js';
import { clear as open } from './shape.js';
import { unit } from './bodies.js';
import { inField } from './view.js';
import { glow, wave } from './film.js';
import { swirl } from './world.js';
import { flare, puff, spark, sparks, rand } from './effects.js';

// ---- Rules, easy to change. Real metres and seconds
const SLOTS = 2;                                // how many there can be at once
export const RULES = {
  shield: 230, back: .6, away: [5.5, 7],        // what its shield takes, and how much of that it has when it comes back, after how long
  opens: [3.2, 4.4], open: 1.6, winds: .95,     // how long from one shot to the next, how long the shield is open for it, and how long it takes aim
  near: 1.9, far: 3.3, before: .95,             // how close it comes, how far off it stays, and how far in front of somebody it stands
  stuns: 1.3, weak: 1.25, eye: 1.6,             // how long it reels when the shield fails, and what a hit does to it then, and in its eye
  through: .5, saws: 1.6, blasts: 1.15,         // how much of a shot that goes through armor the shield keeps back; what a saw blade and a blast do to the shield
  shock: 75, drains: 100,                       // what lightning takes from the shield on top of its damage, and the pull of a black hole in a second
};
const SIZE = .9, FOLDS = 1.22, A = .3658, FRONT = .2153, BULGE = .15;      // how large it is next to its model; how far its arms fold back; half as wide as the shield is, where its corners are, and how far it swells out
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (x, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, x)), soft = (dt, k) => 1 - Math.exp(-dt * k), smooth = x => { x = clamp(x); return x * x * (3 - 2 * x); }, between = l => rand(l[0], l[1]);
const a = V(), b = V(), c = V(), q = new THREE.Quaternion(), s0 = V(), s1 = V(), ARMS = [45, 135, 225, 315].map(d => { const w = d * Math.PI / 180; return V(Math.cos(w), -Math.sin(w), 0); });      // what each arm turns round

// ---- the shield: cells of light on a sail between the tips of the arms. uState: how far it is up, how much of its strength is left, how wide the opening
// in its middle is, and how far it has fallen apart. uHits: where it was hit, how long ago and how hard.
const sail = (() => { const N = 16, g = new THREE.PlaneGeometry(2, 2, N, N), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const u = p.getX(i), v = p.getY(i); p.setXYZ(i, ...at(u, v)); } g.computeVertexNormals(); g.computeBoundingSphere(); return g; })();
function at(u, v) { const x = 1 - u * u, y = 1 - v * v; return [A * u * (1 + .06 * y), A * v * (1 + .06 * x), FRONT + BULGE * x * y]; }
const LIGHT = { transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
  vertexShader: 'varying vec2 vAt; varying vec3 vN, vP; void main() { vAt = uv * 2. - 1.; vec4 p = modelViewMatrix * vec4(position, 1.); vP = p.xyz; vN = normalMatrix * normal; gl_Position = projectionMatrix * p; }',
  fragmentShader: `uniform vec4 uState, uHits[4]; uniform float uTime, uSeed; varying vec2 vAt; varying vec3 vN, vP;
float h1(vec2 p) { p = fract(p * vec2(.1031, .1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x * 7.13); }
void main() {
  const vec2 S = vec2(1., 1.7320508), H = S * .5; vec2 p = vAt * 6.2 + 40.; vec2 i = mod(p, S) - H, j = mod(p - H, S) - H, g = dot(i, i) < dot(j, j) ? i : j, id = p - g, mid = (id - 40.) / 6.2; g = abs(g); float e = max(dot(g, H), g.x), n = h1(floor(id * 4. + .5) + uSeed);
  float r = length(mid), gap = uState.z * .56, on = smoothstep(0., .12, uState.x * 1.75 - (1.42 - r) - .16 * n) * step(n * .8, .22 + uState.y * 1.5) * (1. - smoothstep(-.05, .02, uState.w * 1.15 - n)); if (gap > .01) on *= smoothstep(gap - .03, gap + .03, r + .05 * n);
  float power = uState.y, line = smoothstep(.36, .5, e), thin = smoothstep(.455, .49, e), f = 1. - abs(dot(normalize(vN), normalize(-vP))), side = max(abs(vAt.x), abs(vAt.y)), rim = smoothstep(.945, .985, side), hit = 0.; f *= f;
  for (int k = 0; k < 4; k++) { if (uHits[k].w <= 0. || uHits[k].z > 1.2) continue; float d = distance(vAt, uHits[k].xy), t = uHits[k].z, w = (d - t * 2.6) * 7.; hit += uHits[k].w * (exp(-w * w) * exp(-t * 3.6) + exp(-d * d * 30.) * max(0., 1. - t * 5.) * 2.2); }
  float band = pow(max(0., sin(vAt.y * 2.6 - uTime * 1.9 + n * .9)), 12.), born = (1. - smoothstep(.0, .5, uState.x * 1.75 - (1.42 - r) - .16 * n)) * 2.5 + uState.w * 3.; vec3 c = mix(mix(vec3(1., .085, .02), vec3(1., .42, .045), smoothstep(.05, .38, power)), vec3(.10, .66, 1.), smoothstep(.36, .66, power));
  float lum = .030 + .16 * line + .62 * thin * (.65 + .35 * n) + .42 * f + .30 * band * (.3 + line) + hit * (.38 + 1.9 * line) + born * (.2 + line) + (gap > .01 ? 2.4 * exp(-pow((r - gap - .07) * 15., 2.)) : 0.) * (.4 + line); lum = lum * on + rim * 1.5 * smoothstep(.5, 1., uState.x) * (1. - smoothstep(0., .4, uState.w)) * (.6 + .4 * on);
  vec3 o = c * lum * 1.25 + vec3(1.) * hit * hit * .16 * on; gl_FragColor = vec4(o, clamp((.10 + .10 * f + .22 * thin + hit * .25) * on, 0., .8)); }` };
const uTime = { value: 0 }; let tell = {};

export class Bulwark extends Machine {
  kind = 'bulwark'; name = 'Bulwark'; act = 'enter'; grain = 5; tone = [.34, .33, .30]; power = 0; up = 0; gap = 0; gapTo = 0; aim = -1; away = 0; lost = -1; arms = 1; ward = null; seek = 0; left = 0; state = V(); hits = Array.from({ length: 4 }, () => new THREE.Vector4(0, 0, 9, 0)); hitN = 0; shot = false;
  constructor() { super('bulwark', SIZE); }
  build() {
    super.build(); this.uState = { value: new THREE.Vector4() }; this.sail = new THREE.Mesh(sail, new THREE.ShaderMaterial({ ...LIGHT, uniforms: { uState: this.uState, uHits: { value: this.hits }, uTime, uSeed: { value: rand(0, 50) } } })); this.sail.visible = false; this.sail.renderOrder = 7; this.mesh.add(this.sail); this.tips = kit.mark.tips.map(p => V(...p)); this.eye = V(...kit.mark.eye);
  }
  // Is the shield there, and whole?
  get worth() { return this.power / RULES.shield; }
  get covers() { return this.up > .6 && this.lost < 0 && !(this.iced > 0); }
  get main() { return this.covers ? 'field' : 'body'; } set main(v) {}
  get keepsWarm() { return this.covers ? .4 : 1; }
  start(door, hp) {
    this.begin(door, hp); this.r = .43 * SIZE * unit(); Object.assign(this, { act: 'enter', power: RULES.shield, up: 0, gap: 0, gapTo: 0, aim: -1, away: 0, lost: -1, arms: 1, ward: null, seek: 0, left: 0, shot: false, nextIn: between(RULES.opens) * .8 }); for (const h of this.hits) h.set(0, 0, 9, 0); inFront(door, this.r * 1.9, this.r, .8, this.goal); this.pose(0); return this;
  }

  // ---- being shot at. The shield, where it is closed; then its eye, which only shows through the opening; then the rest of it.
  meets(ray) {
    const l = this.local.copy(ray).applyMatrix4(this.inverse), o = l.origin, d = l.direction, S = this.scale * unit(), far = this.pos.length() * .006 / S; this.part = null; if (ray.direction.dot(this.pos) <= 0) return 0;
    if (this.covers && d.z < -.05) { let z = FRONT + BULGE * .6, t = 0, u = 0, v = 0; for (let i = 0; i < 4; i++) { t = (z - o.z) / d.z; u = (o.x + d.x * t) / A; v = (o.y + d.y * t) / A; z = at(clamp(u, -1, 1), clamp(v, -1, 1))[2]; } if (t > 0 && Math.max(Math.abs(u), Math.abs(v)) < 1.05 + far && !(this.gap > .5 && Math.hypot(u, v) < .5)) { this.part = 'field'; return t * S; } }
    let best = 0; const ball = (x, y, z, R, name) => { R += far; c.set(x, y, z).sub(o); const n = c.dot(d), k = c.lengthSq() - n * n; if (n < 0 || k > R * R) return; const h = n - Math.sqrt(R * R - k); if (!best || h < best) { best = h; this.part = name; } };
    if (this.gap > .5 || !this.covers) ball(0, 0, .17, .085, this.aim >= 0 ? 'core' : 'body'); ball(0, 0, 0, .165, 'body'); for (const p of kit.mark.pods) ball(p[0], p[1], p[2], .105, 'body'); if (!this.covers) for (const p of this.tips) for (const k of [.5, .8]) ball(p.x * k, p.y * k, p.z * k * k, .05, 'body'); return best * S;
  }
  // A saw blade can come from behind as well.
  touches(p, wide) { if (!super.touches(p, wide)) return false; if (this.part === 'field' && this.behind(p)) this.part = 'body'; return true; }
  behind(p) { a.copy(p).applyMatrix4(this.inverse); return a.z < .12; }
  hurt(damage, at_, part) {
    if (!this.alive) return false; const B = this.blow, ahead = part === 'field' || part === 'blast' && this.covers && !this.behind(at_);
    if (ahead && this.covers) { const through = B?.how === 'through', k = B?.how === 'saw' ? RULES.saws : part === 'blast' ? RULES.blasts : through ? RULES.through : 1; if (part === 'blast') this.ripple(at_, 1.6); this.power -= damage * k; if (this.power <= 0) this.fails(); else if (!through) this.tilt(B?.dir ?? c.copy(this.pos).normalize(), Math.min(4, damage * .06)); if (!through) return false; damage *= 1 - RULES.through; }
    return this.takes(damage * (part === 'core' ? RULES.eye : this.act === 'stunned' ? RULES.weak : 1));
  }
  ripple(p, k) { a.copy(p).applyMatrix4(this.inverse); this.hits[this.hitN++ % 4].set(clamp(a.x / A, -1, 1), clamp(a.y / A, -1, 1), 0, k); }
  struck(p, way, quiet, part) {
    const U = unit(); if (part !== 'field') { if (quiet) return; flare({ pos: p, size: rand(.2, .28) * U, kind: 1, life: .09, turn: rand(0, 3), color: [9, 6, 3] }); sparks(p, 11, 5, { life: rand(.25, .5), color: [9, 4.6, 1.4], push: a.copy(p).normalize().multiplyScalar(-1.6).clone() }); puff(p, .1 * U, { life: .5, alpha: .5, tint: [.3, .29, .28] }); return; }
    this.ripple(p, quiet ? .5 : .9); const ink = this.ink(); flare({ pos: p, size: (quiet ? .10 : .2) * U, kind: 1, life: .1, turn: rand(0, 3), color: ink.map(v => v * 3.4) }); if (!quiet || Math.random() < .35) sparks(p, quiet ? 3 : 8, 4, { life: rand(.15, .35), fall: 1.5, wide: .007, color: ink.map(v => v * 6 + .6), push: a.copy(p).normalize().multiplyScalar(-1.4).clone() });
  }
  ink() { const k = this.power / RULES.shield; return k > .5 ? [.10, .66, 1] : k > .2 ? [1, .42, .045] : [1, .085, .02]; }
  jolt(share) { if (this.covers) { this.ripple(this.pos, 1.3); this.power -= RULES.shock * share; if (this.power <= 0) this.fails(); } else this.tipV.add(a.set(rand(-9, 9), rand(-9, 9), rand(-9, 9)).multiplyScalar(share)); }
  // The shield fails: it falls apart cell by cell, and the drone reels.
  fails() {
    const U = unit(), ink = [.35, .75, 1]; this.power = 0; this.lost = 0; this.act = 'stunned'; this.left = RULES.stuns; this.away = between(RULES.away); this.aim = -1; this.gapTo = 0; this.hot = false; this.tipV.add(a.set(rand(-7, 7), rand(-5, 5), rand(-7, 7))); this.v.addScaledVector(b.copy(this.pos).normalize(), .9 * U); this.front(c, 0, 0); wave(c, .8); flare({ pos: c, size: 1.3 * U, kind: 1, life: .16, color: ink.map(v => v * 3) }); flare({ pos: c, size: .22 * U, grow: 5, kind: 2, life: .3, ease: 2, color: ink.map(v => v * 1.2) });
    for (let i = 0; i < (calm ? 14 : 46); i++) { const u = rand(-1, 1), v = rand(-1, 1); this.front(a, u, v); b.copy(a).sub(this.pos).normalize().multiplyScalar(U * rand(.2, 1.3)); b.y += U * rand(-.1, .5); spark({ pos: a, v: b, life: rand(.35, .9), fall: 2.6 * U / 2.6, drag: 1.3, long: .03, wide: rand(.002, .005) * U, color: i % 3 ? [.9, 4.2, 6.5] : [4, 6.5, 8] }); } tell.shieldDown?.(this.pos);
  }
  front(out, u, v) { return out.set(...at(u, v)).applyMatrix4(this.mesh.matrixWorld); }
  // In the pull of a black hole it can't hold its shield for long.
  drawn(p, k, axis, dt) { if (this.act === 'enter') return; swirl(this.pos, this.v, p, k, axis, dt, .5, 7); this.thrown = .5; this.aim = -1; this.hot = false; this.gapTo = 0; this.tipV.add(a.set(rand(-1, 1), rand(-1, 1), rand(-1, 1)).multiplyScalar(k * 60 * dt)); if (this.covers) { this.power -= RULES.drains * k * dt; if (Math.random() < dt * 9) this.ripple(a.copy(this.pos).add(b.set(rand(-1, 1), rand(-1, 1), rand(-1, 1)).multiplyScalar(this.r)), .7); if (this.power <= 0) this.fails(); } }

  // ---- what it does
  // Whom it stands in front of: somebody further off, near where the player looks, whom no other covers.
  finds() {
    const U = unit(); let best = null, low = 9; for (const f of foes) {
      if (!f.alive || f.doomed || f === this || f.iced > 0 || f.outside || f.cloak > .5 || f.kind === 'bulwark' || f.kind === 'dart' || f.kind === 'rocket' || f.kind === 'bomber') continue; const l = f.pos.length() / U, turn = -yawTo(f.pos); if (l < RULES.near + .4 || !inField(turn, .2) || all.some(o => o !== this && o.alive && o.ward === f)) continue;
      const v = angle(turn, view()) + l * .08 - (f === this.ward ? .35 : 0) + (f.kind === 'zombie' ? 0 : .12); if (v < low) { low = v; best = f; } } return best;
  }
  step(dt, t, events) {
    tell = events; const U = unit(), R = RULES, out = this.act !== 'enter'; this.t += dt; this.sore = Math.max(0, this.sore - dt * 6); uTime.value = t % 1000;
    if (!out) { if (isIn(this.door, this.pos, this.r * .7) || this.t > 4.5) { this.act = 'guard'; this.left = 0; tell.shieldUp?.(this.pos); } }
    else {
      if (this.away > 0 && (this.away -= dt) <= 0) { this.power = R.shield * R.back; tell.shieldUp?.(this.pos); } if (this.act === 'stunned' && (this.left -= dt) < 0) { this.act = 'guard'; this.left = 0; }
      if ((this.seek -= dt) < 0 || this.ward && !this.ward.alive) { this.seek = rand(1, 1.8); this.ward = this.finds(); } const w = this.ward;
      if (this.act === 'stunned') this.goal.copy(this.pos); else if (w) { const l = w.pos.length(); this.goal.copy(w.pos).setLength(this.power > 0 ? clamp(l - R.before * U, R.near * U, R.far * U) : l + .5 * U); this.goal.y += (this.power > 0 ? .05 : .35) * U; }      // without its shield it hides behind them instead
      else if ((this.left -= dt) < 0) { this.left = rand(1.8, 3.2); freeSpot(view(), .55, (this.power > 0 ? R.near + .2 : 2.7) * U, R.far * U, this.goal, [-.1, .12], this.r, .8); }
      // It opens the shield, takes aim and shoots.
      if (this.aim < 0) { if (this.covers && this.up > .97 && (this.nextIn -= dt) <= 0) { const l = this.pos.length(); if (angle(-yawTo(this.pos), view()) < 1.1 && open(a.copy(this.pos).divideScalar(l), l - .2)) { this.aim = 0; this.shot = false; this.hot = true; this.gapTo = 1; tell.draws?.(this.pos); } else this.nextIn = .4; } }
      else { this.aim += dt; if (!this.shot && this.aim > R.winds) { this.shot = true; this.hot = false; a.copy(this.eye).applyMatrix4(this.mesh.matrixWorld); if (bolt(a, a, 7.5, 'slug')) tell.slugs?.(this.pos); this.tipV.x -= 4; this.v.addScaledVector(b.copy(this.pos).normalize(), .5 * U); } if (this.aim > R.open) { this.aim = -1; this.gapTo = 0; this.nextIn = between(R.opens); } }
    }
    this.flies(dt, out ? this.act === 'stunned' ? 0 : 5 : 6, this.act === 'stunned' ? 1.4 : 3.6, 1.9, this.r, .85, R.near - .3, out); this.stands(dt, t); this.pose(dt); this.shines(dt, t); this.leaks(dt);
  }
  // Its arms, its fans, and how far the shield is up.
  pose(dt) {
    const on = this.act !== 'enter' && this.power > 0 && this.act !== 'stunned', to = this.act === 'enter' ? 1 : on ? 0 : this.act === 'stunned' ? .5 : .28; this.arms += (to - this.arms) * soft(dt, on ? 7 : 5); if (this.lost >= 0 && (this.lost += dt / .55) > 1) { this.lost = -1; this.up = 0; } if (on && this.lost < 0 && this.arms < .25) this.up = Math.min(1, this.up + dt / .6);
    this.gap += (this.gapTo - this.gap) * soft(dt, 13); const loose = this.act === 'stunned' ? .09 : 0; ARMS.forEach((w, i) => bend(this.u.uBones, 1 + i, q.setFromAxisAngle(w, -(this.arms + (loose ? rand(-loose, loose) : 0)) * FOLDS), this.hinge[1 + i])); this.fans(kit.mark.pods, 5, dt, this.act === 'stunned' ? .7 : 1);
  }
  shines(dt, t) {
    const U = unit(), I = this.ink(), on = this.up * (this.lost < 0 ? 1 : 0), flick = this.power > 0 ? 1 : Math.random() < .25 ? .5 : .04, charge = this.aim >= 0 && !this.shot ? clamp(this.aim / RULES.winds) : 0, beat = .8 + .2 * Math.sin(t * (4 + charge * 30) + this.phase), k = (.5 + .7 * on) * flick, h = .9 + charge * 2.2 + this.sore * 1.2; for (const o of this.hits) o.z += dt; this.lamp(1, (I[0] * 3.4 + .1) * k, (I[1] * 3.4 + .1) * k, (I[2] * 3.4 + .1) * k); this.lamp(2, 4.6 * h * beat, (.42 + charge * 1.5) * h * beat, (.05 + charge * .3) * h * beat);
    const S = this.uState.value.set(this.up, this.power / RULES.shield, this.gap, Math.max(0, this.lost)), seen = this.up > .01; this.sail.visible = seen; if (seen && this.lost < 0) { this.front(c, 0, 0); glow(c, .20 * S.x * (.8 + .2 * beat), ...I); }
    a.copy(this.eye).applyMatrix4(this.mesh.matrixWorld); if (this.up < .5 || this.gap > .4) { flare({ pos: a, size: (.14 + charge * charge * .14) * U, once: true, hold: true, color: [.7 + charge * 1.2, .07 + charge * .2, .01 + charge * .035] }); if (charge > .1) { flare({ pos: a, size: (.2 + charge * .34) * U, kind: 1, once: true, hold: true, turn: t * .7, color: [1.6 * charge, .33 * charge, .06 * charge] }); glow(a, .3 * charge, 1, .25, .05); } }
  }
  frozen(down, dt) { super.frozen(down, dt); this.sail.visible = false; this.up = 0; this.gap = this.gapTo = 0; this.aim = -1; this.lost = -1; this.power = Math.min(this.power, RULES.shield * .5); }
  // As it falls its fans fail, and the arms hang loose.
  tumbles(dt) { this.sail.visible = false; this.arms += (.75 - this.arms) * soft(dt, 4); ARMS.forEach((w, i) => bend(this.u.uBones, 1 + i, q.setFromAxisAngle(w, -this.arms * FOLDS * (1 + .25 * Math.sin(this.reel * 9 + i * 2))), this.hinge[1 + i])); this.fans(kit.mark.pods, 5, dt, .55 * this.lift + .02); const k = Math.random() < .5 ? 1.4 : .05; this.lamp(1, .1 * k, .9 * k, 1.4 * k); this.lamp(2, 3 * k, .3 * k, .04 * k); }
  gone() { super.gone(); this.ward = null; if (this.sail) this.sail.visible = false; }
}
export const all = Array.from({ length: SLOTS }, () => new Bulwark());
export const build = () => { for (const o of all) o.build(); };
// Sends one in through a hole in the wall, see foes.js.
export function send(door, hp) { const o = all.find(f => !f.alive && !f.falls); return o ? o.start(door, hp) : null; }
export function rehearse(on) { for (const o of all) { if (!o.mesh) return; o.mesh.visible = o.sail.visible = on; if (on) { o.mesh.position.set(0, 0, -6); o.mesh.updateMatrixWorld(true); o.uState.value.set(1, 1, 0, 0); } else o.gone(); } }
