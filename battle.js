// Plays a level from levels.js. First the room is measured. Then it goes one of three ways. A level with a `plan`: machines break in through
// the walls by a timetable. A level with `rounds`: night falls, the player's windows are boarded up, and the dead come round after round
// until the player goes down; every few rounds the sun comes up, which is a rest. A level with `waves`, which is `dark`: the power fails,
// and all kinds of enemies come wave after wave until the leader is down.
import * as THREE from './vendor/three.module.js';
import * as walls from './shape.js';
import * as foes from './foes.js';
import * as breach from './breach.js';
import * as floor from './floor.js';
import * as gates from './gates.js';
import * as drops from './drops.js';
import * as dead from './zombies.js';
import * as cloaker from './cloaker.js';
import * as splitter from './splitter.js';
import * as spitter from './spitter.js';
import * as warden from './warden.js';
import * as machines from './machines.js';
import * as bulwark from './bulwark.js';
import * as bomber from './bomber.js';
import { setOpenings } from './crawl.js';
import * as world from './world.js';
import { mood, haze } from './film.js';
import { hasMotion, field, face, fold, WIDE } from './view.js';
import { light, room, calm, need } from './scene.js';
import { rand } from './effects.js';

// ---- Rules for every level, easy to change
const ENOUGH = { round: 14, half: 8 }, PATIENCE = 16;         // parts of the room, out of 24 all round or 10 in front, to scan before it starts, and the longest wait for that in seconds
const SONAR = 3.8, DEAD_LIGHT = 2.2;                          // in the dark: seconds between two looks of the radar, and how long the leader puts the flashlight out
const WAVES = { most: 7, pause: 2.6, longest: 55, windows: 3 };      // how many at once, seconds between two waves, how long one can last before the next comes anyway, and how many windows are used
const ROUNDS = { pause: 3.2, longest: 30, brutes: 90 };       // the same for rounds without an end. longest: seconds after the last of them came in, and with a brute still about

// over: it is decided, and only its last moments are still shown. wave, size, left: which wave or round it is, how many come in it, and how
// many of them are still to be stopped. hard: it is the last wave, or one with a brute. force: how hard they hit. rest: the sun is up
export const state = { more: 0, wing: false, phase: 'off', level: null, time: 0, part: 0, boss: null, bossDown: false, hard: false, force: 1, rest: false, over: false, dark: 0, night: 0, flash: 0, wave: 0, size: 0, left: 0, around: new Uint8Array(24), loaded: false, torch: 1, lamp: 1, sonar: null };      // more: how many more things than usual the dead leave behind in a round. wing: the player has a drone of their own (wingman.js). torch: how bright the flashlight is, of what it can be. lamp: how much better than the first one it is, see upgrades.js. sonar: seconds since the radar last looked, in the dark, or null
let start = 0, plan = [], next = 0, events = null, tell = () => {}, scanFor = 0, enoughFor = 0, looks = 0, pulse = -1, quiet = 0, wantDark = 0, flicker = 0, overIn = 0, loading = null;
const view = () => -world.yaw(), wrap = a => Math.atan2(Math.sin(a), Math.cos(a));

export { gates as gatesForTests };
export function load(extra, onProgress) {
  let p = 0; const say = v => { p = Math.max(p, v); onProgress(p); };
  return loading ??= Promise.all([walls.load(say), foes.load(), breach.load(), dead.load(), cloaker.load(), splitter.load(), spitter.load(), warden.load(), machines.load().then(() => { bulwark.build(); bomber.build(); }), gates.load(), drops.load(), ...extra]).then(() => { state.loaded = true; }).catch(e => { loading = null; throw e; });
}
// Brings the pictures of a level's enemies to the graphics chip, and takes those of the others off it. To be waited for before begin().
const SETS = { scout: 'drone', dart: 'foes', crawler: 'foes', splitter: 'splitter', cloaker: 'cloaker', alpha: 'cloaker', spitter: 'spitter', warden: 'warden', bulwark: 'machines', bomber: 'machines' };      // all others: 'dead'
export const fetch = L => need([...state.wing ? ['drone'] : [], ...L.plan ? ['drone', 'foes'] : L.rounds ? ['dead', 'spitter', 'warden', 'drops'] : new Set(L.waves.flatMap(w => [w.come, ...(w.calls ?? [])]).flatMap(Object.keys).map(k => SETS[k] ?? 'dead'))]);
// level: from levels.js. keep: the same room as the last round, so its measurements still hold
export function begin(level, e, say, keep) {
  clear(); state.level = level; plan = level.plan?.(can) ?? []; events = e; tell = say; cloaker.listen({ ...e, call: called }); spitter.listen(e); warden.listen(e); walls.shape.on = true; keep = keep && walls.shape.looks > 2; if (!keep) { walls.forget(); face(); start = field.front; } next = 0; Object.assign(state, { phase: 'scan', time: 0, part: 0, boss: null, bossDown: false, hard: false, force: 1, rest: false, over: false, wave: 0, size: 0, left: 0 }); scanFor = enoughFor = 0; looks = walls.shape.looks; pulse = -1; quiet = 0; overIn = 0;
  if (keep) opens(true);
}
// seconds until it is over, in a level with a plan
export const left = () => state.level.length - state.time;
export function end() { state.phase = 'off'; state.boss = null; walls.shape.on = false; mood.scan = -1; clear(); }
let outIn = 0, darkFor = 0, blinkIn = 0;      // in the dark: seconds until the lights fail, until the flashlight is back, and until the lights flicker
function clear() { breach.clear(); splitter.clear(); machines.clear(); gates.clear(); drops.clear(); floor.forget(); crowd = []; boarded = sunUp = false; sun = 0; wantDark = flicker = 0; wantNight = state.night = state.flash = 0; bolt = 9; outIn = darkFor = 0; blinkIn = 14; state.torch = 1; state.sonar = null; breach.night.uDawn.value = breach.night.uFlash.value = 0; dim(0); }
// All of it drawn once out of sight, so nothing stutters the first time.
export function rehearse(on) { if (on) world.rehearseRoom(); foes.rehearse(on); breach.rehearse(on); gates.rehearse(on); drops.rehearse(on); dead.rehearse(on); cloaker.rehearse(on); splitter.rehearse(on); spitter.rehearse(on); warden.rehearse(on); machines.rehearse(on); bulwark.rehearse(on); bomber.rehearse(on); if (!on) world.reset(); }

// In front only: what is played in is the part of the room they have shown most of, near where they started. Returns how many of its 10 parts
// are measured.
const PARTS = 2 * Math.round(WIDE / Math.PI * 12);
function middle() {
  let top = -99, seen = 0; for (let i = 0; i < 24; i++) { let n = 0; for (let k = 0; k < PARTS; k++) n += state.around[(i + k) % 24]; const to = (i + PARTS / 2) / 12 * Math.PI - Math.PI, off = Math.abs(wrap(to - start)) / Math.PI * 12, v = n - off * .6; if (v > top) { top = v; seen = n; field.front = to; } } return seen;
}

// ---- the light in the room. dark: 0 to 1, the lights are out. night: 0 to 1, only the moon shines in. In both there is a flashlight on the gun.
function dim(dark) {
  state.dark = dark; const n = state.night, k = n * n * (3 - 2 * n), U = floor.ground.unit, fog = haze.uFog.value, pitch = state.level?.dark ? dark : 0; mood.dark = dark; mood.pitch = pitch; mood.night = .9 * k; mood.torch = Math.max(dark * 1.7, k * 1.1) * state.torch * state.lamp; light.uTorchOn.value = Math.max(dark * 1.5, k) * state.torch * state.lamp; light.uBeam.value = 1 / state.lamp ** 2; room.dim = 1 - Math.max(.9 * dark + .05 * pitch, .68 * k); dead.night.uMoon.value = k; fog.x = floor.ground.y; fog.y = (pitch ? .9 : .24) * U; fog.z = (pitch ? .34 * pitch : 1.5 * k) / U; if (pitch) haze.uFogColor.value.set(.0014, .0019, .0027); else haze.uFogColor.value.set(.05, .068, .09);
}
function lightsOut(on) { wantDark = on ? 1 : 0; flicker = calm ? 0 : .75; events.power(on); tell(on ? 'Lights out' : 'Power is back', 1500); }

// ---- the machines: who comes, and from where
const from = new THREE.Vector3(); setOpenings(breach.breaches);
// A way in: mostly the hole nearest to where the player looks, so that it is seen.
function door(q) { const open = breach.breaches.filter(o => o.open > .5); if (!q && open.length) { const off = o => Math.abs(wrap(Math.atan2(o.pos.x, -o.pos.z) - view())); open.sort((a, b) => off(a) - off(b)); q = Math.random() < .65 ? open[0] : open[Math.floor(Math.random() * open.length)]; } if (q) return q; walls.toward(fold(view() + rand(-1.2, 1.2), .3), .5, from); return { from: from.clone().multiplyScalar(walls.reach(from) + 1), pos: from.clone().multiplyScalar(walls.reach(from)), n: from.clone().negate(), R: 1.4 }; }
function wall(spread, R, then, time) { const at = breach.find(view(), spread, R); if (at) breach.begin(at, R, events, then, time); else then(door()); }
function scouts(n, q) { for (let i = 0; i < n && world.count('drone') < 5; i++) { foes.scout(door(q), i, rand(2.4, 3.2), state.level.hp.scout); } }
function crawlers(n, q) { for (let i = 0; i < n; i++) foes.crawl(door(q), state.level.hp.crawler, i * .4); }
function darts(n, q) { foes.swarm(door(q), n); }
function gunship(q) { state.boss = foes.gunship(door(q), state.level.hp.gunship); }
const can = { wall, scouts, darts, crawlers, gunship, lightsOut };      // what a level's plan can call for

// ---- wave after wave, and the dead round after round
let crowd = [], now = null, comeIn = 0, waveFor = 0, pause = 0, done = false, boarded = false, wantNight = 0, sun = 0, sunUp = false, restFor = 0, restAt = 0, bolt = 9, boltIn = 0;      // crowd: who still comes in this wave. now: what levels.js says about it. done: all of them have been stopped. bolt: seconds since the last lightning
// The power fails, and stays off.
function blackout() { floor.learn(); boarded = true; pause = 4.4; outIn = 1.5; }
function stepDark(dt) {
  if (outIn > 0 && (outIn -= dt) <= 0) { lightsOut(true); state.sonar = 0; events.blackout?.(); }
  if (state.sonar !== null && !state.over && (state.sonar += dt) > SONAR) { state.sonar = 0; events.ping?.(); }
  if (darkFor > 0) { darkFor -= dt; const k = darkFor > DEAD_LIGHT - .3 ? Math.random() < .5 ? .7 : 0 : darkFor > .45 ? 0 : darkFor <= 0 ? 1 : calm ? 1 - darkFor / .45 : Math.random() < .45 ? .8 : .1; if (k !== state.torch) { state.torch = k; dim(state.dark); } if (darkFor <= 0) events.torch?.(true); }
  if (!calm && !state.over && state.dark === 1 && !flicker && (blinkIn -= dt) < 0) { blinkIn = rand(13, 24); flicker = .42; events.buzz?.(); }      // for a blink there is light, and nothing can hide
}
// The leader calls the others and puts the player's flashlight out.
function called(at, z) { events.call?.(at, z); darkFor = DEAD_LIGHT; events.torch?.(false); const more = now.calls?.[z.called - 1]; if (more) { const list = crowdOf(more); crowd.push(...list); state.size += list.length; comeIn = .8; } }
function powerBack() { state.over = true; overIn = 5; crowd = []; state.left = 0; state.sonar = null; darkFor = 0; state.torch = 1; for (const f of world.foes) if (f.alive) { f.doomed ||= 1; f.die(1); } lightsOut(false); events.restored?.(); }
// The room is measured, and night falls.
function nightfall() { floor.learn(); wantNight = 1; pause = 5; boltIn = 9; events.nightfall(); }      // the fog lies on the floor, so that has to be known now
// The windows are nailed shut. They are looked for only now, so that as much as possible of the room is known.
function shutters() {
  boarded = true; floor.learn(); const list = gates.windows().slice(0, WAVES.windows), ready = Math.max(0, ...list.map((w, i) => gates.board(w, events, .12 + i * .28).ready)); if (list.length) lightning(.8); pause = ready + 1.1; tell(list.length > 1 ? 'Your windows are boarded up' : list.length ? 'Your window is boarded up' : 'Hold out until sunrise', 2600);
}
function lightning(k) { if (calm) return; state.flash = k; bolt = 0; boltIn = rand(14, 26); events.thunder(rand(.25, 1.1)); }
// Somewhere else to come in: a hole in the wall, near where the player looks.
function hole() { return breach.breaches.length < 4 ? gates.dig(view(), field.half ? .7 : 1.1, events, null, 2.6) : null; }
// What else can come in a wave, through a hole that is already open.
const MACHINES = { scout: (q, hp) => foes.scout(q, 0, rand(2.4, 3.2), hp.scout), dart: q => foes.swarm(q, 1), crawler: (q, hp) => foes.crawl(q, hp.crawler, 0), splitter: (q, hp) => splitter.send(q, hp.splitter), bulwark: (q, hp) => bulwark.send(q, hp.bulwark) ?? false, bomber: (q, hp) => bomber.send(q, hp.bomber) ?? false };
const HEAVY = { gait: 'shamble', strong: true, big: 1.24 }, FURNACE = { gait: 'shamble', fire: true, big: 1.05 };
const SPECIAL = { spitter: { gait: 'wade', hp: spitter.RULES.hp, big: 1.06 }, warden: { gait: 'march', hp: warden.RULES.hp, big: 1.12 } };      // those with a class of their own
const LATE = { run: .8, furnace: .35, spitter: .3, warden: .25, splitter: .2, bulwark: .1, bomber: .7, brute: 1.5, cloaker: .5, alpha: .3 }, crowdOf = come => { const l = []; for (const [kind, n] of Object.entries(come)) for (let i = 0; i < n; i++) l.push({ kind, when: (LATE[kind] ?? 0) + rand(0, 1.1) }); return l.sort((a, b) => a.when - b.when); };
function nextWave() {
  const L = state.level, w = now = L.rounds?.(++state.wave) ?? L.waves[state.wave++]; crowd = crowdOf(w.come); state.size = state.left = crowd.length; state.force = w.force ?? 1; state.hard = L.rounds ? !!w.brute : state.wave === L.waves.length; waveFor = 0; pause = L.rounds ? ROUNDS.pause : WAVES.pause; comeIn = .3; done = false;
  if (!gates.gates.length || w.hole === true || w.hole === 'few' && gates.gates.length < 2) { const windows = gates.gates.length; if (hole()) comeIn = windows ? .6 : .2; } Object.assign(dead.rules, { apart: w.apart ?? 1, most: w.most ?? 2, pace: w.pace ?? 1 }); if (L.rounds) drops.round(state.wave, state.size, state.more); if (state.wave > 1 && !L.dark && Math.random() < .6) lightning(.55); events.wave(state.wave, state.hard, w.word);
}
// Which way the next one comes: where few are waiting, and rather where the player looks.
function gate() { let best = null, low = 99; for (const g of gates.gates) { const v = g.queue.length * 1.1 + Math.abs(wrap(Math.atan2(g.x, -g.z) - view())) * .35 + rand(0, 1.3); if (v < low) { low = v; best = g; } } return best; }
function send(o) {
  const L = state.level, w = now; if (MACHINES[o.kind]) { const open = gates.gates.filter(g => g.open), q = open.length ? open[Math.floor(Math.random() * open.length)].q : null; if (!q && gates.gates.length) return null; return MACHINES[o.kind](door(q), L.hp) ?? true; }
  const hidden = o.kind === 'cloaker' || o.kind === 'alpha', strong = o.kind === 'brute' || o.kind === 'alpha', as = hidden ? { as: 'cloaker', hp: strong ? w.alpha ?? 1300 : L.hp.cloaker, ...(strong ? { strong, big: 1.15 } : {}) } : strong ? { ...HEAVY, hp: w.brute ?? 1000 } : o.kind === 'furnace' ? { ...FURNACE, hp: w.hp * dead.FIRE.hp } : SPECIAL[o.kind] ? dead.free(o.kind) ? { as: o.kind, ...SPECIAL[o.kind], hp: w.hp * SPECIAL[o.kind].hp } : { gait: 'shamble', hp: w.hp } : { gait: o.kind, hp: w.hp * rand(.9, 1.1) }, g = hidden && !strong ? null : gate(); let z = null; if (g) z = dead.send(g, as);
  else if (hidden) { const a = fold(view() + rand(.45, 1.15) * (Math.random() < .5 ? -1 : 1), .4), d = Math.max(1.8, floor.wall(a) - .7), x = Math.sin(a) * d, y = -Math.cos(a) * d; z = dead.spawn({ ...as, inside: true, x, z: y, turn: Math.atan2(-x, -y) }); }      // nobody sees a cloaker come in: it is there all at once, and only its clicks and steps tell where
  else { const a = fold(view() + rand(-.8, .8), .4), d = Math.max(1.6, Math.min(3.4, floor.wall(a) - .7)), x = Math.sin(a) * d, y = -Math.cos(a) * d; z = dead.raise({ ...as, x, z: y, turn: Math.atan2(-x, -y) }); } if (z && strong) state.boss = z; return z;
}
// How many are still to be stopped in this round, and whether the windows need new boards.
export const toCome = () => crowd.length + world.count(), torn = gates.torn;
// New boards in the middle of a round. Gives back whoever was climbing in just then: they are thrown out again. A brute isn't, and keeps its window.
export function mend() { const all = gates.gates.filter(g => g.kind === 'window' && !(g.climbing?.alive && g.climbing.strong)), out = all.map(g => g.climbing).filter(z => z?.alive); all.forEach((g, i) => gates.renew(g, events, .05 + i * .2, true)); for (const z of out) z.die(1.3); return out; }
// The sun comes up over those who are left, and there is a rest: new boards on the windows, time to buy something, and then the next night.
const REST = [[3.3, () => { const ready = Math.max(0, ...gates.gates.map((g, i) => gates.renew(g, events, .1 + i * .28))); if (ready) tell('New boards on your windows', 2200); }], [6.6, () => events.rest(state.wave + 1)], [6.9, () => { sunUp = false; wantNight = 1; boltIn = 7; events.nightfall(); }], [9.4, () => { state.rest = false; pause = .3; }]];
function dawn() { state.rest = true; restFor = restAt = 0; wantNight = 0; sunUp = true; crowd = []; dead.sunrise(); state.left = 0; events.sunrise(state.wave); }
function stepRest(dt) { restFor += dt; while (restAt < REST.length && restFor >= REST[restAt][0]) REST[restAt++][1](); }
const strong = () => world.foes.find(f => f.alive && !f.doomed && f.strong);
function stepWaves(dt) {
  floor.step(dt); if (!boarded) { if (state.time > 1.25) shutters(); return; } const here = world.count(), { rounds, waves, dark, night } = state.level; state.left = crowd.length + here; drops.hold(state.rest || !state.left); if (state.over) return; const brute = rounds && here ? strong() ?? null : null; if (rounds && !(state.boss?.alive && state.boss.strong)) state.boss = brute; if (state.rest) { stepRest(dt); return; } waveFor += dt; if (dark && state.wave === waves.length && state.boss?.act === 'dying' && state.boss.t > .5) { powerBack(); return; }
  if (crowd.length) { if ((comeIn -= dt) <= 0 && here < WAVES.most && send(crowd[0])) { crowd.shift(); comeIn = now.every * rand(.7, 1.3); } if (rounds) waveFor = 0; return; }
  if (state.wave && here && waveFor < (rounds ? brute ? ROUNDS.brutes : ROUNDS.longest : WAVES.longest)) { pause = rounds ? ROUNDS.pause : state.wave === waves.length ? 1.3 : WAVES.pause; return; }
  if (rounds && state.wave && !done) { done = true; events.cleared(state.wave); if (state.wave % night === 0) pause = 1.5; } if ((pause -= dt) > 0) return; if (rounds && state.wave && state.wave % night === 0 && !restAt) dawn(); else if (rounds || state.wave < waves.length) { restAt = 0; nextWave(); } else powerBack();
}
// The light of a night, from one picture to the next.
function stepNight(dt) {
  if (state.night !== wantNight) { const v = dt / (wantNight ? 2.6 : 3.4); state.night = wantNight ? Math.min(1, state.night + v) : Math.max(0, state.night - v); dim(state.dark); } sun = Math.max(0, Math.min(1, sun + (sunUp ? dt : -dt) / 2.4)); breach.night.uDawn.value = sun * sun * (3 - 2 * sun);
  bolt += dt; if (state.night === 1 && !state.rest && (boltIn -= dt) < 0) lightning(rand(.4, .9)); state.flash = bolt < .07 ? state.flash : bolt < .12 ? state.flash * .8 : state.flash * Math.exp(-dt * 4.5); breach.night.uFlash.value = state.flash;
}

// ---- one step. Returns 'play' while it goes on, 'won' when it is over.
function opens(known = false) { if (!known) { walls.settle(); pulse = .4; events.mapped(); tell(state.level.ready, 2600); } state.phase = 'play'; if (state.level.dark) blackout(); else if (state.level.rounds) nightfall(); }
export function step(dt) {
  if (state.phase === 'off') return 'off'; if (pulse >= 0) { pulse += dt * 9.5; if (pulse > 17) pulse = -1; } mood.scan = pulse;
  if (flicker > 0 || state.dark !== wantDark) { flicker = Math.max(0, flicker - dt); const blink = flicker > .5 ? .8 : flicker > .32 ? .15 : flicker > .1 ? .9 : null; dim(blink === null ? state.dark + (wantDark - state.dark) * Math.min(1, dt * 14) : wantDark ? blink : 1 - blink); if (!flicker && Math.abs(state.dark - wantDark) < .01) dim(wantDark); }
  if (state.phase === 'scan') {
    scanFor += dt; if (walls.shape.looks > looks) { looks = walls.shape.looks; if (pulse < 0 || pulse > 6) pulse = .4; events.scanned(); } const n = walls.sectors(state.around); const part = field.half ? middle() / ENOUGH.half : n / ENOUGH.round, sure = walls.shape.looks > 4 && walls.shape.stands?.[2] > 0, wait = hasMotion ? PATIENCE : 5; if (part >= 1) enoughFor += dt; state.part = Math.min(sure ? 1 : .97, part);      // all of it seen, and the way the walls stand known for sure, or as good as it gets
    if (state.part >= 1 || part >= 1 && enoughFor > 4 || (scanFor > wait && looks > 0) || scanFor > wait * 2) opens(); return 'play';
  }
  state.time += dt; if (!state.level.plan) { if (state.level.dark) stepDark(dt); else stepNight(dt); stepWaves(dt); if (state.over && (overIn -= dt) <= 0) return 'won'; return 'play'; }
  while (next < plan.length && state.time >= plan[next][0]) plan[next++][1]();
  const alive = world.count(), soon = next < plan.length ? plan[next][0] - state.time : 99; quiet = alive || breach.breaches.some(q => q.t < 0) ? 0 : quiet + dt; if (quiet > 1.6 && soon > 2.5 && !state.over && state.time > 4) { quiet = 0; state.level.quiet(can); }
  if (state.boss && !state.over && state.boss.act === 'dying') { state.bossDown = state.over = true; overIn = 4.6; events.bossDown(); }
  if (state.over && (overIn -= dt) <= 0) return 'won'; return left() <= 0 && !state.over ? 'won' : 'play';
}
