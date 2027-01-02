// The shape of the real room round the player. It is measured in the background from the camera picture (surveyor.js);
// here it is kept for the graphics chip (two pictures of everything round the player: one over the distance, and a smaller one of the
// way each surface faces) and for the rules (the same, small). The phone turns but its place isn't known, so the room can be taken as any
// size without looking different: distances are stretched so that there is enough of it to fight in, and so that the machines, which are
// all built to one size, look as large in it as small machines would: a drone about half a metre wide.
import * as THREE from './vendor/three.module.js';
import { renderer, target, light } from './scene.js';
import { cam, fold, lowLine } from './view.js';
import { matter, arrived as madeArrived, forget as forgetMade, fresh as newKinds } from './matter.js';

const V3 = THREE.Vector3, V4 = THREE.Vector4, MW = 2048, MH = 1024, GW = 512, GH = 256;
export const COPY = { w: 350, h: 196 };                     // dots of the small copy of the camera picture that gets measured
export const shape = { ready: false, on: false, scale: 2, looks: 0, seen: 0, ms: 0, stands: null };      // stands: the way the walls face, in degrees, a second way they do, and for how many looks that has stayed the same
export const uniforms = { uShape: { value: null }, uFacing: { value: null }, uScale: { value: 2 }, uLook: light.uLook };
export const GLSL = `uniform sampler2D uShape, uFacing; uniform float uScale;
vec2 round_(vec3 d) { return vec2(atan(d.x, -d.z) * .15915494 + .5, asin(clamp(d.y, -1., 1.)) * .31830989 + .5); }\n`;

let worker = null, loading = null, telling = null, map = null, faces = null, grid = null, known = null, pixels = null, away = false, lastAsk = 0, took = 300, tookKinds = 150, lastKinds = -1e9, strips = [], nextId = 1;
const parts = {}, wait = {};      // wait: who waits for the room model (`look` in what fails) and for the one that knows materials
function open() {
  if (worker) return; worker = new Worker(new URL('surveyor.js?v=31', document.baseURI)); worker.onerror = e => { worker = null; away = false; shape.ready = matter.on = false; const why = new Error(e.message); wait.room?.no(why); wait.kinds?.no(why); };
  worker.onmessage = ({ data: m }) => {
    if (m.type === 'loading') { parts[m.file] = m.part; wait.room?.say(Math.min(99, Math.round(Object.values(parts).reduce((a, b) => a + b, 0) * 100))); }
    if (m.type === 'ready') { pixels ??= away ? null : new Uint8Array(COPY.w * COPY.h * 4); map = target(MW, MH, { type: THREE.HalfFloatType, format: THREE.RedFormat, wrapS: THREE.RepeatWrapping }); faces = target(GW, GH, { type: THREE.UnsignedByteType, wrapS: THREE.RepeatWrapping }); for (const t of [map, faces]) renderer.initRenderTarget(t); uniforms.uShape.value = map.texture; uniforms.uFacing.value = faces.texture; worker.postMessage({ type: 'blank' }); }
    if (m.type === 'telling') { pixels ??= away ? null : new Uint8Array(COPY.w * COPY.h * 4); matter.on = true; wait.kinds.ok(); }
    if (m.type === 'room') { arrived(m); if (m.fresh && !shape.ready) { shape.ready = true; while (strips.length) step(); wait.room.ok(); } }
    if (m.type === 'kinds' && m.id === away) { tookKinds += (m.ms - tookKinds) * .4; lastKinds = performance.now(); madeArrived(m.codes); }
    if (m.pixels) { pixels = m.pixels; away = false; }
    if (m.type === 'failed') { const w = m.what === 'kinds' ? wait.kinds : m.what === 'load' ? wait.room : null; if (w) w.no(new Error(m.text)); else { console.warn('a measurement failed', m.text); away = false; pixels ??= new Uint8Array(COPY.w * COPY.h * 4); } }
  };
}
const asked = (name, message, say) => new Promise((ok, no) => { wait[name] = { ok, no, say }; try { open(); worker.postMessage(message); } catch (e) { no(e); } });
// The program that measures the room.
export const load = (onProgress = () => {}) => loading ??= asked('room', { type: 'load' }, onProgress).catch(e => { loading = null; throw e; });
// The one that tells what things are made of.
export const loadKinds = () => telling ??= asked('kinds', { type: 'load', what: 'kinds' }).catch(e => { telling = null; throw e; });
const drawn = new Uint16Array(MW * MH);      // the large picture of the distances, as the graphics chip has it
function arrived(m) {
  if (!m.fresh && m.id !== away) return;      // a look at a room that has been forgotten since
  grid = m.grid; known = m.seen; for (let y = 0; y < m.h; y++) { const to = (m.y + y) * MW, from = y * m.w, n = Math.min(m.w, MW - m.x); drawn.set(m.data.subarray(from, from + n), to + m.x); if (n < m.w) drawn.set(m.data.subarray(from + n, from + m.w), to); } if (!m.fresh) { shape.looks++; shape.stands = m.stands; took += (m.ms[0] + m.ms[1] - took) * .4; shape.ms = took; }
  if (m.fresh) { strips.length = 0; floorAt = -1; } let n = 0; for (let i = GW * 80; i < GW * 180; i++) if (known[i]) n++; shape.seen = n / (GW * 100);
  const rows = Math.max(24, Math.floor(150000 / m.w)); for (let y = 0; y < m.h; y += rows) strips.push({ to: map, x: m.x, y: m.y + y, w: m.w, h: Math.min(rows, m.h - y), wide: MW, data: m.data, from: y * m.w, form: gl => gl.RED, type: gl => gl.HALF_FLOAT, n: 1 }); if (m.small) strips.push({ to: faces, ...m.small, wide: GW, data: m.faces, from: 0, form: gl => gl.RGBA, type: gl => gl.UNSIGNED_BYTE, n: 4 });      // handed to the graphics chip a bit at a time, one bit per drawn picture
}
// Call once per drawn picture.
export function step() {
  const p = strips.shift(); if (!p) return; const gl = renderer.getContext(), st = renderer.state, first = Math.min(p.w, p.wide - p.x); st.activeTexture(gl.TEXTURE0); st.bindTexture(gl.TEXTURE_2D, renderer.properties.get(p.to.texture).__webglTexture);
  st.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); st.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); st.pixelStorei(gl.UNPACK_ALIGNMENT, 2); st.pixelStorei(gl.UNPACK_ROW_LENGTH, p.w);
  gl.texSubImage2D(gl.TEXTURE_2D, 0, p.x, p.y, first, p.h, p.form(gl), p.type(gl), p.data, p.from * p.n); if (first < p.w) gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, p.y, p.w - first, p.h, p.form(gl), p.type(gl), p.data, (p.from + first) * p.n); st.pixelStorei(gl.UNPACK_ROW_LENGTH, 0); st.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
}
// Forget the room, for a new round that may be played somewhere else.
export function forget() { forgetMade(); lastKinds = -1e9; views.length = 0; if (!worker) return; if (away) away = -1; if (!shape.ready) { worker.postMessage({ type: 'blank' }); return; } closer.fill(0); known.fill(0); strips.length = 0; shape.looks = shape.seen = 0; shape.stands = null; lastAsk = 0; shape.scale = uniforms.uScale.value = 2; worker.postMessage({ type: 'blank' }); }

// ---- asking for the next look. Often while much of what is in view is new, seldom after that: measuring takes a lot of work. Outside a
// round only what things are made of is asked for.
const m3 = new THREE.Matrix4(), ray = new V3();
const fresh = () => { let n = 0; for (let j = -2; j <= 2; j++) for (let i = -3; i <= 3; i++) { ray.set(i / 3.6 * cam.half, j / 2.6 * cam.half * cam.h / cam.w, -1).applyQuaternion(cam.q).normalize(); if (!known[cell(ray)]) n++; } return n / 35; };
// A closer look measures a part of the picture, enlarged. It shows single shelves and the edges of a table. `closer` keeps when each
// direction last had one, in 64 x 32 parts.
const NEAR = [[0, -.5], [0, .3], [-.5, -.5], [.5, -.5], [-.5, .3], [.5, .3]], closer = new Float64Array(64 * 32), was = new THREE.Quaternion();
const part = (X, Y) => { ray.set(X * cam.half, Y * cam.half * cam.h / cam.w, -1).applyQuaternion(cam.q).normalize(); return Math.min(31, Math.floor((Math.asin(ray.y) / Math.PI + .5) * 32)) * 64 + (Math.floor((Math.atan2(ray.x, -ray.z) / 2 / Math.PI + .5) * 64) & 63); };
const covers_ = ([x, y], use) => { for (let j = -1; j <= 1; j++) for (let i = -2; i <= 2; i++) use(part(x + i * .19, y + j * .36)); };
// One look can take a couch for a wall. A few from other directions settle it: is this one unlike those before, and were there few?
const views = []; const otherView = () => { ray.set(0, 0, -1).applyQuaternion(cam.q); let n = 0; for (const v of views) { const c = v.dot(ray); if (c > .994) return false; if (c > .93) n++; } return n < 5; };
// The part of the picture that needs a closer look most, or null.
function nextPart(now) { let best = null, most = 6; for (const p of NEAR) { let n = 0; covers_(p, k => { if (!closer[k] || now - closer[k] > 45000) n++; }); if (n > most) { most = n; best = p; } } return best; }
// copy(pixels, then, part): fetches a small copy of the camera picture, or of a part of it. people: boxes in it that hold someone, with
// `mine` when the player's own body may be in it.
// tired: the phone has trouble keeping up, so closer looks are seldom.
export function ask(now, copy, people, hurry = false, tired = false) {
  const still = 1 - Math.abs(was.dot(cam.q)) < 4e-5; was.copy(cam.q); const room = shape.on && shape.ready; if (away || !pixels || !room && !matter.on || shape.on && !room) return;
  const n = matter.on ? newKinds() : 0, k = room ? fresh() : 0, near = room && n < .3 && k < .12 && still ? nextPart(now) : null, other = matter.on && !near && otherView(), kinds = matter.on && !near && (!room || n > .3 || other || now - lastKinds > 9000);
  const wait = !room ? n > .15 ? Math.max(tired ? 700 : 160, tookKinds * (tired ? 5 : .8)) : other ? Math.max(tired ? 2500 : 550, tookKinds * (tired ? 15 : 3)) : Math.max(4500, tookKinds * 30) : k > .12 || n > .3 || near && hurry ? took * .6 : near ? Math.max(tired ? 1700 : 750, took * (tired ? 8 : 3.4)) : Math.max(1700, took * 7); if (now - lastAsk < wait) return;
  const px = pixels, id = nextId++, mine = !!people.mine, e = m3.makeRotationFromQuaternion(cam.q).elements, m = [e[0], e[4], e[8], e[1], e[5], e[9], e[2], e[6], e[10]], half = cam.half, tall = half * cam.h / cam.w; pixels = null; away = id;
  const look = near ? { half: half / 2, tall: tall / 2, ox: near[0] * half, oy: near[1] * tall, closer: true } : { half, tall, ox: 0, oy: 0, closer: false }, L = near ? .25 + near[0] / 2 : 0, B = near ? .25 + near[1] / 2 : 0, w = near ? .5 : 1; if (near) { people = people.map(([l, t, r, b]) => [(l - L) / w, (t - (1 - B - w)) / w, (r - L) / w, (b - (1 - B - w)) / w]); covers_(near, k => { closer[k] = now; }); }
  const low = near && near[1] > -.4 ? 2 : lowLine(look.tall, look.oy);      // a closer look that doesn't reach down to the lower edge can't tell
  if (copy(px, got => worker.postMessage({ type: 'look', id, pixels: got, m, people, mine, low, room, kinds, early: hurry, ...look }, [got.buffer]), [L, B, w, w])) { lastAsk = now; if (kinds) { views.push(ray.set(0, 0, -1).applyQuaternion(cam.q).clone()); if (views.length > 160) views.shift(); } } else { pixels = px; away = false; }
}
// Stretch the room so that its far side is about DEEP metres away. Done once, when the round starts.
export const DEEP = 16;
export function settle() {
  const list = []; for (let y = 100; y < 168; y += 2) for (let x = 0; x < GW; x += 4) { const i = y * GW + x; if (known[i] >= 100) list.push(1 / grid[i * 4]); } if (list.length < 40) return; list.sort((a, b) => a - b);
  shape.far = list[Math.floor(list.length * .85)]; shape.scale = Math.max(2.6, Math.min(7, DEEP / shape.far)); uniforms.uScale.value = shape.scale;
}

// How much further apart things are in the measured room than without one. Loudness and the like go by that.
export const span = () => shape.on ? 1.65 : 1;

// ---- questions the rules ask. Directions have length 1; distances are the game's, in stretched metres.
const cell = d => Math.min(GH - 1, Math.max(0, Math.floor((Math.asin(Math.max(-1, Math.min(1, d.y))) / Math.PI + .5) * GH))) * GW + ((Math.floor((Math.atan2(d.x, -d.z) / 2 / Math.PI + .5) * GW) % GW + GW) % GW);
// Which of the 24 parts of the way round have been measured, or at least looked at while somebody was in the way. Fills `out` with 1 or 0 and returns how many.
export function sectors(out) { let n = 0; for (let k = 0; k < 24; k++) { let seen = 0, all = 0; for (let x = Math.floor(k * GW / 24); x < (k + 1) * GW / 24; x += 4) for (let y = 116; y < 142; y += 4) { all++; if (known && known[y * GW + x] >= 40) seen++; } out[k] = seen > all * .5 ? 1 : 0; n += out[k]; } return n; }
export const isKnown = d => !!known && known[cell(d)] >= 60;
const four = [0, 0, 0, 0];
function at(d, out) {
  const u = (Math.atan2(d.x, -d.z) / 2 / Math.PI + .5) * GW - .5, v = Math.max(0, Math.min(GH - 1.001, (Math.asin(Math.max(-1, Math.min(1, d.y))) / Math.PI + .5) * GH - .5)), x = Math.floor(u), y = Math.floor(v), f = u - x, g = v - y, a = (x + GW) % GW, b = (x + 1 + GW) % GW, p = (y * GW + a) * 4, q = (y * GW + b) * 4, r = p + GW * 4, s = q + GW * 4;
  const A = grid[p], B = grid[q], C = grid[r], D = grid[s]; let k = (1 - f) * (1 - g), l = f * (1 - g), m = (1 - f) * g, n = f * g;
  if (Math.max(A, B, C, D) > Math.min(A, B, C, D) * 1.14) {      // at the edge of something: only the places on this side of it count, or there would be a slope where there is a step
    const most = Math.max(k, l, m, n), here = k === most ? A : l === most ? B : m === most ? C : D, off = here * .09; if (Math.abs(A - here) > off) k = 0; if (Math.abs(B - here) > off) l = 0; if (Math.abs(C - here) > off) m = 0; if (Math.abs(D - here) > off) n = 0; const all = 1 / (k + l + m + n); k *= all; l *= all; m *= all; n *= all; }
  for (let i = 0; i < 4; i++) out[i] = grid[p + i] * k + grid[q + i] * l + grid[r + i] * m + grid[s + i] * n; return out;
}
// How far the room is in this direction, and which way the surface there faces.
export const reach = d => grid ? shape.scale / Math.max(.02, at(d, four)[0]) : 9;
export function facing(d, out) { if (!grid) return out.copy(d).negate(); at(d, four); out.set(four[1], four[2], four[3]); return out.lengthSq() < .04 ? out.copy(d).negate() : out.normalize(); }
// Both at once: fills `n` with the way the surface faces and returns how far it is.
export function surface(d, n) { if (!grid) { n.copy(d).negate(); return 1e3; } at(d, four); n.set(four[1], four[2], four[3]); if (n.lengthSq() < .04) n.copy(d).negate(); else n.normalize(); return shape.scale / Math.max(.02, four[0]); }
// Is there nothing real in front of something at this distance? By the same distances the picture is drawn with, so it is true exactly
// where the thing can be seen.
export function clear(d, dist) {
  if (!grid) return true; const y = Math.min(MH - 1, Math.max(0, Math.floor((Math.asin(Math.max(-1, Math.min(1, d.y))) / Math.PI + .5) * MH))), x = Math.floor((Math.atan2(d.x, -d.z) / 2 / Math.PI + .5) * MW) & MW - 1, h = drawn[y * MW + x], e = h >> 10 & 31;
  return shape.scale / Math.max(.02, e ? 2 ** (e - 15) * (1 + (h & 1023) / 1024) : 0) * 1.012 + .1 > dist;
}
// How far away the middle of something can be in this direction with all of it in front of the room, so that nothing real cuts into it.
// r: half as wide as it is; tall: how high it is, as part of how wide.
const across = new V3(), above = new V3(), edge = new V3();
export function space(d, r, tall = 1) {
  if (!grid) return 9; across.set(-d.z, 0, d.x); if (across.lengthSq() < 1e-4) across.set(1, 0, 0); across.normalize(); above.crossVectors(across, d); let l = reach(d) - r;
  for (let pass = 0; pass < 3 && l > .8; pass++) { let cut = 0; for (let i = 0; i < 18; i++) { const k = i < 6 ? .55 : 1, a = i < 6 ? i * Math.PI / 3 : (i - 6) * Math.PI / 6; edge.copy(d).multiplyScalar(l).addScaledVector(across, Math.cos(a) * r * k).addScaledVector(above, Math.sin(a) * r * k * tall); const L = edge.length(); cut = Math.max(cut, L + (i < 6 ? r * .7 : .05) - reach(edge.divideScalar(L))); } if (cut < .02) break; l -= cut; }
  return l;
}
// Keeps something with radius r inside the room. Returns true, with the surface in `n`, when it ran into something.
export function bounce(pos, r, n) { const l = pos.length(); if (l < .05) return false; ray.copy(pos).multiplyScalar(1 / l); const far = reach(ray); if (l < far - r) return false; facing(ray, n); pos.setLength(Math.max(.2, far - r)); return true; }
// Is there a piece of flat wall here, `wide` (stretched metres) from its middle to its edge? Returns how much of it lies on one flat surface, 0 to
// 1, fills `n` with the way that surface faces and sets `panel.far`, how far off its middle is. The middle alone can be measured wrong, so
// all of it has a say.
const mid = new V3(), n0 = new V3(), n1 = new V3(), side = new V3(), high = new V3(), spot = new V3(), offs = new Float32Array(24);
export function panel(d, wide, n) {
  const far = reach(d); mid.copy(d).multiplyScalar(far); panel.far = far; facing(d, n); let best = 0;
  for (let c = 0; c < 3; c++) {
    if (c) spot.copy(mid).addScaledVector(across.set(-d.z, 0, d.x).normalize(), wide * (c === 1 ? .55 : -.55)).normalize(); facing(c ? spot : d, n0); if (Math.abs(n0.y) < .5) { n0.y = 0; n0.normalize(); } if (c && n0.dot(n) > .995) continue;
    side.set(0, 1, 0); if (Math.abs(n0.y) > .8) side.set(1, 0, 0); high.crossVectors(n0, side).normalize(); side.crossVectors(high, n0); let m = 0;
    for (let i = 0; i < 24; i++) { const a = i * Math.PI / 4 + (i >> 3) * .39, w = wide * (i < 8 ? 1 : i < 16 ? .7 : .38); spot.copy(mid).addScaledVector(side, Math.cos(a) * w).addScaledVector(high, Math.sin(a) * w).normalize(); if (known[cell(spot)] < 60 || facing(spot, n1).dot(n0) < .97) continue; const at = -n0.dot(spot); if (at > .1) offs[m++] = at * reach(spot); }
    if (m < 5) continue; const half = offs.slice(0, m).sort()[m >> 1]; let ok = 0; for (let i = 0; i < m; i++) if (Math.abs(offs[i] - half) < half * .045) ok++; const on = -n0.dot(d); if (on < .1) continue; if (ok > best) { best = ok; n.copy(n0); panel.far = half / on; }
  }
  return best / 24;
}
// How far, in degrees, a surface that faces `n` is from the ways the walls of this room face. With `turn` it is turned to the nearest of them.
export function askew(n, turn = false) {
  const s = shape.stands; if (!s || Math.abs(n.y) > .6) return 0; const a = Math.atan2(n.x, n.z) / Math.PI * 180; let best = 90; for (const w of s[1] ? [s[0], s[0] + s[1]] : [s[0]]) { const d = ((a - w) % 90 + 135) % 90 - 45; if (Math.abs(d) < Math.abs(best)) best = d; }
  if (turn) { const b = (a - best) / 180 * Math.PI, l = Math.hypot(n.x, n.z); n.x = Math.sin(b) * l; n.z = Math.cos(b) * l; } return Math.abs(best);
}
// Places where something near stands in front of something further away: good to hide behind. Each has the direction of the edge
// (`turn` to the right, `rise` up, in radians), the way out from behind it, and how far away both sides are.
const covers = []; let coverAt = -1e9;
export function cover(now) {
  if (now - coverAt < 900 || !grid) return covers; coverAt = now; covers.length = 0;
  for (let y = 92 + (Math.random() * 3 | 0); y < 172; y += 3) for (let x = Math.random() * 3 | 0; x < GW; x += 3) {
    const i = y * GW + x, a = grid[i * 4]; if (known[i] < 60 || shape.scale / a < 3) continue;
    for (const [dx, dy] of WAYS) {
      // Behind it there has to be real space for a machine. A cupboard against a wall has none, and flying into it would look wrong.
      // Over something low the far side can be seen, so less is asked there. The edge also has to go on a bit to both sides.
      if (dy && y > GH / 2 - 3) continue; const room = dy ? 3 : Math.max(3.6, shape.scale * 1.1); let ok = true, far = 99; const near = shape.scale / a;
      for (const o of [0, -7, 7]) { const X = dy ? x + o : x, Y = dy ? y : y + o, i1 = Y * GW + (X + GW) % GW, i2 = (Y + dy) * GW + (X + dx + GW) % GW, i3 = (Y - dy) * GW + (X - dx + GW) % GW, n1 = shape.scale / grid[i1 * 4], n2 = shape.scale / grid[i2 * 4], n3 = shape.scale / grid[i3 * 4]; if (known[i1] < 60 || known[i2] < 60 || Math.abs(n1 - near) > near * .16 || Math.abs(n3 - n1) > near * .16 || n2 - n1 < room) { ok = false; break; } far = Math.min(far, n2); }
      if (!ok) continue; covers.push({ turn: ((x + dx / 2 + .5) / GW - .5) * 2 * Math.PI, rise: ((y + dy / 2 + .5) / GH - .5) * Math.PI, dx: Math.sign(dx), dy: Math.sign(dy), near, far }); } }
  for (let i = covers.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)), t = covers[i]; covers[i] = covers[j]; covers[j] = t; } covers.length = Math.min(covers.length, 60); return covers;
}
const WAYS = [[5, 0], [-5, 0], [0, 5]];
// Somewhere for a crawler to run to, round a direction (`turn` to the right): the best of some places tried at random. It likes the tops
// and fronts of furniture better than bare walls and floor, and not the same again (`was`). Returns which of these it is.
const PULL = { top: 3.1, front: 2.6, floor: 1, wall: 1.1 }; let floor = -1.3, floorAt = -1;
export function lowest() {      // how high the floor is, in metres: the lowest level place there is much of
  if (floorAt === shape.looks) return floor; floorAt = shape.looks; const list = []; for (let y = 46; y < 118; y += 3) { const s = Math.sin(((y + .5) / GH - .5) * Math.PI); for (let x = y % 5; x < GW; x += 5) { const i = y * GW + x; if (known[i] >= 60 && grid[i * 4 + 2] > .9) list.push(s / grid[i * 4]); } }
  if (list.length > 20) { list.sort((a, b) => a - b); floor = list[Math.floor(list.length * .12)]; } return floor;
}
export function perch(turn, spread, out, was = '', low = -.62, high = .34) {
  let best = -9, kind = 'wall'; if (!grid) { toward(turn, 0, out); return kind; } const ground = lowest() * shape.scale;
  for (let t = 0; t < 40; t++) {
    toward(fold(turn + (Math.random() * 2 - 1) * spread, .22), low + Math.random() * (high - low), spot); const i = cell(spot), x = i % GW, y = (i - x) / GW; if (known[i] < 60) continue; const r = shape.scale / grid[i * 4], up = grid[i * 4 + 2]; if (r < 3.2 || r > 20) continue;
    facing(spot, n0); const on = -n0.dot(spot), w = Math.max(2, Math.round(.4 / r / (2 * Math.PI / GW))); if (on < .13 || up < -.5) continue; let flat = 0, out_ = 0;
    // is it flat under all of the body, and does it stand out from what is beside and above it?
    for (const [dx, dy] of ROUND) for (let k = 1; k < 7; k++) { const X = (x + dx * w * k + GW * 2) % GW, Y = y + dy * w * k; if (Y < 0 || Y >= GH) break; const j = Y * GW + X; if (known[j] < 60) break; const e = ((Y + .5) / GH - .5) * Math.PI, h = ((X + .5) / GW - .5) * 2 * Math.PI, g = -(n0.x * Math.sin(h) * Math.cos(e) + n0.y * Math.sin(e) - n0.z * Math.cos(h) * Math.cos(e)), step = shape.scale / grid[j * 4] * g - r * on; if (k === 1 && Math.abs(step) < .16) flat++; if (step > .45 && g > .1) { out_ = Math.max(out_, 1.15 - k * .1); break; } if (step < -.3) break; }
    if (flat < 2) continue; const height = spot.y * r - ground, k = up > .8 ? height > .3 * shape.scale ? 'top' : 'floor' : out_ > 0 ? 'front' : 'wall', v = PULL[k] + flat * .25 + out_ * .5 + Math.random() * 1.7 - (k === was ? 1.3 : 0) - Math.abs(r - 7.5) * .08;
    if (v > best) { best = v; kind = k; out.copy(spot); } }
  if (best < -8) toward(fold(turn), -.1, out); return kind;
}
const ROUND = [[1, 0], [-1, 0], [0, 1], [0, -1]];
export const toward = (turn, rise, out) => out.set(Math.sin(turn) * Math.cos(rise), Math.sin(rise), -Math.cos(turn) * Math.cos(rise));
export const peek = () => ({ grid, known });                // for tests
