import * as gun from './gun.js';
import * as world from './world.js';
import * as sfx from './sound.js';
import * as eyes from './people.js';
import * as film from './film.js';
import { canvas, readRoom, room, setRoom, loadRooms, calm } from './scene.js';
import { loadEffects } from './effects.js';
import { drawRadar } from './radar.js';
import * as THREE from './vendor/three.module.js';

// ---- Rules, easy to change
const ROUND = 60;                                            // seconds
const MAG = 30, SHOT_GAP = 105, RELOAD = 1900;
const BODY = 25, HEAD = 100, DOWN_FOR = 5000;                // people: damage per shot, and ms before they can be hit again
const DRONE_HP = 75, BOLT_DAMAGE = 14, HEAL_AFTER = 4, HEAL = 18;
const PTS = { person: 100, head: 150, drone: 75, bolt: 15 }, SURVIVE = 500;
const CHAIN = 4, MAX_CHAIN = 5;                              // kills within 4 s of each other multiply, up to x5
const STRIKE_EVERY = 8;                                      // kills that earn an airstrike
const MEDALS = [['Bronze', 1500, '#e59a62'], ['Silver', 3500, '#dfe5ea'], ['Gold', 6000, '#ffcf4a']];

const $ = id => document.getElementById(id);
const video = $('cam'), cross = $('cross'), mark = $('mark'), feed = $('feed');
let stream = null, playing = false, last = 0, g = null;      // g: the round being played
let firing = false, aiming = false, zoom = 1, shake = 0, hurt = 0, shakeX = 0, shakeY = 0;
const fresh = () => ({ t: 0, score: 0, health: 100, hurtAt: -99, rounds: MAG, nextShot: 0, reloadAt: 0, spread: 0, shots: 0, hits: 0, kills: 0, heads: 0, drones: 0, chain: 0, chainAt: -99, bestChain: 1, toStrike: STRIKE_EVERY, strike: false, spawnIn: 2.2, beep: 5 });

// ---- pictures and models load first, people detection while the start screen is up
let ready = false, loadText = 'Loading people detection';
const HOME = $('msg').textContent;
const jobs = [loadRooms(), document.fonts.load('700 40px "Barlow Condensed"').catch(() => {}), gun.load(), world.load(), loadEffects()]; let done = 0;
for (const j of jobs) j.then(() => { $('play').style.setProperty('--v', ++done / jobs.length); }, () => {});
Promise.all(jobs).then(() => { resize(); setRoom('studio'); rehearse(); ready = true; document.body.classList.add('art'); $('playtext').textContent = 'Start'; $('play').disabled = false; })
  .catch(e => { console.error('graphics failed', e); $('playtext').textContent = 'Could not load'; $('msg').textContent = 'The graphics could not load. Check your connection, then open the game again.'; });
let noPeople = false; eyes.load(p => { if (!noPeople) loadText = `Loading people detection ${p}%`; })
  .then(() => { loadText = ''; document.body.dataset.detection = 'ready'; })
  .catch(e => { console.error('people detection failed', e); noPeople = true; loadText = 'People detection could not load. Drones still work.'; });

// ---- best score, kept on this phone
const best = { get() { try { return +localStorage.getItem('camera-shooter-best') || 0; } catch { return 0; } }, set(v) { try { localStorage.setItem('camera-shooter-best', v); } catch { /* private mode */ } } };
const num = n => n.toLocaleString('en-US');
const showBest = () => { $('best').textContent = best.get() ? 'Best score ' + num(best.get()) : ''; };
showBest();

// ---- starting and stopping
const ownPage = window.top === window;      // hosted on its own, not inside Claude's viewer
const installed = navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
$('install').hidden = !ownPage || installed || !/iPhone|iPod/.test(navigator.userAgent);
const view = name => { document.body.classList.remove('menu', 'play', 'over'); document.body.classList.add(name); };

async function start() {
  sfx.unlock(); $('play').disabled = true;
  try {
    await world.askMotion();
    if (!navigator.mediaDevices?.getUserMedia) throw Object.assign(new Error(), { name: 'NotAllowedError' });
    stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } } });
    video.srcObject = stream; await video.play();
    stream.getVideoTracks()[0].addEventListener('ended', () => stop('The camera stopped. Tap to start it again.'));
    begin();
  } catch (e) {
    console.warn(e); stream?.getTracks().forEach(t => t.stop()); stream = null;
    $('msg').textContent = e.name === 'NotFoundError' ? 'No camera was found on this device.'
      : e.name === 'NotAllowedError' && ownPage ? 'The camera is blocked. Close the game, open it again and choose Allow when it asks.'
      : e.name === 'NotAllowedError' ? 'The camera is blocked here. If you just allowed it, tap Start again. Inside the Claude app it can’t work: copy this page’s link and open it in Safari.'
      : 'The camera could not start. Close other apps that are using it, then try again.';
  }
  $('play').disabled = false;
}
function begin() {
  g = fresh(); eyes.clear(); world.reset(); film.forgetVideo(); room.known = false; firing = false; aim(false); hurt = 0; playing = true; gun.setPlaying(true); view('play');
  $('reload').classList.remove('need'); gauge('#reload', 0, 100); score(); ammo(); health(); strikeGauge();
  say('Survive 60 seconds', 1800);
  setTimeout(() => { if (playing && !world.hasMotion) say('Motion is off, so drones stay in front', 3500); }, 2200);
}
function stop(text = HOME) {
  stream?.getTracks().forEach(t => t.stop()); stream = null; video.srcObject = null;
  playing = firing = false; film.forgetVideo(); view('menu'); gun.setPlaying(false); world.reset(); setRoom('studio'); $('msg').textContent = text; showBest();
}
function finish(alive) {
  playing = firing = false; aim(false); if (alive) g.score += SURVIVE;
  const old = best.get(), record = g.score > old; if (record) best.set(g.score);
  const medal = MEDALS.filter(m => g.score >= m[1]).pop(), next = MEDALS.find(m => g.score < m[1]), top = MEDALS[2][1];
  $('verdict').textContent = alive ? 'You survived' : 'You were taken out';
  $('medal').textContent = [medal ? medal[0] + ' medal' : '', record && old ? 'New best score' : '', next ? `${num(next[1] - g.score)} points to ${next[0].toLowerCase()}` : ''].filter(Boolean).join('. ');
  $('medal').style.color = medal ? medal[2] : '';
  $('track').querySelectorAll('span').forEach(e => e.remove()); const marks = MEDALS.map(([n, at, c]) => { const e = document.createElement('span'); e.dataset.n = n; e.style.cssText = `left:${at / top * 100}%;--c:${c}`; $('track').append(e); return [e, at]; });
  const t0 = performance.now(), long = calm ? 1 : Math.min(1400, 500 + g.score * .25), final = g.score;      // the score runs up, and medals light as it passes them
  const count = () => { const k = Math.min(1, (performance.now() - t0) / long), v = Math.round(final * (1 - (1 - k) ** 3)); $('final').textContent = num(v); $('fillbar').style.width = Math.min(100, v / top * 100) + '%'; for (const [e, at] of marks) e.classList.toggle('won', v >= at); if (k < 1 && document.body.classList.contains('over')) requestAnimationFrame(count); }; 
  $('stats').replaceChildren(...[['People', g.kills - g.drones], ['Headshots', g.heads], ['Drones', g.drones], ['Accuracy', (g.shots ? Math.round(g.hits / g.shots * 100) : 0) + '%'], ['Best streak', '×' + g.bestChain], ['Survival', alive ? '+' + SURVIVE : '0']].map(([k, v]) => { const d = document.createElement('div'), a = document.createElement('dt'), b = document.createElement('dd'); a.textContent = k; b.textContent = v; d.append(a, b); return d; }));
  $('again').disabled = true; setTimeout(() => { $('again').disabled = false; }, 700);    // so a finger still on Fire doesn't skip the result
  view('over'); count(); alive ? sfx.win() : sfx.lose();
}

// ---- on-screen numbers. Every button wears its own gauge: rounds left, reload progress, kills towards the airstrike.
const text = (el, v) => { if (el.textContent !== v) el.textContent = v; };
const RING = 289.03, ticks = (n, of, on) => (`${(RING / of * on).toFixed(3)} ${(RING / of * (1 - on)).toFixed(3)} `.repeat(n) + '0 999').trim();      // the rings have a radius of 46
const gauge = (id, v, of) => { document.querySelector(id + ' .full').style.strokeDasharray = `${v / of * RING} 999`; };
const score = () => { text($('pts'), num(g.score)); };
const ammo = () => { $('rounds').style.strokeDasharray = ticks(g.rounds, MAG, .72); $('fire').classList.toggle('low', g.rounds <= 8); $('reload').classList.toggle('need', g.rounds <= 8 && !g.reloadAt); gun.showAmmo(g.rounds, MAG); };
const pips = [...$('hp').children];
const health = () => { const h = Math.max(0, g.health); text($('hpnum'), String(Math.ceil(h))); pips.forEach((e, i) => e.style.setProperty('--v', Math.max(0, Math.min(1, h / 20 - i)))); $('vital').classList.toggle('low', h < 35); };
const strikeGauge = () => { $('strike').disabled = !g.strike; $('strike').querySelector('.full').style.strokeDasharray = ticks(g.strike ? STRIKE_EVERY : STRIKE_EVERY - g.toStrike, STRIKE_EVERY, .82); };
const pop = (el, ms, from) => el.animate([{ opacity: 1, transform: from }, { opacity: 1, transform: 'none', offset: .14 }, { opacity: 1, transform: 'none', offset: .7 }, { opacity: 0, transform: 'none' }], ms);
const say = (words, ms = 1200, pts = '') => { $('feedpts').textContent = pts; $('feedtext').textContent = words; pop(feed, ms, calm ? 'none' : pts ? 'scale(1.35)' : 'translateY(10px)'); };

function killed(kind, words) {
  g.chain = g.t - g.chainAt < CHAIN ? Math.min(MAX_CHAIN, g.chain + 1) : 1; g.chainAt = g.t; g.bestChain = Math.max(g.bestChain, g.chain);
  const pts = PTS[kind] * g.chain; g.kills++; g.score += pts; score(); say(g.chain > 1 ? `${words} ×${g.chain}` : words, 1200, '+' + pts);
  if (!g.strike && --g.toStrike <= 0) { g.strike = true; g.toStrike = STRIKE_EVERY; sfx.ready(); } strikeGauge();
}

// ---- shooting
const from = new THREE.Vector3();
function reload() { if (g.reloadAt || g.rounds === MAG) return; g.dry = !g.rounds; g.reloadAt = last; aim(false); ammo(); sfx.reload(RELOAD / 1000); }
function shoot(now) {
  g.nextShot = now + SHOT_GAP; g.rounds--; g.shots++; ammo(); gun.shoot(); sfx.shot(); g.spread = Math.min(16, g.spread + (aiming ? 2 : 6)); shake = Math.min(1, shake + .42);
  const out = world.strike(), body = out ? null : eyes.strike(video.videoWidth / 2, video.videoHeight / 2, now), far = out ? out.dist : body ? film.cutout.dist : 4.2; world.shotFrom(gun.muzzleAt(from), far);
  if (!out && !body) { if (!eyes.downAt(video.videoWidth / 2, video.videoHeight / 2, now)) world.impact(false); return; }
  g.hits++; let dead = false, head = false;
  if (out) {
    dead = world.hit(out, BODY);
    if (dead && out.drone) { g.drones++; killed('drone', 'Drone'); sfx.boom(); shake = Math.min(3, shake + 1.6); } else if (dead) { g.score += PTS.bolt; score(); }
  } else {
    const { p } = body; head = body.head; p.hp -= head ? HEAD : BODY; dead = p.hp <= 0; world.impact(true, far); film.hitPerson(.5, .5, head);
    if (dead) { p.hp = 0; p.downUntil = now + DOWN_FOR; if (head) g.heads++; killed(head ? 'head' : 'person', head ? 'Headshot' : 'Down'); }
  }
  mark.setAttribute('class', dead ? 'kill' : head ? 'head' : ''); pop(mark, dead ? 480 : 210, calm ? 'none' : 'scale(1.5)');
  dead ? sfx.kill() : sfx.hit();
}
function airstrike() {
  if (!playing || !g.strike) return; g.strike = false; const n = world.airstrike(() => { shake = 3; sfx.boom(); }); g.drones += n; g.kills += n; g.score += n * PTS.drone; score(); strikeGauge(); say('Airstrike', 1400, n ? `+${n * PTS.drone}` : '');
}
const events = {
  charge: () => sfx.charge(), fire: () => sfx.zap(),
  struck(yaw) {
    if (!playing) return; g.health -= BOLT_DAMAGE; g.hurtAt = g.t; health(); shake = 2.4; hurt = 1; sfx.hurt();
    $('from').style.setProperty('--a', world.bearing(yaw) + 'rad'); $('from').animate([{ opacity: 1 }, { opacity: 0 }], 1100);
    if (g.health <= 0) finish(false);
  },
};

// ---- the round: more drones, from further round, firing faster
function run(dt) {
  g.t += dt; const left = ROUND - g.t, k = Math.min(1, g.t / ROUND);
  text($('time'), `${Math.floor(Math.ceil(Math.max(0, left)) / 60)}:${String(Math.ceil(Math.max(0, left)) % 60).padStart(2, '0')}`); $('time').classList.toggle('low', left < 10);
  if (left < g.beep) { g.beep--; sfx.tick(); }
  if (left <= 0) { finish(true); return; }
  if ((g.spawnIn -= dt) <= 0) { g.spawnIn = 5 - 2.7 * k; if (world.count() < 2 + Math.floor(k * 3.99)) world.spawn(.45 + k * 1.9, 3.4 - 1.5 * k, DRONE_HP); }
  if (g.t - g.hurtAt > HEAL_AFTER && g.health < 100) { g.health = Math.min(100, g.health + HEAL * dt); health(); }
  const on = g.t - g.chainAt < CHAIN && g.chain > 1; text($('chain'), on ? '×' + g.chain : ''); $('chain').style.setProperty('--v', on ? 1 - (g.t - g.chainAt) / CHAIN : 0);
}

// ---- people: boxes round them, and an outline so they can stand in front of drones
const FOCAL = () => Math.max(video.videoWidth, video.videoHeight) / 2 / Math.tan(33 * Math.PI / 180), snap = new THREE.Matrix4(), howFar = p => { const f = FOCAL(), whole = p.y > 8 && p.y + p.h < video.videoHeight - 8; return Math.max(.5, Math.min(9, Math.max(.5 * f / Math.max(20, p.w), whole ? 1.25 * f / Math.max(20, p.h) : 0))); };      // shoulders are about half a metre wide; with arms out, height says more
eyes.watchOutline((o, p) => { const w = video.videoWidth, h = video.videoHeight; film.setCutout(o.data, o.w, o.h, { x: o.left / w, y: o.top / h, w: o.s / w, h: o.s / h }, snap.makeRotationFromQuaternion(world.look), howFar(p)); film.cutout.id = p.id; film.cutout.at = o.at; });
const pool = new Map(), arrows = Array.from({ length: 6 }, () => { const e = document.createElement('i'); $('arrows').append(e); return e; });
let hiding = false;
function overlay(now) {
  const vw = video.videoWidth, vh = video.videoHeight, W = video.clientWidth, H = video.clientHeight, k = Math.max(W / vw, H / vh) * zoom * 1.03, ox = (W - vw * k) / 2, oy = (H - vh * k) / 2, live = new Set(); hiding = false; const seen = [];
  for (const p of eyes.people) {
    if (p.hp <= 0 && p.downUntil < now) p.hp = 100;
    if (!eyes.visible(p, now)) continue; live.add(p.id); const x = p.x * k + ox, y = p.y * k + oy, w = p.w * k, h = p.h * k, d = howFar(p); if (world.behind(x / W, 1 - (y + h) / H, (x + w) / W, 1 - y / H, d)) hiding = true; seen.push({ angle: Math.atan((p.x + p.w / 2 - vw / 2) / FOCAL()), dist: d, down: p.hp <= 0 });
    let el = pool.get(p.id); if (!el) { el = document.createElement('div'); el.append(document.createElement('u')); pool.set(p.id, el); $('boxes').append(el); }
    el.className = p.hp <= 0 ? 't dead' : 't'; el.style.cssText = `transform:translate(${x}px,${y}px);width:${w}px;height:${h}px;--hp:${p.hp}%`;
  }
  for (const [id, el] of pool) if (!live.has(id)) { el.remove(); pool.delete(id); }
  const list = world.threats(); arrows.forEach((e, i) => { const a = list[i]; e.style.display = a ? 'block' : 'none'; if (a) { e.style.setProperty('--a', a.angle + 'rad'); e.className = a.hot ? 'hot' : ''; } });
  drawRadar($('radar'), { yaw: world.yaw(), drones: world.contacts(), shots: world.incoming(), people: seen, cone: 2 * Math.atan(W / 2 / (FOCAL() * k)) });
}

// ---- how much detail to draw. Steps down when the phone can't keep up, and back up when that didn't help
// (an iPhone in Low Power Mode draws 30 pictures a second however little there is to draw).
const LEVELS = [[2, 1], [1.5, 1], [1.2, 0]]; let level = 0, times = [], before = 0, settled = false, W = 0, H = 0;
function pace(ms) {
  if (settled || document.hidden || ms > 250) return; times.push(ms); if (times.length < 90) return; const mid = times.sort((a, b) => a - b)[45]; times = [];
  if (before && mid > before * .87) { level = Math.max(0, level - 1); settled = true; W = 0; return; }
  if (mid > 21 && level < LEVELS.length - 1) { before = mid; level++; W = 0; } else { before = 0; if (mid < 18) return; }
}
function resize() {
  const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || (w === W && h === H)) return; W = w; H = h; const [dpr, full] = LEVELS[level]; film.size(w, h, Math.min(devicePixelRatio, dpr), full); gun.resize(w, h); gun.setLite(!full);
}

// Draws one of everything out of sight while the start screen loads.
function rehearse() {
  gun.setPlaying(true); world.rehearse(true); film.aimLens(video, W, H, 1, 0, 0, world.look); gun.shoot(); gun.draw(0, .016, { reload: .3 }); film.present(null, 0, .016, { rehearse: true }); world.rehearse(false); gun.setPlaying(false);
  gun.draw(0, .016); const kind = film.trial(); if (kind) console.warn('simpler drawing in use, kind', kind); W = 0; resize();
}

// ---- main loop
function frame(now) {
  requestAnimationFrame(frame); const real = now - last, dt = Math.min(.05, real / 1000), t = now / 1000; last = now; if (!ready) return;
  if (!playing) { if (document.body.classList.contains('menu')) { resize(); gun.draw(t, dt); film.mood.hurt = film.mood.low = film.mood.flash = 0; film.present(null, now, dt); } return; }      // the result keeps the last picture of the round
  pace(real); resize();
  try { eyes.look(video, now, hiding || film.lit() || eyes.people.some(p => p.hp <= 0)); } catch (e) { console.error(e); }
  if (readRoom(video, now, dt)) setRoom('plain', room.mean * 1.15, room.tint);
  world.step(dt, t, events); if (playing) run(dt); if (!playing) return;
  if (g.reloadAt && now - g.reloadAt >= RELOAD) { g.reloadAt = 0; g.dry = false; g.rounds = MAG; ammo(); gauge('#reload', 0, 100); }
  if (firing && !g.reloadAt && now >= g.nextShot && g.rounds) shoot(now);
  if (!g.rounds) reload();
  zoom += ((aiming ? 1.7 : 1) - zoom) * (1 - Math.exp(-dt * 14)); shake *= Math.exp(-dt * 8); hurt *= Math.exp(-dt * 3.2); const s = calm ? 0 : shake * 3; shakeX += ((Math.random() - .5) * s - shakeX) * .7; shakeY += ((Math.random() - .5) * s - shakeY) * .7;
  g.spread *= Math.exp(-dt * 9); cross.style.setProperty('--s', 9 + g.spread + 'px');
  cross.classList.toggle('on', !!(world.strike() || eyes.strike(video.videoWidth / 2, video.videoHeight / 2, now)));
  text($('status'), loadText); overlay(now); const r = g.reloadAt ? Math.max(.001, (now - g.reloadAt) / RELOAD) : 0; if (r) { gauge('#reload', r * 100, 100); gun.showAmmo(r > .62 ? MAG : 0, MAG, r < .62 ? r / .62 : 0); }
  film.aimLens(video, W, H, zoom * 1.03, shakeX, shakeY, world.look); gun.draw(t, dt, { reload: r, turn: world.turn, aiming: aiming ? 1 : 0, dry: g.dry || !g.rounds });
  const target = eyes.people.find(p => p.id === film.cutout.id); if (film.cutout.on && now - film.cutout.at > Math.max(500, eyes.pace() * 5)) film.cutout.on = false;
  film.mood.hurt = hurt; film.mood.low = Math.max(0, 1 - g.health / 45) * .9; film.mood.flash = calm ? 0 : Math.min(1, world.blastGlow());
  film.present(video, now, dt, { hidden: hiding, fallen: target && target.hp <= 0 ? 1 : 0 });
}
requestAnimationFrame(frame);
// If the phone took the graphics memory back while the game was away, start clean.
canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); if (playing) stop('The game was paused by your phone. Tap to start again.'); ready = false; }); canvas.addEventListener('webglcontextrestored', () => location.reload());

// ---- controls
const trigger = on => { firing = on; $('fire').classList.toggle('down', on); };
function aim(on) { aiming = on && !(g && g.reloadAt); $('aim').classList.toggle('down', aiming); cross.classList.toggle('aim', aiming); }
$('play').addEventListener('click', start);
$('again').addEventListener('click', () => { sfx.unlock(); stream ? begin() : start(); });
$('home').addEventListener('click', () => stop());
$('quit').addEventListener('click', () => stop());
const press = (id, fn) => $(id).addEventListener('pointerdown', e => { e.preventDefault(); if (playing) fn(e); });
press('reload', reload); press('aim', () => aim(!aiming)); press('strike', airstrike);
press('fire', e => { try { $('fire').setPointerCapture(e.pointerId); } catch { /* pointer already gone */ } trigger(true); const now = performance.now(); if (!g.reloadAt && g.rounds && now >= g.nextShot) shoot(now); });
for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) $('fire').addEventListener(ev, () => trigger(false));
addEventListener('blur', () => trigger(false));
addEventListener('keydown', e => { if (!playing || e.repeat) return; const k = e.code; if (k === 'Space') { e.preventDefault(); trigger(true); } if (k === 'KeyR') reload(); if (k === 'KeyE') aim(!aiming); if (k === 'KeyF') airstrike(); });
addEventListener('keyup', e => { if (e.code === 'Space') trigger(false); });
for (const ev of ['contextmenu', 'dblclick', 'gesturestart']) document.addEventListener(ev, e => e.preventDefault());
document.addEventListener('touchmove', e => e.preventDefault(), { passive: false });
