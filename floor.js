// The real floor, seen from above: where somebody can walk, what stands on it and how high, and the way from everywhere to the player.
// It is worked out from the measured room (shape.js). Here one metre is a real one: x to the right, z towards where the player's back was at
// the start, the player in the middle. Only what can be seen from there is known, so behind a couch the floor is taken to go on.
import { shape, peek, lowest, toward, reach, facing } from './shape.js';
import { field, WIDE, hasMotion } from './view.js';
import * as THREE from './vendor/three.module.js';

export const N = 84, STEP = .2, HALF = N * STEP / 2; const GW = 512, GH = 256, PI = Math.PI, CELLS = N * N;
export const ground = { y: -1.4, unit: 2.6, eye: 1.4, ready: false, looks: -1 };      // y: how high the floor is in the game's metres. unit: a real metre in them. eye: how high the phone is held, in real metres
const NEAR = .95;                                           // this close to the player there is always room
let top = new Float32Array(CELLS), top2 = new Float32Array(CELLS), seen = new Uint8Array(CELLS), seen2 = new Uint8Array(CELLS), hits = new Uint8Array(CELLS), far = new Float32Array(256), far2 = new Float32Array(256);
let toll = new Float32Array(CELLS), cost = new Float32Array(CELLS), cost2 = new Float32Array(CELLS), work = null;
const SIN = Float32Array.from({ length: GW }, (_, x) => Math.sin(((x + .5) / GW - .5) * 2 * PI)), COS = Float32Array.from({ length: GW }, (_, x) => Math.cos(((x + .5) / GW - .5) * 2 * PI));
const at = (x, z) => { const i = Math.floor((x + HALF) / STEP), j = Math.floor((z + HALF) / STEP); return i < 0 || j < 0 || i >= N || j >= N ? -1 : j * N + i; }, wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
const BLOCKED = 1e9;

// A bit of the work at a time, so that no picture comes late: `yield` is where it may stop until the next one.
function* survey() {
  const { grid, known } = peek(); if (!grid) return; const H = Math.max(.35, -lowest()), eye = Math.max(1.05, Math.min(1.65, H)), k = H / eye;      // nobody holds a phone lower or higher than this, so a floor measured further away means that everything was
  top2.fill(0); seen2.fill(0); hits.fill(0); far2.fill(0);
  for (let y = 18; y < 164; y++) {
    const e = ((y + .5) / GH - .5) * PI, s = Math.sin(e), c = Math.cos(e);
    for (let x = 0, i = y * GW; x < GW; x++, i++) {
      if (known[i] < 60) continue; const r = 1 / Math.max(.02, grid[i * 4]) / k, h = s * r + eye, out = c * r; if (h > 2.4) continue; const up = grid[i * 4 + 2];
      if (y > 121 && h > .3 && Math.abs(up) < .6 && out > far2[x >> 1]) far2[x >> 1] = out; const q = at(out * SIN[x], -out * COS[x]); if (q < 0) continue;
      if (h < .14) seen2[q] = 1; else if (h < 1.95 && (hits[q] < 250 && ++hits[q]) > (out < 3 ? 2 : 0) && h > top2[q]) top2[q] = h;
    } if (y % 30 === 0) yield;
  }
  // what a step on each place costs
  for (let j = 0, q = 0; j < N; j++) for (let i = 0; i < N; i++, q++) {
    const x = (i + .5) * STEP - HALF, z = (j + .5) * STEP - HALF, l = Math.hypot(x, z), a = Math.atan2(x, -z), F = far2[Math.floor((a / 2 / PI + .5) * 256) & 255], h = top2[q];
    toll[q] = l < NEAR ? 1 : l > F - .1 || hasMotion && field.half && l > 1.3 && Math.abs(wrap(a - field.front)) > WIDE - .22 / l ? BLOCKED : h > 1.15 ? 40 : h > .3 ? 9 : h > 0 ? 3 : seen2[q] ? 1 : 1.7; }
  yield; for (let j = 1; j < N - 1; j++) for (let i = 1, q = j * N + 1; i < N - 1; i++, q++) if (toll[q] < 3) { const m = Math.max(toll[q - 1], toll[q + 1], toll[q - N], toll[q + N]); if (m > 5) toll[q] += m > 20 ? 1.6 : 1; }      // a little away from things
  // the cheapest way from every place to the player: from place to place outwards, always going on from the cheapest one so far
  cost2.fill(BLOCKED); heap.length = 0; for (let q = 0; q < CELLS; q++) { const x = (q % N + .5) * STEP - HALF, z = (Math.floor(q / N) + .5) * STEP - HALF; if (Math.hypot(x, z) < NEAR) { cost2[q] = 0; push(q); } } let n = 0;
  while (heap.length) {
    const q = pull(), c = cost2[q], i = q % N, j = (q - i) / N; if (done[q] === round) continue; done[q] = round; if (++n % 1800 === 0) yield;
    for (const [dx, dy, l] of AROUND) { const X = i + dx, Y = j + dy; if (X < 0 || Y < 0 || X >= N || Y >= N) continue; const o = Y * N + X; if (toll[o] >= BLOCKED || done[o] === round) continue; const v = c + (toll[o] + toll[q]) * .5 * l; if (v < cost2[o] - 1e-4) { cost2[o] = v; push(o); } } }
  round = round % 250 + 1; if (round === 1) done.fill(0);
  [top, top2] = [top2, top]; [seen, seen2] = [seen2, seen]; [far, far2] = [far2, far]; [cost, cost2] = [cost2, cost]; Object.assign(ground, { eye, unit: k * shape.scale, y: -H * shape.scale, ready: true });
}
const AROUND = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.414], [1, -1, 1.414], [-1, 1, 1.414], [-1, -1, 1.414]], done = new Uint8Array(CELLS), heap = []; let round = 1;
function push(q) { const v = cost2[q]; let i = heap.length; heap.push([v, q]); while (i) { const p = i - 1 >> 1; if (heap[p][0] <= v) break; heap[i] = heap[p]; i = p; } heap[i] = [v, q]; }
function pull() { const best = heap[0][1], last = heap.pop(); if (heap.length) { let i = 0; for (;;) { let c = i * 2 + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[c][0] >= last[0]) break; heap[i] = heap[c]; i = c; } heap[i] = last; } return best; }

// All of it at once, when the room has been measured.
export function learn() { work = null; for (const _ of survey()); ground.looks = shape.looks; }
// A bit of it, now and then while the room gets known better.
let rest = 0; export function step(dt) { if (work) { if (work.next().done) work = null; return; } rest -= dt; if (ground.ready && rest < 0 && shape.looks !== ground.looks) { rest = 2.5; ground.looks = shape.looks; work = survey(); } }
export function forget() { work = null; ground.ready = false; ground.looks = -1; }

// How high the thing is that stands here, in real metres, evened out over about half a metre. 0 on the floor.
export function height(x, z) { let s = 0, w = 0; const i0 = (x + HALF) / STEP - .5, j0 = (z + HALF) / STEP - .5; for (let j = Math.floor(j0) - 1; j < j0 + 2; j++) for (let i = Math.floor(i0) - 1; i < i0 + 2; i++) { if (i < 0 || j < 0 || i >= N || j >= N) continue; const k = Math.max(0, 2 - Math.hypot(i - i0, j - j0)); s += Math.min(1.2, top[j * N + i]) * k; w += k; } return w ? s / w : 0; }
export const thing = (x, z) => { const q = at(x, z); return q < 0 ? 0 : top[q]; };
// How far the room goes this way (to the right of where the player first looked), in real metres.
export const wall = turn => far[Math.floor((turn / 2 / PI + .5) * 256) & 255];
export const price = (x, z) => { const q = at(x, z); return q < 0 ? BLOCKED : cost[q]; };
const between = (x, z) => { const a = Math.max(0, Math.min(N - 1.001, (x + HALF) / STEP - .5)), b = Math.max(0, Math.min(N - 1.001, (z + HALF) / STEP - .5)), i = Math.floor(a), j = Math.floor(b), f = a - i, g = b - j, q = j * N + i, m = Math.min(cost[q], cost[q + 1], cost[q + N], cost[q + N + 1]), c = v => Math.min(v, m + 30); return c(cost[q]) * (1 - f) * (1 - g) + c(cost[q + 1]) * f * (1 - g) + c(cost[q + N]) * (1 - f) * g + c(cost[q + N + 1]) * f * g; };
// The way to go from here to reach the player, as [x, z] with length 1.
export function way(x, z, out) {
  const l = Math.hypot(x, z) || 1; out[0] = -x / l; out[1] = -z / l; if (!ground.ready || l < NEAR + .1) return out; const here = between(x, z); let X = 0, Z = 0;
  for (let i = 0; i < 16; i++) { const a = i * PI / 8, s = Math.sin(a), c = Math.cos(a), v = here - Math.min(between(x + s * .3, z + c * .3), between(x + s * .55, z + c * .55) + .12); if (v > 0) { const w = v * v * v; X += s * w; Z += c * w; } }
  const m = Math.hypot(X, Z); if (m > 1e-6) { out[0] = X / m; out[1] = Z / m; } return out;
}
// How high the real floor is right here, in the game's metres, or null where it can't be seen. The measured floor is not quite even, and
// somebody has to stand on it as it was measured, or their shadow would lie beside them. So it is looked for along a line from the player's
// feet outwards: the first place that is this far away.
const d = new THREE.Vector3(), n = new THREE.Vector3(), SPAN = 15 * PI / 180, TICK = PI / 180;
export function floorAt(x, z) {
  const D = Math.hypot(x, z) * ground.unit, turn = Math.atan2(x, -z), e0 = Math.atan2(ground.y, D); let out = 0, y = 0, was = 0, wasY = 0; if (D < .4 * ground.unit) return null;
  for (let e = Math.max(-1.45, e0 - SPAN); e < Math.min(-.06, e0 + SPAN); e += TICK) { const r = reach(toward(turn, e, d)); out = r * Math.cos(e); y = r * Math.sin(e); if (out >= D) { if (!was) return null; const k = (D - was) / Math.max(1e-3, out - was); y = wasY + (y - wasY) * k; return Math.abs(y - ground.y) < .42 * ground.unit && facing(d, n).y > .7 ? y : null; } was = out; wasY = y; }
  return null;
}
export const peekFloor = () => ({ top, seen, far, cost, toll });      // for tests
