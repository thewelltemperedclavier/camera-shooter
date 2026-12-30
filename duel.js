// One against one: two phones, two real people. Each phone decides what its own shots land on, because only it
// can see its picture, and each phone keeps its own health and deaths, so both always show the same score.
import * as gun from './gun.js';
import * as world from './world.js';
import * as sfx from './sound.js';
import * as eyes from './people.js';
import { renderer, readRoom, calm } from './scene.js';
import { Link, decode } from './link.js';
import qrcode from './vendor/qrcode.js';

// ---- Rules, easy to change
const WIN = 5;                                               // kills
const MAG = 30, SHOT_GAP = 105, RELOAD = 1900;
const BODY = 25, HEAD = 100;                                 // damage per shot
const DOWN = 4000, SHIELD = 2000, COUNTDOWN = 4000;          // ms out after a kill, ms safe after coming back, ms before a match

const $ = id => document.getElementById(id);
const video = $('cam'), cross = $('cross'), mark = $('mark'), feed = $('feed');
const text = (el, v) => { if (el.textContent !== v) el.textContent = v; };
const view = name => { document.body.className = name; };
const HOME = $('msg').textContent, SAME_WIFI = 'Check that both phones are on the same Wi-Fi, or that one is joined to the other’s hotspot. Public Wi-Fi often blocks this.';

let stream = null, link = null, role = '', last = 0;
let phase = 'menu';                                          // menu, pair, lobby, count, live, over
let match = 0, startAt = 0, meReady = false, foeReady = false, loaded = false, loadText = 'Loading people detection';
let me = null, foe = null, s = null;                         // my health, my friend's as they last reported it, my statistics
let firing = false, aiming = false, zoom = 1, shake = 0;

eyes.load(p => { loadText = `Loading people detection ${p}%`; })
  .then(() => { loadText = ''; loaded = true; document.body.dataset.detection = 'ready'; if (phase === 'lobby') ready(); })
  .catch(e => { console.error('people detection failed', e); loadText = 'People detection could not load. Close the game and open it again.'; });

// ---- camera
async function camera() {
  sfx.unlock(); $('host').disabled = $('join').disabled = true;
  try {
    await world.askMotion();
    if (!navigator.mediaDevices?.getUserMedia) throw Object.assign(new Error(), { name: 'NotAllowedError' });
    stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } } });
    video.srcObject = stream; await video.play(); awake();
    stream.getVideoTracks()[0].addEventListener('ended', () => leave('The camera stopped, so the match ended.'));
    return true;
  } catch (e) {
    console.warn(e); stream?.getTracks().forEach(t => t.stop()); stream = null;
    $('msg').textContent = e.name === 'NotFoundError' ? 'No camera was found on this device.'
      : e.name === 'NotAllowedError' ? 'The camera is blocked. Close the game, open it again and choose Allow when it asks.'
      : 'The camera could not start. Close other apps that are using it, then try again.';
    return false;
  } finally { $('host').disabled = $('join').disabled = false; }
}
// Keep the screen on: a locked phone drops out of the match.
const awake = () => { navigator.wakeLock?.request('screen').catch(() => { /* low battery mode */ }); };
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && stream) { awake(); video.play().catch(() => {}); } });

// ---- joining, by showing each other codes
let invite = decode(location.hash); if (invite?.kind !== 'o') invite = null;
if (invite) { $('host').textContent = 'Join the match'; $('join').hidden = true; $('msg').textContent = 'Your friend invited you. Stay on the same Wi-Fi as their phone, or join their hotspot, then tap Join.'; }
history.replaceState(null, '', location.pathname);           // a code works once, so don't keep it for a reload

let want = '', joinTimer = 0;                                // the kind of code this phone is looking for
function showCode(value) {
  const q = qrcode(0, 'L'); q.addData(value); q.make();
  const n = q.getModuleCount(), px = 8, c = $('code'), g = c.getContext('2d'); c.width = c.height = (n + 8) * px;
  g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.fillStyle = '#000';
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) g.fillRect((x + 4) * px, (y + 4) * px, px, px);
  c.dataset.value = value; c.hidden = false;
}
const instruct = (step, tip) => { text($('step'), step); text($('tip'), tip); };
function newLink() {
  link?.close();
  const own = link = new Link({
    open: () => { if (own === link) lobby(); },
    message: m => { if (own === link) hear(m); },
    quiet: q => { if (own === link) { quiet = q; } },
    lost: () => { if (own === link) leave('Lost the connection to your friend. Start a new match to go again.'); },
  });
  return own;
}
let quiet = false;
async function host() {
  if (!await camera()) return;
  role = 'host'; phase = 'pair'; want = ''; $('code').hidden = true; view('pair'); instruct('Getting your code ready', '');
  try {
    const own = newLink(), code = await own.offer(); if (own !== link) return;
    showCode(location.origin + location.pathname + '#' + code); want = 'a';
    instruct('1. Your friend scans this with their Camera app', '2. Their phone then shows a code too. Point this phone at it.');
  } catch (e) { failed(e); }
}
async function join() {
  if (!await camera()) return;
  role = 'guest'; phase = 'pair'; want = 'o'; $('code').hidden = true; view('pair');
  if (invite) { const code = invite; invite = null; reply(code); } else instruct('Point this phone at your friend’s code', 'They get it by tapping Start a match.');
}
async function reply(code) {
  want = ''; instruct('Connecting', '');
  try {
    const own = newLink(), answer = await own.answer(code); if (own !== link) return;
    showCode(answer); sfx.ready(); instruct('Now let your friend’s phone see this code', 'The match starts by itself. If nothing happens, ' + SAME_WIFI[0].toLowerCase() + SAME_WIFI.slice(1));
  } catch (e) { failed(e); }
}
async function accept(code) {
  want = ''; $('code').hidden = true; sfx.ready(); instruct('Connecting', '');
  joinTimer = setTimeout(() => { if (phase === 'pair') leave('The phones could not reach each other. ' + SAME_WIFI); }, 20000);
  try { await link.accept(code); } catch (e) { failed(e); }
}
function failed(e) { console.error(e); leave(e.name === 'NoNetwork' ? 'This phone isn’t on a Wi-Fi network. ' + SAME_WIFI : 'The phones could not connect. Try again.'); }

// Look for a code in the camera picture: the whole picture, then the middle of it, in turns.
const eye = document.createElement('canvas'), eyeCtx = eye.getContext('2d', { willReadFrequently: true });
let scanAt = 0, scanMiddle = false;
function scan(now) {
  if (!want || now - scanAt < 160 || video.readyState < 2) return; scanAt = now; scanMiddle = !scanMiddle;
  const vw = video.videoWidth, vh = video.videoHeight, side = Math.min(vw, vh), w = scanMiddle ? side * .6 : vw, h = scanMiddle ? side * .6 : vh, k = Math.min(1, 720 / Math.max(w, h));
  eye.width = Math.round(w * k); eye.height = Math.round(h * k); eyeCtx.drawImage(video, (vw - w) / 2, (vh - h) / 2, w, h, 0, 0, eye.width, eye.height);
  const found = window.jsQR(eyeCtx.getImageData(0, 0, eye.width, eye.height).data, eye.width, eye.height, { inversionAttempts: 'dontInvert' }), code = found && decode(found.data);
  if (!code || code.kind !== want) return;
  if (want === 'o') reply(code);
  else if (code.match === link.match) accept(code);
  else text($('tip'), 'That code is from an older try. Your friend needs to scan this new one first.');
}

// ---- the match
function lobby() {
  clearTimeout(joinTimer); want = ''; $('code').hidden = true; quiet = false; phase = 'lobby'; match = 0; meReady = foeReady = false; fresh(); view('play'); gun.setPlaying(true); sfx.ready();
  if (loaded) ready();
}
function fresh() {
  me = { hp: 100, deaths: 0, downUntil: 0, shieldUntil: 0, counted: 0 }; foe = { hp: 100, deaths: 0, shieldUntil: 0 };
  s = { shots: 0, hits: 0, counted: 0, heads: 0, rounds: MAG, nextShot: 0, reloadAt: 0, spread: 0 };
  eyes.clear(); world.reset(); trigger(false); aim(false); $('reload').classList.remove('busy'); ammo(); health(); tally();
}
function ready() { if (meReady) return; meReady = true; link.send({ k: 'ready' }); begin(); }
// The phone that made the match starts it, once both are ready.
function begin() { if (role !== 'host' || !meReady || !foeReady) return; link.send({ k: 'start', n: match + 1 }); countdown(match + 1); }
function countdown(n) { match = n; meReady = foeReady = false; fresh(); phase = 'count'; startAt = performance.now() + COUNTDOWN; view('play'); gun.setPlaying(true); }

const report = extra => link.send({ k: 'me', n: match, hp: me.hp, deaths: me.deaths, ...extra });
const whole = (v, max) => Number.isInteger(v) && v >= 0 && v <= max;
function hear(m) {
  const now = performance.now();
  if (m.k === 'ready') { foeReady = true; begin(); if (phase === 'over') text($('medal'), 'Your friend wants to play again'); }
  else if (m.k === 'start' && role === 'guest' && whole(m.n, 1e6)) countdown(m.n);
  else if (m.k === 'hit' && m.n === match) struck(!!m.head, now);
  else if (m.k === 'me' && m.n === match && whole(m.hp, 100) && whole(m.deaths, WIN)) {
    const died = m.deaths > foe.deaths, back = !foe.hp && m.hp; foe.hp = m.hp; foe.deaths = m.deaths; if (back) foe.shieldUntil = now + SHIELD;
    if (m.counted) s.counted++;
    if (died) { mark.setAttribute('class', 'kill'); pop(mark, 480, calm ? 'none' : 'scale(1.5)'); sfx.kill(); say(m.head ? 'Headshot' : 'Kill'); }
    tally(); if (phase === 'over') result(); else if (foe.deaths >= WIN) finish();
  }
}
// My friend's phone says it hit me. This phone decides what that does.
function struck(head, now) {
  if (phase !== 'live' && phase !== 'count') return;
  if (!me.hp || now < me.shieldUntil) { report({ counted: false }); return; }
  me.counted++; me.hp = Math.max(0, me.hp - (head ? HEAD : BODY)); shake = 2; sfx.hurt(); health(); navigator.vibrate?.(60);
  if (!me.hp) { me.deaths++; me.downUntil = now + DOWN; trigger(false); aim(false); tally(); }
  report({ counted: true, head });
  if (me.deaths >= WIN) finish();
}
function finish() { phase = 'over'; trigger(false); aim(false); me.deaths < WIN ? sfx.win() : sfx.lose(); $('again').disabled = true; $('again').textContent = 'Play again'; setTimeout(() => { $('again').disabled = false; }, 700); result(); view('over'); }
// Drawn again if a last shot was still on its way when the match ended.
function result() {
  $('verdict').textContent = me.deaths >= WIN && foe.deaths >= WIN ? 'Draw' : foe.deaths >= WIN ? 'You won' : 'Your friend won';
  $('final').textContent = `${foe.deaths}–${me.deaths}`; $('medal').textContent = foeReady ? 'Your friend wants to play again' : '';
  $('stats').replaceChildren(...[['Hits you landed', s.hits], ['Counted by friend’s phone', s.counted], ['Hits you took', me.counted], ['Headshots', s.heads], ['Accuracy', (s.shots ? Math.round(s.hits / s.shots * 100) : 0) + '%'], ['Delay', Math.max(1, Math.round(link.delay)) + ' ms']].map(([k, v]) => { const d = document.createElement('div'), a = document.createElement('dt'), b = document.createElement('dd'); a.textContent = k; b.textContent = v; d.append(a, b); return d; }));
}
function leave(words = HOME) {
  clearTimeout(joinTimer); want = ''; phase = 'menu'; trigger(false); const old = link; link = null; old?.close();
  stream?.getTracks().forEach(t => t.stop()); stream = null; video.srcObject = null; $('host').textContent = 'Start a match'; $('join').hidden = false;
  view('menu'); gun.setPlaying(false); world.reset(); $('msg').textContent = words;
}

// ---- on-screen numbers
const ammo = () => { text($('rounds'), String(s.rounds)); $('ammo').classList.toggle('low', s.rounds <= 8); };
const health = () => { $('hp').style.setProperty('--v', me.hp / 100); $('hp').classList.toggle('low', me.hp < 35); $('hurt').style.opacity = (1 - me.hp / 100) * .9; };
const tally = () => { text($('mine'), String(foe.deaths)); text($('theirs'), String(me.deaths)); };
const pop = (el, ms, from) => el.animate([{ opacity: 1, transform: from }, { opacity: 1, transform: 'none', offset: .2 }, { opacity: 1, transform: 'none', offset: .7 }, { opacity: 0, transform: 'none' }], ms);
const say = (words, ms = 1200) => { feed.textContent = words; pop(feed, ms, calm ? 'none' : 'translateY(10px)'); };
function banner(big, small = '', kind = '') { $('banner').className = big || small ? 'on ' + kind : ''; text($('big'), big); text($('small'), small); }

// ---- shooting: with two players, any person you hit is your friend
const armed = () => phase === 'live' && me.hp > 0;
const target = now => foe.hp > 0 && now >= foe.shieldUntil ? eyes.strike(video.videoWidth / 2, video.videoHeight / 2, now) : null;
function reload() { if (s.reloadAt || s.rounds === MAG) return; s.reloadAt = last; aim(false); $('reload').classList.add('busy'); sfx.reload(RELOAD / 1000); }
function shoot(now) {
  s.nextShot = now + SHOT_GAP; s.rounds--; s.shots++; ammo(); gun.shoot(); sfx.shot(); s.spread = Math.min(16, s.spread + (aiming ? 2 : 6)); shake = Math.min(1, shake + .5);
  const body = target(now); world.impact(!!body); if (!body) return;
  s.hits++; if (body.head) s.heads++; link.send({ k: 'hit', n: match, head: body.head });
  mark.setAttribute('class', body.head ? 'head' : ''); pop(mark, 210, calm ? 'none' : 'scale(1.5)'); sfx.hit();
}

const pool = new Map();
function overlay(now) {
  const vw = video.videoWidth, vh = video.videoHeight, W = video.clientWidth, H = video.clientHeight, k = Math.max(W / vw, H / vh) * zoom, ox = (W - vw * k) / 2, oy = (H - vh * k) / 2, live = new Set();
  for (const p of eyes.people) {
    if (!eyes.visible(p, now)) continue; live.add(p.id);
    let el = pool.get(p.id); if (!el) { el = document.createElement('div'); el.append(document.createElement('u')); pool.set(p.id, el); $('boxes').append(el); }
    el.className = foe.hp ? 't' : 't down'; el.style.cssText = `transform:translate(${p.x * k + ox}px,${p.y * k + oy}px);width:${p.w * k}px;height:${p.h * k}px;--hp:${foe.hp}%`;
  }
  for (const [id, el] of pool) if (!live.has(id)) { el.remove(); pool.delete(id); }
}

// ---- main loop
const none = { charge() {}, fire() {}, struck() {} };
let counted = 0;
function frame(now) {
  requestAnimationFrame(frame); const dt = Math.min(.05, (now - last) / 1000), t = now / 1000; if (phase === 'live') gun.pace(now - last); last = now;
  gun.resize(); renderer.clear();
  if (phase === 'menu') { gun.draw(t, dt); return; }
  if (phase === 'pair') { video.style.transform = ''; scan(now); return; }
  if (phase === 'over') return;
  try { eyes.look(video, now); } catch (e) { console.error(e); }
  readRoom(video, now, dt); world.step(dt, t, none);

  if (phase === 'lobby') banner('', !loaded ? loadText : 'Your friend’s phone is still loading');
  else if (phase === 'count') {
    const n = Math.ceil((startAt - now) / 1000); if (n !== counted && n > 0) { counted = n; sfx.tick(); }
    if (n > 0) banner(String(n), `First to ${WIN}. Get some distance.`); else { phase = 'live'; sfx.ready(); banner(''); say('Fight'); }
  } else if (!me.hp) {
    if (now >= me.downUntil) { me.hp = 100; me.shieldUntil = now + SHIELD; s.rounds = MAG; s.reloadAt = 0; $('reload').classList.remove('busy'); ammo(); health(); report(); banner(''); say('Back in'); }
    else banner(String(Math.ceil((me.downUntil - now) / 1000)), 'You’re down', 'down');
  } else banner('');

  if (s.reloadAt && now - s.reloadAt >= RELOAD) { s.reloadAt = 0; s.rounds = MAG; ammo(); $('reload').classList.remove('busy'); }
  if (armed()) { if (firing && !s.reloadAt && now >= s.nextShot && s.rounds) shoot(now); if (!s.rounds) reload(); }
  zoom += ((aiming ? 1.7 : 1) - zoom) * (1 - Math.exp(-dt * 14)); shake *= Math.exp(-dt * 9);
  const j = calm ? 0 : shake * 3.2; video.style.transform = `scale(${zoom * 1.03}) translate(${(Math.random() - .5) * j}px,${(Math.random() - .5) * j}px)`;
  s.spread *= Math.exp(-dt * 9); cross.style.setProperty('--s', 9 + s.spread + 'px'); cross.classList.toggle('on', armed() && !!target(now));
  text($('status'), quiet ? 'Your friend’s phone isn’t answering' : ''); overlay(now);
  world.draw(video, zoom); gun.draw(t, dt, { reload: s.reloadAt ? Math.max(.001, (now - s.reloadAt) / RELOAD) : 0, turn: world.turn, aiming: aiming ? 1 : 0 });
}
requestAnimationFrame(frame);

// ---- controls
function trigger(on) { firing = on; $('fire').classList.toggle('down', on); }
function aim(on) { aiming = on && !s?.reloadAt; $('aim').classList.toggle('down', aiming); cross.classList.toggle('aim', aiming); }
$('host').addEventListener('click', () => invite ? join() : host());
$('join').addEventListener('click', join);
$('cancel').addEventListener('click', () => leave());
$('quit').addEventListener('click', () => leave());
$('home').addEventListener('click', () => leave());
$('again').addEventListener('click', () => { sfx.unlock(); $('again').disabled = true; $('again').textContent = 'Waiting for your friend'; ready(); });
const press = (id, fn) => $(id).addEventListener('pointerdown', e => { e.preventDefault(); if (armed()) fn(e); });
press('reload', reload); press('aim', () => aim(!aiming));
press('fire', e => { try { $('fire').setPointerCapture(e.pointerId); } catch { /* pointer already gone */ } trigger(true); const now = performance.now(); if (!s.reloadAt && s.rounds && now >= s.nextShot) shoot(now); });
for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) $('fire').addEventListener(ev, () => trigger(false));
addEventListener('blur', () => trigger(false));
addEventListener('keydown', e => { if (!armed() || e.repeat) return; if (e.code === 'Space') { e.preventDefault(); trigger(true); } if (e.code === 'KeyR') reload(); if (e.code === 'KeyE') aim(!aiming); });
addEventListener('keyup', e => { if (e.code === 'Space') trigger(false); });
for (const ev of ['contextmenu', 'dblclick', 'gesturestart']) document.addEventListener(ev, e => e.preventDefault());
document.addEventListener('touchmove', e => e.preventDefault(), { passive: false });
