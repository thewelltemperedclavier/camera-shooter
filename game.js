import * as gun from './gun.js';
import * as world from './world.js';
import * as sfx from './sound.js';
import * as eyes from './people.js';
import * as film from './film.js';
import * as view from './view.js';
import * as hud from './hud.js';
import * as walls from './shape.js';
import * as breach from './breach.js';
import * as foes from './foes.js';
import * as two from './two.js';
import { canvas, room, setRoom, loadRooms, stepRoom, lens, calm } from './scene.js';
import { loadEffects } from './effects.js';
import * as THREE from './vendor/three.module.js';

// ---- Rules, easy to change
const ROUND = 60;                                            // seconds
const MAG = 30, LOW = 8, SHOT_GAP = 105, RELOAD = 1900;
const BODY = 25, HEAD = 100, DOWN_FOR = 5000;                // people: damage per shot, and ms before they can be hit again
const DRONE_HP = 75, HEAL_AFTER = 4, HEAL = 18, HURTS = { bolt: 14, burst: 4, core: 34, dart: 10, crawler: 16, rocket: 14 };
const PTS = { person: 100, head: 150, drone: 75, bolt: 15, dart: 50, crawler: 100, rocket: 25, core: 20, heavy: 1500 }, SURVIVE = { 1: 500, 2: 1000 };
const CHAIN = 4, MAX_CHAIN = 5;                              // kills within 4 s of each other multiply, up to x5
const STRIKE_EVERY = 8;                                      // kills that earn an airstrike
const MEDALS = { 1: [['Bronze', 1500, '#e59a62'], ['Silver', 3500, '#dfe5ea'], ['Gold', 6000, '#ffcf4a']], 2: [['Bronze', 4000, '#e59a62'], ['Silver', 8000, '#dfe5ea'], ['Gold', 13000, '#ffcf4a']] };

const $ = id => document.getElementById(id);
const video = $('cam'), feed = $('feed');
let stream = null, playing = false, last = 0, g = null;      // g: the round being played
let firing = false, aiming = false, zoom = 1, shake = 0, hurt = 0, shakeX = 0, shakeY = 0, low = false;      // low: the phone holds the game to 30 pictures a second
const fresh = level => ({ level, going: level === 1, t: 0, score: 0, health: 100, hurtAt: -99, rounds: MAG, nextShot: 0, reloadAt: 0, spread: 0, shots: 0, hits: 0, kills: 0, heads: 0, drones: 0, chain: 0, chainAt: -99, bestChain: 1, toStrike: STRIKE_EVERY, strike: false, spawnIn: 2.2, beep: 5 });

// ---- pictures and models load first, people detection while the start screen is up
let ready = false, loadText = 'Loading people detection';
const HOME = $('msg').textContent;
const jobs = [loadRooms(), document.fonts.load('700 40px "Barlow Condensed"').catch(() => {}), gun.load(), world.load(), loadEffects(), sfx.load().catch(e => console.warn('the sounds could not load', e))]; let done = 0;
for (const j of jobs) j.then(() => { $('play').style.setProperty('--v', ++done / jobs.length); }, () => {});
Promise.all(jobs).then(() => { view.fit(); setRoom('studio'); rehearse(); ready = true; document.body.classList.add('art'); $('playtext').textContent = 'Level 1'; $('play').lastElementChild.hidden = false; $('play').disabled = $('play2').disabled = false; $('play2').hidden = false; })
  .catch(e => { console.error('graphics failed', e); $('playtext').textContent = 'Could not load'; $('msg').textContent = 'The graphics could not load. Check your connection, then open the game again.'; });
let noPeople = false; eyes.load(p => { if (!noPeople) loadText = `Loading people detection ${p}%`; })
  .then(() => { loadText = ''; document.body.dataset.detection = 'ready'; })
  .catch(e => { console.error('people detection failed', e); noPeople = true; loadText = 'People detection could not load. Drones still work.'; });

// ---- best score, kept on this phone
const KEPT = { 1: 'camera-shooter-best', 2: 'camera-shooter-best-2' }, best = { get(n) { try { return +localStorage.getItem(KEPT[n]) || 0; } catch { return 0; } }, set(n, v) { try { localStorage.setItem(KEPT[n], v); } catch { /* private mode */ } } };
const num = n => n.toLocaleString('en-US');
const showBest = () => { $('best').textContent = [1, 2].filter(best.get).map(n => `Best on level ${n}: ${num(best.get(n))}`).join('. '); };
showBest();

// ---- starting and stopping
const ownPage = window.top === window;      // hosted on its own, not inside Claude's viewer
$('install').hidden = !ownPage || view.installed || !/iPhone|iPod/.test(navigator.userAgent);
const show = name => { document.body.classList.remove('menu', 'play', 'over'); document.body.classList.add(name); };

async function start(level = 1) {
  sfx.unlock(); $('play').disabled = $('play2').disabled = true;
  try {
    await view.askMotion();
    if (!navigator.mediaDevices?.getUserMedia) throw Object.assign(new Error(), { name: 'NotAllowedError' });
    stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } } });
    video.srcObject = stream; await video.play(); film.watch(video); stayAwake();
    stream.getVideoTracks()[0].addEventListener('ended', () => stop('The camera stopped. Tap to start it again.'));
    begin(level);
  } catch (e) {
    console.warn(e); stream?.getTracks().forEach(t => t.stop()); stream = null;
    $('msg').textContent = e.name === 'NotFoundError' ? 'No camera was found on this device.'
      : e.name === 'NotAllowedError' && ownPage ? 'The camera is blocked. Close the game, open it again and choose Allow when it asks.'
      : e.name === 'NotAllowedError' ? 'The camera is blocked here. If you just allowed it, tap the level again. Inside the Claude app it can’t work: copy this page’s link and open it in Safari.'
      : 'The camera could not start. Close other apps that are using it, then try again.';
  }
  $('play').disabled = $('play2').disabled = false;
}
let awake = null; async function stayAwake() { try { awake ??= await navigator.wakeLock?.request('screen') ?? null; awake?.addEventListener('release', () => { awake = null; }); } catch { /* the phone decides */ } }
document.addEventListener('visibilitychange', () => { if (!document.hidden && playing) stayAwake(); });
// again: another round in the same room
function begin(level = 1, again = false) {
  two.end(); g = fresh(level); eyes.clear(); world.reset(); film.forgetVideo(); hud.clear(); view.restart(); room.known = false; firing = false; aim(false); hurt = 0; playing = true; gun.setPlaying(true); show('play'); view.fit(); hud.layout();
  score(); ammo(); health(); strikeGauge(); ran.time = ran.count = 0; sfx.begin();
  if (level === 2) { toTwo(again); return; } say('Survive 60 seconds', 1800);
  setTimeout(() => { if (playing && !view.hasMotion) say('Motion is off, so drones stay in front', 3500); }, 2200);
}
// Level 2 needs a few things more: the program that measures rooms, the machines, their sounds. They are fetched the first time.
const EXTRA = [sfx.loadMore]; let fetching = 0;
function toTwo(again) {
  const mine = g, ready = () => { if (g !== mine || !playing) return; fetching = 0; if (!two.state.shown) { two.state.shown = true; two.rehearse(true); walls.shape.on = true; film.present(true, performance.now(), .016, { rehearse: true, quiet: true }); two.rehearse(false); } g.going = true; two.begin(events, say, again); };
  if (two.state.loaded) { ready(); return; } fetching = 1; two.load(EXTRA.map(f => f().catch(e => console.warn('some sounds could not load', e))), p => { fetching = Math.max(1, p); }).then(ready).catch(e => { console.error('level 2 failed', e); fetching = 0; if (g === mine && playing) stop('Level 2 could not load. Check your connection, then try again.'); });
}
function stop(text = HOME) {
  stream?.getTracks().forEach(t => t.stop()); stream = null; video.srcObject = null;
  playing = firing = false; two.end(); sfx.hush(true); film.forgetVideo(); view.keepLens(); awake?.release(); show('menu'); gun.setPlaying(false); world.reset(); setRoom('studio'); $('msg').textContent = text; showBest(); if (W) gun.resize(W, H);
}
function finish(alive) {
  playing = firing = false; aim(false); view.keepLens(); const L = g.level, plus = SURVIVE[L], list = MEDALS[L], won = L === 2 && two.state.bossDown; if (alive) g.score += plus;
  const old = best.get(L), record = g.score > old; if (record) best.set(L, g.score);
  const medal = list.filter(m => g.score >= m[1]).pop(), next = list.find(m => g.score < m[1]), top = list[2][1];
  $('verdict').textContent = won ? 'Gunship destroyed. Level 2 cleared' : alive ? L === 2 ? 'You survived level 2' : 'You survived level 1' : 'You were taken out';
  $('medal').textContent = [medal ? medal[0] + ' medal' : '', record && old ? 'New best score' : '', next ? `${num(next[1] - g.score)} points to ${next[0].toLowerCase()}` : ''].filter(Boolean).join('. ');
  $('medal').style.color = medal ? medal[2] : '';
  $('track').querySelectorAll('span').forEach(e => e.remove()); const marks = list.map(([n, at, c]) => { const e = document.createElement('span'); e.dataset.n = n; e.style.cssText = `left:${at / top * 100}%;--c:${c}`; $('track').append(e); return [e, at]; });
  const t0 = performance.now(), long = calm ? 1 : Math.min(1400, 500 + g.score * .25), final = g.score;      // the score runs up, and medals light as it passes them
  const count = () => { const k = Math.min(1, (performance.now() - t0) / long), v = Math.round(final * (1 - (1 - k) ** 3)); $('final').textContent = num(v); $('fillbar').style.transform = `scaleX(${Math.min(1, v / top)})`; for (const [e, at] of marks) e.classList.toggle('won', v >= at); if (k < 1 && document.body.classList.contains('over')) requestAnimationFrame(count); }; 
  $('stats').replaceChildren(...[['People', g.kills - g.drones], ['Headshots', g.heads], [L === 2 ? 'Machines' : 'Drones', g.drones], ['Accuracy', (g.shots ? Math.round(g.hits / g.shots * 100) : 0) + '%'], ['Best streak', '×' + g.bestChain], ['Survival', alive ? '+' + num(plus) : '0']].map(([k, v]) => { const d = document.createElement('div'), a = document.createElement('dt'), b = document.createElement('dd'); a.textContent = k; b.textContent = v; d.append(a, b); return d; }));
  const onward = L === 1 && alive; $('next').hidden = !onward; $('again').classList.toggle('big', !onward);
  $('again').disabled = $('next').disabled = true; setTimeout(() => { $('again').disabled = $('next').disabled = false; }, 700);    // so a finger still on Fire doesn't skip the result
  $('ran').textContent = ran.time > 5 ? `Ran at ${Math.round(ran.count / ran.time)} pictures a second.${low ? ' Your phone is holding it to 30, which Low Power Mode does. Turn that off for smooth play.' : ''}${view.size.gap ? ` Your phone leaves ${view.size.gap} of ${view.size.w + view.size.gap} points empty at one end.` : ''}` : '';
  show('over'); count(); two.end(); sfx.hush(); alive ? sfx.win() : sfx.lose();
}

// ---- on-screen numbers. These change now and then; what moves all the time is in hud.js.
const text = (el, v) => { if (el.textContent !== v) el.textContent = v; };
const score = () => { text($('pts'), num(g.score)); };
const ammo = () => { $('reload').classList.toggle('need', g.rounds <= LOW && !g.reloadAt); gun.showAmmo(g.rounds, MAG); };
const health = () => { const h = Math.max(0, g.health); text($('hpnum'), String(Math.ceil(h))); $('vital').classList.toggle('low', h < 35); };
const strikeGauge = () => { $('strike').disabled = !g.strike; };
const pop = (el, ms, from) => el.animate([{ opacity: 1, transform: from }, { opacity: 1, transform: 'none', offset: .14 }, { opacity: 1, transform: 'none', offset: .7 }, { opacity: 0, transform: 'none' }], ms);
const say = (words, ms = 1200, pts = '') => { $('feedpts').textContent = pts; $('feedtext').textContent = words; pop(feed, ms, calm ? 'none' : pts ? 'scale(1.35)' : 'translateY(10px)'); };
const chain = () => { $('chain').classList.toggle('on', g.chain > 1); text($('chain').firstElementChild, '×' + g.chain); if (g.chain > 1) $('chain').lastElementChild.animate([{ transform: 'none' }, { transform: 'scaleX(0)' }], { duration: CHAIN * 1000, fill: 'forwards' }); };

function killed(kind, words) {
  g.chain = g.t - g.chainAt < CHAIN ? Math.min(MAX_CHAIN, g.chain + 1) : 1; g.chainAt = g.t; g.bestChain = Math.max(g.bestChain, g.chain);
  const pts = PTS[kind] * g.chain; g.kills++; g.score += pts; score(); chain(); say(g.chain > 1 ? `${words} ×${g.chain}` : words, 1200, '+' + pts);
  if (!g.strike && --g.toStrike <= 0) { g.strike = true; g.toStrike = STRIKE_EVERY; sfx.ready(); } strikeGauge();
}

// ---- shooting
const from = new THREE.Vector3(), way = new THREE.Vector3(), aimed = { out: null, body: null, far: 0, open: false };
// What is under the crosshair now. On level 2 the real walls and furniture stop shots, unless there is a hole.
function under(now) {
  const a = aimed; a.open = false; let stop = 1e9; if (walls.shape.on) { way.set(0, 0, -1).applyQuaternion(view.look); a.open = breach.through(way); if (!a.open) stop = walls.reach(way); }
  a.out = world.strike(null, stop + .35); a.body = a.out && !(walls.shape.on && a.out.dist > film.cutout.dist) ? null : eyes.strike(now); if (a.body) a.out = null; a.far = a.out ? a.out.dist : a.body ? film.cutout.dist : walls.shape.on ? Math.min(60, stop) : 4.2; return a;
}
function reload() { if (g.reloadAt || g.rounds === MAG) return; g.dry = !g.rounds; g.reloadAt = last; aim(false); ammo(); sfx.reload(); }
function shoot(now) {
  g.nextShot = now + SHOT_GAP; g.rounds--; g.shots++; ammo(); gun.shoot(); sfx.shot(); g.spread = Math.min(16, g.spread + (aiming ? 2 : 6)); shake = Math.min(1, shake + .42);
  const { out, body, far, open } = under(now); world.shotFrom(gun.muzzleAt(from), far);
  if (!out && !body) { if (!open && !eyes.downAt(now)) sfx.wall(world.impact(false, far)); return; }
  g.hits++; let dead = false, head = false, weak = false;
  if (out) {
    const at = out.foe ? out.foe.pos : out.bolt.position; dead = world.hit(out, BODY); weak = out.part === 'shield'; out.foe ? sfx.metal(at, weak) : sfx.fizz(at); if (out.part === 'core') { g.score += PTS.core; score(); }
    if (dead && out.foe) down(out.foe); else if (dead) { g.score += PTS.bolt; score(); }
  } else {
    const { p } = body; head = body.head; p.hp -= head ? HEAD : BODY; dead = p.hp <= 0; world.impact(true, far); film.hitPerson(.5, .5, head);
    if (dead) { p.hp = 0; p.downUntil = now + DOWN_FOR; if (head) g.heads++; killed(head ? 'head' : 'person', head ? 'Headshot' : 'Down'); }
  }
  hud.hitMark(dead ? 'kill' : head || out?.part === 'core' ? 'head' : weak ? 'weak' : ''); if (!weak) sfx.mark(dead ? 'kill' : head || out?.part === 'core' ? 'head' : '');
}
// One of them has been destroyed.
function down(f) {
  if (f.kind === 'heavy') return; if (f.kind === 'rocket') { g.score += PTS.rocket; score(); sfx.boom(f.pos); return; } g.drones++; killed(f.kind, f.name); sfx.gone(f.pos); sfx.boom(f.pos); shake = Math.min(3, shake + (f.kind === 'dart' ? .9 : 1.6));
}
function airstrike() {
  if (!playing || !g.strike) return; g.strike = false; sfx.strike(); let first = true; const hit = world.foes.filter(f => f.alive && !f.doomed && !f.strong), pts = hit.reduce((s, f) => s + PTS[f.kind], 0); world.airstrike(d => { shake = 3; if (d && !d.strong) sfx.gone(d.pos); sfx.boom(d?.pos, first); first = false; }); g.drones += hit.length; g.kills += hit.length; g.score += pts; score(); strikeGauge(); say('Airstrike', 1400, pts ? '+' + pts : '');
}
const events = {
  charge: sfx.charge, fire: sfx.fire, near: sfx.pass, ...sfx.more,
  thump(at, n) { sfx.more.thump(at, n); shake = Math.min(2, shake + .5 + n * .3); }, breach(at, big) { sfx.more.breach(at, big); shake = big ? 4 : 3; }, down(at) { sfx.boom(at, true); shake = 4; }, pop(at) { sfx.boom(at); shake = Math.min(3, shake + .8); },
  bossDown() { g.drones++; killed('heavy', 'Gunship destroyed'); sfx.more.bossDown(foes.heavy.pos); for (const f of world.foes) if (f.alive && f !== foes.heavy) { f.die(1); sfx.gone(f.pos); } },
  struck(yaw, what) {
    if (!playing || (g.level === 2 && two.state.bossDown)) return; const k = what === 'burst' ? .35 : what === 'core' ? 1.3 : 1; g.health -= HURTS[what] ?? HURTS.bolt; g.hurtAt = g.t; health(); shake = Math.max(shake, 2.4 * k); hurt = Math.max(hurt, k); sfx.hurt(world.bearing(yaw), k);
    hud.struck(world.bearing(yaw));
    if (g.health <= 0) finish(false);
  },
};

// ---- the round: more drones, from further round, firing faster
function run(dt) {
  if (!g.going) { text($('time'), ''); return; } const second = g.level === 2, scanning = second && two.state.phase === 'scan'; if (second && two.step(dt) === 'won') { finish(true); return; } if (!scanning) g.t += dt; const left = second ? two.LENGTH - two.state.time : ROUND - g.t, k = Math.min(1, g.t / ROUND);
  if (scanning) { text($('time'), Math.round(two.state.part * 100) + '%'); return; } if (second && two.state.bossDown) return;
  text($('time'), `${Math.floor(Math.ceil(Math.max(0, left)) / 60)}:${String(Math.ceil(Math.max(0, left)) % 60).padStart(2, '0')}`); $('time').classList.toggle('low', left < 10);
  if (left < g.beep) { g.beep--; sfx.beep(); }
  if (left <= 0) { finish(true); return; }
  if (!second && (g.spawnIn -= dt) <= 0) { g.spawnIn = 5 - 2.7 * k; if (world.count() < 2 + Math.floor(k * 3.99)) world.spawn(.45 + k * 1.9, 3.4 - 1.5 * k, DRONE_HP); }
  if (g.t - g.hurtAt > HEAL_AFTER && g.health < 100) { g.health = Math.min(100, g.health + HEAL * dt); health(); }
  if (g.chain > 1 && g.t - g.chainAt >= CHAIN) { g.chain = 0; chain(); }
}

// ---- people: frames round them, and an outline so they can stand in front of drones
const howFar = p => eyes.howFar(p) * (walls.shape.on ? walls.shape.scale : 1);
eyes.watchOutline((o, p) => { film.setCutout(o.mask, o.box, o.q, howFar(p)); film.cutout.id = p.id; film.cutout.at = o.seen; });
const spot = new THREE.Vector4(), display = { people: [], contacts: world.contacts, incoming: world.incoming, mag: MAG, low: LOW, strikeOf: STRIKE_EVERY }, frames = []; let hiding = false;
function overlay(now, t) {
  const W = view.size.w, H = view.size.h, list = display.people; list.length = 0; hiding = false; world.survey();
  for (const p of eyes.people) {
    if (p.hp <= 0 && p.downUntil < now) p.hp = 100; if (!eyes.visible(p, now) || !eyes.shown(p, now, spot)) continue;
    const f = frames[list.length] ??= {}, d = howFar(p), x = .5 + spot.x / film.view.x / 2, y = .5 + spot.y / film.view.y / 2, w = spot.z / film.view.x / 2, h = spot.w / film.view.y / 2; if (world.behind(x - w, y - h, x + w, y + h, d) || breach.behind(x - w, y - h, x + w, y + h, d)) hiding = true;
    f.x = x * W; f.y = (1 - y) * H; f.w = w * W; f.h = h * H; f.hp = Math.max(0, p.hp / 100); f.down = p.hp <= 0; f.dist = d; f.angle = Math.atan(spot.x); list.push(f);
  }
  Object.assign(display, { t, yaw: world.yaw(), cone: Math.atan(film.view.x), aiming, on: !!(under(now).out || aimed.body), scan: g.level === 2 && two.state.phase === 'scan' ? two.state.around : null, boss: g.level === 2 && two.state.boss && two.state.boss.alive ? two.state.boss : null,  spread: g.spread, firing, rounds: g.rounds, reloading: g.reloadAt ? Math.min(1, (now - g.reloadAt) / RELOAD) : 0, need: g.rounds <= LOW && !g.reloadAt, strike: g.strike, strikeAt: STRIKE_EVERY - g.toStrike, health: Math.max(0, g.health) });
}

// ---- how much detail to draw: dots per point of the screen, smoothing, sizes of glow, and how often shadows are drawn again.
// Chosen by timing one picture while loading. It steps down when pictures come late, and back up when that didn't help
// (an iPhone in Low Power Mode draws 30 pictures a second however little there is to draw).
const LEVELS = [{ dots: 2, smooth: 4, glow: 6, shadow: 2 }, { dots: 1.75, smooth: 4, glow: 5, shadow: 2 }, { dots: 1.5, smooth: 4, glow: 5, shadow: 3 }, { dots: 1.25, smooth: 4, glow: 4, shadow: 3 }, { dots: 1, smooth: 0, glow: 4, shadow: 0 }];
const fixed = new URLSearchParams(location.search).get('level'), ran = { time: 0, count: 0 };
let level = fixed ? +fixed : 0, W = 0, H = 0, drawn = null, half = false, odd = false, times = [], tried = null, rest = 0, usual = 1000 / 60;
function pace(ms, now) {
  if (document.hidden || ms > 250) { times.length = 0; return; } ran.time += ms / 1000; ran.count++; times.push(ms); if (times.length < 45) return;
  times.sort((a, b) => a - b); const quick = times[4], mid = times[22], late = times.filter(m => m > Math.max(usual, quick) * 1.5).length / 45; times.length = 0; usual = Math.max(8, Math.min(usual, quick)); low = quick > 31 && mid < 35.5 && late < .1;
  if (usual < 12 && !half && (late > .12 || mid > 11)) { half = true; usual = 1000 / 60; return; }      // an even 60 beats an uneven 120
  if (fixed || now < rest) return; const cost = mid + late * 20;
  if (tried) { if (cost > tried.cost * .9) { if (++tried.fails > 1 || level === LEVELS.length - 1) { level = tried.from; rest = now + 25000; tried = null; return; } } else tried = null; }
  if ((mid > 20.5 || late > .14) && level < LEVELS.length - 1) { tried ??= { from: level, fails: 0 }; tried.cost = Math.min(tried.cost ?? 1e9, cost); level += mid > 30 && level < LEVELS.length - 2 ? 2 : 1; }
}
function resize() { const { w, h } = view.size; if (!w || (w === W && h === H && drawn === level)) return; if ((w !== W || h !== H) && playing) hud.layout(); W = w; H = h; drawn = level; film.size(w, h, LEVELS[level]); gun.resize(w, h); gun.setShadows(LEVELS[level].shadow); }

// Draws one of everything out of sight while the start screen loads, and times it.
function rehearse() {
  const scene = () => { film.aim(MARGIN); gun.shoot(); gun.draw(0, .016, { reload: .3 }); film.present(true, 0, .016, { rehearse: true }); };
  resize(); gun.setPlaying(true); world.rehearse(true); scene(); if (!fixed) for (; level < LEVELS.length - 1; level++) { resize(); const ms = film.timing(scene); if (ms < 11) break; if (ms > 40) { level = LEVELS.length - 1; break; } } resize(); scene();
  Object.assign(display, { t: 0, yaw: 0, cone: .5, aiming: false, on: false, spread: 0, firing: false, rounds: MAG, reloading: 0, need: false, strike: false, strikeAt: 0, health: 100 }); hud.layout(); hud.draw(display, .016);
  world.rehearse(false); film.forgetVideo(); gun.setPlaying(false); still(); gun.draw(0, .016); const kind = film.trial(); if (kind) console.warn('simpler drawing in use, kind', kind); drawn = null; resize();
}
const still = () => { lens.quaternion.identity(); lens.updateMatrixWorld(); };

// ---- main loop
const MARGIN = 1.08, AHEAD = .05;      // the view is a little narrower than the camera's, and may run this far (radians) ahead of its last picture
function frame(now) {
  requestAnimationFrame(frame); if (half && (odd = !odd)) return; const real = now - last, dt = Math.min(.05, real / 1000), t = now / 1000; last = now; if (!ready) return;
  if (!playing) { if (document.body.classList.contains('menu')) { resize(); still(); gun.draw(t, dt); film.mood.hurt = film.mood.low = film.mood.flash = 0; film.present(false, now, dt); } return; }      // the result keeps the last picture of the round
  film.collect(); pace(real, now); resize(); film.takePicture(video, now); view.step(now, dt, AHEAD); stepRoom(dt);
  zoom += ((aiming ? 1.7 : 1) - zoom) * (1 - Math.exp(-dt * 14)); shake *= Math.exp(-dt * 8); hurt *= Math.exp(-dt * 3.2); const s = calm ? 0 : shake * 3; shakeX += ((Math.random() - .5) * s - shakeX) * .7; shakeY += ((Math.random() - .5) * s - shakeY) * .7; film.aim(zoom * MARGIN, shakeX, shakeY);
  eyes.ask(now, hiding); if (walls.shape.on) { walls.step(); walls.ask(now, film.survey, eyes.inPicture(now)); } foes.before(); world.step(dt, t, events); foes.after(); if (walls.shape.on) breach.step(dt, t); if (playing) run(dt); if (!playing) return; sfx.step(world.foes, dt);
  if (g.reloadAt && now - g.reloadAt >= RELOAD) { g.reloadAt = 0; g.dry = false; g.rounds = MAG; ammo(); }
  if (firing && !g.reloadAt && now >= g.nextShot && g.rounds) shoot(now);
  if (!g.rounds) reload();
  g.spread *= Math.exp(-dt * 9); text($('status'), fetching ? `Loading level 2, ${fetching}%` : two.state.phase === 'scan' ? 'Turn around slowly to scan your room' : display.boss ? 'Gunship' : loadText); overlay(now, t); const r = g.reloadAt ? Math.max(.001, (now - g.reloadAt) / RELOAD) : 0; if (r) gun.showAmmo(r > .62 ? MAG : 0, MAG, r < .62 ? r / .62 : 0);
  gun.draw(t, dt, { reload: r, turn: view.turning, aiming: aiming ? 1 : 0, dry: g.dry || !g.rounds });
  const target = eyes.people.find(p => p.id === film.cutout.id); if (film.cutout.on && now - film.cutout.at > Math.max(500, eyes.pace() * 5)) film.cutout.on = false;
  film.mood.hurt = hurt; film.mood.low = Math.max(0, 1 - g.health / 45) * .9; film.mood.flash = calm ? 0 : Math.min(1, world.blastGlow());
  film.present(true, now, dt, { hidden: hiding, fallen: target && target.hp <= 0 ? 1 : 0 }); hud.draw(display, dt);
}
view.after.fit = () => { if (playing) hud.layout(); }; view.fit(); requestAnimationFrame(frame);
// If the phone took the graphics memory back while the game was away, start clean.
canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); if (playing) stop('The game was paused by your phone. Tap to start again.'); ready = false; }); canvas.addEventListener('webglcontextrestored', () => location.reload());

// ---- controls
const trigger = on => { firing = on; $('fire').classList.toggle('down', on); };
function aim(on) { aiming = on && !(g && g.reloadAt); $('aim').classList.toggle('down', aiming); }
$('play').addEventListener('click', () => start(1)); $('play2').addEventListener('click', () => start(2));
$('again').addEventListener('click', () => { sfx.unlock(); stream ? begin(g.level, true) : start(g.level); }); $('next').addEventListener('click', () => { sfx.unlock(); stream ? begin(2) : start(2); });
$('home').addEventListener('click', () => stop());
$('quit').addEventListener('click', () => stop());
const press = (id, fn) => $(id).addEventListener('pointerdown', e => { e.preventDefault(); if (playing) fn(e); });
press('reload', reload); press('aim', () => aim(!aiming)); press('strike', airstrike);
press('fire', e => { try { $('fire').setPointerCapture(e.pointerId); } catch { /* pointer already gone */ } trigger(true); const now = performance.now(); if (g.reloadAt) sfx.dry(); else if (g.rounds && now >= g.nextShot) shoot(now); });
for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) $('fire').addEventListener(ev, () => trigger(false));
addEventListener('blur', () => trigger(false));
addEventListener('keydown', e => { if (!playing || e.repeat) return; const k = e.code; if (k === 'Space') { e.preventDefault(); trigger(true); } if (k === 'KeyR') reload(); if (k === 'KeyE') aim(!aiming); if (k === 'KeyF') airstrike(); });
addEventListener('keyup', e => { if (e.code === 'Space') trigger(false); });
for (const ev of ['contextmenu', 'dblclick', 'gesturestart']) document.addEventListener(ev, e => e.preventDefault());
document.addEventListener('touchmove', e => e.preventDefault(), { passive: false });
