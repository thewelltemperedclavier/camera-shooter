import * as gun from './gun.js';
import * as sfx from './sound.js';
import * as eyes from './people.js';

// Rules, easy to change
const MAG = 30, SHOT_GAP = 110, RELOAD = 1700, BODY = 25, HEAD = 100, KILL_PTS = 100, HEAD_BONUS = 50, DOWN_FOR = 3000;

const $ = id => document.getElementById(id);
const video = $('cam'), cross = $('cross'), mark = $('mark'), feed = $('feed');
let stream = null, playing = false, rounds = MAG, points = 0, kills = 0;
let firing = false, nextShot = 0, reloadAt = 0, spread = 0, last = 0;

// ---- people detection loads while the menu is up
let loadText = 'Loading people detection';
eyes.load(p => { loadText = `Loading people detection ${p}%`; })
  .then(() => { loadText = ''; document.body.dataset.detection = 'ready'; })
  .catch(e => { console.error('people detection failed', e); loadText = 'People detection could not load. Reload the page to try again.'; });

// ---- camera
const HOME = $('msg').textContent;
const ownPage = window.top === window;      // hosted on its own, not inside Claude's viewer
const installed = navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
$('install').hidden = !ownPage || installed || !/iPhone|iPod/.test(navigator.userAgent);
async function start() {
  sfx.unlock();
  $('play').disabled = true;
  try {
    if (!navigator.mediaDevices?.getUserMedia) throw Object.assign(new Error(), { name: 'NotAllowedError' });
    stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } } });
    video.srcObject = stream; await video.play();
    stream.getVideoTracks()[0].addEventListener('ended', () => stop('The camera stopped. Tap to start it again.'));
    rounds = MAG; points = kills = 0; reloadAt = 0; firing = false; eyes.clear(); score(); ammo();
    playing = true; document.body.className = 'play'; gun.setPlaying(true);
  } catch (e) {
    stream?.getTracks().forEach(t => t.stop()); stream = null;
    $('msg').textContent = e.name === 'NotFoundError' ? 'No camera was found on this device.'
      : e.name === 'NotAllowedError' && ownPage ? 'The camera is blocked. Close the game, open it again and choose Allow when it asks.'
      : e.name === 'NotAllowedError' ? 'The camera is blocked here. If you just allowed it, tap Start camera again. Inside the Claude app it can’t work: copy this page’s link and open it in Safari.'
      : 'The camera could not start. Close other apps that are using it, then try again.';
  }
  $('play').disabled = false;
}
function stop(text = HOME) {
  stream?.getTracks().forEach(t => t.stop()); stream = null; video.srcObject = null;
  playing = firing = false; document.body.className = 'menu'; gun.setPlaying(false); $('msg').textContent = text;
}

// ---- shooting
const score = () => { $('pts').textContent = points; $('kills').textContent = kills + (kills === 1 ? ' kill' : ' kills'); };
const ammo = () => { $('rounds').textContent = rounds; $('ammo').classList.toggle('low', rounds <= 8); };
const pop = (el, ms, from) => el.animate([{ opacity: 1, transform: from }, { opacity: 1, transform: 'none', offset: .25 }, { opacity: 0, transform: 'none' }], ms);

function reload(now) {
  if (reloadAt || rounds === MAG) return;
  reloadAt = now; $('reload').classList.add('busy'); sfx.reload(RELOAD / 1000);
}
function shoot(now) {
  rounds--; ammo(); gun.shoot(); sfx.shot(); spread = Math.min(16, spread + 6);
  // The crosshair is the centre of the screen, and so the centre of the picture.
  const hit = eyes.strike(video.videoWidth / 2, video.videoHeight / 2, now);
  if (!hit) return;
  const { p, head } = hit;
  p.hp -= head ? HEAD : BODY;
  const killed = p.hp <= 0;
  mark.setAttribute('class', killed ? 'kill' : head ? 'head' : '');
  pop(mark, killed ? 500 : 220, 'scale(1.5)');
  if (killed) {
    const pts = KILL_PTS + (head ? HEAD_BONUS : 0);
    kills++; points += pts; p.hp = 0; p.downUntil = now + DOWN_FOR; score();
    feed.textContent = (head ? 'Headshot' : 'Kill') + ' +' + pts; pop(feed, 1300, 'translateY(10px)'); sfx.kill();
  } else sfx.hit();
}

// ---- boxes around people
const pool = new Map();
function drawPeople(now) {
  const vw = video.videoWidth, vh = video.videoHeight, W = video.clientWidth, H = video.clientHeight, k = Math.max(W / vw, H / vh);
  const ox = (W - vw * k) / 2, oy = (H - vh * k) / 2, live = new Set();
  for (const p of eyes.people) {
    if (p.hp <= 0 && p.downUntil < now) p.hp = 100;
    if (!eyes.visible(p, now)) continue;
    live.add(p.id);
    let el = pool.get(p.id);
    if (!el) { el = document.createElement('div'); el.append(document.createElement('u')); pool.set(p.id, el); $('boxes').append(el); }
    el.className = p.hp <= 0 ? 't dead' : 't';
    el.style.cssText = `transform:translate(${p.x * k + ox}px,${p.y * k + oy}px);width:${p.w * k}px;height:${p.h * k}px;--hp:${p.hp}%`;
  }
  for (const [id, el] of pool) if (!live.has(id)) { el.remove(); pool.delete(id); }
}

// ---- main loop
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(.05, (now - last) / 1000); last = now;
  if (playing) {
    try { eyes.look(video, now); } catch (e) { console.error(e); }
    if (reloadAt && now - reloadAt >= RELOAD) { reloadAt = 0; rounds = MAG; ammo(); $('reload').classList.remove('busy'); }
    if (firing && !reloadAt && now >= nextShot) { if (rounds) { nextShot = now + SHOT_GAP; shoot(now); } }
    if (!rounds) reload(now);
    spread *= Math.exp(-dt * 9);
    cross.style.setProperty('--s', 9 + spread + 'px');
    cross.classList.toggle('on', !!eyes.strike(video.videoWidth / 2, video.videoHeight / 2, now));
    $('status').textContent = loadText;
    drawPeople(now);
  }
  gun.draw(now / 1000, dt, reloadAt ? Math.max(.001, (now - reloadAt) / RELOAD) : 0);
}
requestAnimationFrame(frame);

// ---- controls
$('play').addEventListener('click', start);
$('quit').addEventListener('click', () => stop());
$('reload').addEventListener('pointerdown', e => { e.preventDefault(); reload(performance.now()); });
const trigger = on => { firing = on; $('fire').classList.toggle('down', on); };
$('fire').addEventListener('pointerdown', e => { e.preventDefault(); $('fire').setPointerCapture(e.pointerId); trigger(true);
  const now = performance.now(); if (playing && !reloadAt && rounds && now >= nextShot) { nextShot = now + SHOT_GAP; shoot(now); } });
for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) $('fire').addEventListener(ev, () => trigger(false));
addEventListener('blur', () => trigger(false));
addEventListener('keydown', e => { if (!playing || e.repeat) return; if (e.code === 'Space') { e.preventDefault(); trigger(true); } if (e.code === 'KeyR') reload(performance.now()); });
addEventListener('keyup', e => { if (e.code === 'Space') trigger(false); });
for (const ev of ['contextmenu', 'dblclick', 'gesturestart']) document.addEventListener(ev, e => e.preventDefault());
document.addEventListener('touchmove', e => e.preventDefault(), { passive: false });
