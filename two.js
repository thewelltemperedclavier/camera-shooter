// Level 2: first the room is measured, then the machines break in through its walls, wave after wave, and a gunship comes last.
import * as THREE from './vendor/three.module.js';
import * as walls from './shape.js';
import * as foes from './foes.js';
import * as breach from './breach.js';
import { setOpenings } from './crawl.js';
import * as world from './world.js';
import { mood } from './film.js';
import { hasMotion, field, face, fold, WIDE } from './view.js';
import { light, room, calm } from './scene.js';
import { rand } from './effects.js';

// ---- Rules, easy to change
export const LENGTH = 105;                                    // seconds, after the scan
const HP = { scout: 75, crawler: 60, gunship: 1700 }, ENOUGH = { round: 14, half: 8 }, PATIENCE = 16;       // parts of the room, out of 24 all round or 10 in front, to scan before it starts, and the longest wait for that
const PLAN = [
  [1.4, () => wall(.3, 1.4, q => scouts(2, q))],
  [7, () => darts(2)],
  [12, () => scouts(3)],
  [18, () => darts(5)],
  [26, () => wall(.55, 1.5, q => { crawlers(3, q); scouts(1, q); })],
  [34, () => { darts(4); crawlers(2); }],
  [42, () => lightsOut(true)],
  [43.6, () => { crawlers(3); }],
  [49, () => { scouts(3); }],
  [56, () => lightsOut(false)],
  [60, () => wall(.25, 2.4, q => { foes.gunship(q, HP.gunship); state.boss = foes.heavy; }, 1.9)],
  [74, () => darts(3)], [84, () => scouts(1)], [92, () => darts(3)],
];

export const state = { phase: 'off', time: 0, part: 0, boss: null, bossDown: false, dark: 0, around: new Uint8Array(24), loaded: false };
let start = 0, next = 0, events = null, tell = () => {}, scanFor = 0, looks = 0, pulse = -1, quiet = 0, wantDark = 0, flicker = 0, overIn = 0, loading = null;
const view = () => -world.yaw();

export function load(extra, onProgress) {
  let p = 0; const say = v => { p = Math.max(p, v); onProgress(p); };
  return loading ??= Promise.all([walls.load(say), foes.load(), breach.load(), ...extra]).then(() => { state.loaded = true; }).catch(e => { loading = null; throw e; });
}
// keep: the same room as the last round, so its measurements still hold
export function begin(e, say, keep) {
  events = e; tell = say; walls.shape.on = true; keep = keep && walls.shape.looks > 2; if (!keep) { walls.forget(); face(); start = field.front; } next = 0; Object.assign(state, { phase: keep ? 'play' : 'scan', time: 0, part: 0, boss: null, bossDown: false, dark: 0 }); scanFor = 0; looks = walls.shape.looks; pulse = -1; quiet = 0; wantDark = 0; overIn = 0; breach.clear(); dim(0);
}
export function end() { state.phase = 'off'; state.boss = null; walls.shape.on = false; breach.clear(); mood.scan = -1; dim(0); }
// All of it drawn once out of sight, so nothing stutters the first time.
export function rehearse(on) { foes.rehearse(on); breach.rehearse(on); if (!on) world.reset(); }

// In front only: what is played in is the part of the room they have shown most of, near where they started. Returns how many of its 10 parts
// are measured.
const PARTS = 2 * Math.round(WIDE / Math.PI * 12);
function middle() {
  let top = -99, seen = 0; for (let i = 0; i < 24; i++) { let n = 0; for (let k = 0; k < PARTS; k++) n += state.around[(i + k) % 24]; const to = (i + PARTS / 2) / 12 * Math.PI - Math.PI, off = Math.abs(Math.atan2(Math.sin(to - start), Math.cos(to - start))) / Math.PI * 12, v = n - off * .6; if (v > top) { top = v; seen = n; field.front = to; } } return seen;
}

// ---- the light in the room. dark: 0 to 1. In the dark there is a flashlight on the gun.
function dim(dark) { state.dark = dark; mood.dark = dark; mood.torch = dark * 1.7; light.uTorchOn.value = dark * 1.5; room.dim = 1 - .9 * dark; }
function lightsOut(on) { wantDark = on ? 1 : 0; flicker = calm ? 0 : .75; events.power(on); tell(on ? 'Lights out' : 'Power is back', 1500); }

// ---- who comes, and from where
const from = new THREE.Vector3(); setOpenings(breach.breaches);
// A way in: mostly the hole nearest to where the player looks, so that it is seen.
function door(q) { const open = breach.breaches.filter(o => o.open > .5); if (!q && open.length) { const off = o => Math.abs(Math.atan2(Math.sin(Math.atan2(o.pos.x, -o.pos.z) - view()), Math.cos(Math.atan2(o.pos.x, -o.pos.z) - view()))); open.sort((a, b) => off(a) - off(b)); q = Math.random() < .65 ? open[0] : open[Math.floor(Math.random() * open.length)]; } if (q) return q; walls.toward(fold(view() + rand(-1.2, 1.2), .3), .5, from); return { from: from.clone().multiplyScalar(walls.reach(from) + 1), pos: from.clone().multiplyScalar(walls.reach(from)), n: from.clone().negate(), R: 1.4 }; }
function wall(spread, R, then, time) { const at = breach.find(view(), spread, R); if (at) breach.begin(at, R, events, then, time); else then(door()); }
function scouts(n, q) { for (let i = 0; i < n && world.count('drone') < 5; i++) { foes.scout(door(q), i, rand(2.4, 3.2), HP.scout); } }
function crawlers(n, q) { for (let i = 0; i < n; i++) foes.crawl(door(q), HP.crawler, i * .4); }
function darts(n, q) { foes.swarm(door(q), n); }

// ---- one step. Returns 'play' while it goes on, 'won' when it is over.
export function step(dt) {
  if (state.phase === 'off') return 'off'; if (pulse >= 0) { pulse += dt * 9.5; if (pulse > 17) pulse = -1; } mood.scan = pulse;
  if (flicker > 0 || state.dark !== wantDark) { flicker = Math.max(0, flicker - dt); const blink = flicker > .5 ? .8 : flicker > .32 ? .15 : flicker > .1 ? .9 : null; dim(blink === null ? state.dark + (wantDark - state.dark) * Math.min(1, dt * 14) : wantDark ? blink : 1 - blink); if (!flicker && Math.abs(state.dark - wantDark) < .01) dim(wantDark); }
  if (state.phase === 'scan') {
    scanFor += dt; if (walls.shape.looks > looks) { looks = walls.shape.looks; if (pulse < 0 || pulse > 6) pulse = .4; events.scanned(); } const n = walls.sectors(state.around); state.part = Math.min(1, field.half ? middle() / ENOUGH.half : n / ENOUGH.round); const wait = hasMotion ? PATIENCE : 5;
    if (state.part >= 1 || (scanFor > wait && looks > 0) || scanFor > wait * 2) { walls.settle(); state.phase = 'play'; pulse = .4; events.mapped(); tell('Room mapped. They are coming through the walls', 2600); } return 'play';
  }
  state.time += dt; while (next < PLAN.length && state.time >= PLAN[next][0]) PLAN[next++][1]();
  const left = world.count(), soon = next < PLAN.length ? PLAN[next][0] - state.time : 99; quiet = left || breach.breaches.some(q => q.t < 0) ? 0 : quiet + dt; if (quiet > 1.6 && soon > 2.5 && !state.bossDown && state.time > 4) { quiet = 0; Math.random() < .55 ? scouts(2) : darts(3); }
  if (state.boss && !state.bossDown && state.boss.act === 'dying') { state.bossDown = true; overIn = 4.6; events.bossDown(); }
  if (state.bossDown && (overIn -= dt) <= 0) return 'won'; return state.time >= LENGTH && !state.bossDown ? 'won' : 'play';
}
