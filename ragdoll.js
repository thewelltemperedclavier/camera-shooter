// Bodies that fall. From the moment somebody is stopped, a body is twenty points that its bones hold together. It goes on the way it was
// moving, gets the push of what hit it, loses its hold, and comes down on the real floor, over a couch, against a wall or through a window.
// `pose` turns the points back into the turns of the bones, for zombies.js. Real metres and seconds: x to the right, y up from the floor it
// stood on, z behind the player.
import { FALLS, body, among, unit } from './bodies.js';
import * as THREE from './vendor/three.module.js';
import { wall } from './floor.js';
import { surface } from './shape.js';
import { gates } from './gates.js';
import { mul, turned, R, arc, about, stood, change, between } from './turns.js';

const PI = Math.PI, way = new THREE.Vector3(), n = new THREE.Vector3(), rand = (a, b) => a + Math.random() * (b - a), smooth = v => { v = Math.min(1, Math.max(0, v)); return v * v * (3 - 2 * v); };

// ---- Rules, easy to change
const LEGS = [.55, .95], ARMS = [.3, .65], BACK = [.5, .8];      // for how long each of them still holds on to the way it was: the longer, the more it falls like a tree, the shorter, the more it drops where it stands
const SCRAPE = .35, AIR = .25;                              // how well a wall holds on to it, and how much the air slows it
const NEAR = .58, FACE = .8;                                // how close to the player it comes, and how close to the phone
const OUT = 1.6;                                            // how fast what is inside of something gets out of it
const BENDS = 60;                                           // how hard a knee, the back and the neck resist being bent the wrong way, in metres a second, a second
const CALMS = 9;                                            // once it has come down, how soon all of it gets slower
const LAST = 4, SLOW = .07, TOP = 8, STEPS = 6;                        // it lies still after this long at the latest, or when it is slower than this; how fast it can get, and in how many steps it moves for one picture

// ---- the points, those of the left side first and those of the right four later; the bones they belong to, how thick it is there, and how light
const HIPS = 0, CHEST = 1, NECK = 2, HEAD = 3, ARM = 4, ELBOW = 5, HAND = 6, TIP = 7, LEG = 12, KNEE = 13, FOOT = 14, TOE = 15, N = 20;
const BONE = [0, 3, 4, 5, 8, 9, 10, 10, 16, 17, 18, 18, 12, 13, 14, 14, 20, 21, 22, 22], UP = [-1, 0, 1, 2, 3, 4, 5, 3, 7, 8, 9, 10, 0, 12, 13, 3, 15, 16, 17, 18, 0, 20, 21];
const THICK = [.11, .125, .06, .095, .07, .05, .035, .022, .07, .05, .035, .022, .09, .06, .05, .03, .09, .06, .05, .03];
const LIGHT = [.7, .7, 1, 1.1, 1, 1.6, 2.2, 3, 1, 1.6, 2.2, 3, .8, 1.2, 1.8, 3, .8, 1.2, 1.8, 3];
const JOINT = [-1, -1, -1, -1, -1, 4, 5, 6, -1, 8, 9, 10, -1, 12, 13, 14, -1, 16, 17, 18];      // the one before it on the same arm or leg
const HOLD = [.8, .8, .6, .35, .6, .15, .15, .15, .6, .15, .15, .15, .7, .3, .8, .8, .7, .3, .8, .8];      // how well the floor holds on to each: arms slide apart instead of propping it up
const other = i => i < 4 ? i : i - 4 & 4 ? i - 4 : i + 4;

// What holds two of them together: always as far apart as they are on the body at rest, or between two limits. how: 'rest', times that;
// 'was', times what it was when the fall began; 'm', in metres; or the joint between the two, times the way over it.
const LINKS = [], link = (a, b, low = 1, high = low, how = 'rest') => { const twin = other(a) === b || other(a) === a && other(b) === b; for (const side of twin ? [0] : [0, 1]) { const o = side ? other : i => i; LINKS.push({ a: o(a), b: o(b), low, high, how: typeof how === 'number' ? o(how) : how }); } };
link(HIPS, CHEST); link(HIPS, LEG); link(LEG, LEG + 4); link(CHEST, NECK); link(CHEST, ARM, 1, 1, 'was'); link(NECK, ARM, 1, 1, 'was'); link(ARM, ARM + 4, 1, 1, 'was'); link(NECK, HEAD);
link(CHEST, LEG, .97, 1.03); link(LEG, ARM, .76, 1.05); link(LEG, ARM + 4, .78, 1.05); link(HIPS, NECK, .86, 1.02); link(HEAD, ARM, .78, 1.3); link(HEAD, CHEST, .8, 1.03);
link(ARM, ELBOW); link(ELBOW, HAND); link(HAND, TIP); link(LEG, KNEE); link(KNEE, FOOT); link(FOOT, TOE);
link(ARM, HAND, .42, .992, ELBOW); link(ELBOW, TIP, .76, .995, HAND); link(LEG, FOOT, .44, .995, KNEE); link(KNEE, TOE, .84, 1.12);
link(KNEE, CHEST, .36, 9, 'm'); link(KNEE, KNEE + 4, .14, .92, 'm'); link(FOOT, FOOT + 4, .12, 9, 'm'); link(KNEE, FOOT + 4, .11, 9, 'm'); link(KNEE, LEG + 4, .2, 9, 'm');
link(ELBOW, CHEST, .18, 9, 'm'); link(ELBOW, HIPS, .17, 9, 'm'); link(HAND, CHEST, .18, 9, 'm'); link(HAND, HIPS, .16, 9, 'm'); link(HAND, LEG, .13, 9, 'm'); link(HAND, HEAD, .14, 9, 'm');
// What still holds on to the way it was when the fall began, and then lets go. by: 0 and 1 the legs, 2 the arms, 3 the back
const HOLDS = [], hold = (a, b, by) => { HOLDS.push({ a, b, by }); if (other(a) !== b) HOLDS.push({ a: other(a), b: other(b), by: by === 0 ? 1 : by }); };
hold(LEG, FOOT, 0); hold(KNEE, CHEST, 0); hold(LEG, FOOT + 4, 0); hold(ARM, HAND, 2); hold(HAND, CHEST, 2); hold(HAND, LEG, 2); hold(ELBOW, ARM + 4, 2); hold(LEG, ARM + 4, 3); hold(KNEE, ARM, 3); hold(HEAD, HIPS, 3); hold(HEAD, ARM, 3);

// A body is not a rag: folded up further than this, it eases out again along the floor, this hard (metres a second, a second).
const EASES = [], ease = (a, b, low, force, how) => { for (const o of [i => i, other]) EASES.push({ a: o(a), b: o(b), low, force, how: how === 'm' ? how : o(how) }); };
ease(LEG, FOOT, .86, 9, KNEE); ease(ARM, HAND, .8, 5, ELBOW); ease(KNEE, CHEST, .66, 16, 'm'); ease(KNEE, ARM, .7, 7, 'm'); ease(HAND, HIPS, .32, 4, 'm');

// What can be worked out once for each of the bodies: where the points are next to their bones, and how far apart at rest.
function built(look) {
  if (look.points) return look.points; const { rest, mark } = look, off = new Float32Array(N * 3), at = new Float32Array(N * 3), to = (i, v, k) => { const b = BONE[i] * 3; off.set([(v.x - rest[b]) * k, (v.y - rest[b + 1]) * k, (v.z - rest[b + 2]) * k], i * 3); };
  to(HEAD, mark.head, .5); to(TIP, mark['finger3-3L'], .8); to(TIP + 4, mark['finger3-3R'], .8); for (const i of [TOE, TOE + 4]) off.set([0, .03 - rest[BONE[i] * 3 + 1], .13], i * 3); for (let i = 0; i < N; i++) for (let k = 0; k < 3; k++) at[i * 3 + k] = rest[BONE[i] * 3 + k] + off[i * 3 + k];
  const far = (a, b) => Math.hypot(at[a * 3] - at[b * 3], at[a * 3 + 1] - at[b * 3 + 1], at[a * 3 + 2] - at[b * 3 + 2]), hinge = (i, front) => { const x = at[i * 3 + 3] - at[i * 3], y = at[i * 3 + 4] - at[i * 3 + 1], l = Math.hypot(x, y) || 1; return [y * front / l, -x * front / l, 0]; };      // the axis its next joint bends about: the lower part goes to the front, or to the back
  return look.points = { off, bones: JOINT.map((a, i) => a < 0 ? 9 : far(i, a)), left: Math.sign(at[LEG * 3] - at[LEG * 3 + 12]) || 1, reach: LINKS.map(l => l.how === 'm' || l.how === 'was' ? 0 : l.how === 'rest' ? far(l.a, l.b) : far(l.a, l.how) + far(l.how, l.b)), stands: HOLDS.map(l => far(l.a, l.b)), eases: EASES.map(l => l.how === 'm' ? l.low : l.low * (far(l.a, l.how) + far(l.how, l.b))), hinges: [hinge(ARM, 1), hinge(ARM + 4, 1), hinge(LEG, -1), hinge(LEG + 4, -1)] };
}
// How far the room goes this way, evened out between the directions it was measured in.
const TICK = 2 * PI / 256, edge = a => { const f = a / TICK - .5, i = Math.floor(f), k = f - i, p = wall((i + .5) * TICK), q = wall((i + 1.5) * TICK); return p < .5 ? q : q < .5 ? p : p + (q - p) * k; };

const probes = among([]), T = new Float32Array(4), F0 = new Float32Array(4), F1 = new Float32Array(4), q = new Float32Array(N * 3);
export class Doll {
  p = new Float32Array(N * 3); o = new Float32Array(N * 3); v = new Float32Array(N * 3); d = new Float32Array(N * 3); w0 = new Float32Array(92); D = new Float32Array(92); low = new Float32Array(LINKS.length); high = new Float32Array(LINKS.length); was = new Float32Array(HOLDS.length); until = [0, 0, 0, 0];
  on = new Float32Array(N); nx = new Float32Array(N); ny = new Float32Array(N); nz = new Float32Array(N); nd = new Float32Array(N); wx = new Float32Array(N); wz = new Float32Array(N); wd = new Float32Array(N); rub = new Float32Array(N); scrape = new Float32Array(N); side = new Int8Array(N); gone = new Uint8Array(N); met = new Set();
  // Three places where shots and blasts find it while it falls and lies there (bodies.js)
  parts = [[CHEST, .2], [HIPS, .19], [KNEE, .13]].map(([i, r]) => { const b = body({ made: 'flesh', i_: i, r_: r }); probes.push(b); return b; });

  // z: whose body it is. gate: the one it is at, if any. part: what was hit last; what is not hit holds on for longer
  start(z, gate, part = 'torso') {
    const { at, w, before, past, look, size_: S, lost } = z, m = this.look = built(look), s = Math.sin(z.turn), c = Math.cos(z.turn), s0 = Math.sin(past[3]), c0 = Math.cos(past[3]), dt = past[4] > 0 ? Math.max(past[4], 1 / 120) : 1e9, { p, v, d, side } = this;
    Object.assign(this, { S, t: 0, still: 0, landed: 0, lies: false, down: 0, asleep: false, calm: false, gate: null }); this.w0.set(w); this.met.clear(); const hold = part === 'head' ? .35 : part === 'blast' ? .5 : part === 'torso' ? .6 : 1, leg = rand(...LEGS) * hold; this.until = [part === 'legL' ? .05 : leg, part === 'legR' ? .05 : leg * rand(.7, 1.05), rand(...ARMS) * hold, rand(...BACK) * hold]; this.gone.fill(0); this.rub.fill(0); this.wd.fill(-99);
    if (lost.head) this.gone[HEAD] = 1; for (const [k, i] of [['armL', HAND], ['armR', HAND + 4], ['legL', FOOT], ['legR', FOOT + 4]]) if (lost[k]) this.gone[i] = this.gone[i + 1] = 1;
    for (let i = 0, j = 0; i < N; i++, j += 3) {
      const b = BONE[i] * 3; turned(w, BONE[i] * 4, m.off[j], m.off[j + 1], m.off[j + 2]); const x = d[j] = at[b] + R[0], y = d[j + 1] = at[b + 1] + R[1], k = d[j + 2] = at[b + 2] + R[2], X = before[b] + R[0], Y = before[b + 1] + R[1], K = before[b + 2] + R[2];
      p[j] = z.x + (c * x + s * k) * S; p[j + 1] = z.y + y * S; p[j + 2] = z.z + (c * k - s * x) * S; const go = (now, then) => Math.max(-3, Math.min(3, (now - then) / dt * .8)); v[j] = go(p[j], past[0] + (c0 * X + s0 * K) * S); v[j + 1] = go(p[j + 1], past[1] + Y * S); v[j + 2] = go(p[j + 2], past[2] + (c0 * K - s0 * X) * S);
      side[i] = gate && (p[j] - gate.x) * gate.nx + (p[j + 2] - gate.z) * gate.nz < 0 ? -1 : 1; }
    LINKS.forEach((l, i) => { const now = this.far(l.a, l.b), k = l.how === 'm' ? S : l.how === 'was' ? now : m.reach[i] * S; this.low[i] = l.low === l.high ? k : Math.min(now, k * l.low); this.high[i] = l.low === l.high ? k : Math.max(now, k * l.high); }); this.jerks = part === 'torso'; HOLDS.forEach((l, i) => { const now = this.far(l.a, l.b); this.was[i] = this.jerks && l.by === 3 ? now + (m.stands[i] * S - now) * .9 : now; });
    const U = unit(); this.shakes = this.twitch = 0; for (const b of this.parts) { const j = b.i_ * 3; b.owner = z; b.made = z.kind === 'cloaker' ? 'metal' : 'flesh'; b.v.set(0, 0, 0); b.r = b.r_ * S * U; b.p.set(p[j] * U, z.floor + p[j + 1] * U, p[j + 2] * U); } return this;
  }
  far(a, b) { const { p } = this; a *= 3; b *= 3; return Math.hypot(p[a] - p[b], p[a + 1] - p[b + 1], p[a + 2] - p[b + 2]); }
  // A push at one place, in metres a second: strongest there, and the rest tips over with it, its head the most. all: how much of it goes into that
  push(x, y, z, X, Y, Z, speed, all = .6) {
    const { p, v } = this; let top = .3; for (let j = 1; j < N * 3; j += 3) top = Math.max(top, p[j]); if (all > .5) for (let j = 0; j < N * 3; j++) if (j % 3 !== 1) v[j] *= .4; for (let j = 0; j < N * 3; j += 3) { const l = (p[j] - x) ** 2 + (p[j + 1] - y) ** 2 + (p[j + 2] - z) ** 2, k = speed * (all * (.15 + .85 * p[j + 1] / top) + (1 - all) * Math.exp(-l / .07)); v[j] += X * k; v[j + 1] += Y * k; v[j + 2] += Z * k; } this.wakes();
  }
  // A blast: away from its middle and up, harder the closer
  blown(x, y, z, speed) { const { p, v } = this; for (let j = 0; j < N * 3; j += 3) { const X = p[j] - x, Y = p[j + 1] - y, Z = p[j + 2] - z, l = Math.hypot(X, Y, Z) || 1, k = speed * Math.min(1.15, 1.25 / (.55 + l * .6)) * rand(.9, 1.1), m = Math.hypot(X, Z) || 1, f = Math.min(1, m / l + .35); v[j] += X / m * f * k; v[j + 1] += (.3 + .25 * Math.max(0, Y / l)) * k; v[j + 2] += Z / m * f * k; } this.wakes(); }
  // In the pull of a black hole (hole.js), at most `wide` metres away: what holds it down is not enough any more. k: how strong
  drawn(x, y, z, wide, k, axis, dt) {
    const { p, v } = this, near = Math.hypot(p[0] - x, p[1] - y, p[2] - z); if (near > wide) return; const force = 19 * k * (.55 + .9 * (1 - near / wide)), held = Math.exp(-dt * 2.6 * k);
    for (let j = 0; j < N * 3; j += 3) { const X = x - p[j], Y = y - p[j + 1], Z = z - p[j + 2], l = Math.hypot(X, Y, Z) || 1, f = force * Math.min(1, l / .3) * dt / l, s = f * .5; v[j] = (v[j] + X * f + (axis.y * Z - axis.z * Y) * s) * held; v[j + 1] = (v[j + 1] + Y * f + (axis.z * X - axis.x * Z) * s + FALLS * .8 * Math.min(1, k * 1.5) * dt) * held; v[j + 2] = (v[j + 2] + Z * f + (axis.x * Y - axis.y * X) * s) * held; }
    this.lies = false; this.landed = 0; this.wakes();
  }
  // Not towards the player: at least this fast away
  away(speed) { const { p, v } = this, l = Math.hypot(p[3], p[5]) || 1, x = p[3] / l, z = p[5] / l, k = speed - v[3] * x - v[5] * z; if (k > 0) for (let j = 0; j < N * 3; j += 3) { v[j] += x * k; v[j + 2] += z * k; } }
  // Can shots and blasts find it?
  open(yes) { for (const b of this.parts) b.loose = yes; }
  wakes() { this.asleep = this.calm = false; this.still = this.down = 0; this.t = Math.min(this.t, LAST - 1.5); }
  get speed() { const { v } = this; return Math.hypot(v[0], v[1], v[2]); }

  // Lightning runs through it
  shake(time) { this.shakes = time; this.twitch = 0; this.until[2] += time; this.until[3] += time; }
  // floor: how high the floor it lies on is, in the game's metres
  step(dt, floor) {
    const U = unit(); this.base = floor / U; if (this.shakes > 0) { this.shakes -= dt; if ((this.twitch -= dt) < 0) { this.twitch = rand(.03, .08); const k = Math.min(1, this.shakes * 2.5) * 1.5; for (const i of [CHEST, HEAD, HAND, HAND + 4, KNEE, KNEE + 4]) for (let j = i * 3; j < i * 3 + 3; j++) this.v[j] += rand(-1, 1) * k * LIGHT[i]; this.wakes(); } } for (const b of this.parts) if (b.v.lengthSq() > 1e-6) { const j = b.i_ * 3, { p } = this, l = b.v.length(); this.push(p[j], p[j + 1], p[j + 2], b.v.x / l, b.v.y / l * .7, b.v.z / l, Math.min(6, l / U * .6)); b.v.set(0, 0, 0); }
    if (!this.asleep) for (let left = Math.min(dt, .1); left > 1e-5; left -= .0171) this.move(Math.min(left, .0171)); for (const b of this.parts) { const j = b.i_ * 3; b.p.set(this.p[j] * U, floor + this.p[j + 1] * U, this.p[j + 2] * U); }
  }
  // What is round it is looked up once, and then it moves in small steps: that keeps the bones together without giving them a push.
  move(dt) {
    const { p, o, v, rub, scrape } = this, h = dt / STEPS; this.t += dt; this.down = this.lies ? this.down + dt : 0; const air = Math.exp(-h * (AIR + Math.min(7, Math.max(0, this.down - .15) * CALMS))), held = Math.exp(-h * 4); this.feel(dt); this.slump(dt); let most = 0;
    for (let n = 0; n < STEPS; n++) {
      const had = this.lies ? this.force(1) : Infinity; for (let j = 0; j < N * 3; j += 3) { v[j + 1] -= FALLS * h; for (let k = j; k < j + 3; k++) { o[k] = p[k]; p[k] += (v[k] *= air) * h; } } rub.fill(0); scrape.fill(0); this.holds(h); this.meets(h);
      for (let i = 0, j = 0; i < N; i++, j += 3) {
        let x = p[j] - o[j], y = p[j + 1] - o[j + 1], z = p[j + 2] - o[j + 2];
        if (rub[i] > 0) { if (i < 4) { this.lies = true; if (-v[j + 1] > .7) this.landed = Math.max(this.landed, -v[j + 1]); } const l = Math.hypot(x, z), k = l > 1e-7 ? Math.max(0, 1 - HOLD[i] * (this.down > .2 ? .7 : 1) * rub[i] / l) : 0; x *= k; z *= k; }
        if (scrape[i] > 0) { const l = Math.hypot(x, y, z), k = l > 1e-7 ? Math.max(0, 1 - SCRAPE * scrape[i] / l) : 0; x *= k; y *= k; z *= k; }
        p[j] = o[j] + x; p[j + 1] = o[j + 1] + y; p[j + 2] = o[j + 2] + z; v[j] = x / h; v[j + 1] = y / h; v[j + 2] = z / h; if (v[j + 1] > 0 && this.down > .6) v[j + 1] *= .85; if (rub[i] > 0) { if (v[j + 1] > 0) v[j + 1] *= .2; v[j] *= held; v[j + 2] *= held; }
        const l = Math.hypot(v[j], v[j + 1], v[j + 2]); if (l > TOP) { const k = TOP / l; v[j] *= k; v[j + 1] *= k; v[j + 2] *= k; } if (n === STEPS - 1 && !this.gone[i] && i % 4 !== 3 && l > most) most = l; }
      if (had < Infinity) { const moves = this.force(0), high = this.force(1) - moves; if (moves + high > had) { const k = Math.sqrt(Math.max(0, had - high) / (moves || 1)); for (let j = 0; j < N * 3; j++) v[j] *= k; } } }
    this.calm = this.lies && most < .5; this.still = most < SLOW ? this.still + dt : 0; if (this.still > .2 || this.t > LAST) { this.asleep = true; v.fill(0); }
  }
  // How much there is in it: of its movement alone, or with how high up it is. Once it has come down this only ever gets less, so that nobody is lifted by what holds the body together.
  force(all) { const { p, v } = this; let sum = 0; for (let i = 0, j = 0; i < N; i++, j += 3) sum += ((v[j] * v[j] + v[j + 1] * v[j + 1] + v[j + 2] * v[j + 2]) / 2 + all * FALLS * p[j + 1]) / LIGHT[i]; return sum; }
  // Nobody stays sitting there: a back that is still upright sinks over, away from the player.
  slump(dt) {
    const { p, v, S } = this, C = CHEST * 3, up_ = p[1] - this.seat; if (this.t < .3 || this.down > 1.5) return;
    if (this.lies && up_ > .24 * S && up_ < .6 * S && p[C + 1] < p[1] + .1 * S) { const x = p[0] - p[C], z = p[2] - p[C + 2], m = Math.hypot(x, z) || 1, way = (p[HEAD * 3] - p[0]) * z - (p[HEAD * 3 + 2] - p[2]) * x + (this.S > 1 ? .01 : -.01) < 0 ? -1 : 1, k = 5 * dt * way; for (const i of [HIPS, LEG, LEG + 4, KNEE, KNEE + 4]) { v[i * 3] += z / m * k; v[i * 3 + 2] -= x / m * k; } }
    if (up_ > .42 * S || this.seat > .2) return; const x = p[C] - p[0], y = p[C + 1] - p[1], z = p[C + 2] - p[2], up = y / (Math.hypot(x, y, z) || 1); if (up < .25) return;
    const l = Math.hypot(p[0], p[2]) || 1, k = 4 * up * dt, at = this.wd[CHEST] > -98 ? CHEST : this.wd[0] > -98 ? 0 : -1; const k0 = Math.max(0, up - .8) * 3; let X = p[0] / l * k0 + x * 4, Z = p[2] / l * k0 + z * 4; if (at >= 0) { const a = this.wx[at], b = this.wz[at], into = X * a + Z * b; if (into < 0) { X -= a * into; Z -= b * into; if (Math.hypot(X, Z) < .3) { const way = X * b - Z * a < 0 ? -1 : 1; X += b * way; Z -= a * way; } } } const m = Math.hypot(X, Z) || 1; for (const i of [CHEST, NECK, HEAD, ARM, ARM + 4]) { v[i * 3] += X / m * k; v[i * 3 + 2] += Z / m * k; }
  }
  // What is round each point: the floor, the surface that is seen right behind it, which is what the picture is drawn with, and an upright one:
  // the wall, the player, or the side of a window. What is well behind a surface is out of sight there and goes on falling.
  feel(dt) {
    const { p, v, on, nx, ny, nz, nd, wx, wz, wd, side, S, base } = this, U = unit(); let g = null, near = 2.6; for (const a of gates) { const l = Math.hypot(a.x - p[0], a.z - p[2]); if (l < near) { near = l; g = a; } } this.gate = g; this.seat = 0;
    for (let i = 0, j = 0; i < N; i++, j += 3) {
      on[i] = 0; nd[i] = wd[i] = -99; if (this.gone[i]) { on[i] = -9; continue; } const r = THICK[i] * S, x = p[j] + v[j] * dt, y = p[j + 1] + v[j + 1] * dt, z = p[j + 2] + v[j + 2] * dt, l = Math.hypot(x, z) || .01; let through = false;
      if (g) {      // a window or a hole: a body can hang over its sill, and fall out through it
        const u = (x - g.x) * g.nx + (z - g.z) * g.nz, s = (x - g.x) * g.sx + (z - g.z) * g.sz; through = g.open && Math.abs(s) < g.wide && y > g.sill - .08 && y < g.sill + g.tall * 2;
        if (through) { if (Math.abs(u) > .04) side[i] = u > 0 ? 1 : -1; if (Math.abs(u) < .15) on[i] = Math.max(0, g.sill); } else if (u * side[i] < r && Math.abs(s) < g.wide + 1.5) { wx[i] = g.nx * side[i]; wz[i] = g.nz * side[i]; wd[i] = wx[i] * g.x + wz[i] * g.z + r * .7; } } if (side[i] < 0) continue;
      // what is pulled hard enough gets over things, or through them
      const a = JOINT[i], Y = y + base, L = Math.hypot(l, Y), far = surface(way.set(x / L, Y / L, z / L), n) / U, faces = n.dot(way), off = (L - far) * faces, deep = Math.max(.1, r * 1.8) + Math.hypot(v[j], v[j + 1], v[j + 2]) * dt * 1.4;
      if (!through && off < r * 2 && off > -deep && !(a >= 0 && this.far(i, a) > this.look.bones[i] * S * 1.12)) {
        nx[i] = n.x; ny[i] = n.y; nz[i] = n.z; nd[i] = far * faces - n.y * base + r * .8; if (n.y > .75 && Math.abs(far * way.y - base) < .25) on[i] = Math.min(on[i], far * way.y - base);
        else { way.set(x, Y, z).addScaledVector(n, -off); const there = way.length(); if (surface(way.divideScalar(there), n) / U > there * 1.05 + .03) nd[i] = -99; else if (i === 0 && ny[i] > .6) this.seat = Math.max(0, p[1] - off - r); } }      // past the edge of a table there is no table any more
      if (wd[i] < -98 && !through && !(nd[i] > -98 && Math.abs(ny[i]) < .5)) { const a = Math.atan2(x, -z), D = edge(a); if (D > .5 && l > D - r - .3) { const A = edge(a - .09), B = edge(a + .09), ax = Math.sin(a - .09) * A, az = -Math.cos(a - .09) * A, bx = Math.sin(a + .09) * B, bz = -Math.cos(a + .09) * B, tx = x / l, tz = z / l; let n = -(bz - az), m = bx - ax; const k = Math.hypot(n, m) || 1; n /= k; m /= k; if (n * tx + m * tz > 0) { n = -n; m = -m; } if (n * tx + m * tz > -.5) { n = -tx; m = -tz; } wx[i] = n; wz[i] = m; wd[i] = n * tx * D + m * tz * D + r; } }
      const close = y > .8 ? FACE : NEAR; if (l < close) { wx[i] = x / l; wz[i] = z / l; wd[i] = close; }
    }
  }
  // Stops what runs into something, and eases out what is already inside of it: that moves it, but never throws it.
  meets(h) {
    const { on, nx, ny, nz, nd, wx, wz, wd, S } = this; for (let i = 0; i < N; i++) { const low = on[i] + THICK[i] * S; if (this.p[i * 3 + 1] < low) this.stops(i, 0, 1, 0, low, h); if (nd[i] > -98) this.stops(i, nx[i], ny[i], nz[i], nd[i], h); if (wd[i] > -98) this.stops(i, wx[i], 0, wz[i], wd[i], h); }
  }
  stops(i, a, b, c, d, h) {
    const { p, o } = this, j = i * 3, off = d - a * p[j] - b * p[j + 1] - c * p[j + 2]; if (off <= 0) return; const into = Math.max(0, (o[j] - p[j]) * a + (o[j + 1] - p[j + 1]) * b + (o[j + 2] - p[j + 2]) * c), most = into + (b > .5 && this.down > .5 ? .25 : 1) * OUT * h, k = Math.min(off, most), more = Math.max(0, k - into);
    p[j] += a * k; p[j + 1] += b * k; p[j + 2] += c * k; o[j] += a * more; o[j + 1] += b * more; o[j + 2] += c * more; (b > .5 ? this.rub : this.scrape)[i] += k;
  }
  holds(h) {
    const { p, low, high, was, until, t, S } = this, left = this.look.left; for (let i = 0; i < LINKS.length; i++) { const { a, b } = LINKS[i], A = a * 3, B = b * 3, x = p[B] - p[A], y = p[B + 1] - p[A + 1], z = p[B + 2] - p[A + 2], l2 = x * x + y * y + z * z, want = l2 < low[i] * low[i] ? low[i] : l2 > high[i] * high[i] ? high[i] : 0; if (want) pull(p, A, B, x, y, z, l2, want, 1, LIGHT[a], LIGHT[b]); }
    for (let i = 0; i < HOLDS.length; i++) { const { a, b, by } = HOLDS[i]; if (t > until[by]) continue; const A = a * 3, B = b * 3, x = p[B] - p[A], y = p[B + 1] - p[A + 1], z = p[B + 2] - p[A + 2]; pull(p, A, B, x, y, z, x * x + y * y + z * z, was[i], (this.jerks && by === 3 ? .035 : .3) * (1 - t / until[by]), LIGHT[a], LIGHT[b]); }
    const { eases } = this.look, fades = Math.min(1, Math.max(0, 2.2 - t)); for (let i = 0; i < EASES.length; i++) { const { a, b, force } = EASES[i], A = a * 3, B = b * 3, want = eases[i] * S, x = p[B] - p[A], y = p[B + 1] - p[A + 1], z = p[B + 2] - p[A + 2], l2 = x * x + y * y + z * z; if (l2 > want * want) continue; const l = Math.sqrt(l2) || 1e-4, k = Math.min((want - l) * .5, force * fades * Math.min(1, (want - l) * 8) * h * h) / l, u = LIGHT[a] / (LIGHT[a] + LIGHT[b]); p[A] -= x * k * u; p[A + 2] -= z * k * u; p[B] += x * k * (1 - u); p[B + 2] += z * k * (1 - u); }
    // knees bend one way only, and a back and a neck hardly go backwards
    const L = LEG * 3, M = L + 12, H = HIPS, C = CHEST * 3, K = NECK * 3, E = HEAD * 3, G = ARM * 3; let x = (p[L] - p[M]) * left, y = (p[L + 1] - p[M + 1]) * left, z = (p[L + 2] - p[M + 2]) * left; for (const j of [L, M]) { const ax = p[j + 3] - p[j], ay = p[j + 4] - p[j + 1], az = p[j + 5] - p[j + 2], bx = p[j + 6] - p[j + 3], by = p[j + 7] - p[j + 4], bz = p[j + 8] - p[j + 5]; if ((ay * bz - az * by) * x + (az * bx - ax * bz) * y + (ax * by - ay * bx) * z < 0) { const x = (p[j] + p[j + 6]) / 2 - p[j + 3], y = (p[j + 1] + p[j + 7]) / 2 - p[j + 4], z = (p[j + 2] + p[j + 8]) / 2 - p[j + 5], e = Math.min(.5, h * h * BENDS / (Math.hypot(x, y, z) || 1)); p[j + 3] += x * e; p[j + 4] += y * e; p[j + 5] += z * e; p[j] -= x * e * .4; p[j + 1] -= y * e * .4; p[j + 2] -= z * e * .4; p[j + 6] -= x * e * .6; p[j + 7] -= y * e * .6; p[j + 8] -= z * e * .6; } }
    const lean = (x, y, z, A, B, C_, most) => { const X = p[B] - p[A], Y = p[B + 1] - p[A + 1], Z = p[B + 2] - p[A + 2]; let fx = y * Z - z * Y, fy = z * X - x * Z, fz = x * Y - y * X; const l = Math.hypot(fx, fy, fz) || 1; fx /= l; fy /= l; fz /= l; const off = -most * S - ((p[C_] - p[A]) * fx + (p[C_ + 1] - p[A + 1]) * fy + (p[C_ + 2] - p[A + 2]) * fz); if (off > 0) { const k = Math.min(off * .5, h * h * BENDS); p[C_] += fx * k; p[C_ + 1] += fy * k; p[C_ + 2] += fz * k; p[A] -= fx * k * .5; p[A + 1] -= fy * k * .5; p[A + 2] -= fz * k * .5; } };
    lean(x, y, z, H, C, K, .1); x = (p[G] - p[G + 12]) * left; y = (p[G + 1] - p[G + 13]) * left; z = (p[G + 2] - p[G + 14]) * left; lean(x, y, z, C, K, E, .1);
  }

  // ---- back into the turns of its bones, in the body's own metres
  pose(z) {
    const { p, d, D, w0, S, look } = this, s = Math.sin(z.turn), c = Math.cos(z.turn), { at, w } = z, rest = z.look.rest; z.x = p[0]; z.z = p[2]; z.y = 0;
    for (let j = 0; j < N * 3; j += 3) { const x = p[j] - p[0], k = p[j + 2] - p[2]; q[j] = (c * x - s * k) / S; q[j + 1] = p[j + 1] / S; q[j + 2] = (s * x + c * k) / S; }
    const frame = (l, a, b, bone) => { const f = (q, o) => stood((q[l] - q[l + 12]) * look.left, (q[l + 1] - q[l + 13]) * look.left, (q[l + 2] - q[l + 14]) * look.left, q[b] - q[a], q[b + 1] - q[a + 1], q[b + 2] - q[a + 2], o, 0); f(d, F0); f(q, F1); change(F0, 0, F1, 0, D, bone * 4); }, same = (b, as) => { b *= 4; as *= 4; for (let k = 0; k < 4; k++) D[b + k] = D[as + k]; };
    frame(LEG * 3, HIPS, CHEST * 3, 0); frame(ARM * 3, CHEST * 3, NECK * 3, 3); between(D, 0, D, 12, .33, D, 4); between(D, 0, D, 12, .7, D, 8); same(7, 3); same(15, 3);
    const follow = (b, up, i, j) => { i *= 3; j *= 3; turned(D, up * 4, d[j] - d[i], d[j + 1] - d[i + 1], d[j + 2] - d[i + 2]); arc(R[0], R[1], R[2], q[j] - q[i], q[j + 1] - q[i + 1], q[j + 2] - q[i + 2], T, 0); mul(T, 0, D, up * 4, D, b * 4); };
    follow(4, 3, NECK, HEAD); same(5, 4); same(6, 4); for (const r of [0, 1]) { const o = r * 8, k = r * 4; follow(8 + o, 3, ARM + k, ELBOW + k); this.twist(8 + o, ARM + k, look.hinges[r], 1.2); follow(9 + o, 8 + o, ELBOW + k, HAND + k); follow(10 + o, 9 + o, HAND + k, TIP + k); same(11 + o, 10 + o); follow(12 + o, 0, LEG + k, KNEE + k); this.twist(12 + o, LEG + k, look.hinges[2 + r], .9); follow(13 + o, 12 + o, KNEE + k, FOOT + k); follow(14 + o, 13 + o, FOOT + k, TOE + k); }
    for (let b = 0; b < 23; b++) { const u = UP[b] * 3, j = b * 3; mul(D, b * 4, w0, b * 4, w, b * 4); if (b) { turned(w, UP[b] * 4, rest[j] - rest[u], rest[j + 1] - rest[u + 1], rest[j + 2] - rest[u + 2]); at[j] = at[u] + R[0]; at[j + 1] = at[u + 1] + R[1]; at[j + 2] = at[u + 2] + R[2]; } else at.set(q.subarray(0, 3)); if (b === 3) for (let k = 0; k < 3; k++) { const off = q[CHEST * 3 + k] - at[9 + k]; at[3 + k] += off * .33; at[6 + k] += off * .67; at[9 + k] += off; } }
  }
  // Turns an upper arm or a thigh about itself, so that the elbow or the knee bends the way it can.
  twist(b, i, hinge, most) {
    i *= 3; let ax = q[i + 3] - q[i], ay = q[i + 4] - q[i + 1], az = q[i + 5] - q[i + 2]; const bx = q[i + 6] - q[i + 3], by = q[i + 7] - q[i + 4], bz = q[i + 8] - q[i + 5], l = Math.hypot(ax, ay, az) || 1; ax /= l; ay /= l; az /= l; const nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx, bent = Math.hypot(nx, ny, nz) / (Math.hypot(bx, by, bz) || 1); if (bent < .15) return;
    mul(this.D, b * 4, this.w0, b * 4, T, 0); turned(T, 0, ...hinge); const [hx, hy, hz] = R, off = Math.atan2(ax * (hy * nz - hz * ny) + ay * (hz * nx - hx * nz) + az * (hx * ny - hy * nx), hx * nx + hy * ny + hz * nz); about(ax, ay, az, Math.max(-most, Math.min(most, off)) * smooth((bent - .15) / .35) * Math.min(1, this.t * 4), T, 0); mul(T, 0, this.D, b * 4, this.D, b * 4);
  }
}
function pull(p, A, B, x, y, z, l2, want, k, a, b) { const l = Math.sqrt(l2) || 1e-4, f = (l - want) / l / (a + b) * k; p[A] += x * f * a; p[A + 1] += y * f * a; p[A + 2] += z * f * a; p[B] -= x * f * b; p[B + 1] -= y * f * b; p[B + 2] -= z * f * b; }
