// The shape of the real room round the player, for level 2. It is measured in the background from the camera picture (surveyor.js);
// here it is kept for the graphics chip (one picture of everything round the player: one over the distance, and which way each
// surface faces) and for the rules (the same, smaller). The phone turns but its place isn't known, so the room can be taken as any
// size without looking different: distances are stretched so that there is enough of it to fight in.
import * as THREE from './vendor/three.module.js';
import { renderer, target, light } from './scene.js';
import { cam } from './view.js';

const V3 = THREE.Vector3, V4 = THREE.Vector4, MW = 2048, MH = 1024, GW = 512, GH = 256;
export const COPY = { w: 350, h: 196 };                     // dots of the small copy of the camera picture that gets measured
export const shape = { ready: false, on: false, scale: 2, looks: 0, seen: 0, ms: 0 };
export const uniforms = { uShape: { value: null }, uScale: { value: 2 }, uLook: light.uLook };
export const GLSL = `uniform sampler2D uShape; uniform float uScale;
vec2 round_(vec3 d) { return vec2(atan(d.x, -d.z) * .15915494 + .5, asin(clamp(d.y, -1., 1.)) * .31830989 + .5); }\n`;

let worker = null, loading = null, map = null, grid = null, known = null, pixels = null, away = false, lastAsk = 0, took = 300, strips = [], nextId = 1;
export function load(onProgress = () => {}) {
  return loading ??= new Promise((ok, no) => {
    const parts = {}, give = why => { worker?.terminate(); worker = null; loading = null; no(new Error(why)); }; try { worker = new Worker(new URL('surveyor.js?v=10', document.baseURI)); } catch (e) { give(String(e)); return; }
    worker.onerror = e => give(e.message); let up = false;
    worker.onmessage = ({ data: m }) => {
      if (m.type === 'loading') { parts[m.file] = m.part; onProgress(Math.min(99, Math.round(Object.values(parts).reduce((a, b) => a + b, 0) * 100))); }
      if (m.type === 'ready') { up = true; pixels = new Uint8Array(COPY.w * COPY.h * 4); map = target(MW, MH, { type: THREE.HalfFloatType, wrapS: THREE.RepeatWrapping }); renderer.initRenderTarget(map); uniforms.uShape.value = map.texture; worker.postMessage({ type: 'blank' }); }
      if (m.type === 'room') { arrived(m); if (m.fresh && !shape.ready) { shape.ready = true; while (strips.length) step(); ok(); } }
      if (m.type === 'failed') { if (up) { console.warn('a measurement failed', m.text); away = false; pixels ??= new Uint8Array(COPY.w * COPY.h * 4); } else give(m.text); }
    };
    worker.postMessage({ type: 'load' });
  });
}
function arrived(m) {
  grid = m.grid; known = m.seen; if (m.pixels) { pixels = m.pixels; if (m.id !== away) { away = false; return; } away = false; shape.looks++; took += (m.ms[0] + m.ms[1] - took) * .4; shape.ms = took; }
  if (m.fresh) strips.length = 0; let n = 0; for (let i = GW * 80; i < GW * 180; i++) if (known[i]) n++; shape.seen = n / (GW * 100);
  const rows = Math.max(24, Math.floor(60000 / m.w)); for (let y = 0; y < m.h; y += rows) strips.push({ m, y, h: Math.min(rows, m.h - y) });      // handed to the graphics chip a bit at a time, one bit per drawn picture
}
// Call once per drawn picture.
export function step() {
  const s = strips.shift(); if (!s) return; const { m, y, h } = s, gl = renderer.getContext(), st = renderer.state; st.activeTexture(gl.TEXTURE0); st.bindTexture(gl.TEXTURE_2D, renderer.properties.get(map.texture).__webglTexture);
  st.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); st.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); st.pixelStorei(gl.UNPACK_ALIGNMENT, 4); st.pixelStorei(gl.UNPACK_ROW_LENGTH, m.w); const first = Math.min(m.w, MW - m.x);
  gl.texSubImage2D(gl.TEXTURE_2D, 0, m.x, m.y + y, first, h, gl.RGBA, gl.HALF_FLOAT, m.data, y * m.w * 4); if (first < m.w) gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, m.y + y, m.w - first, h, gl.RGBA, gl.HALF_FLOAT, m.data, (y * m.w + first) * 4); st.pixelStorei(gl.UNPACK_ROW_LENGTH, 0);
}
// Forget the room, for a new round that may be played somewhere else.
export function forget() { if (!worker || !shape.ready) return; away = false; strips.length = 0; shape.looks = shape.seen = 0; lastAsk = 0; shape.scale = uniforms.uScale.value = 2; worker.postMessage({ type: 'blank' }); }

// ---- asking for the next look. Often while much of what is in view is new, seldom after that: measuring takes a lot of work.
const m3 = new THREE.Matrix4(), ray = new V3();
const fresh = () => { let n = 0; for (let j = -2; j <= 2; j++) for (let i = -3; i <= 3; i++) { ray.set(i / 3.6 * cam.half, j / 2.6 * cam.half * cam.h / cam.w, -1).applyQuaternion(cam.q).normalize(); if (!known[cell(ray)]) n++; } return n / 35; };
// copy(pixels, then): fetches a small copy of the camera picture. people: boxes in it that hold someone.
export function ask(now, copy, people) {
  if (!shape.on || !shape.ready || away || !pixels) return; const k = fresh(), wait = k > .12 ? took * .6 : Math.max(1700, took * 7); if (now - lastAsk < wait) return;
  const px = pixels, id = nextId++, e = m3.makeRotationFromQuaternion(cam.q).elements, m = [e[0], e[4], e[8], e[1], e[5], e[9], e[2], e[6], e[10]], half = cam.half, tall = half * cam.h / cam.w; pixels = null; away = id;
  if (copy(px, got => worker.postMessage({ type: 'look', id, pixels: got, m, half, tall, people }, [got.buffer]))) lastAsk = now; else { pixels = px; away = false; }
}
// Stretch the room so that its far side is about 8 m away. Done once, when the round starts.
export function settle() {
  const list = []; for (let y = 100; y < 168; y += 2) for (let x = 0; x < GW; x += 4) { const i = y * GW + x; if (known[i] >= 100) list.push(1 / grid[i * 4]); } if (list.length < 40) return; list.sort((a, b) => a - b);
  shape.far = list[Math.floor(list.length * .85)]; shape.scale = Math.max(1.35, Math.min(3.6, 8.2 / shape.far)); uniforms.uScale.value = shape.scale;
}

// ---- questions the rules ask. Directions have length 1; distances are the game's, in stretched metres.
const cell = d => Math.min(GH - 1, Math.max(0, Math.floor((Math.asin(Math.max(-1, Math.min(1, d.y))) / Math.PI + .5) * GH))) * GW + ((Math.floor((Math.atan2(d.x, -d.z) / 2 / Math.PI + .5) * GW) % GW + GW) % GW);
// Which of the 24 parts of the way round have been measured. Fills `out` with 1 or 0 and returns how many.
export function sectors(out) { let n = 0; for (let k = 0; k < 24; k++) { let seen = 0, all = 0; for (let x = Math.floor(k * GW / 24); x < (k + 1) * GW / 24; x += 4) for (let y = 116; y < 142; y += 4) { all++; if (known && known[y * GW + x] >= 60) seen++; } out[k] = seen > all * .5 ? 1 : 0; n += out[k]; } return n; }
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
// How flat the room is round a direction: 0 to 1. Looks at a ring of places `wide` (stretched metres) from the middle.
const mid = new V3(), n0 = new V3(), n1 = new V3(), side = new V3(), high = new V3(), spot = new V3();
export function flatness(d, wide) {
  const far = reach(d); facing(d, n0); mid.copy(d).multiplyScalar(far); side.set(0, 1, 0); if (Math.abs(n0.y) > .8) side.set(1, 0, 0); high.crossVectors(n0, side).normalize(); side.crossVectors(high, n0); let ok = 0, n = 0;
  for (const w of [wide * .55, wide]) for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; spot.copy(mid).addScaledVector(side, Math.cos(a) * w).addScaledVector(high, Math.sin(a) * w); const l = spot.length(); spot.divideScalar(l); n++; if (known[cell(spot)] < 60) continue; if (Math.abs(reach(spot) - l) / l < .09 && facing(spot, n1).dot(n0) > .8) ok++; }
  return ok / n;
}
// Places where something near stands in front of something further away: good to hide behind. Each has the direction of the edge
// (`turn` to the right, `rise` up, in radians), the way out from behind it, and how far away both sides are.
const covers = []; let coverAt = -1e9;
export function cover(now) {
  if (now - coverAt < 900 || !grid) return covers; coverAt = now; covers.length = 0;
  for (let y = 92 + (Math.random() * 3 | 0); y < 172; y += 3) for (let x = Math.random() * 3 | 0; x < GW; x += 3) {
    const i = y * GW + x, a = grid[i * 4]; if (known[i] < 60 || shape.scale / a < 1.8) continue;
    for (const [dx, dy] of WAYS) {
      // Behind it there has to be real space for a machine. A cupboard against a wall has none, and flying into it would look wrong.
      // Over something low the far side can be seen, so less is asked there. The edge also has to go on a bit to both sides.
      if (dy && y > GH / 2 - 3) continue; const room = dy ? 2 : Math.max(2.7, shape.scale * 1.15); let ok = true, far = 99; const near = shape.scale / a;
      for (const o of [0, -7, 7]) { const X = dy ? x + o : x, Y = dy ? y : y + o, i1 = Y * GW + (X + GW) % GW, i2 = (Y + dy) * GW + (X + dx + GW) % GW, i3 = (Y - dy) * GW + (X - dx + GW) % GW, n1 = shape.scale / grid[i1 * 4], n2 = shape.scale / grid[i2 * 4], n3 = shape.scale / grid[i3 * 4]; if (known[i1] < 60 || known[i2] < 60 || Math.abs(n1 - near) > near * .16 || Math.abs(n3 - n1) > near * .16 || n2 - n1 < room) { ok = false; break; } far = Math.min(far, n2); }
      if (!ok) continue; covers.push({ turn: ((x + dx / 2 + .5) / GW - .5) * 2 * Math.PI, rise: ((y + dy / 2 + .5) / GH - .5) * Math.PI, dx: Math.sign(dx), dy: Math.sign(dy), near, far }); } }
  for (let i = covers.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)), t = covers[i]; covers[i] = covers[j]; covers[j] = t; } covers.length = Math.min(covers.length, 60); return covers;
}
const WAYS = [[5, 0], [-5, 0], [0, 5]];
export const toward = (turn, rise, out) => out.set(Math.sin(turn) * Math.cos(rise), Math.sin(rise), -Math.cos(turn) * Math.cos(rise));
export const peek = () => ({ grid, known });                // for tests
