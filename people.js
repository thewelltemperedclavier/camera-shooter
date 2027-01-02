// Follows each person the camera sees. The finding itself runs in the background (watcher.js); here people keep their place in
// the room while the phone turns, and shots are checked against their outline. The player's own legs and hands are known too: they
// are nobody to shoot at.
// Places are kept as `left, top, right, bottom` at 1 m from a camera pointing the way `q` does, y up.
import * as THREE from './vendor/three.module.js';
import { glance, busy, COPY, pictures } from './film.js';
import { cam, look, learn, lowLine } from './view.js';
import { notice } from './matter.js';

const Q = THREE.Quaternion, V3 = THREE.Vector3, V4 = THREE.Vector4;
export const people = [];          // {id, q, l, t, r, b, vx, vy, hp, seen, downUntil, mine}; mine: how likely it is the player's own body, 0 to 1
// The player's own body as last seen: 320 x 180 dots of the whole picture, by a camera pointing the way `q` did that saw `half` to the side and `tall` up at 1 m
export const self = { on: false, mask: null, q: null, half: 1, tall: 1, at: 0, seen: -1e9 };
let worker = null, engine = null, on = false, outlines = false, outline = null, onOutline = null, nextId = 1, gap = 90, lastAsk = 0, seenAt = -1e9, askedPicture = -1;
let pixels = new Uint8Array(COPY.bytes), away = null, previous = null, onSelf = null;      // away: the copy being looked at
export const watchOutline = fn => { onOutline = fn; };      // called with every new outline
export const watchSelf = fn => { onSelf = fn; };            // called when the player's own body was seen, and when it is gone
export const pace = () => gap;                              // ms between two looks at the picture

// ---- loading
export function load(onProgress) {
  return new Promise((ok, no) => {
    const parts = {}, old = why => { console.warn('background detection failed, using the slower way', why); worker?.terminate(); worker = null; import('./slow-eyes.js').then(m => m.load(onProgress).then(o => { outlines = o; engine = m; on = true; ok(); }), no).catch(no); };
    let settled = false; const failed = why => { if (settled) { console.warn('a look failed', why); away = null; pixels ??= new Uint8Array(COPY.bytes); return; } settled = true; old(why); };
    try { worker = new Worker(new URL('watcher.js?v=30', document.baseURI)); } catch (e) { failed(e); return; }
    worker.onerror = e => failed(e.message); const slow = setTimeout(() => failed('no answer'), 90000);
    worker.onmessage = ({ data: m }) => {
      if (m.type === 'loading') { parts[m.file] = m.part; onProgress(Math.min(99, Math.round(Object.values(parts).reduce((a, b) => a + b, 0) * 100))); }
      if (m.type === 'note') console.warn(m.text); if (m.type === 'failed') failed(m.text); if (m.type === 'ready') { clearTimeout(slow); settled = on = true; outlines = m.outlines; ok(); }
      if (m.type === 'outline') gotOutline(m.mask); if (m.type === 'people') { pixels = m.pixels; found(m.people, m.moved, m.things, m.mine); }
    };
    worker.postMessage({ type: 'load' });
  });
}
export const ready = () => on;
export function clear() { people.length = 0; outline = null; previous = null; self.on = false; self.seen = -1e9; if (away) away.stale = true; }

// ---- asking for the next look. Runs with every drawn picture; does something about ten times a second.
const crop = new V4(), ray = new V3(), inv = new Q(), at = new V3();
export function ask(now, hiding) {
  if (!pixels || busy() || away || pictures === askedPicture) return; if (now - lastAsk < (now - seenAt < 3000 ? 72 : 130)) return;
  if (lastAsk) gap += (Math.min(1000, now - lastAsk) - gap) * .3; lastAsk = now; askedPicture = pictures; const f = .5 / cam.half, fy = f * cam.w / cam.h, job = { q: cam.q.clone(), at: cam.at, f, fy, half: cam.half }, low = lowLine(cam.half * cam.h / cam.w);
  const p = outlines && on ? boxAt(now) || biggest(now) : null; let part = null;
  if (p) {      // a square round them, where they are now
    place(p, cam.q, at, now); const w = p.r - p.l, h = p.t - p.b, s = Math.max(w, h) * 1.16; if (at.z > 0) { job.id = p.id; job.box = new V4(at.x - s / 2, at.y - s / 2, s, s); part = crop.set(.5 + (at.x - s / 2) * f, .5 + (at.y - s / 2) * fy, s * f, s * fy); } }
  away = job; const px = pixels; pixels = null;
  if (!glance(part, px, (got, wide) => { if (!on) { pixels = got; away = null; return; } if (worker) worker.postMessage({ type: 'look', pixels: got, wide, outline: !!part, fresh: !previous, low }, [got.buffer]); else engine.look(got, wide, !!part, gotOutline, list => { pixels = got; found(list, null); }); })) { away = null; pixels = px; }
}
// Where the middle of a person is now, as seen by a camera pointing the way `q` does. out.z is above 0 when in front.
function place(p, q, out, now) { const age = Math.min(.25, Math.max(0, (cam.at - p.at) / 1000)); ray.set((p.l + p.r) / 2 + p.vx * age, (p.t + p.b) / 2 + p.vy * age, -1).applyQuaternion(p.q).applyQuaternion(inv.copy(q).invert()); return out.set(ray.x / -ray.z, ray.y / -ray.z, -ray.z); }

const overlap = (a, b) => { const w = Math.min(a.r, b.r) - Math.max(a.l, b.l), h = Math.min(a.t, b.t) - Math.max(a.b, b.b); return w <= 0 || h <= 0 ? 0 : w * h / ((a.r - a.l) * (a.t - a.b) + (b.r - b.l) * (b.t - b.b) - w * h); };
function found(list, moved, things = [], mine = null) {
  const job = away; away = null; if (!job || job.stale) { previous = null; return; } notice(things, job); if (previous && moved) learn(moved, previous.at, job.at); previous = job; const tall = job.half * cam.h / cam.w;
  if (mine) { Object.assign(self, { on: true, mask: mine, q: job.q, half: job.half, tall, at: job.at, seen: performance.now() }); onSelf?.(self); } else if (self.on) { self.on = false; onSelf?.(self); }
  const now = performance.now(), { q, f, fy } = job, fresh = list.map(d => { const o = { l: (d.x - .5) / f, r: (d.x + d.w - .5) / f, t: (.5 - d.y) / fy, b: (.5 - d.y - d.h) / fy }; o.mine = Math.max(d.mine ?? 0, d.y + d.h > .97 && highest(o, q) < -.14 ? .8 : 0); return o; }), pairs = [];
  for (const p of people) {      // the same people, moved to where they are in the new picture
    const dt = Math.max(.02, (job.at - p.at) / 1000), x = (p.l + p.r) / 2, y = (p.t + p.b) / 2, w = (p.r - p.l) / 2, h = (p.t - p.b) / 2; ray.set(x + p.vx * Math.min(.3, dt), y + p.vy * Math.min(.3, dt), -1).applyQuaternion(p.q).applyQuaternion(inv.copy(q).invert()); if (ray.z > -.2) continue;
    const X = ray.x / -ray.z, Y = ray.y / -ray.z; p.now = { l: X - w, r: X + w, t: Y + h, b: Y - h, dt }; for (const d of fresh) { const o = overlap(p.now, d); if (o > .15) pairs.push([o, p, d]); }
  }
  pairs.sort((a, b) => b[0] - a[0]); const usedP = new Set(), usedF = new Set();
  for (const [, p, d] of pairs) {
    if (usedP.has(p) || usedF.has(d)) continue; usedP.add(p); usedF.add(d); const n = p.now, dx = (d.l + d.r - n.l - n.r) / 2, dy = (d.t + d.b - n.t - n.b) / 2, lim = v => Math.max(-1.2, Math.min(1.2, v)); p.vx = lim(p.vx * .75 + dx / n.dt * .3); p.vy = lim(p.vy * .6 + dy / n.dt * .15);
    for (const k of ['l', 't', 'r', 'b']) p[k] = n[k] + (d[k] - n[k]) * .75; p.mine += (d.mine - p.mine) * .5; p.q = q; p.at = job.at; p.seen = now;
  }
  for (const d of fresh) if (!usedF.has(d)) people.push({ ...d, id: nextId++, q, at: job.at, vx: 0, vy: 0, hp: 100, seen: now, downUntil: 0 });
  for (let i = people.length; i--;) if (now - people[i].seen > Math.max(1500, gap * 6)) people.splice(i, 1); if (people.length) seenAt = now;
}

// Low in the picture and cut off by its lower edge: that is taken for the player's own legs, whatever the model says. How high up the
// top of it is, as a direction (1 is straight up).
const highest = (o, q) => ray.set((o.l + o.r) / 2, o.t, -1).normalize().applyQuaternion(q).y;

// Where in the newest picture somebody else is, with room to spare: [left, top, right, bottom] in parts of it, y down. `mine` says whether
// the player's own body may be in it.
export function inPicture(now) {
  const f = .5 / cam.half, fy = f * cam.w / cam.h, list = []; list.mine = now - self.seen < 2000; for (const p of people) { if (now - p.seen > 1500) continue; if (p.mine > .5) { list.mine = true; continue; } place(p, cam.q, at, now); if (at.z < 0) continue; const w = (p.r - p.l) * .56, h = (p.t - p.b) * .56; list.push([.5 + (at.x - w) * f, .5 - (at.y + h) * fy, .5 + (at.x + w) * f, .5 - (at.y - h) * fy]); } return list;
}

// ---- outlines
const N = COPY.crop;
function gotOutline(mask) {
  const job = away, p = job && !job.stale && people.find(q => q.id === job.id); if (!p) return; outline = { id: p.id, q: job.q, box: job.box, mask, seen: performance.now(), at: job.at }; place(p, job.q, at); outline.head = findHead(outline, at, (p.r - p.l) / 2, (p.t - p.b) / 2); onOutline?.(outline, p);
}
// The head is the top of the outline: walk down from there until the part covered is about as tall as a head is for its width.
function findHead(o, mid, w, h) {
  const m = o.mask, col = x => Math.round((x - o.box.x) / o.box.z * N), row = y => Math.round((o.box.y + o.box.w - y) / o.box.w * N), x0 = Math.max(0, col(mid.x - w * .8)), x1 = Math.min(N - 1, col(mid.x + w * .8)), end = Math.min(N - 1, row(mid.y - h)), rows = []; let cx = -1;
  for (let y = Math.max(0, row(mid.y + h * 1.1)); y <= end; y++) {
    let a = -1, b = -1;                                   // the widest run in this row that touches the part above
    for (let x = x0; x <= x1; x++) { if (m[y * N + x] < 128) continue; const from = x; while (x < x1 && m[y * N + x + 1] >= 128) x++; if ((cx < 0 || (from <= cx && x >= cx)) && x - from > b - a) { a = from; b = x; } }
    if (a < 0 || b - a < 3) { if (rows.length) break; continue; }
    if (!rows.length && b - a > (x1 - x0) * .55) return null;   // cut off by the edge of the picture: no head in view
    if (rows.length < 4) cx = (a + b) >> 1; rows.push({ a, b }); const wide = rows.map(r => r.b - r.a + 1).sort((m, n) => m - n)[rows.length >> 1];
    if (rows.length > 5 && rows.length >= wide * 1.35) { const mid = rows[rows.length >> 1], c = (mid.a + mid.b) / 2; return { x0: c - wide * .65, x1: c + wide * .65, y1: y }; }
  }
  return null;
}

// ---- shots. A sighting lasts a few looks, so a slow phone does not lose people between them.
export const visible = (p, now) => p.mine < .5 && now - p.seen < Math.max(400, gap * 3.5);
const center = new V3();
// The crosshair, or a place ox to the right and oy above it at 1 m, seen from the middle of a person: 0, 0 is the middle, 1 the edge
// of their box. null when behind the player.
function from(p, now, ox = 0, oy = 0) { place(p, look, center, now); return center.z > 0 ? { x: (ox - center.x) / (p.r - p.l) * 2, y: (oy - center.y) / (p.t - p.b) * 2 } : null; }
const covers = (p, now, ox, oy) => { const c = from(p, now, ox, oy); return !!c && Math.abs(c.x) <= 1 && Math.abs(c.y) <= 1; }, area = p => (p.r - p.l) * (p.t - p.b);
function boxAt(now, ox, oy) { let best = null; for (const p of people) if (visible(p, now) && p.downUntil <= now && covers(p, now, ox, oy) && (!best || area(p) < area(best))) best = p; return best; }
// Is someone who was just taken down under the crosshair? Shots pass them by.
export const downAt = now => people.some(p => p.downUntil > now && visible(p, now) && covers(p, now));
export const biggest = now => people.reduce((a, p) => visible(p, now) && (!a || area(p) > area(a)) ? p : a, null);
// Where a person is on the screen's plane at 1 m: middle and half size.
export function shown(p, now, out) { place(p, look, center, now); return center.z > 0 ? out.set(center.x, center.y, (p.r - p.l) / 2, (p.t - p.b) / 2) : null; }
// Which way someone is from the player.
export const whereIs = (p, out) => out.set((p.l + p.r) / 2, (p.t + p.b) / 2, -1).applyQuaternion(p.q).normalize();
// Is the player's own body under the crosshair, or ox to the right of it and oy above it at 1 m?
export function isSelf(now, ox = 0, oy = 0) {
  if (!self.on || now - self.seen > 700) return false; ray.set(ox, oy, -1).applyQuaternion(look).applyQuaternion(inv.copy(self.q).invert()); if (ray.z > -.1) return false; const x = Math.floor((ray.x / -ray.z / self.half * .5 + .5) * COPY.w), y = Math.floor((.5 - ray.y / -ray.z / self.tall * .5) * COPY.h);
  return x >= 0 && x < COPY.w && y >= 0 && y < COPY.h && self.mask[y * COPY.w + x] >= 110;
}
// What a shot strikes: {p, head} or null. The smallest box wins when people overlap. ox, oy: how far beside the crosshair it goes, at 1 m.
export function strike(now, ox = 0, oy = 0) {
  const p = boxAt(now, ox, oy); if (!p) return null; const c = from(p, now, ox, oy), o = outline;
  if (!outlines) { const high = (1 - c.y) * (p.t - p.b) / 2 < Math.min((p.t - p.b) * .4, (p.r - p.l) * .5); return Math.abs(c.x) > .9 || (high && Math.abs(c.x) > .5) ? null : { p, head: high }; }
  if (!o || o.id !== p.id || now - o.seen > Math.max(450, gap * 3.5)) return null; const age = Math.min(.25, Math.max(0, (cam.at - o.at) / 1000)); ray.set(ox, oy, -1).applyQuaternion(look).applyQuaternion(inv.copy(o.q).invert()); if (ray.z > -.1) return null;
  const mx = (ray.x / -ray.z - p.vx * age - o.box.x) / o.box.z * N, my = (o.box.y + o.box.w - (ray.y / -ray.z - p.vy * age)) / o.box.w * N, x = Math.floor(mx), y = Math.floor(my); let on = false;      // one dot of slack all round
  for (let j = y - 1; j <= y + 1; j++) for (let i = x - 1; i <= x + 1; i++) if (i >= 0 && j >= 0 && i < N && j < N && o.mask[j * N + i] >= 128) on = true;
  return on ? { p, head: !!o.head && my <= o.head.y1 && mx >= o.head.x0 && mx <= o.head.x1 } : null;
}
// Metres away, from their size: shoulders are about half a metre wide; with arms out, height says more.
export function howFar(p) { const w = p.r - p.l, h = p.t - p.b, edge = cam.half * cam.h / cam.w * .97, whole = p.t < edge && p.b > -edge; return Math.max(.5, Math.min(9, Math.max(.5 / Math.max(.04, w), whole ? 1.25 / Math.max(.04, h) : 0))); }
