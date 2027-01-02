// The cloaker: a tall hunter in armour that bends the light round itself. It prowls about as hardly more than a shimmer. Then it stands
// still, its visor lights up, and it comes at the player with its blade, leaps back and is gone again. It gets in, stands on the real
// floor, freezes and burns away the way the dead do (zombies.js). When it comes, and how many, is up to battle.js.
import * as THREE from './vendor/three.module.js';
import { stage, painted, pictureOf, model, light, calm, ROOM_GLSL } from './scene.js';
import { Zombie, LOOK, GAITS, UPRIGHT, all, clips, B, load as loadDead } from './zombies.js';
import { ground, height, thing, wall } from './floor.js';
import { shown, solid, PICTURE, SOLID, glow } from './film.js';
import { puff, spark, flare, rand } from './effects.js';
import { fold } from './view.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), smooth = v => { v = clamp(v); return v * v * (3 - 2 * v); }, between = l => rand(l[0], l[1]);

// ---- Rules, easy to change. Real metres and seconds
const SLOTS = 3;                                            // how many there can be at once
export const RULES = {
  hides: .6, shows: .18,       // how long it takes to fade from sight, and to come out of it
  hit: .9, shorted: 3.2,       // how long a hit, and a shock, keep it in sight
  prowls: [2.4, 4.6],          // how long it goes about before it strikes. The leader: two thirds of that
  winds: .85, flinch: 65,      // how long it stands there and lights up before it comes, and how much damage in that time throws it off
  dash: 3.5, strikes: 1.6,     // how fast it comes, and how close
  most: 1,                     // how many can be coming at the same time
  calls: [.66, .33],           // the leader calls for help when this much of it is left, and can't be hurt further before it has
};
const LANDS = .93;                                          // when the blade gets to the player, in the movement `cut`
GAITS.creep = { clip: 'creep', speed: 1.05, arms: 0, idle: 'ready', quick: 1.25 }; Object.assign(UPRIGHT, { creep: 1, ready: 1, cut: 1, dash: 1 });

// ---- what it looks like. In sight: painted armour with lit parts. Out of sight: the room behind it, bent. One goes over into the other from the feet upwards.
const EDGE = 'uniform float uCloak;\nfloat edgeAt(vec3 p) { return zn(p * 6.) * .22 + zn(p * 19.) * .16 + clamp(p.y / 2., 0., 1.) * .62 - uCloak * 1.12 + .06; }      // above 0: in sight\n';
const SUIT = { id: 6, pars: LOOK.pars + EDGE + 'uniform float uEyes;\n', end: LOOK.end, vertex: LOOK.vertex, late: LOOK.late, matter: 'metalnessFactor = metal_; ' + LOOK.matter, code: `
  float lit_ = smoothstep(.55, .95, diffuseColor.a), metal_ = min(1., diffuseColor.a / .46) * (1. - lit_); diffuseColor.a = 1.; diffuseColor.rgb *= 1. - lit_ * .8; totalEmissiveRadiance += (vec3(1., .23, .035) + vec3(.35, .3, .2) * lit_ * lit_) * lit_ * uEyes;
  if (uCloak > 0.) { float e = edgeAt(vWall); if (e < 0.) discard; totalEmissiveRadiance += vec3(.7, 2.1, 2.8) * exp(-e * 42.) + vec3(.05, .16, .22) * exp(-e * 9.); }` + LOOK.code };
const NOISE = LOOK.pars.slice(LOOK.pars.indexOf('float zh('));
const bent = { vertexShader: `attribute vec4 bones, shares; uniform vec4 uBones[69]; varying vec2 vUv; varying vec3 vPic, vRay, vWall, vAt, vN;
void main() {
  ivec4 bone = ivec4(bones + .5) * 3; vec4 r0 = uBones[bone.x] * shares.x + uBones[bone.y] * shares.y + uBones[bone.z] * shares.z + uBones[bone.w] * shares.w, r1 = uBones[bone.x + 1] * shares.x + uBones[bone.y + 1] * shares.y + uBones[bone.z + 1] * shares.z + uBones[bone.w + 1] * shares.w, r2 = uBones[bone.x + 2] * shares.x + uBones[bone.y + 2] * shares.y + uBones[bone.z + 2] * shares.z + uBones[bone.w + 2] * shares.w, rest = vec4(position, 1.);
  vec4 at = modelViewMatrix * vec4(dot(r0, rest), dot(r1, rest), dot(r2, rest), 1.); vN = normalMatrix * vec3(dot(r0.xyz, normal), dot(r1.xyz, normal), dot(r2.xyz, normal)); vAt = at.xyz; vWall = position; vUv = uv; vRay = vec3(0.); gl_Position = projectionMatrix * at; vPic = gl_Position.xyw; }`,
fragmentShader: PICTURE + SOLID + ROOM_GLSL + `uniform mat3 uPic; uniform vec2 uSpan; uniform sampler2D uBumps; uniform float uWide, uStir, uSeed; varying vec3 vWall, vAt, vN;\n` + NOISE + EDGE + `
vec3 seen(vec2 p) { vec3 q = uPic * vec3(p, 1.); return caughtAt(q.xy / q.z); }      // what the camera saw at this place on the screen, -1 to 1
float cells(vec2 p) { p *= vec2(1., 1.1547); vec2 a = mod(p, vec2(1., 2.)) - vec2(.5, 1.), b = mod(p + vec2(.5, 1.), vec2(1., 2.)) - vec2(.5, 1.), g = abs(dot(a, a) < dot(b, b) ? a : b); return max(g.x, dot(g, vec2(.5, .8660254))); }
void main() {
  float e = -edgeAt(vWall); if (e <= 0.) discard; vec3 v = normalize(-vAt), b = texture2D(uBumps, vUv).xyz * 2. - 1., n = normalize(normalize(vN) + vec3(b.xy, 0.) * .4); float on = clamp(dot(n, v), 0., 1.), edge = 1. - on, far_ = -vAt.z, run = sin(vWall.y * 31. - uTime * 13. + vWall.x * 11.) * uStir;
  vec2 at = vPic.xy / vPic.z, off = (n.xy * (.3 + 1.5 * edge * edge) + vec2(run * .4, run * .16)) * uWide / far_ / uSpan; vec3 c = vec3(seen(at + off).r, seen(at + off * 1.13).g, seen(at + off * 1.26).b), d = normalize(uLook * vec3((at + off * 1.13) * uSpan, -1.));
  vec2 r = round_(d); float far = uScale / max(texture2D(uShape, r).r, .02); vec3 P = d * far, N = normalize(texture2D(uFacing, r).rgb * 2. - 1.);
  for (int i = 0; i < 4; i++) { if (i >= uHoleN) break; vec4 h = uHole[i], m = uHoleFace[i], f = uHoleForm[i]; float o = dot(d, m.xyz); if (o > -.06) continue; float t = dot(h.xyz, m.xyz) / o; vec3 q = d * t - h.xyz; if (far < t * .74) continue; if (f.w > 0. ? max(length(q.xz) - h.w, abs(q.y) - f.w) < 0. : length(q) < h.w * f.x) c = vec3(.004, .005, .007); }
  c = shine(c, P, N, d, far) * (1. - .3 * edge * edge); float k = 1. - (1. - v.z) * uBeam; vec3 beam = vec3(1., .95, .86) * uTorchOn * (smoothstep(.915, .985, k) * .75 + smoothstep(.975, .998, k) * .7) / (.55 + far_ * far_ * .011);
  float band = fract(uTime * .29 + uSeed) * 3.4 - .6, sweep = exp(-pow((vWall.y - band) / .07, 2.)), cell = smoothstep(.40, .5, cells(vWall.xy * 24.)); vec3 here = roomShine(v, n, .14);
  c += here * (.02 + .42 * pow(edge, 4.)) + beam * (.16 * pow(edge, 3.) + .3 * pow(on, 60.)) + (here * .5 + beam * .12 + vec3(.004, .010, .012)) * sweep * cell + vec3(.12, .36, .46) * cell * uStir * uStir * .5;
  c += vec3(.5, 1.6, 2.2) * exp(-e * 42.) * step(uCloak, .995); gl_FragColor = vec4(c, 1.); }` };

// ---- the streak its blade leaves in the air
const LONG = 12, streakLook = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, vertexShader: 'attribute vec2 age; varying vec2 v; void main() { v = age; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying vec2 v; void main() { float k = v.x * v.x, s = smoothstep(0., .35, v.y) * k, hot = smoothstep(.72, 1., v.y); gl_FragColor = vec4(vec3(1., .24, .04) * s * .5 + vec3(3.2, 1.1, .3) * hot * k, 1.); }' });

let own = null, loading = null, tell = {}; const q = V(), p = V();
export class Cloaker extends Zombie {
  sides = THREE.FrontSide;
  kind = 'cloaker'; sort = 'cloaker'; name = 'Cloaker'; tone = [.05, .055, .06]; bulk = 1.16; cloak = 0; edge0 = V(); edge1 = V();
  constructor(i) { super(i); this.wide = { value: .3 }; Object.assign(this.u, { uCloak: { value: 0 }, uEyes: { value: 1 }, uStir: { value: 0 }, uSeed: { value: i * .37 } }); }
  make() {
    if (this.mesh || !own) return; const { uBones, ...rest } = this.u, hide = m => { m.visible = m.frustumCulled = false; return m; }; this.mesh = hide(new THREE.Mesh(own.geometry, painted({ base: own.color, normal: own.bumps }, { skin: { uBones }, look: { ...SUIT, uniforms: rest } }))); stage.add(this.mesh);
    this.ghost = hide(new THREE.Mesh(own.geometry, new THREE.ShaderMaterial({ ...bent, uniforms: { ...shown, ...solid, ...light, ...this.u, uBumps: { value: own.bumps }, uWide: this.wide } }))); this.mesh.add(this.ghost);
    const g = new THREE.BufferGeometry(), i = []; g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(LONG * 6), 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('age', new THREE.BufferAttribute(Float32Array.from({ length: LONG * 4 }, (_, k) => k & 1 ? k >> 1 & 1 : 1 - (k >> 2) / (LONG - 1)), 2)); for (let k = 0; k < LONG - 1; k++) i.push(k * 2, k * 2 + 1, k * 2 + 2, k * 2 + 1, k * 2 + 3, k * 2 + 2); g.setIndex(i); this.streak = hide(new THREE.Mesh(g, streakLook)); this.streak.renderOrder = 9; stage.add(this.streak); this.drawn_ = 0;
  }
  pick() { return own; }
  // o: as for the dead (Zombie.start). strong: the leader. inside: it is already in the room, and out of sight
  start(o) {
    super.start({ gait: 'creep', ...o }); this.name = o.strong ? 'Alpha' : 'Cloaker'; this.u.uEmber.value = 0; this.u.uTint.value.setScalar(1); this.limb = {};
    return Object.assign(this, { pace: rand(.96, 1.06), arms: 0, lean: 0, tilt: 0, cloak: o.inside ? 1 : 0, hidden: !!o.inside, shown: o.inside ? 0 : .5, goal: null, until: between(RULES.prowls) * (o.strong ? .5 : .8), took: 0, lit: 0, blink: rand(1, 3), clicks: rand(.4, 1.6), stir: 0, called: 0, step_: 0, drawn_: 0 });
  }

  // ---- out of sight and back
  live(dt, t) {
    const was = this.act; if (was === 'off') return; this.shown -= dt; this.stir = Math.max(0, this.stir - dt * 2.4); const may = this.alive && !this.outside && this.shown <= 0 && this.cold < .3 && !(this.numb > 0) && (was === 'walk' || was === 'poise' || was === 'leap'); let to = may ? 1 : 0; if (was === 'wind' && this.shown <= 0) to = 1 - smooth(this.t / RULES.winds * 1.15);
    if (may !== this.hidden && was !== 'wind') { this.hidden = may; if (this.alive) tell.cloak?.(this.pos, may, this); } this.cloak = to > this.cloak ? Math.min(to, this.cloak + dt / RULES.hides) : Math.max(to, this.cloak - dt / RULES.shows);
    let eyes = this.alive ? this.outside ? .8 : 1 - this.cloak : 0; if (was === 'wind') eyes = .5 + 1.3 * smooth(this.t / RULES.winds); else if (was === 'dash' || was === 'cut' || was === 'call') eyes = 1.7; else if (this.cloak > .5 && (this.blink -= dt) < .22) { eyes = Math.max(eyes, .42 * Math.sin(Math.max(0, this.blink) / .22 * Math.PI)); if (this.blink < 0) this.blink = rand(2.2, 5); } this.lit += (eyes - this.lit) * (1 - Math.exp(-dt * 14));
    super.live(dt, t); if (this.act === 'off') { this.streak.visible = false; return; } this.dress(); this.trail(dt);
  }
  dress() {
    const c = this.cloak, u = this.u, m = this.mesh; u.uCloak.value = c; u.uStir.value = Math.max(this.stir, this.act === 'dash' ? .5 : 0); this.wide.value = .1 * ground.unit * this.size_; this.heft = 1 - .55 * c; m.material.visible = c < .999; this.ghost.visible = c > .001; const buzz = this.numb > 0 || this.shown > RULES.hit ? .55 + .45 * Math.random() : 1; u.uEyes.value = (this.alive ? .35 + 2.4 * this.lit : Math.max(0, 2.2 - this.t * 3) * Math.random()) * buzz;
  }
  eyes(U) {
    const k = this.lit; if (k < .03) return; for (const e of ['eyeL', 'eyeR']) { this.place(B.head, this.look.mark[e], p); this.out(p); const l = p.length(), near = clamp(l / U * .34, .42, 1); p.multiplyScalar(1 - .05 * U / l); const z = .042 * U * near * (.75 + .35 * k); flare({ pos: p, size: z, once: true, hold: true, color: [1.5 * k, .34 * k, .04 * k] }); flare({ pos: p, size: z * (3 + 1.6 * k), once: true, hold: true, color: [.13 * k, .028 * k, .003 * k] }); }
    if (this.act === 'wind' || this.act === 'call') { this.place(B.head, this.look.mark.mouth, p); glow(this.out(p), .05 * k, 1, .3, .06); }
  }
  bones(dt) { super.bones(dt); this.place(B.foreR, this.look.mark.blade0, this.edge0); this.place(B.foreR, this.look.mark.blade1, this.edge1); }
  // The last places its blade was at, the newest first.
  trail(dt) {
    const s = this.streak, on = this.act === 'cut' && this.now.t > LANDS - .3 && this.now.t < LANDS + .22, a = s.geometry.attributes.position, l = a.array; if (!on && !(this.drawn_ > 0)) { s.visible = false; return; }
    l.copyWithin(6, 0, LONG * 6 - 6); this.out(p.copy(this.edge0)); this.out(q.copy(this.edge1)); if (!s.visible || !this.drawn_) for (let k = 0; k < LONG; k++) { p.toArray(l, k * 6); q.toArray(l, k * 6 + 3); } else { p.toArray(l, 0); q.toArray(l, 3); } this.drawn_ = on ? LONG : this.drawn_ - 1; s.visible = this.drawn_ > 0; a.needsUpdate = true;
  }
  gone() { super.gone(); this.cloak = 0; this.hidden = false; if (this.streak) this.streak.visible = false; }

  // ---- being shot at
  jolt(share) { super.jolt(share); this.shown = Math.max(this.shown, RULES.shorted * (this.strong ? .5 : 1) * share); this.stir = 1; }
  struck(at, dir, quiet) {      // sparks off the armour, and a crackle where it was out of sight
    const U = ground.unit; this.stir = 1; if (!quiet) flare({ pos: at, size: .15 * U, kind: 1, life: .07, turn: rand(0, 3), color: [3.4, 2.4, 1.4] }); const n = quiet ? 3 : 9; for (let i = 0; i < n; i++) spark({ pos: at, v: V(rand(-1, 1), rand(-.3, 1.2), rand(-1, 1)).multiplyScalar(U * rand(.4, 1.1)).addScaledVector(dir ?? p.copy(at).normalize(), -.5 * U), life: rand(.15, .45), fall: 4 * U / 2.6, drag: .8, long: .016, wide: rand(.002, .005) * U, color: this.cloak > .3 && i % 2 ? [.9, 2.8, 3.8] : [5.2, 2.5, .7] });
  }
  // A blast close by: that shows where it is, and throws it off.
  sight(...a) { super.sight(...a); this.ghost.geometry = this.mesh.geometry; this.ghost.layers.mask = this.mesh.layers.mask; }
  drawn(at, k, axis, dt) { this.shown = Math.max(this.shown, .4); this.stir = 1; super.drawn(at, k * .8, axis, dt); if (!this.strong && k > .35 && ['walk', 'poise', 'wind'].includes(this.act)) { this.act = 'reel'; this.t = 0; this.hot = false; this.play('ready', { fade: .1 }); } }
  push(way, k) { this.shown = Math.max(this.shown, RULES.hit * (this.strong ? .5 : 1)); this.stir = 1; super.push(way, k * .7); if (!this.strong && k > 1.4 * ground.unit && ['walk', 'poise', 'wind'].includes(this.act)) { this.act = 'reel'; this.t = 0; this.hot = false; this.play('ready', { fade: .1 }); } }
  lose() {}      // nothing comes off
  hurt(damage, at, where) {
    if (!this.alive) return false; const act = this.act, mark = this.strong && this.called < RULES.calls.length ? this.full * RULES.calls[this.called] : 0; if (mark) damage = Math.min(damage, Math.max(0, this.hp - mark)); if (super.hurt(damage, at, where)) return true; this.jaw = 0; this.shown = Math.max(this.shown, RULES.hit * (this.strong ? .5 : 1)); this.stir = 1;
    if (act === 'wind' && (this.took += damage) > RULES.flinch * (this.strong ? 3 : 1)) { this.act = 'reel'; this.t = 0; this.hot = false; this.kickV.x -= 7; this.play('ready', { fade: .1 }); tell.reel?.(this.pos, this); }
    if (mark && this.hp <= mark + 1 && act !== 'call' && act !== 'dash' && act !== 'cut') { this.called++; this.act = 'call'; this.t = 0; this.said = false; this.play('cut', { fade: .3, at: .16, speed: .16 }); } return false;
  }
  die(big) { if (this.act === 'dying' || this.act === 'off') return; this.shown = 9; this.stride = undefined; super.die(big); this.jaw = this.jawTo = 0; for (let i = 0; i < (calm ? 6 : 16); i++) { this.point(p); spark({ pos: p, v: V(rand(-1, 1), rand(-.2, 1.3), rand(-1, 1)).multiplyScalar(ground.unit * rand(.3, 1)), life: rand(.2, .6), fall: 4, drag: .8, long: .016, wide: rand(.002, .005) * ground.unit, color: i % 2 ? [.9, 2.8, 3.8] : [5.2, 2.2, .5] }); } }

  // ---- what it does
  get facing() { return Math.atan2(-this.x, -this.z); }
  // Over what stands in the way, not through it.
  over_(dt) { const h = height(this.x + Math.sin(this.turn) * .15, this.z + Math.cos(this.turn) * .15), to = h > .25 && h < 1.2 ? h : 0; this.y += (to - this.y) * (1 - Math.exp(-dt * (to > this.y ? 14 : 7))); if (this.y < .005) this.y = 0; }
  // Somewhere else on the floor round the player, away from walls and furniture where there is room.
  choose() {
    const here = Math.atan2(this.x, -this.z); let best = null, top = -9; for (let i = 0; i < 16; i++) { const a = fold(here + rand(.25, 1.35) * (i & 1 ? 1 : -1), .3), most = Math.min(4.6, wall(a) - .5); if (most < 1.75) continue; const r = rand(Math.min(2.2, most - .1), most), x = Math.sin(a) * r, z = -Math.cos(a) * r, h = Math.max(thing(x, z), thing(x + .22, z), thing(x - .22, z), thing(x, z + .22), thing(x, z - .22)), v = (h < .3 ? 1 : 0) - Math.abs(r - 3.1) * .15 + Math.min(1, Math.hypot(x - this.x, z - this.z) / 2) * .5 + rand(0, .4); if (v > top) { top = v; best = { x, z }; } }
    this.goal = best ?? { x: this.x * .9, z: this.z * .9 }; this.t = 0;
  }
  round(a) { for (const k of [0, .5, -.5, 1, -1, 1.5, -1.5]) { const s = Math.sin(a + k), c = Math.cos(a + k); if (thing(this.x + s * .35, this.z + c * .35) < .3 && thing(this.x + s * .75, this.z + c * .75) < .3) return a + k; } return a; }
  walk(dt) {
    this.hot = false; this.reach = 0; this.heed = .8; this.until -= dt; this.over_(dt); if (!this.goal || this.t > 6) this.choose(); const x = this.goal.x - this.x, z = this.goal.z - this.z; if (Math.hypot(x, z) < .3) { this.act = 'poise'; this.t = 0; this.rest_ = rand(.5, 1.3); this.play('ready', { fade: .35, speed: .6 }); return; }
    if (this.now.c.name !== 'creep') this.play('creep', { fade: .3, at: rand(0, 1) }); this.go(dt, this.round(Math.atan2(x, z)), this.gait.speed * (this.shown > 0 ? 1.7 : 1), 4.5); this.steps(dt); this.sounds(dt);
  }
  poise(dt) {
    this.until -= dt; this.go(dt, this.facing, 0, 5); this.over_(dt); this.sounds(dt); if (this.t < this.rest_) return;
    if (this.until > 0 || Math.abs(Math.atan2(Math.sin(this.facing - this.turn), Math.cos(this.facing - this.turn))) > .5 || all.filter(z => z.kind === 'cloaker' && z.alive && (z.act === 'wind' || z.act === 'dash' || z.act === 'cut')).length >= RULES.most) { this.goal = null; this.act = 'walk'; return; }
    this.act = 'wind'; this.t = 0; this.took = 0; this.hot = true; this.stir = .6; tell.wind?.(this.pos, this);
  }
  wind(dt) { this.heed = 1; this.go(dt, this.facing, 0, 6); this.over_(dt); if (this.t > RULES.winds * (this.strong ? .85 : 1)) { this.act = 'dash'; this.t = 0; this.hidden = false; this.play('dash', { fade: .14 }); tell.dash?.(this.pos, this); } }
  dash(dt, t, far) {
    this.over_(dt); this.steps(dt); if (far < RULES.strikes || this.t > 2.4) { this.act = 'cut'; this.t = 0; this.landed = false; this.play('cut', { fade: .12, at: .5, speed: 1.3 }); tell.swing?.(this.pos, this); return; } this.go(dt, far < 1.9 ? this.facing : this.ahead(dt), RULES.dash, 8);
  }
  cut(dt, t, far) {
    this.go(dt, this.facing, 0, 5); this.over_(dt); if (!this.landed && this.now.t > LANDS) { this.landed = true; if (far < RULES.strikes + .45) tell.struck?.(this.facing, this.strong ? 'cleave' : 'blade'); } if (this.now.t > 1.22 || this.over) this.away();
  }
  // Back out of reach in one leap, as far as there is room.
  away() {
    this.act = 'leap'; this.t = 0; this.hot = false; const a = Math.atan2(this.x, -this.z), room = wall(a) - .45 - this.far, k = this.size_ * this.look.ratio * 2.12; this.stride = clamp(room / k, .25, 1.15); for (const f of [this.stride, .75, .5]) { const r = this.far + k * f; if (f <= this.stride && thing(Math.sin(a) * r, -Math.cos(a) * r) < .3) { this.stride = f; break; } } this.shown = Math.min(this.shown, .12); this.play('spring', { fade: .12, speed: 1.05, back: true }); tell.leap?.(this.pos, this);
  }
  leap(dt) { this.over_(dt); if (this.over) { this.act = 'walk'; this.goal = null; this.stride = undefined; this.until = between(RULES.prowls) * (this.strong ? .66 : 1); this.play('creep', { fade: .25 }); } }
  reel(dt) { this.go(dt, this.facing, 0, 5); if (this.t > .55) this.away(); }
  // The leader calls for help and puts the player's light out (battle.js).
  call(dt) { this.go(dt, this.facing, 0, 5); if (!this.said && this.t > .35) { this.said = true; tell.call?.(this.pos, this); } if (this.t > 1.5) { this.act = 'walk'; this.goal = null; this.until = rand(1.2, 2.4); this.play('creep', { fade: .3 }); } }
  steps(dt) { const n = this.now; this.step_ += dt * 2 * n.speed / n.c.T; if (this.step_ > 1) { this.step_ %= 1; tell.step?.(this.pos, this); } }
  sounds(dt) { if ((this.clicks -= dt) < 0) { this.clicks = rand(1.3, 3.4); tell.click?.(this.pos, this); } }
}
const mine = Array.from({ length: SLOTS }, (_, i) => new Cloaker(i)); all.push(...mine);

export const load = () => loading ??= (async () => {
  const [m, color, bumps] = await Promise.all([model('cloaker-2.bin'), pictureOf('cloaker', 'cloaker_c', { color: true }), pictureOf('cloaker', 'cloaker_n'), loadDead()]), { info } = m, o = info.meshes[0], ratio = o.joints[0][1] / clips.shamble.hip;
  // its movements, measured in its own size: made the size of the others, since `ratio` makes them larger again
  const turns = Float32Array.from(m.list(Int16Array, info.turns), v => v / 32767), hips = Float32Array.from(m.list(Int16Array, info.hips), v => v / 4000 / ratio); for (const [k, c] of Object.entries(info.clips)) { const total = c.total.map(v => v / ratio); clips[k] = { ...c, total, name: k, q: turns.subarray(c.at * 80, (c.at + c.n) * 80), h: hips.subarray(c.at * 3, (c.at + c.n) * 3), pace: Math.hypot(...total) / c.T }; }
  own = { name: 'cloaker', geometry: m.parts.cloaker, color, bumps, rest: Float32Array.from(o.joints.flat()), mark: Object.fromEntries(Object.entries(o.mark).map(([k, v]) => [k, V(...v)])), ratio }; for (const z of mine) z.make();
})().catch(e => { loading = null; throw e; });
export const listen = events => { tell = events; };         // see `events` in game.js
// Both ways it can look, once, while loading.
export function rehearse(on) { if (!own) return; const z = mine[0]; if (!on) { for (const o of mine) if (o.mesh) o.gone(); return; } z.start({ x: 0, z: -3 }); z.cloak = .5; z.move(.01); z.bones(.01); z.draw(.01); z.dress(); z.streak.visible = true; }
