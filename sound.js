// The sounds: real recordings and made-up ones, mixed by art-source/sounds/ and kept end to end in art/sounds.mp3.
// art/sounds.json says where each one starts and how long it is. What happens in the room is heard from its place:
// from the left or the right, duller behind the player, softer far away, and it moves as the player turns.
import * as THREE from './vendor/three.module.js';
import { look } from './view.js';
import { span } from './shape.js';

const clips = {}, voices = new Set(), rand = (a, b) => a + Math.random() * (b - a);
let ac = null, all, hands, around, daze;      // hands: the gun and what the player feels. around: the room, which steps back while the gun fires.

const later = {}, once = name => (later[name] ??= load(name).catch(e => { later[name] = null; throw e; }));
export const loadMore = () => once('sounds2'), loadHits = () => once('hits');      // the machines and the walls, and bullets on different things
export async function load(set_ = 'sounds') {
  const file = name => fetch(new URL('art/' + name + '?v=16', document.baseURI)).then(r => { if (!r.ok) throw new Error(name + ' ' + r.status); return r; });
  const [map, data] = await Promise.all([file(set_ + '.json').then(r => r.json()), file(set_ + '.mp3').then(r => r.arrayBuffer())]);
  const Offline = window.OfflineAudioContext || window.webkitOfflineAudioContext, desk = new Offline(2, 1, 48000), tape = await new Promise((ok, no) => { desk.decodeAudioData(data, ok, no)?.catch?.(no); });
  const rate = tape.sampleRate, left = tape.getChannelData(0); let pip = 0; while (pip < rate * .19 && Math.abs(left[pip]) < .2) pip++;      // a pip at .05 s shows how far this phone's decoder is off
  const late = pip < rate * .19 ? pip - rate * .05 : 0;
  for (const [name, [at, long]] of Object.entries(map)) {
    const a = Math.max(0, Math.round(at * rate + late)), n = Math.round(long * rate), b = desk.createBuffer(2, n, rate);
    for (const c of [0, 1]) b.copyToChannel(tape.getChannelData(Math.min(c, tape.numberOfChannels - 1)).subarray(a, a + n), c); clips[name] = b;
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
const wake = () => { if (ac && ac.state !== 'running') ac.resume()?.catch?.(() => {}); };      // iPhones pause the sound after a call or a look at another app
document.addEventListener('visibilitychange', () => { if (document.hidden) ac?.suspend()?.catch?.(() => {}); else wake(); }); addEventListener('pointerdown', wake, true);

// ---- one sound
const GLIDE = .05;      // seconds a setting takes to move, so nothing clicks. Only two steps ever wait in it.
const knob = q => ({ q, a: q.value, b: q.value, t: -1 });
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
  const t = ac.currentTime, s = ac.createBufferSource(), g = ac.createGain(), v = { s, g, gain, near, fade, loop, at: at && (follow ? at : at.clone()), starts: t + wait, ends: loop ? Infinity : t + wait + (b.duration - from) / rate };
  s.buffer = b; s.loop = loop; s.playbackRate.value = rate; g.gain.value = gain; v.loud = knob(g.gain); v.rate = knob(s.playbackRate); let end = s;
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
  play(any('rifle', 6), { gain: rand(.9, 1.08), rate: rand(.975, 1.025) }); ring = play('tail', { wait: .112 });      // the echo is only heard after the last shot
  play(any('case', 5), { wait: rand(.45, .7), pan: rand(.15, .5), gain: rand(.5, 1) });
}
export const begin = () => { play('raise', { wait: .25 }); };
// Reloading and changing guns: what is heard when, in parts of the time the reload takes. rate: heavier things sound lower.
const LOADS = [[['mag_out', .184, 1], ['mag_in', .6, 1], ['bolt', .721, 1], ['raise', .82, 1]], [['mag_out', .184, .9], ['mag_in', .6, .9], ['rack', .826, 1], ['raise', .84, 1]], [['mag_out', .184, 1.14], ['mag_in', .6, 1.12], ['railup', .64, 1.25], ['raise', .82, 1]], [['mag_out', .184, .76], ['mag_in', .6, .76], ['drum', .76, .92], ['raise', .84, .92]]];
export function reload(i = 0, time = 1.9) { quiet(); change_ = [play('lower'), ...LOADS[i].map(([name, at, rate]) => play(name, { wait: Math.max(0, at * time - (name === 'mag_in' ? .32 / rate : 0)), rate }))]; }
const quiet = () => { for (const v of change_) cut(v); change_ = []; };
export const change = () => { quiet(); play('lower', { rate: 1.12 }); };
export const raise = (i = 0) => { play('raise', { rate: [1, .94, 1.06, .88][i] }); if (i === 1) play('rack', { wait: .1, gain: .7 }); if (i === 2) play('railup', { wait: .05, gain: .7, rate: 1.3 }); if (i === 3) play('drum', { wait: .14, gain: .8 }); };
export const clank = (at, hard) => { play(any('clank', 3), { at, gain: Math.min(1.2, .35 + hard * .12), rate: rand(.92, 1.1) }); };
export function dry() { if (!ac || ac.currentTime - clickAt < .15) return; clickAt = ac.currentTime; play('dry'); }
export const mark = kind => { play(kind === 'kill' ? 'kill' : kind === 'head' ? 'head' : 'tick', { rate: rand(.97, 1.03) }); };
// A shot that hit something real, by what it is made of (see matter.js).
const HITS = { wood: ['wood', 5], boards: ['wood', 5], soft: ['soft', 4], cloth: ['rip', 3], glass: ['glass', 4], screen: ['glass', 4], floor: ['tile', 4], stone: ['tile', 4], leaves: ['leaves', 3], metal: ['metal', 5] };
export const wall = (at, made) => { if (made === 'alive') return; const h = HITS[made], [name, n] = h && clips[h[0] + 0] ? h : ['wall', 5]; play(any(name, n), { at, rate: rand(.92, 1.08) }); if (made === 'screen') play(any('zap', 2), { at, wait: .012, rate: rand(.92, 1.1) }); };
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
const HUM = { drone: ['rotor', 1, 4.5], dart: ['buzz', .55, 3.5], crawler: ['legs', .9, 4.5], rocket: ['rush', .8, 4], heavy: ['heavy', 1.1, 7] };
// Every drone has its own rotors: higher when it comes closer or winds up, uneven when it is badly hit.
function engine(d, dt, t, share) {
  if (d.kind === 'zombie') return;
  let e = d.engine; if (e && !voices.has(e.fans)) e = d.engine = null; if (!d.alive) { if (e) { cut(e.fans); cut(e.sparks); d.engine = null; } return; }
  const at = d.pos, far = at.length() / span(), hum = HUM[d.kind] ?? HUM.drone; if (!e) { const fans = play(clips[hum[0]] ? hum[0] : 'rotor', { at, follow: true, loop: true, near: hum[2], fade: 1.15, gain: .001, from: rand(0, 1.4) }); if (!fans) return; e = d.engine = { fans, sparks: null, pace: rand(.93, 1.08), far, coming: 0, up: 0 }; }
  e.coming += ((dt ? (e.far - far) / dt : 0) - e.coming) * .3; e.far = far; e.up = Math.min(1, e.up + dt * 3); const worn = 1 - d.hp / d.full;
  e.fans.gain = e.up * (d.kind === 'heavy' ? 1 : share) * hum[1] * (1 - .2 * worn) * (d.kind === 'crawler' ? d.mode === 'run' ? 1 : .15 : 1); set(e.fans.rate, e.pace * (1 + Math.max(-.08, Math.min(.2, e.coming * .007)) + (d.charge ? .05 : 0) - worn * .07 + (worn > .5 ? .05 * Math.sin(t * 23) + .03 * Math.sin(t * 9.1) : 0)), t);
  if (worn > .3 && !e.sparks) e.sparks = play('strain', { at, follow: true, loop: true, from: rand(0, 1.8), gain: .5 }); if (e.sparks) e.sparks.gain = worn * .8;
}
// ---- walls that burst, and the machines that come through
const at2 = (name, at, more) => { const n = counts[name] ??= Object.keys(clips).filter(k => k.replace(/\d+$/, '') === name && /\d$/.test(k)).length; return play(n ? any(name, n) : name, { at, rate: rand(.95, 1.05), ...more }); }, counts = {}; let bricksAt = 0, burstAt = 0;
export const more = {
  thump: (at, n) => at2('thump', at, { gain: .7 + n * .15, near: 7, fade: .4 }), breach: (at, big) => { at2('breach', at, { near: 8, fade: .4, rate: big ? rand(.8, .86) : rand(.95, 1.05) }); }, brick: (at, hard) => { if (!ac || ac.currentTime - bricksAt < .05) return; bricksAt = ac.currentTime; at2('brick', at, { gain: Math.min(1, .3 + hard * .1), rate: rand(.85, 1.2) }); },
  whine: at => at2('whine', at, { follow: true, near: 7 }), land: at => at2('land', at), jump: at => at2('jump', at), hiss: at => at2('hiss', at, { follow: true, near: 7 }), scurry: at => at2('scurry', at, { follow: true }),
  burst: at => { if (!ac || ac.currentTime - burstAt < .06) return; burstAt = ac.currentTime; at2('gunburst', at, { near: 7 }); }, rocket: at => at2('launch', at, { near: 7 }), blast: at => at2('blast', at, { near: 8, fade: .4 }),
  power: on => { play(on ? 'powerdown' : 'powerup'); if (on) play('switch', { wait: .55, pan: .2 }); }, scanned: () => play('scan', { rate: rand(.97, 1.03) }), mapped: () => play('mapped'), bossDown: () => play('cleared', { wait: 1.9 }),
  // the night with the dead
  nightfall: () => {}, wave: last => {}, sunrise: () => {}, thunder: wait => {}, nail: at => {}, knock: (at, broke) => {}, plank: (at, hard) => {}, flesh: (at, skull) => {}, moan: at => {}, lunge: at => {}, torn: at => {}, dead: at => {}, thud: at => {}, claw: angle => {},
};
export const chargeBig = (at, time) => at2('charge2', at, { follow: true, near: 8, fade: .5, rate: 1, from: Math.max(0, (clips.charge2?.duration ?? 0) - time) });      // it ends as the core goes off

let skip = 0, since = 0;
export function step(drones, dt) {
  since += dt; if (!ac || ac.state !== 'running' || (skip = !skip)) return; const t = ac.currentTime; facing(); let n = 0; for (const d of drones) if (d.alive) n++; for (const d of drones) engine(d, since, t, .8 / Math.max(1, n) ** .42); since = 0;      // many together are not much louder than one
  for (const v of voices) if (v.ends < t) voices.delete(v); else if (v.at) heard(v, t);
  const blow = t - hurtAt, want = blow < .3 ? .4 : t - shotAt < .13 ? .6 : 1; set(ears, blow < .15 ? 700 : Math.min(20000, 700 * 30 ** ((blow - .15) / .55)), t);      // a hit takes the breath away: the room goes dull for a moment
  soft += (want - soft) * (want < soft ? .8 : .09); set(room, soft, t);
}
// The round is over: nothing goes on by itself. What has just been set off may ring out, unless `now`.
export function hush(now = false) { if (!ac) return; for (const v of [...voices]) if (now || v.loop || v.starts > ac.currentTime) cut(v, .25); ring = null; }

// ---- the airstrike, the last seconds, and the end of the round
export const ready = () => { play('radio'); };
export function strike() { const v = play('jet', { from: .9 }); if (v) { v.loud.a = v.loud.b = v.g.gain.value = 0; set(v.loud, 1, ac.currentTime, .12); } }
export const beep = () => { play('beep'); };
export const win = () => { play('win'); };
export const lose = () => { play('lose'); };
