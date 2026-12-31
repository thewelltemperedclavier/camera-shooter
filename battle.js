// Plays a level from levels.js. First the room is measured, then the machines break in through its walls, wave after wave.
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

// ---- Rules for every level, easy to change
const ENOUGH = { round: 14, half: 8 }, PATIENCE = 16;         // parts of the room, out of 24 all round or 10 in front, to scan before it starts, and the longest wait for that in seconds

export const state = { phase: 'off', level: null, time: 0, part: 0, boss: null, bossDown: false, dark: 0, around: new Uint8Array(24), loaded: false };
let start = 0, plan = [], next = 0, events = null, tell = () => {}, scanFor = 0, enoughFor = 0, looks = 0, pulse = -1, quiet = 0, wantDark = 0, flicker = 0, overIn = 0, loading = null;
const view = () => -world.yaw();

export function load(extra, onProgress) {
  let p = 0; const say = v => { p = Math.max(p, v); onProgress(p); };
  return loading ??= Promise.all([walls.load(say), foes.load(), breach.load(), ...extra]).then(() => { state.loaded = true; }).catch(e => { loading = null; throw e; });
}
// level: from levels.js. keep: the same room as the last round, so its measurements still hold
export function begin(level, e, say, keep) {
  state.level = level; plan = level.plan(can); events = e; tell = say; walls.shape.on = true; keep = keep && walls.shape.looks > 2; if (!keep) { walls.forget(); face(); start = field.front; } next = 0; Object.assign(state, { phase: keep ? 'play' : 'scan', time: 0, part: 0, boss: null, bossDown: false, dark: 0 }); scanFor = enoughFor = 0; looks = walls.shape.looks; pulse = -1; quiet = 0; wantDark = 0; overIn = 0; breach.clear(); dim(0);
}
// seconds until it is over
export const left = () => state.level.length - state.time;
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
function scouts(n, q) { for (let i = 0; i < n && world.count('drone') < 5; i++) { foes.scout(door(q), i, rand(2.4, 3.2), state.level.hp.scout); } }
function crawlers(n, q) { for (let i = 0; i < n; i++) foes.crawl(door(q), state.level.hp.crawler, i * .4); }
function darts(n, q) { foes.swarm(door(q), n); }
function gunship(q) { state.boss = foes.gunship(door(q), state.level.hp.gunship); }
const can = { wall, scouts, darts, crawlers, gunship, lightsOut };      // what a level's plan can call for

// ---- one step. Returns 'play' while it goes on, 'won' when it is over.
export function step(dt) {
  if (state.phase === 'off') return 'off'; if (pulse >= 0) { pulse += dt * 9.5; if (pulse > 17) pulse = -1; } mood.scan = pulse;
  if (flicker > 0 || state.dark !== wantDark) { flicker = Math.max(0, flicker - dt); const blink = flicker > .5 ? .8 : flicker > .32 ? .15 : flicker > .1 ? .9 : null; dim(blink === null ? state.dark + (wantDark - state.dark) * Math.min(1, dt * 14) : wantDark ? blink : 1 - blink); if (!flicker && Math.abs(state.dark - wantDark) < .01) dim(wantDark); }
  if (state.phase === 'scan') {
    scanFor += dt; if (walls.shape.looks > looks) { looks = walls.shape.looks; if (pulse < 0 || pulse > 6) pulse = .4; events.scanned(); } const n = walls.sectors(state.around); const part = field.half ? middle() / ENOUGH.half : n / ENOUGH.round, sure = walls.shape.looks > 4 && walls.shape.stands?.[2] > 0, wait = hasMotion ? PATIENCE : 5; if (part >= 1) enoughFor += dt; state.part = Math.min(sure ? 1 : .97, part);      // all of it seen, and the way the walls stand known for sure, or as good as it gets
    if (state.part >= 1 || part >= 1 && enoughFor > 4 || (scanFor > wait && looks > 0) || scanFor > wait * 2) { walls.settle(); state.phase = 'play'; pulse = .4; events.mapped(); tell('Room mapped. They are coming through the walls', 2600); } return 'play';
  }
  state.time += dt; while (next < plan.length && state.time >= plan[next][0]) plan[next++][1]();
  const alive = world.count(), soon = next < plan.length ? plan[next][0] - state.time : 99; quiet = alive || breach.breaches.some(q => q.t < 0) ? 0 : quiet + dt; if (quiet > 1.6 && soon > 2.5 && !state.bossDown && state.time > 4) { quiet = 0; state.level.quiet(can); }
  if (state.boss && !state.bossDown && state.boss.act === 'dying') { state.bossDown = true; overIn = 4.6; events.bossDown(); }
  if (state.bossDown && (overIn -= dt) <= 0) return 'won'; return left() <= 0 && !state.bossDown ? 'won' : 'play';
}
