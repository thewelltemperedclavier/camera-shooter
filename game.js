import * as gun from './gun.js';
import * as world from './world.js';
import * as sfx from './sound.js';
import * as eyes from './people.js';
import { renderer, readRoom, calm } from './scene.js';

// ---- Rules, easy to change
const ROUND = 60;                                            // seconds
const MAG = 30, SHOT_GAP = 105, RELOAD = 1900;
const BODY = 25, HEAD = 100, DOWN_FOR = 5000;                // people: damage per shot, and ms before they can be hit again
const DRONE_HP = 75, BOLT_DAMAGE = 14, HEAL_AFTER = 4, HEAL = 18;
const PTS = { person: 100, head: 150, drone: 75, bolt: 15 }, SURVIVE = 500;
const CHAIN = 4, MAX_CHAIN = 5;                              // kills within 4 s of each other multiply, up to x5
const STRIKE_EVERY = 8;                                      // kills that earn an airstrike
const MEDALS = [['Bronze', 1500], ['Silver', 3500], ['Gold', 6000]];

const $ = id => document.getElementById(id);
const video = $('cam'), cross = $('cross'), mark = $('mark'), feed = $('feed');
let stream = null, playing = false, last = 0, g = null;      // g: the round being played
let firing = false, aiming = false, zoom = 1, shake = 0;
const fresh = () => ({ t: 0, score: 0, health: 100, hurtAt: -99, rounds: MAG, nextShot: 0, reloadAt: 0, spread: 0, shots: 0, hits: 0, kills: 0, heads: 0, drones: 0, chain: 0, chainAt: -99, bestChain: 1, toStrike: STRIKE_EVERY, strike: false, spawnIn: 2.2, beep: 5 });

// ---- people detection loads while the menu is up
let loadText = 'Loading people detection';
eyes.load(p => { loadText = `Loading people detection ${p}%`; })
  .then(() => { loadText = ''; document.body.dataset.detection = 'ready'; })
  .catch(e => { console.error('people detection failed', e); loadText = 'People detection could not load. Drones still work.'; });

// ---- best score, kept on this phone
const best = { get() { try { return +localStorage.getItem('camera-shooter-best') || 0; } catch { return 0; } }, set(v) { try { localStorage.setItem('camera-shooter-best', v); } catch { /* private mode */ } } };
const num = n => n.toLocaleString('en-US');
const showBest = () => { $('best').textContent = best.get() ? 'Best score ' + num(best.get()) : ''; };
showBest();

// ---- starting and stopping
const HOME = $('msg').textContent;
const ownPage = window.top === window;      // hosted on its own, not inside Claude's viewer
const installed = navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
$('install').hidden = !ownPage || installed || !/iPhone|iPod/.test(navigator.userAgent);
const view = name => { document.body.className = name; };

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
  g = fresh(); eyes.clear(); world.reset(); firing = false; aim(false); playing = true; gun.setPlaying(true); view('play');
  $('reload').classList.remove('busy'); $('strike').hidden = true; $('hurt').style.opacity = 0; score(); ammo(); health();
  say('Survive 60 seconds', 1800);
  setTimeout(() => { if (playing && !world.hasMotion) say('Motion is off, so drones stay in front', 3500); }, 2200);
}
function stop(text = HOME) {
  stream?.getTracks().forEach(t => t.stop()); stream = null; video.srcObject = null;
  playing = firing = false; view('menu'); gun.setPlaying(false); world.reset(); $('msg').textContent = text; showBest();
}
function finish(alive) {
  playing = firing = false; aim(false); if (alive) g.score += SURVIVE;
  const old = best.get(), record = g.score > old; if (record) best.set(g.score);
  const medal = MEDALS.filter(m => g.score >= m[1]).pop(), next = MEDALS.find(m => g.score < m[1]);
  $('verdict').textContent = alive ? 'You survived' : 'You were taken out';
  $('final').textContent = num(g.score);
  $('medal').textContent = (medal ? medal[0] + ' medal' : 'No medal yet') + (record && old ? ', new best score' : '');
  $('medal').dataset.m = medal ? medal[0] : '';
  $('next').textContent = next ? `${next[0]} at ${num(next[1])}` : 'Top medal earned';
  $('stats').replaceChildren(...[['People', g.kills - g.drones], ['Headshots', g.heads], ['Drones', g.drones], ['Accuracy', (g.shots ? Math.round(g.hits / g.shots * 100) : 0) + '%'], ['Best streak', 'x' + g.bestChain], ['Survival bonus', alive ? '+' + SURVIVE : '0']].map(([k, v]) => { const d = document.createElement('div'), a = document.createElement('dt'), b = document.createElement('dd'); a.textContent = k; b.textContent = v; d.append(a, b); return d; }));
  $('again').disabled = true; setTimeout(() => { $('again').disabled = false; }, 700);    // so a finger still on Fire doesn't skip the result
  view('over'); alive ? sfx.win() : sfx.lose();
}

// ---- on-screen numbers
const text = (el, v) => { if (el.textContent !== v) el.textContent = v; };
const score = () => { text($('pts'), num(g.score)); };
const ammo = () => { text($('rounds'), String(g.rounds)); $('ammo').classList.toggle('low', g.rounds <= 8); };
const health = () => { $('hp').style.setProperty('--v', g.health / 100); $('hp').classList.toggle('low', g.health < 35); };
const pop = (el, ms, from) => el.animate([{ opacity: 1, transform: from }, { opacity: 1, transform: 'none', offset: .2 }, { opacity: 1, transform: 'none', offset: .7 }, { opacity: 0, transform: 'none' }], ms);
const say = (words, ms = 1200) => { feed.textContent = words; pop(feed, ms, calm ? 'none' : 'translateY(10px)'); };

function killed(kind, words) {
  g.chain = g.t - g.chainAt < CHAIN ? Math.min(MAX_CHAIN, g.chain + 1) : 1; g.chainAt = g.t; g.bestChain = Math.max(g.bestChain, g.chain);
  const pts = PTS[kind] * g.chain; g.kills++; g.score += pts; score(); say(`${words} +${pts}`);
  if (--g.toStrike <= 0 && !g.strike) { g.strike = true; g.toStrike = STRIKE_EVERY; $('strike').hidden = false; sfx.ready(); }
}

// ---- shooting
function reload() { if (g.reloadAt || g.rounds === MAG) return; g.reloadAt = last; aim(false); $('reload').classList.add('busy'); sfx.reload(RELOAD / 1000); }
function shoot(now) {
  g.nextShot = now + SHOT_GAP; g.rounds--; g.shots++; ammo(); gun.shoot(); sfx.shot(); g.spread = Math.min(16, g.spread + (aiming ? 2 : 6)); shake = Math.min(1, shake + .5);
  const out = world.strike(), body = out ? null : eyes.strike(video.videoWidth / 2, video.videoHeight / 2, now);
  if (!out && !body) { world.impact(false); return; }
  g.hits++; let dead = false, head = false;
  if (out) {
    dead = world.hit(out, BODY);
    if (dead && out.drone) { g.drones++; killed('drone', 'Drone'); sfx.boom(); } else if (dead) { g.score += PTS.bolt; score(); }
  } else {
    const { p } = body; head = body.head; p.hp -= head ? HEAD : BODY; dead = p.hp <= 0; world.impact(true);
    if (dead) { p.hp = 0; p.downUntil = now + DOWN_FOR; if (head) g.heads++; killed(head ? 'head' : 'person', head ? 'Headshot' : 'Kill'); }
  }
  mark.setAttribute('class', dead ? 'kill' : head ? 'head' : ''); pop(mark, dead ? 480 : 210, calm ? 'none' : 'scale(1.5)');
  dead ? sfx.kill() : sfx.hit();
}
function airstrike() {
  if (!playing || !g.strike) return; g.strike = false; $('strike').hidden = true; const n = world.airstrike(); g.drones += n; g.kills += n; g.score += n * PTS.drone; score(); shake = 2.5; sfx.boom(); sfx.boom(.18); say(n ? `Airstrike +${n * PTS.drone}` : 'Airstrike');
}
const events = {
  charge: () => sfx.charge(), fire: () => sfx.zap(),
  struck(yaw) {
    if (!playing) return; g.health -= BOLT_DAMAGE; g.hurtAt = g.t; health(); shake = 2; sfx.hurt();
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
  const on = g.t - g.chainAt < CHAIN && g.chain > 1; text($('chain'), on ? 'x' + g.chain : ''); $('chain').style.setProperty('--v', on ? 1 - (g.t - g.chainAt) / CHAIN : 0);
  $('hurt').style.opacity = Math.max(0, 1 - g.health / 100) * .9;
}

// ---- boxes round people, arrows to drones out of view
const pool = new Map(), arrows = Array.from({ length: 6 }, () => { const e = document.createElement('i'); $('arrows').append(e); return e; });
function overlay(now) {
  const vw = video.videoWidth, vh = video.videoHeight, W = video.clientWidth, H = video.clientHeight, k = Math.max(W / vw, H / vh) * zoom, ox = (W - vw * k) / 2, oy = (H - vh * k) / 2, live = new Set();
  for (const p of eyes.people) {
    if (p.hp <= 0 && p.downUntil < now) p.hp = 100;
    if (!eyes.visible(p, now)) continue; live.add(p.id);
    let el = pool.get(p.id); if (!el) { el = document.createElement('div'); el.append(document.createElement('u')); pool.set(p.id, el); $('boxes').append(el); }
    el.className = p.hp <= 0 ? 't dead' : 't'; el.style.cssText = `transform:translate(${p.x * k + ox}px,${p.y * k + oy}px);width:${p.w * k}px;height:${p.h * k}px;--hp:${p.hp}%`;
  }
  for (const [id, el] of pool) if (!live.has(id)) { el.remove(); pool.delete(id); }
  const list = world.threats(); arrows.forEach((e, i) => { const a = list[i]; e.style.display = a ? 'block' : 'none'; if (a) { e.style.setProperty('--a', a.angle + 'rad'); e.className = a.hot ? 'hot' : ''; } });
}

// ---- main loop
function frame(now) {
  requestAnimationFrame(frame); const dt = Math.min(.05, (now - last) / 1000), t = now / 1000; if (playing) gun.pace(now - last); last = now;
  gun.resize(); renderer.clear();
  if (!playing) { if (document.body.className === 'menu') gun.draw(t, dt); return; }
  try { eyes.look(video, now); } catch (e) { console.error(e); }
  readRoom(video, now, dt); world.step(dt, t, events); if (playing) run(dt); if (!playing) return;
  if (g.reloadAt && now - g.reloadAt >= RELOAD) { g.reloadAt = 0; g.rounds = MAG; ammo(); $('reload').classList.remove('busy'); }
  if (firing && !g.reloadAt && now >= g.nextShot && g.rounds) shoot(now);
  if (!g.rounds) reload();
  zoom += ((aiming ? 1.7 : 1) - zoom) * (1 - Math.exp(-dt * 14)); shake *= Math.exp(-dt * 9);
  const s = calm ? 0 : shake * 3.2; video.style.transform = `scale(${zoom * 1.03}) translate(${(Math.random() - .5) * s}px,${(Math.random() - .5) * s}px)`;
  g.spread *= Math.exp(-dt * 9); cross.style.setProperty('--s', 9 + g.spread + 'px');
  cross.classList.toggle('on', !!(world.strike() || eyes.strike(video.videoWidth / 2, video.videoHeight / 2, now)));
  text($('status'), loadText); overlay(now);
  world.draw(video, zoom); gun.draw(t, dt, { reload: g.reloadAt ? Math.max(.001, (now - g.reloadAt) / RELOAD) : 0, turn: world.turn, aiming: aiming ? 1 : 0 });
}
requestAnimationFrame(frame);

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
