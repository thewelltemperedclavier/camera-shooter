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
import { nick } from './gates.js';
import { FIRE } from './zombies.js';
import { RULES as BOMBS } from './bomber.js';
import { ground } from './floor.js';
import * as battle from './battle.js';
import * as drops from './drops.js';
import * as cover from './cover.js';
import { LEVELS } from './levels.js';
import { ARMS, FREEZER } from './arms.js';
import { rack, take, isNew, news, look as lookAt, CARRY } from './rack.js';
import * as hole from './hole.js';
import * as blades from './blades.js';
import * as fire from './fire.js';
import * as wingman from './wingman.js';
import { purse, value, special, earn, found, canBuy, catchUp } from './upgrades.js';
import * as shop from './shop.js';
import { canvas, room, setRoom, loadRooms, stepRoom, lens, calm } from './scene.js';
import { loadEffects } from './effects.js';
import { loadMarks } from './marks.js';
import * as THREE from './vendor/three.module.js';

// ---- Rules for every level, easy to change. What differs from level to level is in levels.js, the guns are in arms.js, and what can be bought is in upgrades.js
const DOWN_FOR = 5000;                                       // ms before someone who went down can be hit again
const HURTS = { bolt: 14, burst: 3, core: 34, dart: 10, crawler: 16, rocket: 14, claw: 16, maul: 26, furnace: 35, blade: 24, cleave: 34, ram: 16, nip: 7, acid: 15, slug: 22, bomb: 28 };
const PTS = { person: 100, head: 150, drone: 75, bolt: 15, dart: 50, crawler: 100, rocket: 25, core: 20, heavy: 1500, zombie: 75, skull: 125, furnace: 150, brute: 900, limb: 10, ice: 35, cloaker: 200, alpha: 1200, splitter: 125, piece: 50, trick: 25, spitter: 150, acid: 40, warden: 225, plate: 25, bulwark: 250, bomber: 175, bomb: 50 }, SKULL = 1.3;      // SKULL: how much more a hit in the head does to a zombie than to a person
const CHAIN = 4, MAX_CHAIN = 5;                              // kills within 4 s of each other multiply, up to x5
const SLOW = { tempo: .35, rest: 20 };                       // slow motion (upgrades.js): how fast time goes in the room then, and how many seconds later it can happen again
const VEST = { wide: 2.6, speed: 6.5, hurts: 40, stuns: 2.4 };      // the shock vest: how far it reaches, how fast they are thrown back (real metres), what it does to them, and for how long they can't do anything, as many times the jerk in cold.js
const CLOSE = new Set(['claw', 'maul', 'blade', 'cleave', 'crawler', 'dart', 'nip', 'ram']), BLASTS = new Set(['rocket', 'core', 'furnace', 'acid', 'bomb', 'dart']);      // what the vest answers to, and what the blast suit helps against
const COINS = { least: 50, more: 10 };                       // what is in the coins that one of them leaves behind, and how much more with every round. What else they can leave behind is in drops.js
const MEDALS = [['Bronze', '#e59a62'], ['Silver', '#dfe5ea'], ['Gold', '#ffcf4a']];

const $ = id => document.getElementById(id), text = (el, v) => { if (el.textContent !== v) el.textContent = v; };
const video = $('cam'), feed = $('feed');
let stream = null, playing = false, last = 0, g = null;      // g: the round being played
let firing = false, aiming = false, zoom = 1, shake = 0, hurt = 0, revived = 0, shakeX = 0, shakeY = 0, low = false;      // low: the phone holds the game to 30 pictures a second
// The guns as the player's upgrades have made them.
const fit = () => { const more = value('mags'), quick = value('hands'), hit = value('rounds'); return ARMS.map((a, i) => ({ ...a, ...special(i) && a.special.with, mag: Math.round(a.mag * more), low: Math.round(a.low * more), reload: a.reload * quick, body: a.body * hit, head: a.head * hit, ...a.cold && { cold: a.cold * hit } })); };
// What the player has bought for themselves, as it counts in a round.
const kit = () => ({ arms: fit(), full: value('armor'), heal: value('stim'), spare: value('chance'), strikeOf: value('strike'), focus: value('focus'), vest: value('shock'), suit: value('suit') });
const fresh = (level, has = kit()) => ({ level, ...has, slow: 0, slowIn: 0, vestIn: 0, wing: false, safe: -1, going: false, t: 0, score: 0, health: has.full, hurtAt: -99, arm: rack.hand, next: rack.hand, stow: 1, spin: 0, heat: 0, ammo: has.arms.map(a => a.mag), nextShot: 0, shotAt: 0, reloadAt: 0, want: false, spread: 0, shots: 0, hits: 0, kills: 0, heads: 0, drones: 0, chain: 0, chainAt: -99, bestChain: 1, needs: has.strikeOf, toStrike: has.strikeOf, strike: false, beep: 5, flips: view.flips.count, old: best.get(level), top: false, paid: 0, coins: 0, found: 0, extra: [], calling: 0, taught: {} });      // level: which one, from 1. going: everything it needs is here. full: all of their health. strikeOf: kills that earn an airstrike, needs: and that earn the next one. spare: the health they get up with once, safe: until when nothing hurts them after that. focus: for how long time slows down, slow: how much of that is left, slowIn: seconds until it can happen again. vest: how long the shock vest takes to charge, vestIn: how long still. suit: how much of a blast gets through. wing: their own drone is here. old: the high score so far, top: it has been passed. paid: points that coins were paid for already, coins: how many, found: how many of them were lying about, extra: what else they were for. spin: how fast the barrels of the minigun turn, and heat: how hot they are, from 0 to 1. calling: until when large words are on their way

// ---- pictures and models load first, people detection while the start screen is up
let ready = false, arming = false, loadText = 'Loading people detection';      // arming: the player is picking a gun
const lit = () => { document.body.classList.toggle('lit', arming || cover.here); }, picture = () => cover.load().then(lit, e => console.warn('the main screen stays still', e)); picture();
// The pictures on the buttons. Kept here, so the phone has them at hand when the display first shows.
const faces = ['btn_guns-2', 'btn_rounds-2', 'btn_mags-2', 'btn_missile', 'btn_gifts', 'gear-2', 'coin', 'shop'].map(n => { const i = new Image(); i.src = `art/${n}.webp`; return i; });
const jobs = [loadRooms(), Promise.all(faces.map(i => i.decode())).catch(e => console.warn('some buttons have no picture', e)), document.fonts.load('700 40px "Barlow Condensed"').catch(() => {}), gun.load(rack.carried), world.load(), loadEffects(), loadMarks(), sfx.load().catch(e => console.warn('the sounds could not load', e)), sfx.loadShop().catch(e => console.warn('coins make no sound', e))]; let done = 0;
for (const j of jobs) j.then(() => { $('levels').style.setProperty('--v', ++done / jobs.length); }, () => {});
Promise.all(jobs).then(() => { view.fit(); setRoom('studio'); rehearse(); ready = true; for (const b of plays) b.disabled = false; showCoins(); $('mygun').hidden = $('kit').hidden = false; tellHome(); prepare().then(warm).catch(e => { console.warn('the levels could not load', e); if (!playing) { notice = 'The levels could not load. Check your connection, then tap to try again.'; tellHome(); } }); })
  .catch(e => { console.error('graphics failed', e); notice = 'The graphics could not load. Check your connection, then open the game again.'; tellHome(); });
let noPeople = false; eyes.load(p => { if (!noPeople) loadText = `Loading people detection ${p}%`; })
  .then(() => { loadText = ''; document.body.dataset.detection = 'ready'; })
  .catch(e => { console.error('people detection failed', e); noPeople = true; loadText = 'People detection could not load. The game works without it.'; })
  .then(() => { walls.loadKinds().catch(e => console.warn('surfaces are not told apart', e)); sfx.loadHits().catch(e => console.warn('all hits sound alike', e)); });      // what things are made of. The game does without until it is there, or if it can't be

// What every level needs on top of that: the program that measures rooms, the machines, their sounds. It comes while the start screen
// is up. Whoever taps before it is there waits for the rest with the camera on.
let got = 0, notice = '';      // got: how much of it is here, in percent. notice: something the player has to know
const tellHome = () => { $('msg').textContent = notice || (battle.state.loaded ? '' : ready ? `Loading, ${got}%. The first time it downloads 59 MB.` : 'Loading. The first time it downloads 59 MB.'); };
const prepare = () => battle.load([Promise.all([sfx.loadMore(), sfx.loadDead(), sfx.loadCold(), sfx.loadDark(), sfx.loadRounds(), sfx.loadGifts(), sfx.loadGuns(), sfx.loadSick(), sfx.loadGuards(), sfx.loadBought()]).catch(e => console.warn('some sounds could not load', e))], v => { got = v; tellHome(); }).then(tellHome);
// All of it drawn once out of sight, so that nothing stutters when it first comes.
let warmed = false; function warm() { if (warmed) return; warmed = true; const on = walls.shape.on; still(); walls.shape.on = true; battle.rehearse(true); film.present(true, performance.now(), .016, { rehearse: true, quiet: true }); battle.rehearse(false); walls.shape.on = on; }

// ---- high scores, kept on this phone. was: under which name it was kept when the level was another one
const kept = { get(k) { try { return localStorage.getItem(k); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch { /* private mode */ } } };
const best = { get: n => +kept.get(LEVELS[n - 1].best) || 0, round: n => +kept.get(LEVELS[n - 1].best + '-round') || 0, set(n, v, round) { kept.set(LEVELS[n - 1].best, v); if (round) kept.set(LEVELS[n - 1].best + '-round', round); } };
const won = { get(n) { const { best, was } = LEVELS[n - 1]; return !!(kept.get(best + '-won') || was && kept.get(was + '-won')); }, set(n) { kept.set(LEVELS[n - 1].best + '-won', '1'); } };
const num = n => n.toLocaleString('en-US');
const medalOf = (n, v) => MEDALS.filter((m, i) => v >= LEVELS[n - 1].medals[i]).pop();
// The levels one after the other, without the modes beside them. place: which step level n is, from 0, or -1. after: the level after it, or 0
const steps = LEVELS.map((l, i) => i + 1).filter(n => !LEVELS[n - 1].side), place = n => steps.indexOf(n), after = n => place(n) < 0 ? 0 : steps[place(n) + 1] ?? 0;
// The buttons of all of them, each with its high score and medal. The first level not won yet stands out.
function showBest() {
  const now = (steps.find(n => !won.get(n)) ?? steps.at(-1)) - 1;
  for (const [i, b] of plays.entries()) { const v = best.get(i + 1), r = v ? best.round(i + 1) : 0, m = medalOf(i + 1, v), e = b.lastElementChild; b.classList.toggle('now', i === now); e.textContent = v ? num(v) : ''; if (r) { const s = document.createElement('small'); s.textContent = 'round ' + r; e.append(s); } e.classList.toggle('won', !!m); if (m) e.style.setProperty('--c', m[1]); if (LEVELS[i].side) b.classList.toggle('scored', !!v); b.setAttribute('aria-label', `${LEVELS[i].side ? '' : `Level ${place(i + 1) + 1}, `}${LEVELS[i].name}. ${LEVELS[i].note}.${v ? ` High score ${num(v)}${r ? ` in round ${r}` : ''}${m ? `, ${m[0].toLowerCase()} medal` : ''}.` : ''}`); }
}

// ---- coins and upgrades
catchUp(LEVELS.map((l, i) => { const v = Math.max(best.get(i + 1), l.was ? +kept.get(l.was) || 0 : 0); return [i + 1, v, won.get(i + 1), l.medals.filter(m => v >= m).length]; }));
const showCoins = () => { text($('kit').querySelector('span'), num(purse.coins)); $('upgrades').lastElementChild.hidden = !canBuy(); };
const toShop = how => { sfx.unlock(); shop.open(sfx, { ...how, then() { showCoins(); drawn = null; cover.forget(); how?.then?.(); } }); }; for (const id of ['kit', 'upgrades']) $(id).addEventListener('click', () => { sfx.unlock(); sfx.dry(); toShop(); });

// ---- the guns: which six to carry and which one to start with, and the buttons to change while playing. A button has its place, the gun there changes.
const put = (box, act) => { const b = document.createElement('button'); b.innerHTML = '<i class="gunpic"></i><b></b>'; $(box).append(b); act(b); return b; }, face = (b, i) => { b.dataset.gun = i; b.setAttribute('aria-label', ARMS[i].name); b.firstElementChild.style.setProperty('--g', i); };
const onRack = ARMS.map((a, i) => put(i < CARRY ? 'carried' : 'rest', b => b.addEventListener('click', () => pick(b)))), onScreen = Array.from({ length: CARRY }, (_, i) => put('guns', b => b.addEventListener('pointerdown', e => { e.preventDefault(); if (playing) change(rack.carried[i]); })));
function showGuns() {
  const i = rack.hand, all = [...rack.carried, ...rack.rest]; for (const [k, b] of onRack.entries()) { face(b, all[k]); text(b.lastElementChild, ARMS[all[k]].name); b.setAttribute('aria-pressed', all[k] === i); b.classList.toggle('new', isNew(all[k])); } for (const [k, b] of onScreen.entries()) face(b, rack.carried[k]);
  text($('gunname'), ARMS[i].name); text($('gunplus'), special(i) ? ARMS[i].special.name : ''); text($('gunnote'), special(i) ? ARMS[i].special.says : ARMS[i].note); const e = $('mygun'), n = news(); e.firstElementChild.style.setProperty('--g', i); text(e.children[1], ARMS[i].name); text(e.lastElementChild, n ? n > 1 ? `${n} new guns` : 'A new gun' : 'Change guns'); 
}
// A gun from the rack changes places with the one in hand, and both can be seen doing that.
function pick(b) {
  const i = +b.dataset.gun, old = onRack[rack.carried.indexOf(rack.hand)]; if (i === rack.hand && !isNew(i)) return; lookAt(i); const swapped = take(i); showGuns(); sfx.unlock(); sfx.raise(i); if (swapped) gun.stock(rack.carried, inHand); else inHand(); if (!swapped || calm) return;
  const x = b.getBoundingClientRect(), y = old.getBoundingClientRect(), up = view.size.upright, dx = up ? x.top - y.top : x.left - y.left, dy = up ? y.left - x.left : x.top - y.top; for (const [e, k] of [[old, 1], [b, -1]]) e.animate([{ transform: `translate(${dx * k}px, ${dy * k}px)` }, { transform: 'none' }], { duration: 260, easing: 'cubic-bezier(.2,.8,.3,1)' });
}
const inHand = () => gun.show(rack.hand, fit()[rack.hand].mag); showGuns();
function armory(on) { arming = on; document.body.classList.toggle('arming', on); $('armory').hidden = !on; cover.forget(); drawn = null; if (on) { setRoom('studio'); lookAt(rack.hand); inHand(); } showGuns(); lit(); }
$('mygun').addEventListener('click', () => { sfx.unlock(); sfx.raise(rack.hand); armory(true); }); $('armed').addEventListener('click', () => { sfx.unlock(); sfx.dry(); armory(false); });

// ---- whether they come from in front of the player only, or from all round
function around(half, quiet) { view.field.half = half; document.querySelectorAll('#field button').forEach(b => b.setAttribute('aria-pressed', !!b.dataset.half === half)); if (!quiet) try { localStorage.setItem('camera-shooter-half', half ? '1' : ''); } catch { /* private mode */ } }
document.querySelectorAll('#field button').forEach(b => b.addEventListener('click', () => { sfx.unlock(); sfx.dry(); around(!!b.dataset.half); })); { let half = false; try { half = !!localStorage.getItem('camera-shooter-half'); } catch { /* private mode */ } around(half, true); }

// ---- starting and stopping
const ownPage = window.top === window;      // hosted on its own, not inside Claude's viewer
const phone = /iPhone|iPod/.test(navigator.userAgent), hand = matchMedia('(pointer: coarse)').matches;
// One tip at a time. The page only lies on its side when the phone's portrait lock is off, and then the phone flips it as the player moves.
function tip() { const w = ownPage && phone && !view.installed ? 'To play full screen, tap Share, then Add to Home Screen, and open it from there.' : hand && (view.flips.count || !view.size.upright) ? 'Turn on portrait lock on your phone, so the picture can’t flip while you play.' : ''; $('tip').hidden = !w; text($('tip').lastElementChild, w); }
const show = name => { document.body.classList.remove('menu', 'play', 'over'); document.body.classList.add(name); };
const plays = LEVELS.map((l, i) => { const b = document.createElement('button'); b.className = l.side ? 'mode' : 'level'; b.dataset.n = i + 1; b.disabled = true; b.innerHTML = `${l.side ? '' : `<i>${place(i + 1) + 1}</i>`}<span><b>${l.name}</b><small>${l.note}</small></span><em></em>`; if (l.side) b.style.setProperty('--pic', `url(art/mode_${l.side}.webp)`); $(l.side ? 'modes' : 'levels').append(b); b.addEventListener('click', () => start(i + 1)); return b; }); showBest(); tellHome();      // a button for each of them

async function start(level = 1) {
  sfx.unlock(); for (const b of plays) b.disabled = true;
  try {
    await view.askMotion();
    if (!navigator.mediaDevices?.getUserMedia) throw Object.assign(new Error(), { name: 'NotAllowedError' });
    stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } } });
    video.srcObject = stream; await video.play(); film.watch(video); stayAwake();
    stream.getVideoTracks()[0].addEventListener('ended', () => { const words = 'The camera stopped'; if (!playing || !g.t) { stop(words + '. Tap to start it again.'); return; } stream = null; finish(false, words); });
    begin(level);
  } catch (e) {
    console.warn(e); stream?.getTracks().forEach(t => t.stop()); stream = null;
    notice = e.name === 'NotFoundError' ? 'No camera was found on this device.'
      : e.name === 'NotAllowedError' && ownPage ? 'The camera is blocked. Close the game, open it again and choose Allow when it asks.'
      : e.name === 'NotAllowedError' ? 'The camera is blocked here. If you just allowed it, tap the level again. Inside the Claude app it can’t work: copy this page’s link and open it in Safari.'
      : 'The camera could not start. Close other apps that are using it, then try again.'; tellHome();
  }
  for (const b of plays) b.disabled = false;
}
let awake = null; async function stayAwake() { try { awake ??= await navigator.wakeLock?.request('screen') ?? null; awake?.addEventListener('release', () => { awake = null; }); } catch { /* the phone decides */ } }
document.addEventListener('visibilitychange', () => { if (!playing) return; if (document.hidden) pause(true); else stayAwake(); });
// again: another round in the same room
function begin(level = 1, again = false) {
  battle.end(); normal(); g = fresh(level); eyes.clear(); world.reset(); film.forgetVideo(); film.goo(0); hud.clear(); view.restart(); room.known = false; firing = false; aim(false); hurt = revived = 0; playing = true; pause(false); notice = ''; gun.use(g.arm); gun.setPlaying(true); show('play'); cover.leave(); drawn = null; $('goal').className = ''; text($('goal'), g.old ? 'High score ' + num(g.old) : ''); view.fit(); resize(); equip(); score(); strikeGauge(); ran.time = ran.count = 0; sfx.begin();
  const mine = g, L = LEVELS[level - 1], go = () => { if (g !== mine || !playing) return; warm(); g.going = true; battle.begin(L, events, say, again); };
  (battle.state.loaded ? Promise.resolve() : prepare()).then(() => battle.fetch(L)).then(go).catch(e => { console.error('the level could not load', e); if (g === mine && playing) stop('The level could not load. Check your connection, then try again.'); });
}
// What the display needs to know about the upgrades.
// The player's own drone. Its pictures may not be at hand when it was bought in the middle of a game.
function bringWing() { const mine = g, n = value('wingman'); g.wing = true; if (n) battle.fetch(LEVELS[g.level - 1]).then(() => { if (g === mine && playing) wingman.come(n); }).catch(e => console.warn('the wingman stays at home', e)); }
function equip() { $('hp').style.width = g.full * .9 - 3 + 'px'; battle.state.lamp = value('light'); battle.state.more = value('scavenge'); battle.state.wing = value('wingman') > 0; $('vest').hidden = !g.vest; charged(); display.full = g.full; display.mags = g.arms.map(a => a.mag); world.force.chains = !!g.arms[FREEZER].chains; $('spare').hidden = !g.spare; hud.layout(); ammo(); guns(); health(); }
function stop(words = '') {
  if (playing && g.t) keepBest(); pause(false); stream?.getTracks().forEach(t => t.stop()); stream = null; video.srcObject = null;
  playing = firing = false; normal(); battle.end(); sfx.hush(true); film.forgetVideo(); view.keepLens(); awake?.release(); show('menu'); picture(); lit(); gun.setPlaying(false); inHand(); world.reset(); setRoom('studio'); notice = words; tellHome(); showBest(); showCoins(); tip(); if (W) gun.resize(W, H);
}
function keepBest() { const was = best.get(g.level), at = LEVELS[g.level - 1].rounds ? battle.state.wave : 0; if (g.score > was || g.score === was && g.score && at > best.round(g.level)) best.set(g.level, g.score, at); }
// Coins for what was scored since they were last paid.
const medalsAt = v => LEVELS[g.level - 1].medals.filter(m => v >= m).length;
function pay(cleared) { const got = earn(g.level, g.score - g.paid, cleared, medalsAt(g.score), LEVELS[g.level - 1].first); g.paid = g.score; g.coins += got.sum; g.extra.push(...got.extra); showCoins(); }
// The round is over, and this is how it went. ended: who or what ended it, if it wasn't an enemy or the last of them
function finish(alive, ended = '') {
  playing = firing = false; normal(); pause(false); aim(false); view.keepLens(); const n = g.level, L = LEVELS[n - 1], at = battle.state.wave, old = g.old, boss = battle.state.bossDown ? battle.state.boss.name : ''; if (alive) { g.score += L.survive; won.set(n); } keepBest();
  const list = MEDALS.map(([name, colour], i) => [name, L.medals[i], colour]), record = g.score > old, medal = list[medalsAt(g.score) - 1], next = list[medalsAt(g.score)], top = Math.max(list[2][1], L.rounds ? old : 0), where = !at ? '' : L.rounds ? ` in round ${at}` : ` in wave ${at} of ${L.waves.length}`;
  $('verdict').textContent = boss ? `${boss} destroyed. ${L.name} cleared` : alive ? L.won : ended || where ? (ended || 'They got you') + where : 'You were taken out';
  $('medal').textContent = [medal ? medal[0] + ' medal' : '', record && old ? 'New high score' : '', next ? `${num(next[1] - g.score)} points to ${next[0].toLowerCase()}` : record ? '' : `${num(old - g.score)} points to your high score`].filter(Boolean).join('. ');
  $('medal').style.color = medal ? medal[2] : '';
  $('track').querySelectorAll('span').forEach(e => e.remove()); const marks = [...list, ...L.rounds && old ? [['High score', old, '#fff']] : []].map(([n, at, c], i) => { const e = document.createElement('span'); e.dataset.n = n; e.className = i > 2 ? 'high' : ''; e.style.cssText = `left:${at / top * 100}%;--c:${c}`; $('track').append(e); return [e, at]; }); $('track').classList.toggle('two', marks.length > 3);      // their names are put in place below, once they have a width
  pay(alive); if (g.found) g.extra.push(`${num(g.found)} picked up`); const coins = $('earned'); coins.children[1].textContent = '+' + num(g.coins); coins.children[2].textContent = g.extra.length ? 'with ' + g.extra.join(' and ') : ''; coins.classList.remove('in'); coins.hidden = !g.coins;
  const t0 = performance.now(), long = calm ? 1 : Math.min(1400, 500 + g.score * .25), final = g.score;      // the score runs up, and medals light as it passes them
  const count = () => { const k = Math.min(1, (performance.now() - t0) / long), v = Math.round(final * (1 - (1 - k) ** 3)); $('final').textContent = num(v); $('fillbar').style.transform = `scaleX(${Math.min(1, v / top)})`; for (const [e, at] of marks) e.classList.toggle('won', v >= at); if (!document.body.classList.contains('over')) return; if (k < 1) requestAnimationFrame(count); else if (g.coins) { coins.classList.add('in'); sfx.coins(g.coins); } };
  $('stats').replaceChildren(...[L.rounds ? ['Round', at] : ['People', g.kills - g.drones], ['Headshots', g.heads], [L.foes, g.drones], ['Accuracy', (g.shots ? Math.min(100, Math.round(g.hits / g.shots * 100)) : 0) + '%'], ['Best streak', '×' + g.bestChain], L.rounds ? ['Time', clock(g.t)] : ['Survival', alive ? '+' + num(L.survive) : '0']].map(([k, v]) => { const d = document.createElement('div'), a = document.createElement('dt'), b = document.createElement('dd'); a.textContent = k; b.textContent = v; d.append(a, b); return d; }));
  const onward = alive && after(n); $('next').hidden = !onward; if (onward) $('next').textContent = 'Next: ' + LEVELS[onward - 1].name; $('next').classList.toggle('big', alive); $('again').classList.toggle('big', !alive || !onward);
  const wait = ['again', 'next', 'upgrades', 'home'].map($); for (const b of wait) b.disabled = true; setTimeout(() => { for (const b of wait) b.disabled = false; }, 700);    // so a finger still on Fire doesn't skip the result
  $('ran').textContent = ran.time > 5 ? `Ran at ${Math.round(ran.count / ran.time)} pictures a second.${low ? ' Your phone is holding it to 30, which Low Power Mode does. Turn that off for smooth play.' : ''}${view.flips.count > g.flips ? ' Your phone flipped the picture because its portrait lock is off.' : ''}${view.size.gap ? ` Your phone leaves ${view.size.gap} of ${view.size.w + view.size.gap} points empty at one end.` : ''}` : '';
  show('over'); let last = null, end = -99; const wide = $('track').clientWidth; for (const [e, v] of marks) { const x = v / top * wide, w = e.dataset.n.length * 8.4, start = x < w; e.classList.toggle('start', start); if (e.className.includes('high')) continue; if (last && (start ? x : x - w) < end + 7) last.classList.add('mute'); last = e; end = start ? x + w : x; }      // where two names would overlap, the better medal keeps its name
  count(); battle.end(); sfx.hush(); alive || L.rounds && record && old ? sfx.win() : sfx.lose();
}

// ---- pausing: the button does it, leaving the game for another app, and the upgrades in the middle of a run
let paused = 0;      // since when, or 0
function hold(on) {
  if (on === !!paused) return; const now = performance.now(), moves = $('hud').getAnimations?.({ subtree: true }) ?? []; if (on) { paused = now; trigger(false); for (const m of moves) m.pause(); return; }
  for (const k of ['nextShot', 'shotAt', 'reloadAt']) if (g[k]) g[k] += now - paused; paused = 0; last = now; for (const m of moves) if (m.playState === 'paused') m.play(); if (video.paused && stream) video.play().catch(() => {});
}
function pause(on) {
  if (on && (!playing || paused)) return; if (on) { const at = battle.state.wave, L = LEVELS[g.level - 1]; $('held').textContent = at ? `Paused in ${L.rounds ? 'round' : 'wave'} ${at}` : 'Paused'; $('sofar').textContent = num(g.score); $('end').textContent = g.t ? 'End the game' : 'Back to start'; }
  document.body.classList.toggle('paused', on); hold(on); sfx.hold(on);
}
// The sun is up: everything is full again, what has been earned can be spent, and that counts at once.
function restUp(next) {
  const ready = () => { Object.assign(g, kit()); g.ammo = g.arms.map(a => a.mag); g.health = g.full; g.vestIn = 0; equip(); if (g.wing) bringWing(); };
  for (const d of drops.sweep('coin')) claim(d); pay(true); ready(); if (!canBuy()) return; hold(true); toShop({ title: 'Pick an upgrade', done: 'Start round ' + next, then() { hold(false); ready(); } });
}

// ---- on-screen numbers. These change now and then; what moves all the time is in hud.js.
const clock = t => `${Math.floor(Math.max(0, t) / 60)}:${String(Math.floor(Math.max(0, t) % 60)).padStart(2, '0')}`;
function score() {
  text($('pts'), num(g.score)); if (g.top || !g.old || g.score <= g.old) return; g.top = true; text($('goal'), 'New high score'); $('goal').className = 'top'; sfx.record(); if (!calm) $('goal').animate([{ transform: 'scale(1.9)', color: '#fff' }, { transform: 'none' }], { duration: 520, easing: 'cubic-bezier(.2,.8,.3,1)' });
}
const arm = () => g.arms[g.arm], ammo = () => { const a = arm(), n = g.ammo[g.arm]; $('reload').classList.toggle('need', n <= a.low && !g.reloadAt); gun.showAmmo(n, a.mag); };
const guns = () => { $('hud').style.setProperty('--g', g.next); for (const [k, b] of onScreen.entries()) { const i = rack.carried[k]; b.setAttribute('aria-pressed', i === g.next); text(b.lastElementChild, String(g.ammo[i])); b.classList.toggle('out', !g.ammo[i]); } };
const health = () => { const h = Math.max(0, g.health); text($('hpnum'), String(Math.ceil(h))); $('vital').classList.toggle('low', h < 35); };
const strikeGauge = () => { $('strike').disabled = !g.strike; };
const charged = () => { const k = g.vest ? 1 - Math.max(0, g.vestIn) / g.vest : 0, v = k.toFixed(2), e = $('vest'); if (e.dataset.k === v) return; e.dataset.k = v; e.style.setProperty('--k', v); e.classList.toggle('full', k === 1); };      // how far the shock vest is charged again
const pop = (el, ms, from) => el.animate([{ opacity: 1, transform: from }, { opacity: 1, transform: 'none', offset: .14 }, { opacity: 1, transform: 'none', offset: .7 }, { opacity: 0, transform: 'none' }], ms);
const say = (words, ms = 1200, pts = '') => { $('feedpts').textContent = pts; $('feedtext').textContent = words; pop(feed, ms, calm ? 'none' : pts ? 'scale(1.35)' : 'translateY(10px)'); };
// Large words in the middle, for a new round and for the sunrise. Those of a round shrink into their place at the top.
const call = (words, more = '', up = false) => { const e = $('call'); e.firstElementChild.textContent = words; e.lastElementChild.textContent = more; const still = { opacity: 1, transform: 'none' }; e.animate(calm ? [still, { ...still, offset: .8 }, { opacity: 0, transform: 'none' }] : [{ opacity: 0, transform: 'scale(1.18)' }, { ...still, offset: .12, easing: 'linear' }, { ...still, offset: .7, easing: 'cubic-bezier(.6,0,.3,1)' }, { opacity: up ? 1 : 0, transform: up ? 'translateY(calc(-1 * var(--up))) scale(.4)' : 'none' }], up ? 1900 : 2600); if (up) { g.calling = g.t + 1.85; if (more) e.lastElementChild.animate([{ opacity: 1 }, { opacity: 1, offset: .62 }, { opacity: 0, offset: .74 }, { opacity: 0 }], 1900); } };
let bar = null;      // the one below the streak, which runs out with it
const chain = () => { $('chain').classList.toggle('on', g.chain > 1); text($('chain').firstElementChild, '×' + g.chain); if (g.chain > 1) { bar = $('chain').lastElementChild.animate([{ transform: 'none' }, { transform: 'scaleX(0)' }], { duration: CHAIN * 1000, fill: 'forwards' }); bar.playbackRate = tempo; } };

const needs = () => g.strikeOf + (LEVELS[g.level - 1].rounds ? Math.max(0, battle.state.wave - 3) : 0);      // kills until the next airstrike. As rounds fill up, it takes more: about one a round
const worth = pts => drops.on.twice > 0 ? pts * 2 : pts;
let trick = '';      // set while something is destroyed by a blade that has bounced, by fire and the like: what is said then, and there are points for it
const MATE = 'Wingman', VESTED = 'Shock vest', HELP = new Set([MATE, VESTED]);      // these are only said
// ---- slow motion: for a moment time goes slowly for everything in the room, but not for the player and the gun
let tempo = 1, roomTime = 0;      // how fast it goes, and the room's own clock in seconds
function slowDown() { g.slow = g.focus; g.slowIn = SLOW.rest; sfx.slow(true); if (!calm) film.wave(new THREE.Vector3(0, 0, -3).applyQuaternion(view.look), 1.5); }
function pass(dt) {      // how much time goes by in the room in one picture
  if (g.slow > 0 && (g.slow -= dt) <= 0) sfx.slow(false); const to = g.slow > 0 ? SLOW.tempo : 1, was = tempo; tempo = Math.abs(to - tempo) < .012 ? to : tempo + (to - tempo) * (1 - Math.exp(-dt * (to < 1 ? 11 : 4.5))); if (tempo !== was) { if (bar?.playState === 'running') bar.playbackRate = tempo; film.mood.slow = (1 - tempo) / (1 - SLOW.tempo); film.mood.tempo = world.force.tempo = tempo; } dt *= tempo; roomTime += dt; return dt;
}
function normal() { tempo = film.mood.tempo = world.force.tempo = 1; film.mood.slow = 0; sfx.slow(false); }
function killed(kind, words, more = 0) {
  if (trick) { words = trick; if (!HELP.has(trick)) more += PTS.trick; }
  g.chain = g.t - g.chainAt < CHAIN ? Math.min(MAX_CHAIN, g.chain + 1) : 1; g.chainAt = g.t; g.bestChain = Math.max(g.bestChain, g.chain); if (g.focus && g.chain === MAX_CHAIN && g.slow <= 0 && g.slowIn <= 0 && !battle.state.over) slowDown();
  const pts = worth((PTS[kind] + more) * g.chain); g.kills++; g.score += pts; score(); chain(); say(g.chain > 1 ? `${words} ×${g.chain}` : words, 1200, '+' + pts);
  if (!g.strike && --g.toStrike <= 0) { g.strike = true; g.needs = g.toStrike = needs(); sfx.ready(); } strikeGauge();
}

// ---- shooting
const from = new THREE.Vector3(), way = new THREE.Vector3(), aimed = { out: null, body: null, far: 0, open: false, mine: false };
// What is under the crosshair now, or ox to the right of it and oy above it at 1 m. The real walls and furniture stop shots, unless
// there is a hole or something that can be seen before them. The player's own legs stop nothing, and nothing is left on them (`mine`).
function under(now, ox = 0, oy = 0) {
  const a = aimed; a.open = false; a.mine = eyes.isSelf(now, ox, oy); let stop = 1e9; way.set(ox, oy, -1).applyQuaternion(view.look).normalize(); if (walls.shape.on) { a.open = breach.through(way); if (!a.open) stop = walls.reach(way); }
  a.out = world.strike(way); a.body = a.out && !(walls.shape.on && a.out.dist > film.cutout.dist) ? null : eyes.strike(now, ox, oy); if (a.body) a.out = null; a.far = a.out ? a.out.dist : a.body ? film.cutout.dist : walls.shape.on ? Math.min(60, stop) : 4.2; return a;
}
function reload() { const a = arm(); g.want = false; if (g.reloadAt || g.next !== g.arm || g.stow > .3 || g.ammo[g.arm] === a.mag) return; g.dry = !g.ammo[g.arm]; g.reloadAt = last; aim(false); ammo(); sfx.reload(g.arm, a.reload / 1000); }
// Changes to another gun. The one in hand goes down first; each keeps the rounds it had.
let told = false; try { told = !!localStorage.getItem('camera-shooter-changed'); } catch { /* private mode */ }
function change(i) {
  if (!playing || paused || i === g.next) return; if (!told) { told = true; try { localStorage.setItem('camera-shooter-changed', '1'); } catch { /* private mode */ } } if (g.reloadAt) { g.reloadAt = 0; g.dry = false; } aim(false); g.want = false; sfx.change(); g.next = i; guns(); ammo();
}
function handle(dt) {
  if (g.next !== g.arm) { g.stow = Math.min(1, g.stow + dt / .17); if (g.stow === 1) { g.arm = g.next; g.nextShot = g.spin = 0; gun.use(g.arm); ammo(); guns(); sfx.raise(g.arm); } } else if (g.stow > 0) g.stow = Math.max(0, g.stow - dt / .27);
}
const turning = () => firing && !g.reloadAt && g.ammo[g.arm] > 0 && g.next === g.arm && g.stow < .25;      // is the minigun told to run?
const ready_ = now => now >= g.nextShot && (!arm().spins || g.spin >= 1) && g.ammo[g.arm] > 0 && !g.reloadAt && g.next === g.arm && g.stow < .25;
// What one bullet, pellet or beam does to what it meets. How it went: 1 glanced off, 2 hit, 3 a head or the core, 4 destroyed.
function wound(now, { out, body, far }, hurts, head, dir = null, quiet = false) {
  if (out) {
    const at = out.foe ? out.foe.pos : out.bolt.position, flesh = out.foe?.kind === 'zombie', skull = !!out.foe?.main && out.part === 'head', plate = !!out.foe?.plate?.[out.part]?.on, dead = world.hit(out, skull ? head * SKULL : hurts, dir, quiet), field = out.part === 'field', weak = out.part === 'shield' || field && !dead || plate && !dead && out.how !== 'through', core = out.part === 'core' || skull; if (!quiet) field ? sfx.more.shielded(at) : plate ? sfx.more.rings(at, out.part) : flesh ? sfx.more.flesh(at, skull) : out.foe ? sfx.metal(at, weak) : out.bolt.pop ? 0 : sfx.fizz(at); if (out.part === 'core') { g.score += Math.round(PTS.core * hurts / 25); score(); }
    if (dead && out.foe) down(out.foe, skull); else if (dead) { const { what, pop } = out.bolt, pts = worth(what === 'bomb' ? PTS.bomb : pop ? PTS.acid : PTS.bolt); g.score += pts; score(); if (pop) say(what === 'bomb' ? 'Bomb shot' : 'Out of the air', 1200, '+' + pts); } return dead ? 4 : core ? 3 : weak ? 1 : 2;
  }
  const { p } = body; if (p.hp <= 0) return 0; p.hp -= body.head ? head : hurts; if (!quiet) { world.impact(true, far, dir); film.hitPerson(.5, .5, body.head); } if (p.hp > 0) return body.head ? 3 : 2; fell(p, now, body.head); return 4;
}
const land = at => sfx.wall(at, world.landed);      // the sound of a shot that hit something real
const board = (far, dir = way) => { const at = nick(dir, far); if (at) sfx.wall(at, 'boards'); };      // and of one that goes out through a boarded window
function fell(p, now, head) { p.hp = 0; p.downUntil = now + DOWN_FOR; if (head) g.heads++; killed(head ? 'head' : 'person', head ? 'Headshot' : 'Down'); }
const ahead = new THREE.Vector3(), HOT = { color: [13, 2.6, .5], wide: .017, long: 3.2 }, RED = { color: [11, 2.1, .35], wide: .013, long: 3 };      // HOT: what shots look like while every hit kills, RED: those of glowing barrels
const MARK = ['', 'weak', '', 'head', 'kill'], tell = (best, counts = true) => { if (!best) return; if (counts) g.hits++; hud.hitMark(MARK[best]); if (best > 1) sfx.mark(best === 2 ? '' : MARK[best]); };
function shoot(now) {
  const a = arm(), gift = drops.aimed(ahead.set(0, 0, -1).applyQuaternion(view.look)); g.shotAt = now; g.nextShot = (a.spins ? Math.max(g.nextShot, now - 17) : now) + a.gap; g.ammo[g.arm]--; g.shots++; ammo(); gun.shoot(); sfx.shot(g.arm); g.spread = Math.min(16, g.spread + a.open[aiming ? 1 : 0]); shake = Math.min(Math.max(1, a.shake), shake + a.shake); gun.muzzleAt(from); if (gift) { g.hits++; claim(gift); }
  if (a.pellets) scatter(now, a); else if (a.pierces) pierce(now, a); else if (a.speed) lob(now, a); else if (a.jumps) zap(now, a); else if (a.cold) freeze(now, a); else if (a.hole || a.blade) { const u = under(now); (a.hole ? hole : blades).send(from, way, u.far, a, u.body ? film.cutout.dist : 0); } else {
    // The shots of the minigun stray a little, and only every second one is heard and leaves a mark: there are 18 in a second.
    const r = a.loose ? a.loose[aiming ? 1 : 0] * Math.sqrt(Math.random()) : 0, w = Math.random() * 6.283, u = under(now, Math.cos(w) * r, Math.sin(w) * r), dir = r ? way.clone() : null, light = a.loose && g.shots % 2, k = 1 + (a.hotter ?? 0) * g.heat, on = a.through && u.out?.foe; if (!on) world.shotFrom(from, u.far, dir ?? u.out?.dir, drops.on.hot > 0 ? HOT : g.heat > .4 && a.heats ? RED : undefined); if (u.open && !light) board(u.far, dir ?? way);
    if (on) tell(onward(now, a, { ...u }, wound(now, u, a.body, a.head), (u.out.dir ?? way).clone())); else if (u.out || u.body) tell(wound(now, u, a.body * k, a.head * k, dir, light)); else if (!u.open && !u.mine && !light && !eyes.downAt(now)) land(world.impact(false, u.far, dir, dir ? .85 : 1));
  }
}
// The rifle's special: a shot goes on through whoever it hits to those behind, each time with less force, and into the wall at the end.
const KEEN = { color: [9, 7.4, 5.6], wide: .015, long: 4.5 };      // what such shots look like
function onward(now, a, { out, open, far }, how, dir) {
  const stop = open ? 40 : walls.shape.on ? walls.reach(dir) : 9, next = how === 1 ? [] : world.inLine(dir).filter(o => o.foe !== out.foe && o.dist > far && o.dist < stop).slice(0, a.through); let k = 1, end = how === 1 ? far : stop, best = how;
  for (const o of next) { k *= a.keeps; o.how = ''; const h = wound(now, { out: o, far: o.dist }, a.body * k, a.head * k, dir, true); best = Math.max(best, h); if (h === 1) { end = o.dist; break; } }
  world.shotFrom(from, end, dir, drops.on.hot > 0 ? HOT : KEEN); if (end === stop) { if (open) board(60, dir); else if (!eyes.downAt(now)) world.impact(false, stop, dir, .7); } return best;
}
// The shotgun: a handful of pellets, each on its own way. They lose force with distance.
const coneOf = a => a.cone[aiming ? 1 : 0] * (walls.shape.on ? .74 : 1);
function scatter(now, a) {
  const wide = coneOf(a), turn = Math.random() * 6.28, dir = new THREE.Vector3(); let best = 0, marks = 0, walls_ = 0, deep = 0; const met = a.burns ? new Map() : null; if (met) fire.breath(from, ahead);
  for (let i = 0; i < a.pellets; i++) {
    const r = wide * Math.sqrt(i / (a.pellets - .5)) * (.9 + Math.random() * .2), t = turn + i * 2.39996, u = under(now, Math.cos(t) * r, Math.sin(t) * r); dir.copy(way); if (u.out || u.body) deep = Math.max(deep, u.far); else if (!walls.shape.on && deep) u.far = Math.max(u.far, deep + 1.2); world.shotFrom(from, u.far, dir, { wide: .006, long: met ? 1.7 : 1.1, color: drops.on.hot > 0 ? HOT.color : met ? [10, 2.9, .5] : [7, 3.8, 1.3] });
    if (u.out || u.body) { const k = Math.max(.4, Math.min(1, 1 - (u.far / walls.span() - a.near) * .12)); const f = u.out?.foe, how = wound(now, u, a.body * k, a.head * k, dir, marks++ > 2); best = Math.max(best, how); if (met && f && how > 1) met.set(f, (met.get(f) ?? 0) + 1); if (u.open && marks < 3) board(u.far, dir); } else if (u.open) { if (walls_++ < 3) board(60, dir); } else if (!u.open && !u.mine && !eyes.downAt(now)) { const at = world.impact(false, u.far, dir, .62); if (walls_++ < 2) land(at); if (met && i % 3 === 0) fire.spot(dir, u.far); }
  }
  if (met) for (const [f, n] of met) if (fire.light(f, a.burns * Math.min(1, .4 + n * .15))) sfx.more.ignites?.(f.pos); tell(best);
}
// The rail gun: through everything in line, and through the furniture it hides behind.
function pierce(now, a) {
  const u = under(now), open = u.open || u.mine, dir = way.clone(), stop = walls.shape.on ? open ? 40 : walls.reach(dir) : 4.2, list = world.inLine(dir), body = eyes.strike(now), marks = []; let best = 0, end = walls.shape.on ? stop : 9;
  for (const out of list) { const how = wound(now, { out, far: out.dist }, a.body, a.head, dir, marks.length > 3); best = Math.max(best, how); if (how < 4) marks.push(out.dist); end = Math.max(end, out.dist); } if (body) best = Math.max(best, wound(now, { body, far: film.cutout.dist }, a.body, a.head, dir));
  if (!open && !eyes.downAt(now) && (walls.shape.on || !best)) { land(world.impact(false, stop, dir, 1.35, 1)); marks.push(stop); if (!walls.shape.on) end = stop; } if (u.open) board(60, dir); world.rail(from, end, dir, marks, aiming ? .55 : 1);
  if (a.banks && !open && walls.shape.on) { const list = world.bank(dir.clone().multiplyScalar(stop), dir); trick = 'Ricochet'; for (const [i, out] of list.entries()) best = Math.max(best, wound(now, { out, far: out.dist }, a.body * a.banks, a.head * a.banks, out.dir, i > 1)); trick = ''; if (list.length) sfx.more.pings?.(list[0].foe.pos); } tell(best);
}
// The arc gun: lightning to whoever is nearest to the crosshair, and on from one to the next.
function zap(now, a) {
  const u = under(now), far = u.far, { open, mine, body } = u, list = body ? [] : world.reachOut(u.out && { ...u.out }, a.near, a.jumps, a.leap, a.forks); let best = 0; world.lightning(from, list, open ? 14 : far);
  if (body) best = wound(now, u, a.body, a.head); else if (!list.length) { if (!open && !mine && !eyes.downAt(now)) sfx.more.singe(world.singe(far), world.landed); return; }
  for (const [i, out] of list.entries()) { const k = a.fades ** i, f = out.foe; best = Math.max(best, wound(now, { out, far: out.dist }, a.body * k, a.head * k, null, true)); if (f?.alive) world.shock(f, k); else f?.shaken?.(k); if (i < 3) sfx.more.zapped(out.at, i); } tell(best);
}
// The freeze gun: everything it hits gets colder, until it is frozen solid. The next hit breaks that, whoever it comes from.
function freeze(now, a) {
  const u = under(now), { out, body, open, mine } = u, at = world.iceShot(from, u.far, out?.dir);
  if (out || body) { const f = out?.foe, solid = f?.iced > 0; tell(wound(now, u, a.body, a.head, null, !!f)); if (f && !solid) { world.splinter(at, at.clone().normalize().negate(), Math.sqrt(at.length() / 4.2)); sfx.more.ice(at); if (f.alive) world.chill(f, a.cold); } }
  else if (!open && !mine && !eyes.downAt(now)) { world.freezeOver(at); sfx.more.ice(at, true); }
}
function lob(now, a) { const u = under(now); world.lob(from, u.out || u.body || walls.shape.on ? Math.min(24, u.far) : 7, a, u.body ? film.cutout.dist : 0); }
// Something that one of them left behind has been shot, and this is what it does.
function claim(d) {
  const at = d.now.clone(), kind = drops.take(d, from), { says, lasts } = drops.KINDS[kind]; let big = says, words = lasts ? `for ${lasts} seconds` : ''; sfx.more.took(kind, d.pos);
  if (kind === 'stim') { g.health = g.full; health(); if (!calm) $('hpnum').animate([{ transform: 'scale(1.5)', color: '#7dffd0' }, { transform: 'none' }], { duration: 620, easing: 'cubic-bezier(.2,.8,.3,1)' }); }
  else if (kind === 'missile' && world.count()) { raid(); return; } else if (kind === 'missile' && !g.strike) { g.strike = true; g.needs = g.toStrike = needs(); strikeGauge(); sfx.ready(); words = 'is ready'; }
  else if (kind === 'boards') { for (const z of battle.mend()) down(z); words = 'on your windows'; }
  else if (!lasts) { const n = found(COINS.least + COINS.more * battle.state.wave); g.coins += n; g.found += n; showCoins(); sfx.coins(n); big = '+' + n; words = 'coins'; }
  say(words, 1900, big);
}
// Every one of the dead that falls may leave something behind. drops.js decides which.
const leaves = f => { if (battle.state.level?.rounds && f.kind === 'zombie') drops.fell(f, { health: g.health / g.full, left: battle.toCome(), torn: battle.torn() }); };
// One of them has been destroyed. skull: by a shot in the head
function down(f, skull = false) {
  leaves(f);
  if (f.broken) { f.broken = false; g.drones++; if (f.kind === 'rocket') { g.score += PTS.rocket; score(); } else killed(f.kind, 'Shattered', PTS.ice); sfx.gone(f.pos); sfx.more.shatter(f.pos, f.size); return; }
  if (f.kind === 'zombie') { g.drones++; if (skull) g.heads++; sfx.gone(f.pos); if (f.strong) { killed('brute', 'Brute down'); shake = Math.min(3, shake + 2); } else if (f.fire) killed('furnace', 'Furnace'); else if (f.sort !== 'zombie') killed(f.sort, skull ? 'Headshot' : f.name, skull ? 50 : 0); else killed(skull ? 'skull' : 'zombie', skull ? 'Headshot' : 'Zombie'); return; }
  if (f.kind === 'cloaker') { g.drones++; if (skull) g.heads++; sfx.gone(f.pos); if (f.strong) { killed('alpha', 'Alpha down'); shake = 4; } else killed('cloaker', skull ? 'Headshot' : 'Cloaker', skull ? 50 : 0); return; }
  if (f.kind === 'splitter') { g.drones++; sfx.gone(f.pos); sfx.boom(f.pos); shake = Math.min(3, shake + (f.small ? .8 : 1.8)); killed(f.small ? 'piece' : 'splitter', f.name); return; }
  if (f.kind === 'bulwark' || f.kind === 'bomber') { g.drones++; sfx.gone(f.pos); if (f.falls) sfx.more.struck(f.pos, false, f.kind); else sfx.boom(f.pos); shake = Math.min(3, shake + (f.falls ? .8 : 1.8)); killed(f.kind, f.own ? 'Hit its bomb' : f.name, f.own ? 50 : 0); return; }
  if (f.kind === 'heavy') return; if (f.kind === 'rocket') { g.score += PTS.rocket; score(); sfx.boom(f.pos); return; } g.drones++; killed(f.kind, f.name); sfx.gone(f.pos); if (f.falls) { sfx.more.struck(f.pos, f.kind === 'dart'); shake = Math.min(3, shake + .7); return; } sfx.boom(f.pos); shake = Math.min(3, shake + (f.kind === 'dart' ? .9 : 1.6));
}
// The shock vest: whoever has just got to the player is thrown back, with everyone else who is near.
function discharge() {
  g.vestIn = g.vest; charged(); shake = Math.max(shake, 2.4); revived = Math.max(revived, .55); sfx.vest(); say(VESTED, 1200); const dead = world.discharge(VEST); trick = VESTED; for (const f of dead) down(f); trick = '';
}
// Down, but not out: once a round, with the upgrade. The jolt that brings them back throws off whoever is near.
function getUp() {
  g.health = g.spare; g.spare = 0; g.safe = g.t + 2.5; revived = 1; shake = 4; health(); $('spare').hidden = true; hud.layout(); say('Back on your feet', 2600, 'Second chance'); sfx.getUp(); film.wave(way.set(0, 0, -2.5).applyQuaternion(view.look), 1.6); const near = 5 * (walls.shape.on ? walls.shape.scale : 1); for (const f of world.foes) if (f.alive && f.pos.length() < near) world.shock(f, 2.2);
}
function airstrike() {
  if (!playing || paused || !g.strike) return; g.strike = false; raid(); strikeGauge();
}
// Missiles come down on everyone who is there. Small ones are done for the moment it starts; the large ones have a chance.
function raid() {
  sfx.strike(); let first = true; const hit = world.foes.filter(f => f.alive && !f.doomed && !f.strong), pts = worth(hit.reduce((s, f) => s + PTS[f.fire ? 'furnace' : f.sort ?? f.kind], 0));
  world.airstrike((d, dead) => { shake = 3; if (d && !d.strong) { sfx.gone(d.pos); leaves(d); } sfx.boom(d?.pos, first); first = false; if (dead && d.strong && playing) down(d); }); g.drones += hit.length; g.kills += hit.length; g.score += pts; score(); say('Airstrike', 1400, pts ? '+' + pts : '');
}
// Something went off at a place. `dead` are those it destroyed; people who are near feel it too. Returns how it went, like `wound`.
function blown(at, dead, wide) {
  const now = performance.now(); let best = dead.length ? 4 : dead.touched ? 2 : 0; for (const f of dead) down(f);
  for (const p of eyes.people) if (p.hp > 0 && eyes.visible(p, now) && eyes.whereIs(p, way).multiplyScalar(howFar(p)).distanceTo(at) < wide) { p.hp -= 100; best = Math.max(best, 2); if (p.hp <= 0) { fell(p, now, false); best = 4; } } return best;
}
// Where a place, or a direction, is on the screen's plane at 1 m: [x, y], or null behind the player.
const seenAt = new THREE.Vector3(), turnBack = new THREE.Quaternion(), seen = at => { seenAt.copy(at).applyQuaternion(turnBack.copy(view.look).invert()); return seenAt.z < 0 ? [seenAt.x / -seenAt.z, seenAt.y / -seenAt.z] : null; };
const events = {
  clank: sfx.clank, broke(f) { down(f); }, hint() { say('Shoot it to take it', 3600); },
  // bit: one of the three that a grenade breaks into. told: shared by all of them, so that they count as one hit
  grenade(at, dead, a, bit, told) {
    bit ? sfx.more.cracks?.(at) : sfx.boom(at, true); shake = Math.min(4, shake + (bit ? 1.2 : 3.2) / (1 + at.length() * .3)); const how = blown(at, dead, a.wide); tell(how, !told.on); told.on ||= how > 0;
  },
  burnt(f) { trick = 'Burned'; down(f); trick = ''; tell(4, false); },
  // the black hole wears down who is in it, and when it gives way everything near feels it. first: its first damage, o: the hole itself
  worn(dead, first) { if (first) g.hits++; dead ? tell(4, false) : hud.hitMark(''); },
  collapse(at, dead, wide, o) { sfx.gone(o.p); sfx.more.caves(at); shake = Math.min(4, shake + 3.4 / (1 + at.length() * .25)); tell(blown(at, dead, wide), !o.hit); },
  // the saw blades: o is the blade
  sliced(f, o, dir, dist) { trick = o.bounced ? 'Ricochet' : ''; const how = wound(performance.now(), { out: { foe: f, part: f.part, dist, dir, way: o.v.clone().normalize(), how: 'saw' } }, o.arm.body, o.arm.head); trick = ''; tell(how, !o.told); o.told = true; if (how > 1) sfx.more.cuts(o.p, f.kind === 'zombie'); return how; },
  person(o) { const now = performance.now(), at = seen(o.p), body = at && eyes.strike(now, ...at); if (body) { trick = o.bounced ? 'Ricochet' : ''; tell(wound(now, { body, far: film.cutout.dist }, o.arm.body, o.arm.head, o.p.clone().normalize()), !o.told); trick = ''; o.told = true; } },
  mine(dir) { const at = seen(dir); return !!at && eyes.isSelf(performance.now(), ...at); },
  charge: sfx.charge, fire: sfx.fire, near: sfx.pass, ...sfx.more,
  thump(at, n) { sfx.more.thump(at, n); shake = Math.min(2, shake + .5 + n * .3); }, breach(at, big) { sfx.more.breach(at, big); shake = big ? 4 : 3; }, down(at) { sfx.boom(at, true); shake = 4; }, pop(at) { sfx.boom(at); shake = Math.min(3, shake + .8); }, crash(at, hard, small) { sfx.more.crash(at, small); shake = Math.min(3, shake + (small ? .6 : 1.4)); },
  // the night with the dead
  wave(n, hard, word) { if (battle.state.level.rounds) call('Round ' + n, word, true); else say(hard ? 'Last wave' : 'Wave ' + n, 2200); sfx.more.wave(hard); },
  cleared(n) { const pts = battle.state.level.each * n; g.score += pts; score(); keepBest(); say(`Round ${n} survived`, 2200, '+' + num(pts)); sfx.more.survived(); }, torn(at, part) { sfx.more.torn(at, part); if (part !== 'head') { g.score += worth(PTS.limb); score(); } }, sunrise() { const pts = battle.state.level.dawn; g.score += pts; score(); keepBest(); won.set(g.level); call('Sunrise'); say('You made it through the night', 3000, '+' + num(pts)); sfx.more.sunrise(); }, rest: restUp,
  // A furnace has burst: whoever is near goes with it, and the player feels it too
  erupt(at, far, full, z) {
    sfx.gone(z.pos); sfx.more.erupt(at); shake = Math.min(4, shake + 3.6 / (1 + at.length() * .25)); const dead = world.blast(at, FIRE.wide * ground.unit, Math.max(420, z.full * 2)); for (const f of dead) down(f); if (dead.length > 1) say(`Took ${dead.length} with it`, 1700);
    const k = Math.max(0, Math.min(1, (FIRE.harms[1] - far) / (FIRE.harms[1] - FIRE.harms[0]))) * full; if (k > .05) events.struck(Math.atan2(-at.x, -at.z), 'furnace', k);
  },
  // A bomb has gone off. far: how far away, in real metres. shot: it didn't get to the player by itself
  bombed(at, far, shot) {
    sfx.boom(at, true); shake = Math.min(4, shake + 3.4 / (1 + at.length() * .25)); const dead = world.blast(at, BOMBS.wide * ground.unit, BOMBS.damage); for (const f of dead) down(f); if (dead.length && shot) say(dead.length > 1 ? `Took ${dead.length} with it` : 'Took one with it', 1700);
    const k = Math.max(0, Math.min(1, (BOMBS.harms[1] - far) / (BOMBS.harms[1] - BOMBS.harms[0]))); if (k > .05) events.struck(Math.atan2(-at.x, -at.z), 'bomb', k);
  },
  // What a spitter spat has got to the player: it hurts, and for a moment it is in the way
  splat(yaw) { if (!playing || battle.state.over || g.t < g.safe) return; events.struck(yaw, 'acid'); film.goo(1); sfx.more.splat(world.bearing(yaw)); },
  // The player's own drone has hit somebody
  helped(f, at, dead, part) { if (f.kind === 'zombie') sfx.more.flesh(at); else if (part === 'field') sfx.more.shielded(at); else sfx.metal(at, part === 'shield'); if (dead) { trick = MATE; down(f); trick = ''; } },
  // A piece of a warden's armor has come off
  sheds(at, name, z) { sfx.more.sheds(at, name); if (!z.alive) return; const pts = worth(PTS.plate); g.score += pts; score(); if (name === 'helmet' || name === 'vest') say(name === 'vest' ? 'Vest off' : 'Helmet off', 1300, '+' + pts); },
  thud(at, z) { sfx.more.thud(at, z.strong, z); if (z.strong) shake = Math.min(3, shake + 1.6); },
  // in the dark
  restored() { say('Power is back', 3000); sfx.more.restored(); g.beep = 5; },
  bossDown() { g.drones++; killed('heavy', 'Gunship destroyed'); sfx.more.bossDown(foes.heavy.pos); for (const f of world.foes) if (f.alive && f !== foes.heavy) { f.quit(); sfx.gone(f.pos); } },
  struck(yaw, what, share = 1) {
    if (!playing || battle.state.over || g.t < g.safe) return; if (g.vest && g.vestIn <= 0 && CLOSE.has(what)) { discharge(); return; } const k = what === 'burst' ? .35 : what === 'core' || what === 'maul' || what === 'cleave' || what === 'furnace' || what === 'bomb' ? 1.3 : 1; g.health -= (HURTS[what] ?? HURTS.bolt) * battle.state.force * share * (BLASTS.has(what) ? g.suit : 1); g.hurtAt = g.t; health(); shake = Math.max(shake, 2.4 * k); hurt = Math.max(hurt, k); sfx.hurt(world.bearing(yaw), k); if (what === 'claw' || what === 'maul') sfx.more.claw(world.bearing(yaw)); if (what === 'blade' || what === 'cleave') sfx.more.slashed(world.bearing(yaw));
    hud.struck(world.bearing(yaw));
    if (g.health <= 0) g.spare ? getUp() : finish(false);
  },
};

// How to beat a machine that can't simply be shot down, in a few words when it first comes into view. Twice at most, and never twice in a round.
const LESSONS = { bulwark: 'Shoot when its shield opens', bomber: 'Shoot the bomb it carries' }, learnt = {}; try { Object.assign(learnt, JSON.parse(localStorage.getItem('breach-lessons') || '{}')); } catch { /* private mode */ }
function teach() {
  for (const f of world.foes) {
    const words = LESSONS[f.kind]; if (!words || !f.alive || f.act === 'enter' || (learnt[f.kind] ?? 0) > 1 || g.taught[f.kind] || g.t < g.calling || Math.abs(world.bearing(world.yawTo(f.pos))) > .4) continue;
    g.taught[f.kind] = true; learnt[f.kind] = (learnt[f.kind] ?? 0) + 1; try { localStorage.setItem('breach-lessons', JSON.stringify(learnt)); } catch { /* private mode */ } say(words, 3200, f.name); return;
  }
}
// ---- the round. Who comes, and when, is up to battle.js
function run(dt) {
  if (!g.going) { text($('time'), ''); return; } const scanning = battle.state.phase === 'scan'; if (battle.step(dt) === 'won') { finish(true); return; }
  if (scanning) { text($('time'), Math.round(battle.state.part * 100) + '%'); return; } g.t += dt; const { wave, level: { plan }, over, rest, hard } = battle.state, left = plan ? battle.left() : 1e9; if (over) { if (!plan) text($('time'), ''); return; }
  text($('time'), plan ? clock(Math.ceil(left)) : !wave || rest || g.t < g.calling ? '' : (battle.state.level.rounds ? 'Round ' : 'Wave ') + wave); $('time').classList.toggle('low', plan ? left < 10 : hard);
  if (!told && !g.hinted && g.t > 9.5 && !g.reloadAt) { g.hinted = true; say('Change guns on the left', 2800); display.hint = true; setTimeout(() => { display.hint = false; }, 2800); }
  teach(); if (!g.wing && g.t > .8) bringWing(); g.slowIn -= dt; if (g.vestIn > 0) { g.vestIn -= dt; charged(); if (g.vestIn <= 0) sfx.recharged(); }
  if (left < g.beep) { g.beep--; sfx.beep(); }
  if (left <= 0) { finish(true); return; }
  if ((rest || g.t - g.hurtAt > g.heal.after) && g.health < g.full) { g.health = Math.min(g.full, g.health + Math.max(rest ? 40 : 0, g.heal.rate) * dt); health(); }
  if (g.chain > 1 && g.t - g.chainAt >= CHAIN) { g.chain = 0; chain(); }
}

// ---- people: frames round them, and an outline so they can stand in front of drones
const howFar = p => eyes.howFar(p) * (walls.shape.on ? walls.shape.scale : 1);
eyes.watchSelf(film.setSelf);
eyes.watchOutline((o, p) => { film.setCutout(o.mask, o.box, o.q, howFar(p)); film.cutout.id = p.id; film.cutout.at = o.seen; });
const spot = new THREE.Vector4(), display = { people: [], contacts: world.contacts, incoming: world.incoming, gifts: drops.marks, gifted: drops.on, lasts: drops.KINDS, gift: false, reach: 9, arm: 0, mag: 30, low: 8, full: 100, strikeOf: 8, inks: ARMS.map(a => hud.color(a.ink)), mags: ARMS.map(a => a.mag), ammo: ARMS.map(a => a.mag), carried: rack.carried, next: 0, shot: 9, hint: false }, frames = [], badges = {}; let hiding = false;
function overlay(now, t) {      // t: the room's own time
  const W = view.size.w, H = view.size.h, list = display.people; list.length = 0; hiding = false; const sonar = battle.state.phase === 'play' ? battle.state.sonar : null; world.survey(t, sonar, walls.DEEP); drops.survey(); display.gift = !!drops.aimed(ahead.set(0, 0, -1).applyQuaternion(view.look)); for (const k of ['twice', 'hot']) { const on = drops.on[k] > 0; if (on !== badges[k]) { badges[k] = on; $(k).classList.toggle('on', on); } }
  for (const p of eyes.people) {
    if (p.hp <= 0 && p.downUntil < now) p.hp = 100; if (!eyes.visible(p, now) || !eyes.shown(p, now, spot)) continue;
    const f = frames[list.length] ??= {}, d = howFar(p), x = .5 + spot.x / film.view.x / 2, y = .5 + spot.y / film.view.y / 2, w = spot.z / film.view.x / 2, h = spot.w / film.view.y / 2; if (world.behind(x - w, y - h, x + w, y + h, d) || breach.behind(x - w, y - h, x + w, y + h, d)) hiding = true;
    f.x = x * W; f.y = (1 - y) * H; f.w = w * W; f.h = h * H; f.hp = Math.max(0, p.hp / 100); f.down = p.hp <= 0; f.dist = d; f.angle = Math.atan(spot.x); list.push(f);
  }
  Object.assign(display, { t, yaw: world.yaw(), front: view.field.half ? view.field.front + world.yaw() : null, sees: Math.atan(film.view.x), reach: walls.shape.on ? walls.DEEP : 9, aiming, sonar, on: !!(under(now).out && !(aimed.out.foe?.cloak > .5) || aimed.body || arm().jumps && world.reachOut(null, arm().near, 0, 0).length), scan: battle.state.phase === 'scan' ? battle.state.around : null, boss: battle.state.boss?.alive ? battle.state.boss : null, left: battle.state.phase === 'play' && !battle.state.over && g.t >= g.calling ? battle.state.left : 0, size: battle.state.size, last: battle.state.hard, strikeOf: g.needs, words: !!$('status').textContent, spread: g.spread, firing, arm: g.arm, mag: arm().mag, low: arm().low, cone: arm().cone ? coneOf(arm()) : arm().loose ? arm().loose[aiming ? 1 : 0] : arm().near ?? 0, wait: Math.max(0, Math.min(1, (g.nextShot - now) / arm().gap)), away: g.stow, rounds: g.ammo[g.arm], reloading: g.reloadAt ? Math.min(1, (now - g.reloadAt) / arm().reload) : 0, need: g.ammo[g.arm] <= arm().low && !g.reloadAt, strike: g.strike, strikeAt: g.needs - g.toStrike, health: Math.max(0, g.health), ammo: g.ammo, next: g.next, shot: (now - g.shotAt) / 1000 });
}

// ---- how much detail to draw: dots per point of the screen, smoothing, sizes of glow, and how often shadows are drawn again.
// Chosen by timing one picture while loading. It steps down when pictures come late, and back up when that didn't help
// (an iPhone in Low Power Mode draws 30 pictures a second however little there is to draw).
const DETAIL = [{ dots: 2, smooth: 4, glow: 6, shadow: 2 }, { dots: 1.75, smooth: 4, glow: 5, shadow: 2 }, { dots: 1.5, smooth: 4, glow: 5, shadow: 3 }, { dots: 1.25, smooth: 4, glow: 4, shadow: 3 }, { dots: 1, smooth: 0, glow: 4, shadow: 0 }];
const fixed = new URLSearchParams(location.search).get('detail'), ran = { time: 0, count: 0 };
let detail = fixed ? +fixed : 0, W = 0, H = 0, drawn = null, half = false, odd = false, times = [], tried = null, rest = 0, usual = 1000 / 60;
function pace(ms, now) {
  if (document.hidden || ms > 250) { times.length = 0; return; } ran.time += ms / 1000; ran.count++; times.push(ms); if (times.length < 45) return;
  times.sort((a, b) => a - b); const quick = times[4], mid = times[22], late = times.filter(m => m > Math.max(usual, quick) * 1.5).length / 45; times.length = 0; usual = Math.max(8, Math.min(usual, quick)); low = quick > 31 && mid < 35.5 && late < .1;
  if (usual < 12 && !half && (late > .12 || mid > 11)) { half = true; usual = 1000 / 60; return; }      // an even 60 beats an uneven 120
  if (fixed || now < rest) return; const cost = mid + late * 20;
  if (tried) { if (cost > tried.cost * .9) { if (++tried.fails > 1 || detail === DETAIL.length - 1) { detail = tried.from; rest = now + 25000; tried = null; return; } } else tried = null; }
  if ((mid > 20.5 || late > .14) && detail < DETAIL.length - 1) { tried ??= { from: detail, fails: 0 }; tried.cost = Math.min(tried.cost ?? 1e9, cost); detail += mid > 30 && detail < DETAIL.length - 2 ? 2 : 1; }
}
function resize() { const { w, h } = view.size; if (!w || (w === W && h === H && drawn === detail)) return; if ((w !== W || h !== H) && playing) hud.layout(); W = w; H = h; drawn = detail; film.size(w, h, DETAIL[detail]); gun.resize(w, h); gun.setShadows(DETAIL[detail].shadow); }

// Draws one of everything out of sight while the start screen loads, and times it.
function rehearse() {
  const scene = () => { film.aim(MARGIN); gun.shoot(); gun.draw(0, .016, { reload: .3 }); film.present(true, 0, .016, { rehearse: true }); };
  resize(); gun.setPlaying(true); world.rehearse(true); gun.rehearse(true); scene(); gun.rehearse(false); if (!fixed) for (; detail < DETAIL.length - 1; detail++) { resize(); const ms = film.timing(scene); if (ms < 11) break; if (ms > 40) { detail = DETAIL.length - 1; break; } } resize(); scene();
  Object.assign(display, { t: 0, yaw: 0, front: 0, sees: .5, cone: 0, wait: 0, away: 0, aiming: false, on: false, spread: 0, firing: false, rounds: 30, reloading: 0, need: false, strike: false, strikeAt: 0, health: 100, shot: 9 }); hud.layout(); hud.draw(display, .016);
  world.rehearse(false); film.forgetVideo(); gun.setPlaying(false); inHand(); still(); gun.draw(0, .016); const kind = film.trial(); if (kind) console.warn('simpler drawing in use, kind', kind); drawn = null; cover.forget(); if (cover.here && !arming) cover.draw(view.size.w, view.size.h, 0);
}
const still = () => { lens.quaternion.identity(); lens.updateMatrixWorld(); };

// ---- main loop
const status = () => !g.going ? battle.state.loaded ? '' : `Loading ${LEVELS[g.level - 1].name}, ${got}%` : battle.state.phase === 'scan' ? !view.hasMotion ? 'Motion access is off, so they only come from in front' : view.field.half ? 'Turn slowly left and right to scan the room' : 'Turn around slowly to scan your room' : battle.state.boss?.alive ? battle.state.boss.name : loadText;
const MARGIN = 1.08, AHEAD = .05;      // the view is a little narrower than the camera's, and may run this far (radians) ahead of its last picture
function frame(now) {
  requestAnimationFrame(frame); if (half && playing && (odd = !odd)) return; const real = now - last, dt = Math.min(.05, real / 1000), t = now / 1000; last = now;
  if (!playing || paused) {      // the result, and a pause, keep the last picture of the round
    if (document.body.classList.contains('menu')) { if (!$('shop').hidden) { /* the upgrades cover it */ } else if (!arming) { if (cover.here) { cover.draw(view.size.w, view.size.h, dt); drawn = null; } } else if (ready) { resize(); still(); gun.draw(t, dt); film.mood.hurt = film.mood.low = film.mood.flash = 0; film.present(false, now, dt); } } return;
  }
  film.collect(); pace(real, now); resize(); film.takePicture(video, now); view.step(now, dt, AHEAD); stepRoom(dt);
  zoom += ((aiming ? arm().zoom : 1) - zoom) * (1 - Math.exp(-dt * 14)); shake *= Math.exp(-dt * 8); hurt *= Math.exp(-dt * 3.2); revived *= Math.exp(-dt * 2.6); const s = calm ? 0 : shake * 3; shakeX += ((Math.random() - .5) * s - shakeX) * .7; shakeY += ((Math.random() - .5) * s - shakeY) * .7; film.aim(zoom * MARGIN, shakeX, shakeY);
  const passed = pass(dt); eyes.ask(now, hiding); if (walls.shape.on) walls.step(); walls.ask(now, film.survey, eyes.inPicture(now), battle.state.phase === 'scan', detail > 1); foes.before(); world.step(passed, roomTime, events); foes.after(); if (walls.shape.on) breach.step(passed, roomTime); if (playing) run(passed); if (!playing) return; sfx.step(world.foes, dt); sfx.fires(fire.burning);
  const w = arm(); if (g.reloadAt && now - g.reloadAt >= w.reload) { g.reloadAt = 0; g.dry = false; g.ammo[g.arm] = w.mag; ammo(); guns(); }
  handle(dt); { const s = arm().spins, on = s && turning(); if (s) g.spin = Math.max(0, Math.min(1, g.spin + dt / (on ? s[0] : -s[1]))); sfx.barrels(g.spin, on && g.spin >= 1); const h = arm().heats; g.heat = Math.max(0, Math.min(1, g.heat + dt / (h && on && g.spin >= 1 ? h[0] : -(h?.[1] ?? .9)))); } if (firing && ready_(now)) shoot(now);
  if ((g.want || !g.ammo[g.arm]) && now - g.shotAt >= Math.min(w.gap, 450)) reload();      // a pump gun is pumped first
  g.spread *= Math.exp(-dt * 9); text($('status'), status()); overlay(now, roomTime); const a = arm(), r = g.reloadAt ? Math.max(.001, (now - g.reloadAt) / a.reload) : 0; if (r) gun.showAmmo(r > .62 ? a.mag : 0, a.mag, r < .62 ? r / .62 : 0);
  gun.draw(t, dt, { reload: r, turn: view.turning, aiming: aiming ? 1 : 0, dry: g.dry || !g.ammo[g.arm], stow: g.stow, full: g.ammo[g.arm] / a.mag, spin: g.spin, heat: g.heat });
  const target = eyes.people.find(p => p.id === film.cutout.id); if (film.cutout.on && now - film.cutout.at > Math.max(500, eyes.pace() * 5)) film.cutout.on = false; if (now - film.own.seen > Math.max(500, eyes.pace() * 5)) film.own.on = false;
  film.mood.hurt = hurt; film.mood.low = Math.max(0, 1 - g.health / 45) * .9; film.mood.flash = calm ? 0 : Math.min(1, world.blastGlow() + battle.state.flash * .3 + revived * .5);
  film.present(true, now, dt, { hidden: hiding, fallen: target && target.hp <= 0 ? 1 : 0 }); hud.draw(display, dt);
}
view.after.fit = () => { if (playing) hud.layout(); tip(); }; view.fit(); requestAnimationFrame(frame);
// If the phone took the graphics memory back while the game was away, start clean.
canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); if (playing) stop('The game was paused by your phone. Tap to start again.'); ready = false; }); canvas.addEventListener('webglcontextrestored', () => location.reload());

// ---- controls
const trigger = on => { firing = on; $('fire').classList.toggle('down', on); };
function aim(on) { aiming = on && !(g && (g.reloadAt || g.next !== g.arm)); $('aim').classList.toggle('down', aiming); }
const onto = n => { sfx.unlock(); stream ? begin(n, true) : start(n); }; $('again').addEventListener('click', () => onto(g.level)); $('next').addEventListener('click', () => { const n = after(g.level), go = () => onto(n); canBuy() ? toShop({ title: 'Pick an upgrade', done: 'Start ' + LEVELS[n - 1].name, then: go }) : go(); });
$('home').addEventListener('click', () => stop());
$('quit').addEventListener('click', () => { sfx.unlock(); sfx.dry(); pause(true); }); $('resume').addEventListener('click', () => pause(false)); $('end').addEventListener('click', () => { if (!paused) return; if (g.t) finish(false, 'You stopped'); else stop(); });
const press = (id, fn) => $(id).addEventListener('pointerdown', e => { e.preventDefault(); if (playing && !paused) fn(e); });
press('reload', () => { g.want = true; }); press('aim', () => aim(!aiming)); press('strike', airstrike);
press('fire', e => { try { $('fire').setPointerCapture(e.pointerId); } catch { /* pointer already gone */ } trigger(true); const now = performance.now(); if (g.reloadAt) sfx.dry(); else if (ready_(now)) shoot(now); });
for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) $('fire').addEventListener(ev, () => trigger(false));
addEventListener('blur', () => trigger(false));
addEventListener('keydown', e => { if (!playing || e.repeat) return; const k = e.code; if (k === 'Escape' && $('shop').hidden) pause(!paused); if (paused) return; if (k === 'Space') { e.preventDefault(); trigger(true); } if (k === 'KeyR') g.want = true; if (k === 'KeyE') aim(!aiming); if (k === 'KeyF') airstrike(); if (/^Digit[1-6]$/.test(k)) change(rack.carried[+k[5] - 1]); });
addEventListener('keyup', e => { if (e.code === 'Space') trigger(false); });
for (const ev of ['contextmenu', 'dblclick', 'gesturestart']) document.addEventListener(ev, e => e.preventDefault());
document.addEventListener('touchmove', e => e.preventDefault(), { passive: false });
