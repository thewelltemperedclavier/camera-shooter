// The warden: one of the dead in riot armor. Bullets ring off it. Each piece of the armor can take so much, then it flies off, tumbles over
// the real floor and stays there: the visor, the helmet, the vest, the pads on the shoulders and the guards on the shins. What is bare can be
// hurt as with anybody else. It walks slowly, but without its vest it gets angry, and runs. Lightning and the rail gun don't mind the
// armor, and a black hole tears it off. All the rest it does like the others (zombies.js). When it comes, and how many, is up to battle.js.
// Its model comes from art-source/zombies/riot.py.
import * as THREE from './vendor/three.module.js';
import { stage, painted, pictureOf, model, calm } from './scene.js';
import { Zombie, LOOK, GAITS, STANDS, all, clips, B, load as loadDead } from './zombies.js';
import { others, force } from './world.js';
import { body, sized, free, roll, among, touched } from './bodies.js';
import { ground } from './floor.js';
import { shade } from './film.js';
import { puff, spark, sparks, flare, rand } from './effects.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), smooth = v => { v = clamp(v); return v * v * (3 - 2 * v); };

// ---- Rules, easy to change. Real metres and seconds
const SLOTS = 2;                                            // how many there can be at once
export const RULES = {
  hp: 1.35,                    // how much it takes without its armor, next to the others of its round
  takes: { visor: .2, helmet: .22, vest: .75, back: 9, padL: .26, padR: .26, guardL: .3, guardR: .3 },      // and how much each piece takes before it comes off, next to that. Its back goes with the vest
  seeps: .1,                   // how much of a hit gets through a piece that is still on
  blast: .6, covers: .55,      // how much of a blast each piece takes, and how much of it all of them together keep off
  saws: 1.8,                   // how much more a saw blade does to the armor than a bullet
  tears: .38,                  // in the pull of a black hole: seconds from one piece to the next
  quicker: .06,                // how much faster it gets with every piece it loses
  legs: 105,                   // how much a leg takes before it comes off
  warm: .075,                  // how much less cold gets to it for every piece that is on
  roars: 1.25,                 // without its vest: how long it stands there and roars before it runs
};
GAITS.march = { clip: 'shamble', speed: .43, arms: .15, quick: .85 }; GAITS.rage = { clip: 'run', speed: 1.3, arms: .3, quick: 1.5 };

// The pieces as they are in the model, and what is bare without them. COVER: which of them are on each of the places it can be hit at (HITS
// in zombies.js), the outer one first. THICK: how much thicker they make it there.
const PIECES = { helmet: 'head', visor: 'head', vest: 'torso', padL: 'armL', padR: 'armR', guardL: 'legL', guardR: 'legR', back: 'torso' }, BONES = 31;
const COVER = { 0: ['visor', 'helmet'], 2: ['vest'], 3: ['vest'], 4: ['padL'], 6: ['padR'], 9: ['guardL'], 11: ['guardR'] }, THICK = [1.5, 1, 1.25, 1.28, 1.6, 1, 1.6, 1, 1, 1.35, 1, 1.35];

// ---- what it looks like: dents with bare metal round them, and tape that throws light back to where it came from (the fourth channel of its colour)
const RIOT = { ...LOOK, id: 9, pars: LOOK.pars + '\nuniform float uShot; float tape_ = 0.;\n', code: `
  tape_ = smoothstep(.62, .95, diffuseColor.a);
  for (int i = 0; i < 5; i++) { if (i >= uWounds) break; vec4 o = uWound[i]; if (o.w > 0.) continue; float n = zn(vWall * 70.) - .5, d = distance(vWall, o.xyz) / -o.w, pit = smoothstep(.42, .22, d + n * .25), bare = smoothstep(1., .5, d + n * .9) * (1. - pit); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.33, .34, .35), bare * .75) * (1. - .88 * pit); totalEmissiveRadiance += vec3(3.4, .8, .12) * pit * uSore; }` + LOOK.code,
  end: `
  if (tape_ > 0.) { float m = 1. - (1. + normalize(geometryPosition).z) * uBeam, l = dot(geometryPosition, geometryPosition), on = saturate(dot(geometryNormal, geometryViewDir)); outgoingLight += tape_ * smoothstep(.1, .6, on) * vec3(.92, 1., .94) * (uTorchOn * smoothstep(.90, .985, m) * .8 + uShot * vec3(1., .78, .5) * 1.3) / (.6 + l * .012); }` + LOOK.end };

let own = null, loading = null, tell = {}; const p = V(), q = V(), a = V(), UP = V(0, 1, 0), turn = new THREE.Quaternion(), pieces = among([]);
export class Warden extends Zombie {
  sort = 'warden'; name = 'Warden'; heft = 1.3; tone = [.05, .055, .065]; plate = {};
  constructor(i) {
    super(i); this.rows = new Float32Array(BONES * 12); this.u.uBones.value = this.rows; this.thick = [...THICK];
    this.plates = Object.entries(PIECES).map(([name, bare], n) => { const o = Object.assign(body({ made: 'metal' }), { name, bare, n: 23 + n, bone: 0, c: V(), half: V(), on: true, hp: 1 }); pieces.push(o); return this.plate[name] = o; });
  }
  make() {
    if (this.mesh || !own) return; const { uBones, ...rest } = this.u; this.mesh = new THREE.Mesh(own.geometry, painted({ base: own.color, normal: own.bumps }, { metalness: 0, alphaTest: .5, side: THREE.DoubleSide, cloth: .2, skin: { uBones }, look: { ...RIOT, uniforms: rest } })); this.mesh.visible = this.mesh.frustumCulled = false; stage.add(this.mesh);
    for (const o of this.plates) { const { on, half } = own.pieces[o.n - 23]; o.bone = B[on.replace('.', '')]; o.c.fromArray(own.rest, o.n * 3); o.half.fromArray(half); }
  }
  pick() { return own; }
  get keepsWarm() { return 1 - RULES.warm * this.plates.reduce((n, o) => n + o.on, 0); }
  start(o) {
    super.start({ gait: 'march', ...o }); this.name = 'Warden'; this.u.uTint.value.setScalar(rand(.95, 1.08)); for (const o of this.plates) { o.on = true; o.loose = o.awake = false; o.hp = this.full * RULES.takes[o.name]; } this.thick = [...THICK]; this.limb.legL = this.limb.legR = RULES.legs;
    return Object.assign(this, { stoop: rand(.04, .1), bend: 0, bendTo: 0, tilt: rand(-.08, .08), lean: .06, off_: 0, pace0: this.pace, tear: 0, angry: false, roared: false });
  }
  // A piece that is on moves with the bone it sits on.
  shape() { super.shape(); for (const o of this.plates) if (o.on) this.rows.copyWithin(o.n * 12, o.bone * 12, o.bone * 12 + 12); }
  live(dt, t) { if (this.act !== 'off') { this.bend += (this.bendTo - this.bend) * (1 - Math.exp(-dt * 9)); if (this.act !== 'reel') this.bendTo = 0; if (this.act === 'walk' || this.act === 'reel' || this.act === 'swipe') this.lean += (this.stoop + this.bend - this.lean) * (1 - Math.exp(-dt * 22)); } super.live(dt, t); }

  // ---- being shot at
  outer(part) { const on = COVER[this.spot]?.find(k => this.plate[k].on); return on ?? part; }
  meets(ray) { const at = super.meets(ray); if (at) this.part = this.outer(this.part); return at; }
  touches(at, wide) { if (!super.touches(at, wide)) return false; this.part = this.outer(this.part); return true; }
  struck(at, dir, quiet, part) {
    const o = this.plate[part]; if (!o?.on) { super.struck(at, dir, quiet); return; } const U = ground.unit, back = a.copy(at).normalize().multiplyScalar(-1.7).clone(); flare({ pos: at, size: .26 * U, kind: 1, life: .07, turn: rand(0, 3), color: [6, 4, 1.9] }); sparks(at, quiet || calm ? 4 : 11, 4.6, { life: rand(.2, .42), fall: 7, color: [9, 5.2, 1.8], push: back });
    if (o.name === 'visor') this.glass(at, 4); if (!quiet) puff(at, rand(.08, .13) * U, { v: V(rand(-.2, .2), rand(0, .3), rand(-.2, .2)).multiplyScalar(U * .4), life: rand(.35, .6), alpha: .4, tint: [.16, .15, .145], from: .4 });
  }
  hurt(damage, at, where) {
    if (!this.alive) return false; const { blow } = this, o = this.plate[where], how = blow?.how;
    if (where === 'blast') { let on = 0; const way = blow?.at ? this.pos.clone().sub(blow.at).normalize() : null; for (const o of this.plates) if (o.on && o.name !== 'back') { on++; this.wears(o, damage * RULES.blast * rand(.8, 1.2), way, 1.5); } return super.hurt(damage * (1 - RULES.covers * on / (this.plates.length - 1)), at, where); }
    if (!o) return super.hurt(damage, at, where); this.part = o.bare; if (!o.on) return super.hurt(damage, at, o.bare);
    this.scar(at, o.bone, -rand(.03, .045) * (damage > 60 ? 1.5 : 1)); this.u.uSore.value = 1; this.wears(o, damage * (how === 'saw' ? RULES.saws : 1), blow?.dir); if (how === 'through' || force.kills) return super.hurt(damage, null, o.bare);
    const hard = Math.min(.9, damage / 80), off = Math.atan2(this.x, this.z) - this.turn; this.kickV.x += Math.cos(off) * hard * (o.bare === 'head' ? 8 : 5) * (calm ? .5 : 1); this.kickV.y += (o.bare.endsWith('L') ? -1 : o.bare.endsWith('R') ? 1 : rand(-.7, .7)) * hard * 6; this.slow = Math.min(1, this.slow + hard * .4); return super.hurt(damage * RULES.seeps, null, o.bare);
  }
  wears(o, damage, dir, hard) { o.hp -= damage; if (o.hp <= 0) this.sheds(o, dir, hard); }
  // A piece comes off, where it is now. dir: where the shot went, or null
  sheds(o, dir = null, hard = 1) {
    if (!o.on) return; o.on = false; const U = ground.unit, S = this.size_ * U * .9, { w } = this, b = o.bone * 4; this.out(this.place(o.bone, o.c, o.p)); o.q.setFromAxisAngle(UP, this.turn).multiply(turn.set(w[b], w[b + 1], w[b + 2], w[b + 3])); sized(free(o), o.half.x * S, o.half.y * S, o.half.z * S);
    // it flies the way it was facing on the body, a little the way of the shot, and up
    const front = { visor: 1, vest: 1, back: -1, helmet: -.3 }[o.name] ?? .25, side = o.c.x > .05 ? 1 : o.c.x < -.05 ? -1 : rand(-.6, .6), s = Math.sin(this.turn), c = Math.cos(this.turn), up = { helmet: 2.3, visor: 1.7, vest: .7, back: .6 }[o.name] ?? 1.3; o.v.set(c * side + s * front, 0, c * front - s * side).normalize().multiplyScalar(rand(.8, 1.3) * (o.name === 'visor' ? 1.2 : 1)); if (dir) o.v.addScaledVector(dir, rand(.3, .8) * hard); o.v.y += up * rand(.8, 1.15) * (.7 + .3 * hard); o.v.x += this.vx; o.v.z += this.vz; o.v.multiplyScalar(U);
    o.w.set(rand(-1, 1), rand(-1, 1), rand(-1, 1)).multiplyScalar(o.name === 'vest' || o.name === 'back' ? 5 : 11 * hard); o.tumbles = 0; this.off_++; this.pace = this.pace0 * (1 + RULES.quicker * this.off_); for (const [n, l] of Object.entries(COVER)) if (!l.some(k => this.plate[k].on)) this.thick[n] = 1;
    const at = o.p; flare({ pos: at, size: .7 * U, kind: 1, life: .1, turn: rand(0, 3), color: [5, 3, 1.2] }); sparks(at, calm ? 7 : 18, 5.5, { life: rand(.25, .5), fall: 7, color: [9, 4.8, 1.5] }); for (let i = 0; i < (calm ? 1 : 3); i++) puff(at, rand(.16, .28) * U, { v: V(rand(-.5, .5), rand(0, .5), rand(-.5, .5)).multiplyScalar(U * .6), life: rand(.5, .9), alpha: .5, tint: [.12, .11, .105], from: .35 });
    for (let i = 0; i < (calm ? 3 : 8); i++) spark({ pos: at, v: V(rand(-1, 1), rand(-.2, 1.4), rand(-1, 1)).multiplyScalar(U * rand(.4, 1.1)), life: rand(.5, 1), fall: 5 * U / 2.6, drag: .7, long: .05, wide: rand(.005, .011) * U, color: [.03, .03, .034] });      // torn straps
    if (o.name === 'visor') this.glass(at, calm ? 10 : 26); if (o.name === 'back') return; tell.sheds?.(at, o.name, this); if (o.name !== 'vest') return; this.sheds(this.plate.back, null, hard); this.rages();
  }
  glass(at, n) { const U = ground.unit; for (let i = 0; i < n; i++) spark({ pos: at, v: V(rand(-1, 1), rand(-.3, 1.2), rand(-1, 1)).multiplyScalar(U * rand(.3, 1.2)), life: rand(.4, .9), fall: 5.5 * U / 2.6, drag: .5, long: .01, wide: rand(.004, .012) * U, color: i % 3 ? [.5, .62, .68] : [1.6, 1.9, 2] }); }
  // Without its vest it is beside itself.
  rages() { if (!this.alive || this.angry) return; this.angry = true; this.gait = GAITS.rage; this.arms = GAITS.rage.arms; if (!STANDS[this.act] || this.low || this.outside) return; this.act = 'reel'; this.t = 0; this.hot = this.roared = false; this.play('reach', { fade: .25, speed: .6 }); }
  reel(dt) {
    const k = this.t / RULES.roars; this.reach = 0; this.go(dt, Math.atan2(-this.x, -this.z), 0, 2.4); this.now.speed = k < .3 ? .2 : 1.3; this.bendTo = k < .3 ? .42 : k < .85 ? -.5 : 0; this.jawTo = k > .25 && k < .9 ? 1 : .3; if (k > .3 && !this.roared) { this.roared = true; tell.roars?.(this.pos, this); } if (k > .3 && k < .85) { this.kickV.z += Math.sin(this.t * 46) * dt * 34; this.kickV.y += Math.sin(this.t * 37) * dt * 26; }
    if (k >= 1) { this.act = 'walk'; this.t = this.since = 0; this.play(this.gait.clip, { fade: .25 }); }
  }
  lose(part) { if (this.lost[part]) return; for (const o of this.plates) if (o.on && (part === 'head' ? o.bare === 'head' : part.startsWith('leg') && o.bare === part)) this.sheds(o, this.blow?.dir, 1.3); super.lose(part); }
  push(way, k) { super.push(way, this.plate.vest.on ? k * .55 : k); }
  drawn(at, k, axis, dt) { super.drawn(at, k, axis, dt); if (k < .35 || (this.tear -= dt) > 0) return; this.tear = RULES.tears; const on = this.plates.filter(o => o.on && o.name !== 'back'); if (on.length) this.sheds(on[Math.floor(Math.random() * on.length)], a.copy(at).sub(this.pos).normalize().clone(), 1.4); }
  die(big = 1) { if (this.act === 'dying' || this.act === 'off') return; const b = this.blow; super.die(big); if (b?.part !== 'blast' && big < 1.2) return; const way = b?.at && b.part === 'blast' ? this.pos.clone().sub(b.at).normalize() : b?.dir; for (const o of this.plates) if (o.on && Math.random() < .85) this.sheds(o, way, 1.8); }
  gone() { super.gone(); for (const o of this.plates) o.loose = o.awake = false; }

  // Where the pieces that came off are, as seen from the body, which has moved on since.
  strewn(dt) {
    const U = ground.unit, { rows } = this, s = Math.sin(this.turn), c = Math.cos(this.turn); for (const o of this.plates) {
      if (o.on) continue; if (o.awake && o.loose) { const hard = roll(o, dt) / U; if (hard > .5 && o.tumbles++ < 4) { tell.clatters?.(o.p, hard, o); if (hard > 1) sparks(o.p, 4, 2.4, { life: .25, color: [7, 3.6, 1.1], push: touched.n.clone() }); } } const away = !o.loose || o.lost > .6, e = away ? .004 : 1; if (o.loose && away) o.loose = o.awake = false;      // out of sight behind something real, or swallowed by a black hole
      if (!away && this.u.uGone.value < .5 && o.p.y - this.floor < .6 * U) shade(o.p, o.r * .55); const { x, y, z, w } = o.q, { x: X, y: Y, z: Z } = o.c, r = o.n * 12, a0 = 1 - 2 * (y * y + z * z), a1 = 2 * (x * y - z * w), a2 = 2 * (x * z + y * w), b0 = 2 * (x * y + z * w), b1 = 1 - 2 * (x * x + z * z), b2 = 2 * (y * z - x * w), c0 = 2 * (x * z - y * w), c1 = 2 * (y * z + x * w), c2 = 1 - 2 * (x * x + y * y); this.into(p.copy(o.p));
      const put = (i, u, v, t, at) => { u *= e; v *= e; t *= e; rows[r + i] = u; rows[r + i + 1] = v; rows[r + i + 2] = t; rows[r + i + 3] = at - u * X - v * Y - t * Z; }; put(0, c * a0 - s * c0, c * a1 - s * c1, c * a2 - s * c2, p.x); put(4, b0, b1, b2, p.y); put(8, s * a0 + c * c0, s * a1 + c * c1, s * a2 + c * c2, p.z); }
  }
}
const crew = Array.from({ length: SLOTS }, (_, i) => new Warden(i)); all.push(...crew); others.push(dt => { for (const z of crew) if (z.act !== 'off') z.strewn(dt); });

export const load = () => loading ??= (async () => {
  const [m, color, bumps] = await Promise.all([model('warden-2.bin'), pictureOf('warden', 'warden_c', { color: true }), pictureOf('warden', 'warden_n'), loadDead()]), o = m.info.meshes[0];
  own = { name: 'warden', geometry: m.parts.warden, color, bumps, rest: Float32Array.from(o.joints.flat()), mark: Object.fromEntries(Object.entries(o.mark).map(([k, v]) => [k, V(...v)])), ratio: o.joints[0][1] / clips.shamble.hip, pieces: m.info.pieces }; for (const z of crew) z.make();
})().catch(e => { loading = null; throw e; });
export const listen = events => { tell = events; };         // see `events` in game.js
export function rehearse(on) { if (!own) return; if (!on) { for (const z of crew) z.gone(); return; } const z = crew[0]; z.start({ x: 0, z: -3 }); z.u.uWounds.value = 1; z.move(.01); z.bones(.01); z.draw(.01); }
