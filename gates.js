// Ways in for the dead: the player's own windows, boarded up against the night, and holes beaten into the walls. The openings
// themselves are cut and kept by breach.js; here are finding the windows, their frames and boards, and who may climb in when.
import * as THREE from './vendor/three.module.js';
import { stage, painted, calm } from './scene.js';
import { breaches, begin, pane, find } from './breach.js';
import { toward, reach, facing, askew, bounce, peek } from './shape.js';
import { peek as surfaces } from './matter.js';
import { ground, wall } from './floor.js';
import { others } from './world.js';
import { field, fold, arc } from './view.js';
import { puff, spark, rand } from './effects.js';

const V3 = THREE.Vector3, V = (x = 0, y = 0, z = 0) => new V3(x, y, z), GW = 512, GH = 256, PI = Math.PI, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), UP = V(0, 1, 0);

// ---- Rules, easy to change. Real metres and seconds
const HITS = 2;                                             // blows a board takes
const LEAST = { w: .8, h: .78 }, MOST = { w: 1.7, h: 1.6 };      // how small and how large an opening can be, whatever the real window is like

// ---- the player's windows: patches of glass, or of curtain where there is no glass, made into rectangles on the wall they are in
const mark = new Uint8Array(GW * GH), stack = new Int32Array(GW * GH), d = V(), n = V(), n1 = V(), side = V(), a = V(), b = V();
const dirOf = (x, y, out) => toward(((x + .5) / GW - .5) * 2 * PI, ((y + .5) / GH - .5) * PI, out);
export function windows() {
  const { codes } = surfaces(), { known } = peek(), found = []; if (!codes || !known || !ground.ready) return found; const U = ground.unit;
  for (let i = 0; i < mark.length; i++) { const c = codes[i], k = c & 15; mark[i] = c !== 255 && c >> 4 >= 5 ? k === 7 ? 1 : k === 6 ? 2 : 0 : 0; }
  for (const kind of [1, 2]) for (let y0 = 88; y0 < 196; y0 += 2) for (let x0 = 0; x0 < GW; x0 += 2) {
    if (mark[y0 * GW + x0] !== kind) continue; let top = 0, count = 0, X0 = 9999, X1 = -9999, Y0 = 999, Y1 = 0; const cells = []; stack[top++] = y0 * GW + x0; mark[y0 * GW + x0] = 0;      // spreads out from here, x counted on past the seam
    const from = x0; while (top) { const q = stack[--top], x = q % GW, y = (q - x) / GW, X = from + ((x - from + GW * 1.5) % GW - GW / 2); cells.push(X, y); count++; X0 = Math.min(X0, X); X1 = Math.max(X1, X); Y0 = Math.min(Y0, y); Y1 = Math.max(Y1, y); for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [2, 0], [-2, 0]]) { const Y = y + dy, o = Y * GW + (x + dx + GW & GW - 1); if (Y < 60 || Y > 226 || mark[o] !== kind) continue; mark[o] = 0; stack[top++] = o; } }
    if (count < 90 || X1 - X0 < 9 || Y1 - Y0 < 7 || X1 - X0 > 230) continue; const w = fit(cells, X0, X1, Y0, Y1); if (w) { w.glass = kind === 1; w.good += kind === 1 ? .5 : 0; found.push(w); } }
  found.sort((p, q) => q.good - p.good); return found.filter((w, i) => !found.some((o, j) => j < i && o.pos.angleTo(w.pos) < Math.atan((o.w + w.w) * 1.05 / o.far)));
}
// One of them: the way its wall faces comes from the wall round it, since glass itself is measured badly.
function fit(cells, X0, X1, Y0, Y1) {
  const { known } = peek(), U = ground.unit, votes = [], M = 9; dirOf((X0 + X1) / 2, (Y0 + Y1) / 2, d);
  const ask = (x, y) => { if (y < 40 || y > 236 || known[y * GW + ((x % GW) + GW) % GW] < 60) return; dirOf(x, y, a); facing(a, n1); if (Math.abs(n1.y) > .35 || n1.dot(a) > -.2) return; n1.y = 0; n1.normalize(); votes.push({ a: Math.atan2(n1.x, n1.z), d: a.clone(), r: reach(a) }); };
  for (let k = 2; k < M; k += 3) { for (let x = X0; x <= X1; x += 3) { ask(x, Y1 + k); ask(x, Y0 - k); } for (let y = Y0; y <= Y1; y += 3) { ask(X0 - k, y); ask(X1 + k, y); } }
  if (votes.length < 10) for (let i = 0; i < cells.length; i += 14) ask(cells[i], cells[i + 1]); if (votes.length < 8) return null;
  let best = 0, way = 0; for (let i = 0; i < votes.length; i += 1 + (votes.length >> 6)) { let c = 0, s = 0, t = 0; for (const v of votes) { const off = wrap(v.a - votes[i].a); if (Math.abs(off) < .2) { c++; s += off; } } t = c; if (t > best) { best = t; way = votes[i].a + s / c; } }
  n.set(Math.sin(way), 0, Math.cos(way)); if (askew(n) < 22) askew(n, true); const offs = votes.filter(v => Math.abs(wrap(v.a - way)) < .26).map(v => -n.dot(v.d) * v.r).sort((p, q) => p - q); if (offs.length < 6) return null; const D = offs[Math.floor(offs.length * .55)]; if (D < 1.1 * U * .5 || -n.dot(d) < .3) return null;
  side.crossVectors(UP, n).normalize(); const xs = [], ys = []; let area = 0; const c2 = (2 * PI / GW) ** 2;
  for (let i = 0; i < cells.length; i += 2) { dirOf(cells[i], cells[i + 1], a); const on = -n.dot(a); if (on < .16) continue; const t = D / on; xs.push(a.dot(side) * t); ys.push(a.y * t); area += t * t * Math.sqrt(1 - a.y * a.y) * c2 / on; }
  if (xs.length < 40) return null; xs.sort((p, q) => p - q); ys.sort((p, q) => p - q); const cut = (l, f) => l[Math.floor((l.length - 1) * f)]; let x0 = cut(xs, .03), x1 = cut(xs, .97), y0 = cut(ys, .03), y1 = cut(ys, .97); const w = (x1 - x0) / U, h = (y1 - y0) / U, fill = area / U / U / Math.max(.01, w * h);
  if (w < .4 || h < .4 || fill < .42 || w / h > 7) return null; const floor = ground.y, sill = (y0 - floor) / U, top = (y1 - floor) / U; if (top < 1.15 || sill > 1.75) return null;
  // the opening itself: as large as the window, within what somebody can climb through
  let mid = (x0 + x1) / 2, W = clamp(w, LEAST.w, MOST.w), low = Math.max(0, sill), H = clamp(top - low, LEAST.h, low < .3 ? 2 : MOST.h); if (w > MOST.w) { const seen = D * Math.tan(wrap(Math.atan2(-n.x, n.z) - (arc() < 9 ? field.front : Math.atan2(d.x, -d.z)))) * -1; mid = clamp(Number.isFinite(seen) ? seen : mid, x0 + W * U / 2, x1 - W * U / 2); } if (top - low > H) low = low < .3 ? 0 : Math.max(low, Math.min(top - H, 1)); else if (top - low < H) low = Math.max(.35, (low + top - H) / 2);
  const pos = V().copy(n).multiplyScalar(-D).addScaledVector(side, mid); pos.y = floor + (low + H / 2) * U; x0 = Math.min(x0, mid - W * U / 2); x1 = Math.max(x1, mid + W * U / 2); y0 = Math.min(y0, floor + low * U); y1 = Math.max(y1, floor + (low + H) * U); const whole = { pos: V().copy(n).multiplyScalar(-D).addScaledVector(side, (x0 + x1) / 2).setY((y0 + y1) / 2), w: (x1 - x0) / 2, h: (y1 - y0) / 2, left: mid - W * U / 2 - x0, right: x1 - mid - W * U / 2, below: floor + low * U - y0, above: y1 - floor - (low + H) * U }; const far = pos.length(), real = Math.hypot(pos.x, pos.z) / U, turn = Math.atan2(pos.x, -pos.z), on = -n.dot(b.copy(pos).divideScalar(far));
  if (real < 1.35 || real > 8.5 || on < .4 || !inside(pos, W * U / 2)) return null; return { pos, whole, n: n.clone(), w: W * U / 2, h: H * U / 2, sill: low, far, real, turn, fill, good: Math.min(1, fill) + on * .6 - Math.abs(real - 3.4) * .14 - (sill > 1.3 ? .4 : 0) };
}
// In front only: is all of it in the part of the room that is played in?
const inside = (pos, half) => Math.abs(wrap(Math.atan2(pos.x, -pos.z) - field.front)) < arc() - Math.atan(half / Math.hypot(pos.x, pos.z)) * .7;

// ---- boards: planks across the window, its frame, and the pieces when they break
const MAX = 110, list = []; let wood = null; const M = new THREE.Matrix4(), S = V(), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), basis = new THREE.Matrix4(), v = V();
const real = { uReal: { value: 3 } };
const WOOD = { id: 5, uniforms: real, vertex: 'uniform float uReal; varying vec3 vSize; vec3 sized() { return vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz)) / uReal; }\n', at: 'position * sized(); vSize = sized() * .5', pars: `varying vec3 vWall, vSize;
float wh(vec2 p) { return fract(sin(dot(p, vec2(41.7, 289.3))) * 43758.5453); }
float wn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(wh(i), wh(i + vec2(1., 0.)), f.x), mix(wh(i + vec2(0., 1.)), wh(i + 1.), f.x), f.y); }`, code: `
  { float s = fract(vColor.r * 91.7 + vColor.g * 37.3) * 40.; vec2 p = vec2(vWall.x, vWall.y + vWall.z) + s; float bend = wn(p * vec2(2.1, 5.)) * .05 + wn(p * vec2(.8, 2.)) * .09, rings = wn(vec2(p.x * 1.6, (p.y + bend) * 62.)), fine = wn(vec2(p.x * 7., p.y * 310.)), stain = wn(p * vec2(3.3, 7.));
    vec2 kn = vec2(fract(s * .37) - .5, fract(s * .73) - .5) * vec2(1.4, .5) * vSize.xy; float knot = length((vWall.xy - kn) * vec2(.55, 1.)) / .02; rings = mix(sin(knot * 3.6) * .5 + .5, rings, smoothstep(.6, 2.4, knot));
    vec3 c = mix(vec3(.115, .078, .052), vec3(.40, .30, .205), rings * .62 + fine * .38); c = mix(c, vec3(.26, .25, .235) * (.55 + .7 * fine), .42 * stain); c *= mix(.42, 1., smoothstep(.35, 1.1, knot));
    vec3 e = vSize - abs(vWall); float edge = min(e.x, e.y); c *= .55 + .45 * smoothstep(0., .012, edge); if (e.x < .002) c = mix(vec3(.42, .33, .22), vec3(.2, .14, .09), wn(vWall.yz * 160.)) * .8;
    vec2 nail = vec2(vSize.x - abs(vWall.x) - .055, abs(vWall.y) - vSize.y * .42); float nl = length(nail); if (vSize.x > .3) { c *= mix(.35, 1., smoothstep(.004, .02, nl)); c = mix(vec3(.10, .085, .075), c, smoothstep(.0045, .006, nl)); }
    diffuseColor.rgb = c; }` };
export function load() {
  if (wood) return; const g = new THREE.BoxGeometry(1, 1, 1, 7, 1, 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), k = Math.sin(x * 7.3) * .035 + Math.sin(x * 17.1) * .02; p.setY(i, p.getY(i) * (1 + k * Math.sign(p.getY(i))) + Math.sin(x * 4.1) * .03); p.setZ(i, p.getZ(i) + Math.sin(x * 3.3 + 1) * .12); } g.computeVertexNormals();
  wood = new THREE.InstancedMesh(g, painted({}, { color: new THREE.Color(1, 1, 1), roughness: .86, metalness: 0, look: WOOD }), MAX); wood.frustumCulled = false; wood.instanceMatrix.setUsage(THREE.DynamicDrawUsage); wood.visible = false; stage.add(wood); const tone = new THREE.Color();
  for (let i = 0; i < MAX; i++) { list.push({ act: 'off', p: V(), q: new THREE.Quaternion(), size: V(), v: V(), w: V(), at: V(), turn: 0, jolt: 0, joltV: 0, hits: 0, gate: null }); const k = rand(.74, 1.06); wood.setColorAt(i, tone.setRGB(k * rand(.985, 1.015), k * rand(.975, 1), k * rand(.95, .99))); }
}
const spare = () => { let o = list.find(l => l.act === 'off'); if (!o) { let old = -1; for (const l of list) if (l.act === 'lies' && l.age > old) { old = l.age; o = l; } } return o; };
// One board on a gate. x, y: where on it, in game metres from its middle; out: how far in front of the wall; the rest in real metres
function nail(g, x, y, out, long, high, thick, turn, act = 'nailed') { const l = spare(); if (!l) return null; Object.assign(l, { act, gate: g, turn, jolt: 0, joltV: 0, hits: 0, age: 0, knocks: 0, wait: 0 }); l.size.set(long, high, thick); l.at.set(x, y, out * ground.unit); fix(l); return l; }
function fix(l) { const g = l.gate; l.p.copy(g.pos).addScaledVector(g.side, l.at.x).addScaledVector(g.high, l.at.y).addScaledVector(g.n, l.at.z + Math.abs(l.jolt) * .1 * ground.unit); basis.makeBasis(g.side, g.high, g.n); l.q.setFromRotationMatrix(basis).multiply(q1.setFromAxisAngle(v.set(0, 0, 1), l.turn + l.jolt * .5)).multiply(q1.setFromAxisAngle(v.set(1, 0, 0), l.jolt * .35)); }

// ---- the gates
export const gates = [];
class Gate {
  constructor(kind, q, pos, sill, w, h) { const U = ground.unit; Object.assign(this, { kind, q, pos, n: q.n, side: q.side, high: q.high, w, h, sill, x: pos.x / U, z: pos.z / U, nx: q.n.x, nz: q.n.z, wide: w / U, tall: h / U, open: false, queue: [], climbing: null, planks: [], spec: [], seed: rand(0, 9) }); const l = Math.hypot(this.nx, this.nz) || 1; this.nx /= l; this.nz /= l; this.turn = Math.atan2(this.nx, this.nz); this.sx = this.nz; this.sz = -this.nx; }
  get room() { return this.wide > .5 ? 2 : 1; }      // how many can stand at it side by side
  get nailed() { return this.planks.filter(l => l.act === 'nailed').length; }
  // A blow from outside, by somebody this far along the opening (real metres) and about this high above the floor.
  hit(x, y, events) {
    if (this.kind !== 'window') return; const U = ground.unit; let best = null, off = 9; for (const l of this.planks) { if (l.act !== 'nailed') continue; const o = Math.abs(l.at.y / U + this.tall + this.sill - y) + Math.abs(l.at.x / U - x) * .3 + l.hits * -.1; l.joltV += rand(-1, 1) * 3 * Math.exp(-o * 3); if (o < off) { off = o; best = l; } } if (!best) { this.open = true; return; }
    best.hits++; best.joltV += (Math.random() < .5 ? -1 : 1) * rand(5, 8); a.copy(best.p).addScaledVector(this.side, rand(-.5, .5) * this.w); puff(a, rand(.14, .26) * U, { v: this.n.clone().multiplyScalar(U * rand(.1, .35)), life: rand(.6, 1.1), alpha: .4, tint: [.16, .13, .1] }); splinters(a, this.n, 5, .5); events.knock?.(this.pos, best.hits >= HITS); if (best.hits >= HITS) this.tear(best, 1);
    if (this.nailed <= Math.max(1, this.planks.length * .28)) this.open = true;
  }
  // A board breaks off and flies into the room, in two pieces.
  tear(l, hard) {
    const U = ground.unit, o = l.size.x > .7 ? spare() : null, k = rand(.35, .65); l.act = 'flies'; l.age = 0; l.knocks = 0; if (o && o !== l) { Object.assign(o, { act: 'flies', gate: null, turn: 0, age: 0, knocks: 0, hits: 0 }); o.q.copy(l.q); o.size.copy(l.size); o.size.x *= 1 - k; a.set(l.size.x * k / 2 * U, 0, 0).applyQuaternion(l.q); o.p.copy(l.p).add(a); b.set(-l.size.x * (1 - k) / 2 * U, 0, 0).applyQuaternion(l.q); l.p.add(b); l.size.x *= k; }
    for (const p of o && o !== l ? [l, o] : [l]) { p.v.copy(this.n).multiplyScalar(rand(.5, 1.15) * hard * U).addScaledVector(this.side, rand(-.35, .35) * U); p.v.y += rand(.1, .6) * U; p.w.set(rand(-5, 5), rand(-5, 5), rand(-7, 7)); } splinters(l.p, this.n, calm ? 6 : 16, 1); for (let i = 0; i < 3; i++) puff(l.p, rand(.2, .36) * U, { v: this.n.clone().multiplyScalar(U * rand(.1, .5)), life: rand(.8, 1.4), alpha: .45, tint: [.17, .14, .11] });
  }
  burst() { for (const l of this.planks) if (l.act === 'nailed') this.tear(l, 1.2); this.open = true; }
  // Somebody has gone through it, or never will.
  left(z) { const i = this.queue.indexOf(z); if (i >= 0) this.queue.splice(i, 1); if (this.climbing === z) this.climbing = null; }
}
function splinters(at, way, n, hard) { const U = ground.unit; for (let i = 0; i < n; i++) spark({ pos: at, v: V(rand(-1, 1), rand(-.2, 1.2), rand(-1, 1)).multiplyScalar(U * .3 * hard).addScaledVector(way, U * rand(.2, .9) * hard), life: rand(.4, .9), fall: 4 * U / 2.6, drag: .6, long: .02, wide: rand(.004, .009) * U, color: [.17, .12, .075] }); }

// Boards up a window, one board after the other. w: from windows(). wait: seconds until the first one goes on; without it they are all there at once.
export function board(w, events, wait = -1) {
  const o = w.whole, q = pane({ d: V().copy(o.pos).normalize(), far: o.pos.length(), n: w.n }, o.w, o.h, events), U = ground.unit, g = new Gate('window', q, w.pos, w.sill, w.w, w.h), W = g.wide, H = g.tall; gates.push(g); real.uReal.value = U; wood.visible = true;
  for (const y of [-1, 1]) nail(g, 0, y * (w.h + .035 * U), .012, W * 2 + .2 + (y < 0 ? .12 : 0), .085, y < 0 ? .11 : .06, 0, 'frame'); for (const x of [-1, 1]) nail(g, x * (w.w + .035 * U), 0, .01, H * 2 + .1, .085, .055, PI / 2, 'frame');
  // what is left of a larger window round it is boarded up as well, for good
  const more = (x, y, wide, high) => { if (wide < .16 || high < .16) return; const n = clamp(Math.round(high / .3), 1, 6); for (let i = 0; i < n; i++) nail(g, x * U + rand(-.03, .03) * U, (y - high / 2 + (i + .5) / n * high) * U, .04 + (i % 2) * .008, wide + rand(.06, .16), rand(.115, .165), rand(.02, .028), rand(-.06, .06) / Math.max(1, wide), 'frame'); };
  const l = Math.min(2.2, o.left / U), r = Math.min(2.2, o.right / U), under = o.below / U, over = Math.min(.9, o.above / U); more(-W - l / 2, 0, l, H * 2); more(W + r / 2, 0, r, H * 2); more((r - l) / 2, -H - under / 2, W * 2 + l + r, under); more((r - l) / 2, H + over / 2, W * 2 + l + r, over);
  const N = clamp(Math.round(H * 2 / .235), 3, 7); const on = (...o) => { const l = nail(g, ...o); if (l) { g.planks.push(l); g.spec.push({ o, l }); } }; for (let i = 0; i < N; i++) on(rand(-.05, .05) * U, (-H + (i + .5) / N * H * 2 + rand(-.025, .025)) * U, .055 + (i % 2) * .008, W * 2 + rand(.22, .42), rand(.115, .165), rand(.02, .028), rand(-.075, .075) * (i % 3 ? 1 : 1.9));
  if (H > .5 && W > .4) on(0, rand(-.1, .1) * U, .088, Math.min(Math.hypot(W, H) * 2, W * 2.5) * .92, .125, .024, (Math.random() < .5 ? -1 : 1) * Math.min(.62, Math.atan(H / W) * .8));
  g.ready = 0; if (wait >= 0) { const its = list.filter(l => l.gate === g && l.act !== 'off'), rest = its.filter(l => l.turn < 1.5 && !(l.act === 'frame' && l.at.z < .02 * U)).sort((p, q) => p.at.y - q.at.y || p.at.x - q.at.x), gap = Math.min(.16, 2.3 / rest.length); for (const l of its) l.wait = wait + .001; rest.sort((p, q) => g.planks.indexOf(p) - g.planks.indexOf(q)).forEach((l, i) => { l.wait = wait + .16 + i * gap + rand(0, .03); l.events = events; }); g.ready = wait + .3 + rest.length * gap; }
  return g;
}
// New boards on a window, for those that were torn off. wait: seconds until the first one. Gives back when the last one is on, or 0. Old
// boards that lie about are used again once there are no others. busy: some are still out there, and have to start all over.
export function renew(g, events, wait, busy = false) {
  if (g.kind !== 'window') return 0; let n = 0; for (const s of g.spec) { if (s.l.gate === g && s.l.act === 'nailed') { s.l.hits = 0; continue; } const l = nail(g, ...s.o); if (!l) continue; s.l = l; l.wait = wait + n++ * .17 + rand(0, .03); l.events = events; }
  g.planks = g.spec.map(s => s.l).filter(l => l.gate === g && l.act === 'nailed'); g.open = false; if (!busy) g.queue.length = 0; g.climbing = null; return n ? wait + n * .17 : 0;
}
// Has one of the windows lost a good part of its boards?
export const torn = () => gates.some(g => g.kind === 'window' && g.nailed < g.spec.length * .65);
// Does a shot this way go through a board? Then splinters fly, and this is where. from: how close it has to be, so that only boards before `far` count.
const o1 = V(), w1 = V();
export function nick(way, far = 1e9) {
  let best = null, near = far; const U = ground.unit; for (const l of list) { if (l.act !== 'nailed' && l.act !== 'frame' || l.wait > 0) continue; q1.copy(l.q).invert(); o1.copy(l.p).negate().applyQuaternion(q1); w1.copy(way).applyQuaternion(q1); if (Math.abs(w1.z) < .05) continue; const t = -o1.z / w1.z; if (t < .3 || t > near || Math.abs(o1.x + w1.x * t) > l.size.x * U / 2 || Math.abs(o1.y + w1.y * t) > l.size.y * U / 2) continue; near = t; best = l; }
  if (!best) return null; best.joltV += rand(-1, 1) * 3; const at = V().copy(way).multiplyScalar(near); a.copy(way).negate(); splinters(at, a, 7, .8); puff(at, rand(.1, .18) * U, { v: a.multiplyScalar(U * rand(.1, .3)).clone(), life: rand(.5, .9), alpha: .4, tint: [.17, .14, .11] }); return at;
}
// A hole in a wall, low enough to get through. `then(gate)` runs when it is open.
export function dig(turn, spread, events, then, time = 2.8) {
  const U = ground.unit, half = .8, at = find(turn, spread, half * U, to => { const D = Math.max(1.2, wall(to)), up = Math.random() < .7 ? rand(.86, 1) : rand(1, 1.5); return Math.atan2(up - ground.eye, D); }); if (!at) return null;
  const q = begin(at, half * U, events, null, time, { night: true }), sill = Math.max(0, (q.pos.y - ground.y) / U - half * .93), g = new Gate('hole', q, q.pos, sill, half * U * .8, half * U * .9); q.then = () => { g.open = true; then?.(g); }; gates.push(g); return g;
}
export function clear() { gates.length = 0; for (const l of list) { l.act = 'off'; l.wait = 0; l.gate = l.events = null; } if (wood) { wood.visible = false; wood.userData.set = false; } }

export function step(dt) {
  if (!wood?.visible) return; const U = ground.unit, fall = 9.8 * U / 2.4; let moved = !wood.userData.set; wood.userData.set = true;
  list.forEach((l, i) => {
    if (l.wait > 0) { l.wait -= dt; if (l.wait <= 0) { l.wait = 0; l.was = ''; if (l.events) { l.joltV = (Math.random() < .5 ? -1 : 1) * rand(3, 6); l.events.nail?.(l.p); for (const x of [-1, 1]) { a.set(x * (l.size.x / 2 - .06) * U, 0, .03 * U).applyQuaternion(l.q).add(l.p); puff(a, rand(.08, .15) * U, { v: V().copy(l.gate.n).multiplyScalar(U * rand(.1, .3)), life: rand(.4, .7), alpha: .4, tint: [.2, .17, .14] }); } l.events = null; } } else { if (l.was !== 'waits') { l.was = 'waits'; wood.setMatrixAt(i, M.makeScale(0, 0, 0)); moved = true; } return; } }
    if (l.act === 'nailed') { if (Math.abs(l.jolt) + Math.abs(l.joltV) > .001) { l.joltV += (-l.jolt * 260 - l.joltV * 14) * dt; l.jolt = clamp(l.jolt + l.joltV * dt, -.5, .5); fix(l); moved = true; } }
    else if (l.act === 'flies') { moved = true; l.age += dt; l.v.y -= fall * dt; l.p.addScaledVector(l.v, dt); const w = l.w.length(); if (w > .01) l.q.premultiply(q1.setFromAxisAngle(v.copy(l.w).divideScalar(w), w * dt)); if (l.age > .1 && bounce(l.p, .05 * U, n1)) { const into = l.v.dot(n1); if (into < 0) { l.v.addScaledVector(n1, -into * 1.3).multiplyScalar(.6); l.w.multiplyScalar(.55); if (l.knocks++ < 2) breaches.at(-1)?.events.plank?.(l.p, -into / U); }
        if (n1.y > .5) { v.set(0, 0, 1).applyQuaternion(l.q); if (v.y < 0) v.negate(); q2.setFromUnitVectors(v, n1); q1.identity().slerp(q2, 1 - Math.exp(-dt * 14)); l.q.premultiply(q1); if (l.v.lengthSq() < .02 * U * U && v.dot(n1) > .97 || l.knocks > 16) { l.act = 'lies'; l.age = 0; } } } if (l.age > 6) l.act = 'lies'; }
    else if (l.act === 'lies') l.age += dt;
    if (l.act !== l.was || l.act === 'nailed' || l.act === 'flies') { M.compose(l.p, l.q, l.act === 'off' ? S.set(0, 0, 0) : S.copy(l.size).multiplyScalar(U)); wood.setMatrixAt(i, M); if (l.act !== l.was) { l.was = l.act; moved = true; } }
  });
  if (moved) wood.instanceMatrix.needsUpdate = true;
}
export function rehearse(on) { if (!wood) return; if (on) { wood.visible = true; const l = list[0]; l.act = 'lies'; l.age = 0; l.p.set(0, -.5, -4); l.size.set(1, .14, .03); step(.01); } else clear(); }
others.push(step);
