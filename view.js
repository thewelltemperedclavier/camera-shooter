// Where the phone points, how it is held, and how the camera picture lines up with it.
// The game is always drawn sideways on the phone, whether the phone's rotation lock is on or not.
import * as THREE from './vendor/three.module.js';

const Q = THREE.Quaternion, V3 = THREE.Vector3, D = Math.PI / 180;
const page = document.getElementById('view');

// ---- the page, turned to stay level. grip: 90 when the top of the phone points left, 270 when it points right.
export const size = { w: 0, h: 0, turn: 0 };                // the game's own width and height, and how far it is turned on the page, clockwise
let grip = 90, wrong = 0; const rollBack = new Q();
const angle = () => (((screen.orientation?.angle ?? window.orientation ?? 0) % 360) + 360) % 360;
export function fit() {
  const w = document.body.clientWidth, h = document.body.clientHeight, upright = h > w; let turn = (grip - angle() + 360) % 360; if ((turn % 180 !== 0) !== upright) turn = upright ? 90 : 0;
  rollBack.setFromAxisAngle(Z, -(angle() + turn) * D); if (w === size.pw && h === size.ph && turn === size.turn) return; Object.assign(size, { pw: w, ph: h, turn, w: Math.max(w, h), h: Math.min(w, h), upright });
  page.style.width = size.w + 'px'; page.style.height = size.h + 'px'; page.style.transform = { 0: 'none', 90: `translate(${w}px,0) rotate(90deg)`, 180: `translate(${w}px,${h}px) rotate(180deg)`, 270: `translate(0,${h}px) rotate(270deg)` }[turn]; page.dataset.turn = turn; page.style.setProperty('--vh', size.h / 100 + 'px'); page.style.setProperty('--vw', size.w / 100 + 'px');
}
const Z = new V3(0, 0, 1), up = new V3();
for (const [on, ev] of [[window, 'resize'], [window, 'orientationchange'], [screen.orientation, 'change']]) on?.addEventListener?.(ev, () => { fit(); setTimeout(fit, 60); setTimeout(fit, 400); });

// Readings and pictures are made on an even beat but arrive unevenly. This gives back the even times, so movement stays smooth.
class Beat {
  constructor(step, skips) { this.step = this.usual = step; this.skips = skips; this.at = -1e9; }
  tick(t) { const n = this.skips ? Math.max(1, Math.round((t - this.at) / this.step)) : 1, next = this.at + n * this.step, off = t - next; if (Math.abs(off) > Math.max(50, this.step * 1.6)) this.at = t; else { this.at = next + off * .12; this.step = Math.max(this.usual * .4, Math.min(this.usual * 2.2, this.step + off * .01 / n)); } return this.at; }
}

// ---- movement: every reading of the last second, steadied when the phone is held still and quick when it moves
const beat = new Beat(1000 / 60);
const N = 96, log = Array.from({ length: N }, () => ({ t: -1e9, q: new Q() })); let head = 0, count = 0, speed = 0;
const step1 = new Q(), ahead = new Q(), raw = new Q(), rawWas = new Q(), steady = new Q(), euler = new THREE.Euler(), flat = new Q(-Math.SQRT1_2, 0, 0, Math.SQRT1_2), tmp = new Q(), inv = new Q();
export let hasMotion = false; export const look = new Q(), turning = { x: 0, y: 0 };      // where the view points in this picture, and how fast it turns
function onMotion(e) {
  if (e.alpha == null || e.beta == null) return; const t = beat.tick(performance.now()); raw.setFromEuler(euler.set(e.beta * D, e.alpha * D, -e.gamma * D, 'YXZ')).multiply(flat);
  const last = log[head], dt = Math.min(.2, (t - last.t) / 1000); if (!hasMotion) steady.copy(raw); else if (dt > .001) { const s = raw.angleTo(rawWas) / dt; speed += (s - speed) * (1 - Math.exp(-dt * 24)); steady.slerp(raw, 1 - Math.exp(-6.28 * dt * (3 + 20 * speed))); } else return;
  rawWas.copy(raw); head = (head + 1) % N; log[head].t = t; log[head].q.copy(steady); count = Math.min(N, count + 1);
  up.set(0, 1, 0).applyQuaternion(inv.copy(steady).invert()); const other = up.x > 0 ? 90 : 270;      // which long side of the phone is up
  if (other === grip || Math.abs(up.x) < .5) wrong = 0; else if (!hasMotion || (wrong += dt) > .6) { wrong = 0; grip = other; fit(); }
  hasMotion = true;
}
// Must be called from a tap: iPhone asks the person for motion access.
export async function askMotion() {
  try {
    const E = window.DeviceOrientationEvent; if (!E) return;
    if (E.requestPermission && await E.requestPermission() !== 'granted') return;
    removeEventListener('deviceorientation', onMotion); addEventListener('deviceorientation', onMotion);
  } catch (e) { console.warn('Motion unavailable', e); }
}
// Where the phone pointed at a moment in the last second.
export function lookAt(t, out) {
  if (!count) return out.identity(); let i = head; for (let k = 0; k < count - 1 && log[i].t > t; k++) i = (i + N - 1) % N; const a = log[i], b = log[(i + 1) % N];
  if (i !== head) { if (b.t > a.t && t > a.t) out.copy(a.q).slerp(b.q, Math.min(1, (t - a.t) / (b.t - a.t))); else out.copy(a.q); }
  else { out.copy(a.q); const c = log[(head + N - 1) % N], gap = a.t - c.t; if (count > 1 && gap > 2 && gap < 60 && t > a.t) { step1.copy(c.q).invert().multiply(a.q); for (let k = Math.min(1.6, (t - a.t) / gap); k > 0; k--) out.multiply(ahead.identity().slerp(step1, Math.min(1, k))); } }      // newer than the last reading: carry on the same way
  return out.multiply(rollBack);
}

// ---- the camera. An iPhone's main camera sees about 66 degrees along its long side, and its picture is some 65 ms old when it
// arrives (45 ms when the browser says when it was caught). Both differ between phones, so `learn` works them out from how the
// picture slides while the phone turns.
const stored = (() => { try { const s = JSON.parse(localStorage.getItem('camera-shooter-lens')); return s && s.half > .45 && s.half < .85 && s.delay >= 0 && s.delay < 250 ? s : null; } catch { return null; } })();
export const cam = { half: stored?.half ?? Math.tan(33 * D), delay: 65, w: 1280, h: 720, turn: 0, at: 0, q: new Q(), learned: false, exact: null };      // half: how far to the side it sees at 1 m; q: where the phone pointed when the picture now showing was taken
let pictureBeat = new Beat(1000 / 30, true);
// now: when the picture arrived; caught: when the camera handed it over, where the browser tells
export function newPicture(video, now, caught) {
  const exact = caught > now - 400 && caught < now + 30; if (exact !== cam.exact) { cam.exact = exact; const s = stored?.exact === exact ? stored : null; cam.delay = s?.delay ?? (exact ? 45 : 65); cam.learned = !!s; pictureBeat = new Beat(1000 / 30, true); xx.fill(0); xm.fill(0); mm = 0; }
  const w = video.videoWidth, h = video.videoHeight; cam.turn = (h > w) === size.upright ? size.turn : 0; const side = cam.turn % 180 !== 0; cam.w = side ? h : w; cam.h = side ? w : h; cam.at = pictureBeat.tick(exact ? caught : now); lookAt(cam.at - cam.delay, cam.q);
}
const LAGS = 25, STEP = 10, xx = new Float64Array(LAGS), xm = new Float64Array(LAGS); let mm = 0; const c0 = new Q(), c1 = new Q(), ray = new V3();
// moved: how far the picture slid between two pictures, in parts of its width and height; t0, t1: when each arrived
export function learn(moved, t0, t1) {
  if (!hasMotion || !moved || moved.sure < .3 || t1 - t0 > 400) return; const mx = moved.x, my = moved.y * cam.h / cam.w, m2 = mx * mx + my * my; let most = 0; const rows = [];
  for (let i = 0; i < LAGS; i++) { lookAt(t0 - i * STEP, c0); lookAt(t1 - i * STEP, c1); ray.set(0, 0, -1).applyQuaternion(c0).applyQuaternion(inv.copy(c1).invert()); const x = ray.x / -ray.z, y = -ray.y / -ray.z; rows.push([x, y]); most = Math.max(most, x * x + y * y); }
  if (most < 2e-4 || most > .16) return; mm = mm * .985 + m2; rows.forEach(([x, y], i) => { xx[i] = xx[i] * .985 + x * x + y * y; xm[i] = xm[i] * .985 + x * mx + y * my; });
  const left = i => 1 - xm[i] * xm[i] / Math.max(1e-9, xx[i] * mm); let b = 0; for (let i = 1; i < LAGS; i++) if (left(i) < left(b)) b = i; const fit = left(b), far = Math.min(left(Math.max(0, b - 5)), left(Math.min(LAGS - 1, b + 5)));
  if (xx[b] < .04 || b < 1 || b > LAGS - 2 || fit > .08 || far < fit * 1.5 + .004 || xm[b] <= 0) return;
  const l = left(b - 1), r = left(b + 1), delay = (b + Math.max(-.5, Math.min(.5, (l - r) / 2 / Math.max(1e-6, l + r - 2 * fit)))) * STEP, half = Math.min(.82, Math.max(.47, xx[b] / xm[b] / 2)), k = cam.learned ? .06 : .25;
  cam.delay += (delay - cam.delay) * k; cam.half += (half - cam.half) * k; if (!cam.learned && Math.abs(delay - cam.delay) < 4) cam.learned = true;
}
export const keepLens = () => { if (cam.learned) try { localStorage.setItem('camera-shooter-lens', JSON.stringify({ half: +cam.half.toFixed(4), delay: +cam.delay.toFixed(1), exact: cam.exact })); } catch { /* private mode */ } };

// ---- one step per drawn picture. The view follows the phone at once. In a fast turn it hangs back a little, never more than the
// camera does, so that it doesn't run off the edge of the last camera picture.
let back = 0, was = new Q(), first = true;
export function step(now, dt, room) {      // room: how far the view may run ahead of the picture, in radians
  if (!hasMotion) { look.identity(); turning.x = turning.y = 0; return; }
  const want = Math.max(0, Math.min(cam.delay + 34, cam.delay + 40 - room * 1000 / Math.max(.05, speed))), most = dt * 1000 * .4; back += Math.max(-most, Math.min(most, want - back)); lookAt(now - back, look);
  if (first) { was.copy(look); first = false; } tmp.copy(was).invert().multiply(look); was.copy(look); turning.x = 2 * tmp.y / Math.max(dt, .004); turning.y = -2 * tmp.x / Math.max(dt, .004);
}
export const restart = () => { first = true; back = 0; };
export const pace = () => speed;
