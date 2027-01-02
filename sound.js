// The sounds: real recordings and made-up ones, mixed by art-source/sounds/ and kept end to end in art/sounds.mp3.
// art/sounds.json says where each one starts and how long it is. What happens in the room is heard from its place:
// from the left or the right, duller behind the player, softer far away, and it moves as the player turns.
import * as THREE from './vendor/three.module.js';
import { look } from './view.js';
import { span } from './shape.js';

const clips = {}, voices = new Set(), rand = (a, b) => a + Math.random() * (b - a);
let ac = null, all, hands, around, daze;      // hands: the gun and what the player feels. around: the room, which steps back while the gun fires.

const later = {}, once = name => (later[name] ??= load(name).catch(e => { later[name] = null; throw e; }));
export const loadMore = () => once('sounds2'), loadHits = () => once('hits'), loadDead = () => once('sounds3'), loadCold = () => once('sounds4'), loadDark = () => once('sounds5'), loadShop = () => once('sounds6'), loadRounds = () => once('sounds7'), loadGifts = () => once('sounds8'), loadGuns = () => once('sounds9'), loadSick = () => once('sounds10'), loadGuards = () => once('sounds11'), loadBought = () => once('sounds12');      // the machines and the walls, bullets on different things, the night with the dead, the arc gun and the freeze gun, what hunts in the dark, coins and upgrades, a round survived, what the dead leave behind, the minigun, the gravity gun and the blade gun, and the dead that are more than that: the spitter and the one in armor, the bulwark and the bomber, and what upgrades add
export async function load(set_ = 'sounds') {
  const file = name => fetch(new URL('art/' + name + '?v=31', document.baseURI)).then(r => { if (!r.ok) throw new Error(name + ' ' + r.status); return r; });
  const [map, data] = await Promise.all([file(set_ + '.json').then(r => r.json()), file(set_ + '.mp3').then(r => r.arrayBuffer())]);
  const Offline = window.OfflineAudioContext || window.webkitOfflineAudioContext, desk = new Offline(2, 1, 48000), tape = await new Promise((ok, no) => { desk.decodeAudioData(data, ok, no)?.catch?.(no); });
  const rate = tape.sampleRate, left = tape.getChannelData(0); let pip = 0; while (pip < rate * .19 && Math.abs(left[pip]) < .2) pip++;      // a pip at .05 s shows how far this phone's decoder is off
  const late = pip < rate * .19 ? pip - rate * .05 : 0;
  for (const [name, [at, long, one]] of Object.entries(map)) {      // one: what has a place in the room needs one channel only
    const a = Math.max(0, Math.round(at * rate + late)), n = Math.round(long * rate), b = desk.createBuffer(one ? 1 : 2, n, rate); clips[name] = b;
    if (one) { const out = b.getChannelData(0), l = tape.getChannelData(0), r = tape.getChannelData(tape.numberOfChannels - 1); for (let i = 0; i < n; i++) out[i] = ((l[a + i] || 0) + (r[a + i] || 0)) * .5; continue; }
    for (const c of [0, 1]) b.copyToChannel(tape.getChannelData(Math.min(c, tape.numberOfChannels - 1)).subarray(a, a + n), c);
  }
}
// Must be called from a tap, or the phone stays silent.
export function unlock() {
  if (!ac) {
    try { navigator.audioSession.type = 'playback'; } catch { /* only Safari has it */ }      // be heard with the iPhone's silent switch on, as games with sound are
    const Context = window.AudioContext || window.webkitAudioContext; if (!Context) return; ac = new Context();
    all = ac.createDynamicsCompressor(); all.threshold.value = -12; all.knee.value = 8; all.ratio.value = 3; all.attack.value = .006; all.release.value = .06;
    const half = ac.createGain(), top = ac.createWaveShaper(); half.gain.value = .5; top.curve = Float32Array.from({ length: 1025 }, (_, i) => { const x = (i / 512 - 1) * 2, y = Math.abs(x); return Math.sign(x) * (y < .6 ? y : .6 + .38 * Math.tanh((y - .6) / .38)); });      // rounds off the peaks, so loud moments never crackle
    all.connect(half).connect(top).connect(ac.destination); hands = ac.createGain(); around = ac.createGain(); daze = ac.createBiquadFilter(); daze.type = 'lowpass'; daze.frequency.value = 20000; hands.connect(all); around.connect(daze).connect(all); room = knob(around.gain); ears = knob(daze.frequency);
  }
  wake();
}
let held = false; const wake = () => { if (ac && !held && ac.state !== 'running') ac.resume()?.catch?.(() => {}); };      // iPhones pause the sound after a call or a look at another app
document.addEventListener('visibilitychange', () => { if (document.hidden) ac?.suspend()?.catch?.(() => {}); else wake(); }); addEventListener('pointerdown', wake, true);

// Everything stands still while the game is paused.
export function hold(on) { if (on === held) return; held = on; if (on) ac?.suspend()?.catch?.(() => {}); else wake(); }

// ---- one sound
const GLIDE = .05;      // seconds a setting takes to move, so nothing clicks. Only two steps ever wait in it.
let pace = 1;      // how fast everything in the room goes, see `slow`
const knob = q => ({ q, a: q.value, b: q.value, t: -1 });
const tune = (v, rate, t, over) => { v.own = rate; set(v.rate, rate * (v.at ? pace : 1), t, over); };      // how fast a sound is played. Those with a place in the room go by its time
const reads = (k, t) => k.a + (k.b - k.a) * Math.min(1, Math.max(0, (t - k.t) / GLIDE));
function set(k, v, t, over = GLIDE) {
  if (Math.abs(v - k.b) < .001 * (1 + Math.abs(k.b))) return;
  const now = reads(k, t); k.a = now; k.b = v; k.t = t; k.q.cancelScheduledValues(0); k.q.setValueAtTime(now, t); k.q.linearRampToValueAtTime(v, t + over);
}
const right = new THREE.Vector3(), ahead = new THREE.Vector3(); let room = null, ears = null, soft = 1, shotAt = -9, hurtAt = -9;
function heard(v, t, first) {      // where it is, seen from the player
  const l = v.at.length() || .001, d = l / span(), side = v.at.dot(right) / l, behind = Math.max(0, -v.at.dot(ahead) / l);
  const pan = side * .74, cut = 17000 * .16 ** behind / (1 + Math.max(0, d - 5) * .07), gain = v.gain * (v.near / Math.max(v.near, d)) ** v.fade * (1 - .22 * behind);
  if (first) { v.pan.q.value = v.pan.a = v.pan.b = pan; v.dull.q.value = v.dull.a = v.dull.b = cut; v.loud.q.value = v.loud.a = v.loud.b = gain; } else { set(v.pan, pan, t); set(v.dull, cut, t); set(v.loud, gain, t); }
}
// at: its place in the room (with `follow`, the thing it stays with), or nothing when it is right here. pan: for sounds without a place.
function play(name, { at = null, follow = false, gain = 1, rate = 1, pan = 0, wait = 0, from = 0, loop = false, near = 5, fade = .7 } = {}) {
  const b = clips[name]; if (!b || !ac || ac.state !== 'running') return null;
  const goes = at ? rate * pace : rate, t = ac.currentTime, s = ac.createBufferSource(), g = ac.createGain(), v = { s, g, gain, near, fade, loop, own: rate, at: at && (follow ? at : at.clone()), starts: t + wait, ends: loop ? Infinity : t + wait + (b.duration - from) / goes };
  s.buffer = b; s.loop = loop; s.playbackRate.value = goes; g.gain.value = gain; v.loud = knob(g.gain); v.rate = knob(s.playbackRate); let end = s;
  if (at) { const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.Q.value = -3; end = end.connect(f); v.dull = knob(f.frequency); }
  if (at || pan) { const p = ac.createStereoPanner(); p.pan.value = pan; end = end.connect(p); v.pan = knob(p.pan); }
  end.connect(g).connect(at ? around : hands); if (at) { facing(); heard(v, t, true); } s.start(t + wait, from); voices.add(v); return v;
}
function cut(v, over = .04) {      // fades it out, or calls it off when it hasn't started
  if (!v || !voices.delete(v)) return; const t = ac.currentTime; v.loud.b = 9; set(v.loud, 0, t, over); try { v.s.stop(t + over + .01); } catch { /* already over */ }
}
const facing = () => { right.set(1, 0, 0).applyQuaternion(look); ahead.set(0, 0, -1).applyQuaternion(look); };
const lastOf = {}; const any = (name, n) => { let i; do i = Math.random() * n | 0; while (n > 1 && i === lastOf[name]); lastOf[name] = i; return name + i; };      // never the same one twice in a row

// ---- the guns
let ring = null, clickAt = -9, change_ = [];
export function shot(i = 0) {
  if (!ac) return; shotAt = ac.currentTime; cut(ring, .02); ring = null;
  if (i === 1) { play(any('shotgun', 4), { gain: rand(.94, 1.06), rate: rand(.97, 1.03) }); play('rack', { wait: .165, rate: rand(.98, 1.03) }); play(any('case', 5), { wait: rand(.72, .95), pan: rand(.2, .5), gain: .8, rate: .62 }); return; }
  if (i === 2) { play(any('rail', 3), { rate: rand(.98, 1.03) }); play('railup', { wait: .05 }); return; }
  if (i === 3) { play(any('lob', 3), { gain: rand(.94, 1.06), rate: rand(.97, 1.03) }); play('drum', { wait: .06 }); return; }
  if (i === 4) { play(any('arc', 4), { gain: rand(.94, 1.06), rate: rand(.96, 1.04) }); return; }
  if (i === 5) { play(any('frost', 4), { gain: rand(.9, 1.06), rate: rand(.95, 1.05) }); return; }
  if (i === 6) return;      // one long sound, see `barrels`
  if (i === 7) { play(any('well', 2), { rate: rand(.97, 1.03) }); play('railup', { wait: .1, rate: .8, gain: .8 }); return; }
  if (i === 8) { play(any('saw', 3), { gain: rand(.94, 1.06), rate: rand(.96, 1.04) }); play('sawup', { wait: .15, rate: rand(.97, 1.03) }); return; }
  play(any('rifle', 6), { gain: rand(.9, 1.08), rate: rand(.975, 1.025) }); ring = play('tail', { wait: .112 });      // the echo is only heard after the last shot
  play(any('case', 5), { wait: rand(.45, .7), pan: rand(.15, .5), gain: rand(.5, 1) });
}
// The minigun: its motor runs up and down with the barrels, and its fire is one sound that goes on, with an end of its own.
let motor = null, hail = null, casesAt = 0;
export function barrels(spin, on) {
  if (!ac) return; if (motor && !voices.has(motor)) motor = null; if (hail && !voices.has(hail)) hail = null; const t = ac.currentTime;
  if (spin > .01) { if (!motor) { motor = play('motor', { loop: true, gain: .001 }); play('spool'); } if (motor) { set(motor.rate, .45 + .55 * spin, t); set(motor.loud, (on ? .3 : .9) * spin ** 1.1, t); } } else if (motor) { cut(motor, .1); motor = null; }
  if (on) { shotAt = t; if (!hail) { cut(ring, .02); ring = null; hail = play('hail', { loop: true, from: rand(0, 1) }); } if (t > casesAt) { casesAt = t + rand(.05, .11); play(any('case', 5), { wait: rand(.45, .7), pan: rand(.15, .5), gain: rand(.3, .7) }); } } else if (hail) { cut(hail, .03); hail = null; ring = play('hailtail'); }
}
export const begin = () => { play('raise', { wait: .25 }); };
// Reloading and changing guns: what is heard when, in parts of the time the reload takes. rate: heavier things sound lower.
const LOADS = [[['mag_out', .184, 1], ['mag_in', .6, 1], ['bolt', .721, 1], ['raise', .82, 1]], [['mag_out', .184, .9], ['mag_in', .6, .9], ['rack', .826, 1], ['raise', .84, 1]], [['mag_out', .184, 1.14], ['mag_in', .6, 1.12], ['railup', .64, 1.25], ['raise', .82, 1]], [['mag_out', .184, .76], ['mag_in', .6, .76], ['drum', .76, .92], ['raise', .84, .92]], [['mag_out', .184, 1.08], ['mag_in', .6, 1.06], ['arcup', .63, 1], ['raise', .84, 1]], [['mag_out', .184, .96], ['vent', .2, 1], ['mag_in', .6, .94], ['vent', .63, 1.25], ['raise', .84, 1]], [['mag_out', .184, .72], ['mag_in', .6, .72], ['bolt', .74, .8], ['raise', .84, .86]], [['mag_out', .184, 1.02], ['mag_in', .6, 1], ['railup', .64, .8], ['raise', .84, .96]], [['mag_out', .184, .96], ['mag_in', .6, .94], ['sawup', .68, 1], ['raise', .84, .98]]];
export function reload(i = 0, time = 1.9) { quiet(); change_ = [play('lower'), ...LOADS[i].map(([name, at, rate]) => play(name, { wait: Math.max(0, at * time - (name === 'mag_in' ? .32 / rate : 0)), rate }))]; }
const quiet = () => { for (const v of change_) cut(v); change_ = []; };
export const change = () => { quiet(); play('lower', { rate: 1.12 }); };
export const raise = (i = 0) => { play('raise', { rate: [1, .94, 1.06, .88, 1.02, .94, .84, .94, .98][i] }); if (i === 1) play('rack', { wait: .1, gain: .7 }); if (i === 2) play('railup', { wait: .05, gain: .7, rate: 1.3 }); if (i === 3) play('drum', { wait: .14, gain: .8 }); if (i === 4) play('arcup', { wait: .06, gain: .8, rate: 1.1 }); if (i === 5) play('vent', { wait: .1, gain: .6, rate: 1.15 }); if (i === 6) play('drum', { wait: .1, gain: .8, rate: 1.1 }); if (i === 7) play('railup', { wait: .05, gain: .7, rate: .8 }); if (i === 8) play('sawup', { wait: .1, gain: .9 }); };
export const clank = (at, hard) => { play(any('clank', 3), { at, gain: Math.min(1.2, .35 + hard * .12), rate: rand(.92, 1.1) }); };
export function dry() { if (!ac || ac.currentTime - clickAt < .15) return; clickAt = ac.currentTime; play('dry'); }
export const mark = kind => { play(kind === 'kill' ? 'kill' : kind === 'head' ? 'head' : 'tick', { rate: rand(.97, 1.03) }); };
// A shot that hit something real, by what it is made of (see matter.js).
const HITS = { wood: ['wood', 5], boards: ['wood', 5], soft: ['soft', 4], cloth: ['rip', 3], glass: ['glass', 4], screen: ['glass', 4], floor: ['tile', 4], stone: ['tile', 4], leaves: ['leaves', 3], metal: ['metal', 5], ice: ['icehit', 4] };
export const wall = (at, made) => { if (made === 'alive') return; if (made === 'flesh') { more.flesh(at); return; } const h = HITS[made], [name, n] = h && clips[h[0] + 0] ? h : ['wall', 5]; play(any(name, n), { at, rate: rand(.92, 1.08) }); if (made === 'screen') play(any('zap', 2), { at, wait: .012, rate: rand(.92, 1.1) }); };
export const metal = (at, weak = false) => { play(any('metal', 5), { at, rate: weak ? rand(1.25, 1.45) : rand(.93, 1.07), gain: weak ? .7 : 1 }); };

// ---- the drones
export const charge = (at, big) => { if (big) { chargeBig(at, big); return; } play('charge', { at, follow: true }); };
export const fire = at => { play(any('cannon', 3), { at, gain: 1.35, rate: rand(.96, 1.04) }); };
export const pass = at => { play(any('flyby', 3), { at, near: 9, rate: rand(.95, 1.05) }); };      // a shot coming in, just before it lands
export const fizz = at => { play(any('fizz', 2), { at, rate: rand(.94, 1.06) }); };
export const hurt = (angle, k = 1) => { if (ac && k > .5) hurtAt = ac.currentTime; play(any('hurt', 2), { pan: Math.sin(angle) * .5 + .001, rate: k > .5 ? rand(.96, 1.04) : rand(1.3, 1.5), gain: Math.min(1.2, k) }); };
export function boom(at, big = false) { play(big ? any('big', 2) : any('boom', 4), { at, near: 6, fade: .5, rate: rand(.94, 1.06) }); }
export function gone(at) { for (const v of voices) if (v.at === at) cut(v); }      // stops what stayed with something that is no more

// What each kind sounds like as it moves: the clip, how loud, and how near it has to be for all of that.
const HUM = { drone: ['rotor', 1, 4.5], dart: ['buzz', .55, 3.5], crawler: ['legs', .9, 4.5], rocket: ['rush', .8, 4], heavy: ['heavy', 1.1, 7], splitter: ['roll', 1.1, 5], bulwark: ['fans', 1.15, 5.5], bomber: ['props', 1.25, 6.5] };
// Every drone has its own rotors: higher when it comes closer or winds up, uneven when it is badly hit.
function engine(d, dt, t, share) {
  if (d.kind === 'zombie') { roar(d, t); tread(d, dt); return; } if (d.kind === 'cloaker') return;      // its steps come from cloaker.js
  let e = d.engine; if (e && !voices.has(e.fans)) e = d.engine = null; if (!d.alive) { if (e) { cut(e.fans); cut(e.sparks); cut(e.ward); d.engine = null; } return; }
  const at = d.pos, far = at.length() / span(), hum = HUM[d.kind] ?? HUM.drone; if (!e) { const fans = play(clips[hum[0]] ? hum[0] : 'rotor', { at, follow: true, loop: true, near: hum[2], fade: 1.15, gain: .001, from: rand(0, 1.4) }); if (!fans) return; e = d.engine = { fans, sparks: null, pace: rand(.93, 1.08), far, coming: 0, up: 0 }; }
  e.coming += ((dt ? (e.far - far) / dt : 0) - e.coming) * .3; e.far = far; e.up = Math.min(1, e.up + dt * 3); const worn = 1 - d.hp / d.full, cold = d.cold || 0;
  e.fans.gain = e.up * (d.kind === 'heavy' ? 1 : share) * hum[1] * (1 - .2 * worn) * (d.kind === 'crawler' ? d.mode === 'run' ? 1 : .15 : 1) * (d.iced > 0 ? 0 : 1 - .4 * cold) * (d.kind === 'splitter' ? d.rolling : 1); tune(e.fans, e.pace * (d.kind === 'splitter' ? (d.small ? 1.45 : .8) + .25 * d.rolling : 1) * (1 - .4 * cold) * (1 + Math.max(-.08, Math.min(.2, e.coming * .007)) + (d.charge ? .05 : 0) - worn * .07 + (worn > .5 ? .05 * Math.sin(t * 23) + .03 * Math.sin(t * 9.1) : 0)), t);
  if (d.kind === 'bulwark') { if (!e.ward || !voices.has(e.ward)) e.ward = play('ward', { at, follow: true, loop: true, near: 5, gain: .001, from: rand(0, 1.5) }); if (e.ward) { e.ward.gain = d.iced > 0 || d.lost >= 0 ? 0 : d.up * (.75 + .25 * d.gap); tune(e.ward, .86 + .16 * d.worth, t); } }      // its shield hums as long as it is up, and lower when there is little left of it
  if (worn > .3 && !e.sparks && d.kind !== 'splitter') e.sparks = play('strain', { at, follow: true, loop: true, from: rand(0, 1.8), gain: .5 }); if (e.sparks) e.sparks.gain = d.iced > 0 ? 0 : worn * .8;
}
// The fire in a furnace goes with it, and gets louder as it swells.
function roar(z, t) {
  let v = z.roar; if (v && !voices.has(v)) v = z.roar = null; if (!z.alive || !z.fire || z.iced > 0) { if (v) { cut(v, .12); z.roar = null; } return; }
  v ??= z.roar = play('belly', { at: z.pos, follow: true, loop: true, near: 5.5, gain: .001, from: rand(0, 2.6) }); if (!v) return; v.gain = (z.outside ? .5 : .95) * (1 + z.swollen * .7) * (1 - .5 * (z.cold || 0)); tune(v, 1 + z.swollen * .45 - .25 * (z.cold || 0), t);
}
// Bare feet on the floor: most shuffle, one that runs is heard coming, and so are the boots and the belt of one in armor.
function tread(z, dt) {
  if (!z.alive || z.outside || z.act !== 'walk' || z.went < .12) return; const n = z.now; z.tread = (z.tread ?? Math.random()) + dt * 2 * n.speed / n.c.T; if (z.tread < 1) return; z.tread %= 1; const fast = z.went > 1.1;
  if (z.strong) at2('body', z.pos, { gain: .5, rate: rand(.7, .8), near: 6 }); else if (z.plate) at2('gear', z.pos, { gain: fast ? 1.5 : 1, near: fast ? 8 : 6, rate: rand(.93, 1.06) * (1 + .02 * z.off_) }); else if (!fast && Math.random() < .4) at2('drag', z.pos, { gain: .9, near: 4 }); else at2('foot', z.pos, { gain: fast ? 1.5 : .9, near: fast ? 6 : 4, rate: rand(.9, 1.1) });
}
// ---- walls that burst, and the machines that come through
const at2 = (name, at, more) => { const n = counts[name] ||= Object.keys(clips).filter(k => k.replace(/\d+$/, '') === name && /\d$/.test(k)).length; return play(n ? any(name, n) : name, { at, rate: rand(.95, 1.05), ...more }); }, counts = {}; let clinkAt = 0, bricksAt = 0, burstAt = 0, moanAt = 0, thunkAt = 0, wind = null, hollow = null;
export const more = {
  thump: (at, n) => at2('thump', at, { gain: .7 + n * .15, near: 7, fade: .4 }), breach: (at, big) => { at2('breach', at, { near: 8, fade: .4, rate: big ? rand(.8, .86) : rand(.95, 1.05) }); }, brick: (at, hard) => { if (!ac || ac.currentTime - bricksAt < .05) return; bricksAt = ac.currentTime; at2('brick', at, { gain: Math.min(1, .3 + hard * .1), rate: rand(.85, 1.2) }); },
  whine: at => at2('whine', at, { follow: true, near: 7 }), land: at => at2('land', at), jump: at => at2('jump', at), hiss: at => at2('hiss', at, { follow: true, near: 7 }), scurry: at => at2('scurry', at, { follow: true }),
  burst: at => { if (!ac || ac.currentTime - burstAt < .06) return; burstAt = ac.currentTime; at2('gunburst', at, { near: 7 }); }, rocket: at => at2('launch', at, { near: 7 }), blast: at => at2('blast', at, { near: 8, fade: .4 }),
  power: on => { play(on ? 'powerdown' : 'powerup'); if (on) play('switch', { wait: .55, pan: .2 }); }, scanned: () => play('scan', { rate: rand(.97, 1.03) }), mapped: () => play('mapped'), bossDown: () => play('cleared', { wait: 1.9 }),
  // what is shot down: something in it bursts, it comes down with its rotors running wild, and breaks. muffled: a grenade that lands on a cushion
  struck(at, small, kind) { play(any('boom', 4), { at, near: 5, gain: small ? .4 : .55, rate: rand(1.4, 1.6) }); play(any('metal', 5), { at, rate: rand(.7, .8) }); if (small || kind) more.falling(at, small, kind); },
  falling(at, small, kind) { const v = play(small ? 'buzz' : clips[HUM[kind]?.[0]] ? HUM[kind][0] : 'rotor', { at, follow: true, loop: true, near: small ? 5 : 6, gain: small ? .8 : 1.1, rate: small ? 1.25 : 1.3, from: rand(0, 1) }); if (v) tune(v, small ? 1.9 : .55, ac.currentTime, small ? 1 : 1.3); if (!small) play('strain', { at, follow: true, loop: true, gain: .8, from: rand(0, 1.8) }); },
  crash(at, small) { gone(at); boom(at); if (!small) at2('thunk', at, { near: 6, gain: .9, rate: rand(.7, .8) }); at2('clank', at, { near: 6, gain: small ? .5 : 1, wait: rand(.1, .2), rate: rand(.75, .9) }); }, falls: at => { more.falling(at); }, muffled: at => at2('soft', at, { gain: .6, rate: rand(.7, .8) }),
  // lightning and ice
  zapped: (at, i) => at2('shock', at, { near: 7, gain: [1, .7, .5][i], wait: i * .035 }), singe: at => at2('shock', at, { near: 5, gain: .6, rate: rand(.8, .95) }), ice(at, hard) { at2('icehit', at, { near: 5, gain: hard ? .8 : 1 }); }, froze: at => at2('freeze', at, { near: 8 }), thawed: at => at2('icehit', at, { near: 6, gain: .7, rate: rand(.7, .8) }),
  shatter: (at, big) => at2('shatter', at, { near: 9, fade: .5, rate: rand(.95, 1.05) * (big < .6 ? 1.18 : 1) }), clink(at, hard) { if (!ac || ac.currentTime - clinkAt < .045) return; clinkAt = ac.currentTime; at2('clink', at, { gain: Math.min(.9, .12 + hard * .1), rate: rand(.85, 1.25) }); },
  // the night with the dead
  nightfall() { play('dusk'); wind = play('night', { loop: true, wait: 1.2, gain: .001 }); if (wind) { wind.loud.a = wind.loud.b = .001; set(wind.loud, .75, ac.currentTime + 1.2, 3); } },
  sunrise() { cut(wind, 2.5); wind = null; play('dawn', { wait: .25 }); }, wave: last => { play(last ? 'wavelast' : 'wave', { wait: .1 }); }, survived: () => { play('survived', { wait: .35 }); }, thunder: wait => { play(any('thunder', 2), { wait, pan: rand(-.5, .5), gain: rand(.6, 1), rate: rand(.9, 1.05) }); },
  nail: at => { at2('nail', at, { near: 7 }); at2('nail', at, { near: 7, wait: rand(.12, .16), gain: .55 }); }, knock: (at, broke) => { at2('bang', at, { near: 7, gain: rand(.75, 1.05) }); if (broke) at2('snap', at, { near: 7 }); }, plank: (at, hard) => at2('plank', at, { gain: Math.min(1, .35 + hard * .12), rate: rand(.88, 1.12) }),
  flesh: (at, skull) => at2(skull ? 'skull' : 'flesh', at, { near: 7 }), torn: at => at2('torn', at, { near: 6 }), burn(at, z) { if (z?.kind !== 'cloaker') at2('ash', at, { near: 5 }); }, claw: angle => play(any('claw', 3), { pan: Math.sin(angle) * .6 + .001 }),
  moan(at, z) { if (z.kind === 'cloaker' || !ac || ac.currentTime - moanAt < (z.strong ? .3 : .55)) return; moanAt = ac.currentTime; if (z.strong) at2('brute', at, { follow: true, near: 7, gain: .7, rate: rand(.82, .92) }); else if (z.sort === 'spitter') { if (z.act !== 'wind' && z.act !== 'spew') at2('sickmoan', at, { follow: true, near: 6, gain: z.outside ? .6 : .9 }); } else if (z.plate?.helmet.on) at2('muffled', at, { follow: true, near: 6, gain: z.outside ? .6 : 1 }); else at2('moan', at, { follow: true, gain: z.outside ? .6 : .9, rate: rand(.9, 1.1) * (z.fire ? .8 : z.size_ > 1 ? .96 : 1.04) }); },
  lunge(at, z) { if (z.kind === 'cloaker') return; if (z.strong) at2('brute', at, { follow: true, near: 8 }); else if (z.plate?.helmet.on) at2('muffled', at, { follow: true, near: 7, rate: rand(1.12, 1.24) }); else if (z.act === 'climb' && z.gait.clip === 'run') at2('scream', at, { follow: true, near: 7 }); else if (z.act !== 'climb' || Math.random() < .5) at2('lunge', at, { follow: true, near: 6, rate: rand(.92, 1.08) }); },
  dead: (at, z) => { if (z.kind === 'cloaker') { at2('fail', at, { near: 8, rate: z.strong ? rand(.78, .84) : rand(.95, 1.05) }); return; } if (z.fire) return; if (z.strong) at2('brute', at, { near: 8, rate: rand(.66, .72) }); else if (z.plate?.helmet.on) at2('muffled', at, { near: 6, rate: rand(.74, .82) }); else if (!z.lost.head) at2('groan', at, { near: 6, gain: .9 }); }, thud: (at, strong, z) => { if (z?.kind === 'cloaker') at2('clatter', at, { near: 7, rate: strong ? rand(.8, .86) : rand(.95, 1.05) }); else if (strong) play('bodybig', { at, near: 8 }); else at2('body', at, { gain: .9, near: 5 }); },
  // the one with a fire in its belly: it hisses at the player, it swells, it bursts
  fuse: at => at2('fuse', at, { follow: true, near: 7, rate: 1 }), swell: at => at2('swells', at, { near: 8 }), erupt: at => at2('erupt', at, { near: 8, fade: .45, rate: rand(.94, 1.06) }),
  // the spitter: it comes up its throat, and out. What it spits wobbles along, bursts when it is shot, or lands on the player
  gurgle(at, z) { z.throat_ = at2('gurgle', at, { follow: true, near: 9, fade: .5, rate: rand(.96, 1.04) }); }, spat(at, z, o) { cut(z.throat_, .06); z.throat_ = null; at2('spat', at, { near: 9, fade: .5 }); if (o) play('flung', { at: o.position, follow: true, near: 6, rate: rand(.94, 1.06) }); },
  popped(at, big) { if (!big) gone(at); at2('pops', at, { near: big ? 6 : 8, gain: big ? .8 : 1, rate: big ? rand(.72, .82) : rand(.95, 1.06) }); }, chokes(at, z) { cut(z.throat_, .05); z.throat_ = null; at2('chokes', at, { follow: true, near: 8 }); }, splat: angle => { play(any('splat', 2), { pan: Math.sin(angle) * .35 + .001, rate: rand(.95, 1.05) }); },
  // the warden: shots ring off its armor, pieces of that tear off and clatter on the floor, and without its vest it roars
  rings: (at, part) => at2('rings_', at, { near: 7, gain: part === 'visor' ? .7 : 1, rate: rand(.94, 1.07) * (part === 'vest' ? .86 : part === 'visor' ? 1.25 : part === 'helmet' ? 1.08 : 1) }), sheds: (at, name) => { at2(name === 'visor' ? 'visor' : 'sheds', at, { near: 8, fade: .5, rate: rand(.95, 1.05) * (name === 'vest' ? .84 : name === 'helmet' ? 1 : 1.1) }); },
  clatters: (at, hard, o) => { at2('clatters', at, { near: 6, gain: Math.min(1, .25 + hard * .3), rate: rand(.93, 1.07) * (o.name === 'vest' || o.name === 'back' ? .8 : o.name === 'visor' ? 1.3 : 1) }); }, roars: at => { moanAt = ac ? ac.currentTime + 1 : 0; at2('rages', at, { follow: true, near: 10, fade: .5, rate: rand(.96, 1.04) }); },
  // the bulwark's shield: a shot runs into it, it fails, and it is back. The bomber turns on the player and lets go; its bomb ticks, and springs up again
  shielded: at => at2('deflect', at, { near: 7, gain: .8, rate: rand(.92, 1.08) }), shieldDown(at) { for (const v of voices) if (v.at === at && !v.loop) cut(v); at2('shieldfail', at, { near: 9, fade: .5 }); }, shieldUp: at => at2('shieldback', at, { near: 7 }), draws: at => at2('draws', at, { follow: true, near: 8, rate: 1 }), slugs: at => at2('slug', at, { near: 8, fade: .5 }),
  bears: at => at2('dives', at, { follow: true, near: 9, fade: .5, rate: 1 }), lets: at => at2('lets', at, { near: 8 }), skips: (at, n) => at2('hop', at, { near: 8, fade: .5, rate: rand(.95, 1.05) * (1 + .05 * n) }), tick: (at, k) => at2('beep', at, { near: 7, gain: .5 + .4 * k, rate: 1 + .45 * k }),
  // a black hole: it opens, hums while it pulls, and gives way. A saw blade goes through something, bounces, or stays stuck
  opened(at) { at2('opens', at, { near: 9, fade: .5 }); at2('pulls', at, { follow: true, near: 8, fade: .5, rate: 1 }); }, caves: at => at2('caves', at, { near: 9, fade: .4 }),
  cuts: (at, flesh) => at2(flesh ? 'hews' : 'shears', at, { near: 8 }), rang: (at, made, hard) => { at2('rings', at, { near: 7, gain: .5 + .5 * hard, rate: rand(.92, 1.1) }); wall(at, made); }, stuck: (at, made) => { at2('sticks', at, { near: 7 }); wall(at, made); },
  // what they leave behind: it appears, glows until it is taken or falls to ash, and what it does is over
  left: at => { at2('gift', at, { near: 8, fade: .5, rate: 1 }); at2('shine', at, { follow: true, loop: true, near: 5, gain: .5, wait: .4, rate: 1 }); }, faded(at) { more.unlit(at); at2('ash', at, { near: 5, gain: .7 }); }, unlit(at) { for (const v of voices) if (v.loop && v.at === at) cut(v, .15); }, over: () => play('ended'),
  took(kind, at) { gone(at); play('taken'); const name = { stim: 'stim', twice: 'twice', hot: 'hot', ice: 'deepfreeze' }[kind]; if (name) play(name, { wait: .03 }); },
  // the guns' specials: fire goes over to somebody, a small grenade goes off, the rail gun's shot comes off a wall
  ignites: at => at2('ignites', at, { near: 7 }), cracks: at => at2('cracks', at, { near: 7, fade: .5 }), pings: at => at2('pings', at, { near: 8 }),
  // the player's own drone: it comes, and shoots
  joins(at) { const v = play('hums', { at, follow: true, loop: true, near: 3, gain: .001, from: rand(0, 1) }); if (v) v.gain = .28; at2('joins', at, { follow: true, near: 5, rate: 1 }); }, helps: at => at2('helps', at, { near: 6 }),
  // what hunts in the dark. Its clicks and steps are loud enough to find it by
  click: (at, z) => at2('click', at, { near: 7, gain: z.hidden ? 1 : .6, rate: (z.strong ? .78 : 1) * rand(.93, 1.07) }), step: (at, z) => { const run = z.act === 'dash'; at2('mstep', at, { near: 6, gain: run ? .9 : z.act === 'walk' && z.shown > 0 ? .8 : .55, rate: (z.strong ? .8 : 1) * rand(.93, 1.07) }); },
  cloak: (at, on, z) => at2(on ? 'cloakon' : 'cloakoff', at, { near: 6, gain: on ? .8 : 1, rate: (z.strong ? .84 : 1) * rand(.95, 1.05) }), wind: (at, z) => at2('windup', at, { follow: true, near: 9, fade: .5, gain: 1.15, rate: z.strong ? 1.1 : 1 }), dash: (at, z) => at2('dash', at, { follow: true, near: 7, rate: z.strong ? .85 : 1 }),
  swing: (at, z) => at2('slash', at, { near: 7, wait: .22, rate: (z.strong ? .84 : 1) * rand(.95, 1.05) }), leap: at => at2('dash', at, { near: 5, gain: .5, rate: 1.3 }), reel: at => { at2('cloakoff', at, { near: 7, rate: 1.25 }); at2('mstep', at, { near: 6, wait: .16 }); }, call: at => at2('call', at, { near: 14, fade: .4 }), slashed: angle => play(any('cut', 3), { pan: Math.sin(angle) * .5 + .001, rate: rand(.95, 1.05) }),
  // the armoured ball
  jaw: (at, o) => at2('jaw', at, { follow: true, near: 7, rate: o.small ? 1.5 : 1, gain: o.small ? .7 : 1 }), spring: (at, o) => at2('spring', at, { near: 7, rate: o.small ? 1.45 : 1, gain: o.small ? .7 : 1 }), hop: (at, o) => at2('spring', at, { near: 5, gain: .4, rate: o.small ? 1.6 : 1.15 }), split: at => at2('split', at, { near: 9, fade: .45 }),
  thrown: (at, o) => { at2('thunk', at, { near: 7, rate: o.small ? 1.5 : 1 }); at2('jaw', at, { near: 6, gain: .6, rate: o.small ? 2.1 : 1.6 }); },
  thunk(at, hard, o) { if (!ac || ac.currentTime - thunkAt < .06) return; thunkAt = ac.currentTime; at2('thunk', at, { near: 6, gain: Math.min(1, .3 + hard * .16) * (o.small ? .7 : 1), rate: (o.small ? 1.6 : 1) * rand(.93, 1.07) }); },
  // the dark
  blackout() { play('powerdown'); play('switch', { wait: .55, pan: .2 }); hollow = play('gloom', { loop: true, wait: 1, gain: .001 }); if (hollow) { hollow.loud.a = hollow.loud.b = .001; set(hollow.loud, .8, ac.currentTime + 1, 3); } },
  ping: () => play('ping', { gain: .8 }), buzz: () => play(any('flick', 2), { pan: rand(-.5, .5), gain: rand(.6, .9) }), torch: on => play(on ? 'torchon' : 'torchoff'), restored() { cut(hollow, 1.5); hollow = null; play('powerup'); play('cleared', { wait: .9 }); },
};
export const chargeBig = (at, time) => at2('charge2', at, { follow: true, near: 8, fade: .5, rate: 1, from: Math.max(0, (clips.charge2?.duration ?? 0) - time) });      // it ends as the core goes off

let skip = 0, since = 0;
export function step(drones, dt) {
  since += dt; if (!ac || ac.state !== 'running' || (skip = !skip)) return; const t = ac.currentTime; facing(); let n = 0; for (const d of drones) if (d.alive) n++; for (const d of drones) engine(d, since, t, .8 / Math.max(1, n) ** .42); since = 0;      // many together are not much louder than one
  for (const v of voices) if (v.ends < t) voices.delete(v); else if (v.at) heard(v, t);
  const blow = t - hurtAt, want = blow < .3 ? .4 : t - shotAt < .13 ? .6 : 1; set(ears, blow < .15 ? 700 : Math.min(pace < 1 ? 2600 : 20000, 700 * 30 ** ((blow - .15) / .55)), t);      // a hit takes the breath away: the room goes dull for a moment
  soft += (want - soft) * (want < soft ? .8 : .09); set(room, soft, t);
}
// The round is over: nothing goes on by itself. What has just been set off may ring out, unless `now`.
export function hush(now = false) { if (!ac) return; for (const v of [...voices]) if (now || v.loop || v.starts > ac.currentTime) cut(v, .25); ring = null; }

// ---- time goes slowly for a while: everything in the room sounds lower and duller, and the player hears their own heart
const DRAWL = .55; let heart = null;
export function slow(on) {
  if (!ac || on === pace < 1) return; const was = pace, t = ac.currentTime; pace = on ? DRAWL : 1; for (const v of voices) if (v.at && !(v.ends < t)) { tune(v, v.own, t, on ? .16 : .3); if (!v.loop) v.ends = Math.max(t, v.starts) + (v.ends - Math.max(t, v.starts)) * was / pace; }
  if (on) { play('slowin'); heart = play('heart', { loop: true, wait: .25 }); } else { cut(heart, .2); heart = null; play('slowout'); }
}
// ---- fire: the nearest of those who burn is heard crackling. list: as in fire.js, the nearest first
let crackles = null;
export function fires(list) {
  if (crackles && !voices.has(crackles)) crackles = null; const o = list[0]; if (!o) { if (crackles) { cut(crackles, .25); crackles = null; } return; }
  crackles ??= play('burns', { at: o.f.pos, loop: true, near: 5, gain: .001, from: rand(0, 1.5) }); if (crackles) { crackles.at.lerp(o.f.pos, .3); crackles.gain = Math.min(1, .55 + .15 * list.length) * Math.min(1, o.left / .4); }
}
// ---- the shock vest lets go, and is charged again
export const vest = () => { play('vest0'); hurtAt = ac ? ac.currentTime - .2 : hurtAt; }, recharged = () => { play('charged', { gain: .7 }); };

// ---- the airstrike, the last seconds, and the end of the round
export const ready = () => { play('radio'); };
export function strike() { const v = play('jet', { from: .9 }); if (v) { v.loud.a = v.loud.b = v.g.gain.value = 0; set(v.loud, 1, ac.currentTime, .12); } }
export const beep = () => { play('beep'); };
export const record = () => { play('record'); };
export const win = () => { play('win'); };
export const lose = () => { play('lose'); };

// ---- coins and upgrades
export const coins = n => { play('coins0', { gain: .8 }); if (n > 250) play('coins1', { wait: .22, gain: .8 }); }, fitted = () => { play('fitted', { rate: rand(.97, 1.03) }); }, getUp = () => { hurtAt = -9; play('getup'); };
