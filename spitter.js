// The spitter: a bloated one of the dead, full of something that glows. It doesn't come close. It stops where it can see the player, its
// throat swells, and it spits. What it spits can be shot out of the air, and hurt enough while it gets ready, it chokes on it. All the rest
// it does like the others (zombies.js). When it comes, and how many, is up to battle.js. Its model comes from art-source/zombies/sick.py.
import * as THREE from './vendor/three.module.js';
import { stage, painted, pictureOf, model, light, calm, ROOM_GLSL } from './scene.js';
import { Zombie, LOOK, GAITS, all, clips, B, rules, load as loadDead } from './zombies.js';
import { bolts, shineAt, yawTo } from './world.js';
import { ground, wall } from './floor.js';
import { clear } from './shape.js';
import { glow } from './film.js';
import { puff, spark, flare, rand } from './effects.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), smooth = v => { v = clamp(v); return v * v * (3 - 2 * v); }, between = l => rand(l[0], l[1]), wrap = a => Math.atan2(Math.sin(a), Math.cos(a));

// ---- Rules, easy to change. Real metres and seconds
const SLOTS = 3;                                            // how many there can be at once
export const RULES = {
  hp: 1.45,                    // how much it takes, next to the others of its round
  stands: [2.5, 3.4],          // how far from the player it stops
  winds: 1.05, flinch: 55,     // how long its throat swells, and how much damage in that time makes it choke
  chokes: 1.1, costs: .3,      // how long that lasts, and how much of its strength it costs
  throat: 1.5,                 // what a hit in the throat does, next to one in the body
  rests: [2.2, 3.8],           // from one to the next
  flies: [.72, .17],           // how long what it spits is in the air: at least, and for each metre
  rises: .11, wide: .085,      // how high that goes on its way, and how large it is
  most: 1,                     // how many can be getting ready at the same time
};
GAITS.wade = { clip: 'shamble', speed: .47, arms: .1, quick: .92 };
const ACID = [.46, 1, .06], INK = (k, a = 1) => [ACID[0] * k * a, ACID[1] * k * a, ACID[2] * k * a];

// ---- what it looks like: the fourth channel of its colour says where it glows. uSac: where its throat is, and how far that has swollen. uAcid: how bright all of it is, and how much brighter the throat
const SICK = { id: 8, matter: LOOK.matter, end: LOOK.end, late: LOOK.late, vertex: LOOK.vertex + 'uniform vec4 uSac;\n',
  form: 'if (uSac.w > 0.) { vec3 m = position - uSac.xyz, e = m / vec3(.088, .070, .095); float k = uSac.w * exp(-dot(e, e)) * smoothstep(-.06, .03, m.z); vec3 way = normalize(vec3(m.x, m.y * .7 - .012, max(.02, m.z + .05))); rest.xyz += way * k * .085; faces = normalize(normal + way * k * 1.7); } ',
  pars: LOOK.pars + '\nuniform vec4 uSac; uniform vec2 uAcid;\n', code: `
  { vec3 m = (vWall - uSac.xyz) / vec3(.15, .12, .17); float a = smoothstep(.56, 1., diffuseColor.a), s = exp(-dot(m, m)), n = zn(vWall * 17.); diffuseColor.rgb *= 1. - .35 * a * uAcid.y * s; totalEmissiveRadiance += vec3(.40, .92, .045) * a * (uAcid.x * (.55 + .6 * n) + uAcid.y * s * (1.1 + n)); }` + LOOK.code };

// ---- what it spits: a lump of slime that wobbles on its way, with drops trailing behind it
const lump = new THREE.IcosahedronGeometry(1, 3), slime = { vertexShader: `uniform float uTime, uSeed; varying vec3 vN, vP, vO; void main() { vec3 p = position, q = p * 2.7 + uSeed; float t = uTime * 9.; p *= 1. + .15 * sin(q.x + t) * sin(q.y * 1.2 - t * .7) + .10 * sin(q.z * 1.7 + t * 1.3); p.z *= p.z < 0. ? 1.45 : .92; vO = p; vec4 a = modelViewMatrix * vec4(p, 1.); vP = a.xyz; vN = normalMatrix * normalize(p * vec3(1., 1., .6)); gl_Position = projectionMatrix * a; }`,
  fragmentShader: ROOM_GLSL + `uniform float uTime, uSeed; varying vec3 vN, vP, vO; void main() { vec3 v = normalize(-vP), n = normalize(normalize(vN) + .28 * sin(vO.yzx * 11. + uTime * 6. + uSeed)); float f = clamp(dot(n, v), 0., 1.), e = 1. - f, c; vec3 w = vO * 3.1 + .9 * sin(vO.yzx * 4.3 + uSeed + uTime * 2.1); c = .5 + .5 * sin(w.x + uSeed) * sin(w.y - uTime * 2.) + .25 * sin(w.z * 2.3 + w.x); c = clamp(c, 0., 1.); vec3 h = normalize(vec3(-.4, .75, .55));
  vec3 o = vO * 6.3 + 1.7 * sin(vO.zxy * 5.1 + uSeed * 2.) + .8 * sin(vO.yzx * 11. - uTime * 3.); float b = .5 + .5 * sin(o.x + o.y * .6) * sin(o.y - o.z * .7 + 1.), d = smoothstep(.0, .85, f); vec3 a = mix(vec3(.055, .11, .002), vec3(.44, .84, .045), d * d * (.50 + .50 * c)) * (1. - .5 * smoothstep(.55, .95, b)) + vec3(.34, .46, .02) * smoothstep(.55, 1., f) * (.35 + .65 * c);
  a += roomShine(v, n, .12) * (.035 + .30 * e * e * e * e) + vec3(.9, 1., .6) * (pow(max(dot(n, h), 0.), 60.) * 1.5 + pow(max(dot(n, h), 0.), 9.) * .07); gl_FragColor = vec4(a, 1.); }` };
// A splash of it. k: how large
function splash(at, k = 1, away = null) {
  const U = ground.unit, n = calm ? 7 : 22; flare({ pos: at, size: .55 * U * k, life: .16, color: INK(.8) }); flare({ pos: at, size: .5 * U * k, kind: 1, life: .1, turn: rand(0, 3), color: INK(1.5) });
  for (let i = 0; i < n; i++) { const v = V(rand(-1, 1), rand(-.5, 1.3), rand(-1, 1)).multiplyScalar(U * rand(.3, 1.15) * k); if (away) v.addScaledVector(away, U * .5); spark({ pos: at, v, life: rand(.35, .8), fall: 5 * U / 2.6, drag: .7, long: .02, wide: rand(.004, .014) * U * (.5 + .5 * k), color: INK(rand(.5, 1.7)) }); }
  for (let i = 0; i < (calm ? 1 : 3); i++) puff(at, rand(.16, .28) * U * k, { v: V(rand(-.3, .3), rand(0, .3), rand(-.3, .3)).multiplyScalar(U), life: rand(.5, 1), alpha: .34, tint: [.20, .32, .05], from: .35 });
}
let tell = {}; const p = V(), q = V(), s = V(), up = V(0, 1, 0);
// It counts as one of the shots at the player in world.js: that is where it is hit, popped by a blast and shown on the radar.
function glob(i) {
  const u = { uTime: { value: 0 }, uSeed: { value: i * 2.3 } }, m = new THREE.Mesh(lump, new THREE.ShaderMaterial({ ...slime, uniforms: { ...light, ...u } })); m.visible = false; m.frustumCulled = false; stage.add(m);
  return Object.assign(m, { what: 'acid', a: V(), was: V(), t: 0, T: 1, drip: 0, wide: .55, big: 1,
    begin(at) { this.a.copy(at); this.was.copy(at); this.t = 0; this.T = RULES.flies[0] + RULES.flies[1] * at.length() / ground.unit; this.visible = true; u.uSeed.value = rand(0, 9); this.step(0, tell); },
    step(dt, events) {
      const U = ground.unit, k = (this.t += dt) / this.T, h = RULES.rises * U * 4 * k * (1 - k); this.position.copy(this.a).multiplyScalar(1 - k).addScaledVector(up, h); const l = this.position.length(), R = RULES.wide * U * (.55 + .45 * Math.min(1, this.t * 7)); this.wide = Math.max(.42, R * 1.7); u.uTime.value = this.t;
      if (k > .93 || l < 1.05) { this.visible = false; events.splat?.(yawTo(this.a)); return; }
      this.scale.setScalar(R); if (dt) { q.copy(this.position).sub(this.was); if (q.lengthSq() > 1e-8) this.lookAt(s.copy(this.position).add(q)); } this.was.copy(this.position); this.updateMatrixWorld();
      flare({ pos: this.position, size: R * 4.6, once: true, hold: true, color: INK(.20) }); shineAt(this.position, .4 + 1 / l, .30 * Math.min(1, 2.6 / l), ...ACID, 1.5);
      if (dt && (this.drip -= dt) < 0) { this.drip = calm ? .05 : .018; p.copy(this.position).add(s.set(rand(-1, 1), rand(-1, 1), rand(-1, 1)).multiplyScalar(R * .5)); spark({ pos: p, v: s.set(rand(-.15, .15), rand(-.1, .2), rand(-.15, .15)).multiplyScalar(U), life: rand(.3, .6), fall: 3.4 * U / 2.6, drag: .8, long: .03, wide: rand(.005, .014) * U, color: INK(rand(.6, 1.5)) }); }
    },
    pop() { this.visible = false; splash(this.position, .9); tell.popped?.(this.position); } });
}
const globs = Array.from({ length: SLOTS }, (_, i) => glob(i)); bolts.push(...globs);

let own = null, loading = null;
export class Spitter extends Zombie {
  sort = 'spitter'; name = 'Spitter'; bulk = 1.2; heft = 1.25; gaze = [.95, 1.25, .1]; sac = 0; bend = 0; bright = 1;
  constructor(i) { super(i); Object.assign(this.u, { uSac: { value: new THREE.Vector4() }, uAcid: { value: new THREE.Vector2(1, 0) } }); }
  make() { if (this.mesh || !own) return; const { uBones, ...rest } = this.u; this.mesh = new THREE.Mesh(own.geometry, painted({ base: own.color, normal: own.bumps }, { metalness: 0, alphaTest: .5, side: THREE.DoubleSide, cloth: .3, skin: { uBones }, look: { ...SICK, uniforms: rest } })); this.mesh.visible = this.mesh.frustumCulled = false; stage.add(this.mesh); }
  pick() { return own; }
  start(o) {
    super.start({ gait: 'wade', ...o }); this.name = 'Spitter'; this.u.uTint.value.setRGB(.74, .86, .70).multiplyScalar(rand(.92, 1.06)); this.u.uSac.value.copy({ ...own.mark.sac, w: 0 });
    return Object.assign(this, { post: between(RULES.stands), stoop: rand(.10, .18), lean: .14, tilt: rand(-.18, .18), sac: 0, sacTo: 0, bend: 0, bendTo: 0, bright: 1, took: 0, rest_: rand(.5, 1.3), drool: 0, steam: 0, spat: false });
  }
  get facing() { return Math.atan2(-this.x, -this.z); }
  mouth(out) { return this.out(this.place(B.head, this.look.mark.mouth, out)); }
  // Could it hit the player from here?
  sees() { const l = this.mouth(p).length(); return clear(q.copy(p).divideScalar(l), l - .1); }

  live(dt, t) {
    if (this.act === 'off') return; const busy = this.act === 'wind' || this.act === 'spew' || this.act === 'choke'; if (!busy || !this.alive) { this.sacTo = this.bendTo = 0; }
    this.sac += (this.sacTo - this.sac) * (1 - Math.exp(-dt * (this.sacTo > this.sac ? 9 : 15))); this.bend += (this.bendTo - this.bend) * (1 - Math.exp(-dt * (this.act === 'spew' ? 19 : 7))); if (busy || this.act === 'stand' || this.act === 'walk') this.lean += (this.stoop + this.bend - this.lean) * (1 - Math.exp(-dt * 22));
    const beat = .5 + .5 * Math.sin(this.seed + t * 2.3), want = this.alive ? this.iced > 0 ? .12 : .42 + .16 * beat + .5 * this.sore : 0; this.bright += (want - this.bright) * (1 - Math.exp(-dt * (this.alive ? 8 : 2.2))); this.u.uAcid.value.set(this.bright, this.sac * 1.5); this.u.uSac.value.w = this.sac * (1 + .1 * Math.sin(t * 31) * (this.act === 'wind' ? this.sac : 0)) + .10 * beat; super.live(dt, t);
  }
  draw(dt) {
    super.draw(dt); if (this.iced > 0 || this.u.uGone.value > .3) return; const U = ground.unit, k = this.sac, far = this.u.uVeil.value; if (far > .6) return; this.out(this.place(B.chest, q.set(0, this.look.mark.sac.y - .1, .12), p)); glow(p, (this.outside ? .05 : .11 + .30 * k) * this.bright * 1.7, ...ACID);
    if (!this.alive || this.lost.head) return; this.mouth(p); const l = p.length(); q.copy(p).multiplyScalar(1 - .06 * U / l); flare({ pos: q, size: (.08 + .10 * this.jaw + .13 * k) * U * this.size_, once: true, hold: true, color: INK(.22 + 1.1 * k) }); if (!dt) return;
    if ((this.drool -= dt) < 0) { this.drool = k > .2 ? .035 : rand(.12, .5); spark({ pos: p.addScaledVector(s.set(rand(-1, 1), 0, rand(-1, 1)), .025 * U), v: s.set(rand(-.06, .06), rand(-.1, .02), rand(-.06, .06)).multiplyScalar(U), life: rand(.5, .9), fall: 4 * U / 2.6, drag: .5, long: .035, wide: rand(.003, .007) * U, color: INK(rand(.5, 1.1)) }); }
    if ((this.steam -= dt) < 0) { this.steam = calm ? 1.2 : rand(.3, .6); this.point(p); puff(p, rand(.12, .2) * U, { v: V(rand(-.05, .05), rand(.12, .26), rand(-.05, .05)).multiplyScalar(U), life: rand(.9, 1.5), alpha: .2, tint: [.16, .24, .05], from: .35 }); }
  }

  // ---- what it does
  walk(dt, t, far) {
    if (this.low || this.post <= 1) { super.walk(dt, t, far); return; } const post = clamp(wall(Math.atan2(this.x, -this.z)) - .6, 1.5, this.post);
    if (far < post + .05 && (far < 1.8 || this.sees())) { this.act = 'stand'; this.t = 0; this.play('reach', { fade: .5, speed: .22, at: rand(0, 2) }); return; } super.walk(dt, t, far);
  }
  stand(dt, t, far) {
    this.hot = false; this.reach = 0; this.go(dt, this.facing, 0, 2.4); if (this.now.c.name === 'reach') this.now.speed = .22; if (far < 1.3 || far > this.post + .9) { this.act = 'walk'; if (far < 1.3) this.post = 1; return; } if ((this.rest_ -= dt) > 0) return;
    if (!this.sees()) { this.post = Math.max(1.5, far - .5); this.act = 'walk'; this.rest_ = .4; return; } if (Math.abs(wrap(this.facing - this.turn)) > .4 || crew.filter(z => z.alive && z.act === 'wind').length >= RULES.most) return;
    this.act = 'wind'; this.t = 0; this.took = 0; this.hot = true; tell.gurgle?.(this.pos, this);
  }
  wind(dt) { const k = this.t / RULES.winds * Math.min(1.25, rules.pace); this.reach = 0; this.go(dt, this.facing, 0, 2.4); this.now.speed = .22; this.sacTo = smooth(k * 1.1); this.bendTo = -.40 * smooth(k * 1.4); this.jawTo = .12 + .2 * k; this.kickV.z += Math.sin(this.t * 40) * k * dt * 20; if (k >= 1) { this.act = 'spew'; this.t = 0; this.spat = false; } }
  spew(dt) {
    this.reach = 0; this.go(dt, this.facing, 0, 3); this.now.speed = .22; this.jawTo = .95; this.bendTo = this.t < .3 ? .42 : 0; if (this.t > .07 && !this.spat) { this.spat = true; this.sacTo = 0; this.jaw = .9; this.throw_(); } if (this.t > .75) { this.hot = false; this.jawTo = .25; this.act = 'stand'; this.rest_ = between(RULES.rests) / rules.pace; }
  }
  throw_() {
    const g = globs.find(o => !o.visible); if (!g) return; const U = ground.unit; this.mouth(p); g.begin(p); tell.spat?.(p, this, g); flare({ pos: p, size: .5 * U, kind: 1, life: .1, turn: rand(0, 3), color: INK(2.2) }); flare({ pos: p, size: .6 * U, life: .2, color: INK(.9) });
    q.copy(p).normalize().negate(); for (let i = 0; i < (calm ? 5 : 14); i++) spark({ pos: p, v: V(rand(-.35, .35), rand(-.2, .5), rand(-.35, .35)).addScaledVector(q, rand(.5, 1.9)).multiplyScalar(U), life: rand(.3, .6), fall: 4.5 * U / 2.6, drag: .6, long: .03, wide: rand(.004, .011) * U, color: INK(rand(.6, 1.6)) });
  }
  // Hurt too much while its mouth was full.
  choke(dt) {
    const k = this.t / RULES.chokes; this.reach = 0; this.go(dt, this.facing, 0, 2); this.now.speed = .5; this.bendTo = .52 * (1 - smooth((k - .7) / .3)); this.jawTo = .8; this.sacTo = .25 * (1 - k); if (k < .6 && Math.random() < dt * 26) { this.mouth(p); splash(p, .28); } if (k >= 1) { this.act = 'stand'; this.rest_ = between(RULES.rests) * .8; }
  }

  // ---- being shot at
  hurt(damage, at, where) {
    if (!this.alive) return false; const part = where === 'blast' ? 'torso' : where ?? this.part; if (part === 'neck') damage *= RULES.throat; if (super.hurt(damage, at, where)) return true; if (this.act !== 'wind' || (this.took += damage) < RULES.flinch) return false;
    this.act = 'choke'; this.t = 0; this.hot = false; this.mouth(p); splash(p, .8); tell.chokes?.(this.pos, this); this.hp -= this.full * RULES.costs; if (this.hp > 0) return false; this.die(1); return true;
  }
  struck(at, dir, quiet) { super.struck(at, dir, quiet); const U = ground.unit; for (let i = 0; i < (quiet ? 2 : 6); i++) spark({ pos: at, v: V(rand(-1, 1), rand(-.2, 1.3), rand(-1, 1)).multiplyScalar(U * .5).addScaledVector(dir ?? q.copy(at).normalize(), (i & 1 ? .8 : -.7) * U * .4), life: rand(.35, .7), fall: 4 * U / 2.6, drag: .7, long: .018, wide: rand(.003, .009) * U, color: INK(rand(.5, 1.4)) }); }
  drawn(at, k, axis, dt) { super.drawn(at, k, axis, dt); if (k > .35 && (this.act === 'wind' || this.act === 'spew')) { this.act = 'stand'; this.hot = false; this.rest_ = 1; } }
  die(big) { if (this.act === 'dying' || this.act === 'off') return; super.die(big); if (this.iced > 0) return; for (let i = 0; i < (calm ? 2 : 5); i++) { this.point(p); splash(p, rand(.35, .7)); } tell.popped?.(this.pos, true); }
  gone() { super.gone(); this.sac = this.sacTo = this.bend = 0; }
}
const crew = Array.from({ length: SLOTS }, (_, i) => new Spitter(i)); all.push(...crew);

export const load = () => loading ??= (async () => {
  const [m, color, bumps] = await Promise.all([model('spitter-2.bin'), pictureOf('spitter', 'spitter_c', { color: true }), pictureOf('spitter', 'spitter_n'), loadDead()]), o = m.info.meshes[0];
  own = { name: 'spitter', geometry: m.parts.spitter, color, bumps, rest: Float32Array.from(o.joints.flat()), mark: Object.fromEntries(Object.entries(o.mark).map(([k, v]) => [k, V(...v)])), ratio: o.joints[0][1] / clips.shamble.hip }; for (const z of crew) z.make();
})().catch(e => { loading = null; throw e; });
export const listen = events => { tell = events; };         // see `events` in game.js
export function rehearse(on) { if (!own) return; if (!on) { for (const z of crew) z.gone(); for (const g of globs) g.visible = false; return; } const z = crew[0]; z.start({ x: 0, z: -3 }); z.move(.01); z.bones(.01); z.draw(.01); splash(V(0, 0, -5), 1); globs[0].begin(V(0, 0, -5)); }
